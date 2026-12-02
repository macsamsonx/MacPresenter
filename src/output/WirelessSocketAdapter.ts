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
 * Local Wi-Fi Socket.IO output adapter for authorized controller devices.
 * Streams live slide, background, blackout, and clear states to all /output receivers on LAN.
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
    description: 'Real-time local LAN Socket.IO sync to audience browsers and companion displays.',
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
    this.updateInfo({ status: 'connecting', detail: 'Connecting to local sync server…' });

    let token = getStoredControllerToken();

    // Auto-authorize the host controller on localhost; remote LAN controllers must pair with PIN.
    if (!token && isBrowserLocalhost()) {
      try {
        const paired = await bootstrapLocalHostController();
        token = paired.deviceToken;
      } catch {
        // Sync server might be offline in pure offline mode; proceed to socket reconnect loop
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

    this.openSocket(token ?? '');
  }

  public reconnectWithToken(token: string): void {
    this.disconnect();
    this.updateInfo({ status: 'connecting', detail: 'Authenticating paired controller…' });
    this.openSocket(token);
  }

  private openSocket(token: string): void {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(getSyncServerOrigin(), {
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
        detail: 'Authorized LAN controller synced.',
      });
      socket.emit('presence:request');
      // Immediately push local authoritative state if we already have an active slide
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
        // On localhost, silently re-bootstrap a fresh token (e.g. if server restarted with clean state)
        if (isBrowserLocalhost()) {
          try {
            const fresh = await bootstrapLocalHostController();
            this.reconnectWithToken(fresh.deviceToken);
            return;
          } catch {
            // fall through to auth-required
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
        detail: 'Local sync server offline · Presenting in standalone offline mode.',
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
