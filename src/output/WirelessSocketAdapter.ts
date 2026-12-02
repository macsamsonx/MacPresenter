import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  OutputAdapter,
  OutputAdapterInfo,
  OutputState,
  ServerToClientEvents,
  SyncPresencePayload,
} from '@/types';
import {
  bootstrapLocalHostController,
  getStoredControllerToken,
  getStoredDeviceName,
  getSyncServerOrigin,
  isBrowserLocalhost,
  setStoredControllerToken,
} from '@/sync/socketClient';

export interface WirelessAdapterCallbacks {
  onPresence?: (presence: SyncPresencePayload) => void;
  onRemoteState?: (state: OutputState) => void;
  onAuthRequired?: (reason: string) => void;
}

/**
 * Local Wi-Fi Socket.IO output adapter for browser-based wireless receivers (`/output`).
 * In standalone native iPadOS builds without a configured companion LAN server, this adapter
 * stays cleanly idle with zero network polling so native offline HDMI presentation has zero overhead.
 */
export class WirelessSocketAdapter implements OutputAdapter {
  public readonly id = 'adapter-wireless-browser';
  public readonly kind = 'wireless-browser' as const;

  private socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;
  private latestState: OutputState | null = null;
  private callbacks: WirelessAdapterCallbacks;
  private infoListeners = new Set<(info: OutputAdapterInfo) => void>();
  private info: OutputAdapterInfo = {
    id: this.id,
    kind: this.kind,
    name: 'Wireless Browser Receiver (/output)',
    description: 'Real-time local LAN Socket.IO sync to browser audience screens.',
    status: 'disconnected',
    available: true,
    connectedClients: 0,
  };

  constructor(callbacks: WirelessAdapterCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public getInfo(): OutputAdapterInfo {
    return this.info;
  }

  public async connect(): Promise<void> {
    this.disconnect();
    const origin = getSyncServerOrigin();
    if (!origin) {
      this.updateInfo({
        status: 'disconnected',
        detail:
          'Standalone offline mode · Configure a companion LAN sync server URL in Output Settings to stream to wireless browser receivers.',
      });
      return;
    }

    this.updateInfo({ status: 'connecting', detail: `Connecting to ${origin}…` });

    let token = getStoredControllerToken();

    if (!token && isBrowserLocalhost()) {
      try {
        const paired = await bootstrapLocalHostController();
        token = paired.deviceToken;
      } catch {
        // Sync server might be offline in pure offline mode
      }
    }

    if (!token && !isBrowserLocalhost()) {
      this.updateInfo({
        status: 'auth-required',
        detail: 'Enter the 6-digit Pairing PIN to authorize remote control.',
      });
      this.callbacks.onAuthRequired?.('Enter the 6-digit Pairing PIN shown on the host console.');
      return;
    }

    this.openSocket(origin, token ?? '');
  }

  public reconnectWithToken(token: string): void {
    const origin = getSyncServerOrigin();
    if (!origin) return;
    this.disconnect();
    this.updateInfo({ status: 'connecting', detail: 'Authenticating paired controller…' });
    this.openSocket(origin, token);
  }

  private openSocket(origin: string, token: string): void {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(origin, {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 6000,
      auth: {
        role: 'controller',
        token,
        deviceName: getStoredDeviceName(),
      },
    });

    this.socket = socket;

    socket.on('connect', () => {
      this.updateInfo({
        status: 'connected',
        detail: `Connected to LAN sync server (${origin}).`,
      });
      socket.emit('presence:request');
      if (this.latestState && this.latestState.revision > 0) {
        socket.emit('output:push', this.latestState);
      }
    });

    socket.on('disconnect', () => {
      if (this.info.status !== 'auth-required') {
        this.updateInfo({
          status: 'disconnected',
          detail: 'Offline mode · Reconnecting automatically when sync server is reachable.',
        });
      }
    });

    socket.on('connect_error', async (err) => {
      if (err.message === 'AUTH_REQUIRED' || err.message === 'INVALID_TOKEN') {
        setStoredControllerToken(null);
        if (isBrowserLocalhost()) {
          try {
            const fresh = await bootstrapLocalHostController();
            this.reconnectWithToken(fresh.deviceToken);
            return;
          } catch {
            // fall through
          }
        }
        socket.disconnect();
        this.updateInfo({
          status: 'auth-required',
          detail: 'Device authorization required. Pair using the 6-digit PIN.',
        });
        this.callbacks.onAuthRequired?.('Pairing required to control audience output.');
        return;
      }

      this.updateInfo({
        status: 'disconnected',
        detail: 'Local sync server unreachable · Presenting offline locally.',
      });
    });

    socket.on('auth:error', (payload) => {
      if (payload.code === 'INVALID_TOKEN' || payload.code === 'AUTH_REQUIRED') {
        setStoredControllerToken(null);
        this.updateInfo({
          status: 'auth-required',
          detail: payload.message,
        });
        this.callbacks.onAuthRequired?.(payload.message);
      }
    });

    socket.on('sync:presence', (presence) => {
      this.updateInfo({
        connectedClients: presence.connectedAudiences,
      });
      this.callbacks.onPresence?.(presence);
    });

    socket.on('output:state', (remoteState) => {
      this.callbacks.onRemoteState?.(remoteState);
    });
  }

  public disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.updateInfo({ status: 'disconnected', connectedClients: 0 });
  }

  public publishState(state: OutputState): void {
    this.latestState = state;
    if (this.socket && this.socket.connected) {
      this.socket.emit('output:push', state);
    }
  }

  public subscribeInfo(listener: (info: OutputAdapterInfo) => void): () => void {
    this.infoListeners.add(listener);
    return () => {
      this.infoListeners.delete(listener);
    };
  }

  private updateInfo(partial: Partial<OutputAdapterInfo>): void {
    this.info = { ...this.info, ...partial };
    for (const listener of this.infoListeners) {
      listener(this.info);
    }
  }
}
