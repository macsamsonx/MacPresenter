import type {
  ConnectedDisplayDescriptor,
  OutputAdapter,
  OutputAdapterInfo,
  OutputAdapterKind,
  OutputState,
} from '@/types';
import { externalDisplayBridge } from '@/native/externalDisplayBridge';

export interface NativeExternalAdapterCallbacks {
  onDisplaysUpdated?: (displays: ConnectedDisplayDescriptor[], reason?: string) => void;
  onBridgeError?: (message: string) => void;
}

/**
 * Native iPadOS external display adapter bridging OutputManager -> Swift `ExternalDisplayPlugin`.
 *
 * - On Native iPadOS (`native-hdmi` / `native-airplay`): monitors external `UIWindowScene` events,
 *   distinguishes true independent extended displays from screen mirroring, attaches the bundled
 *   16:9 `/output` WKWebView, and streams OutputState directly with zero Wi-Fi or Windows host.
 * - On Web / Windows browsers: honestly reports `unavailable` without simulating native HDMI/AirPlay.
 */
export class NativeExternalAdapter implements OutputAdapter {
  public readonly id: string;
  public readonly kind: OutputAdapterKind;

  private infoListeners = new Set<(info: OutputAdapterInfo) => void>();
  private unsubDisplayChanges: (() => void) | null = null;
  private unsubBridgeErrors: (() => void) | null = null;
  private latestState: OutputState | null = null;
  private selectedScreenId: string | undefined;
  private callbacks: NativeExternalAdapterCallbacks;
  private info: OutputAdapterInfo;

  constructor(
    config: {
      id: string;
      kind: 'native-hdmi' | 'native-airplay' | 'stage-display';
      name: string;
      description: string;
      reservedPhase?: string;
    },
    callbacks: NativeExternalAdapterCallbacks = {},
  ) {
    this.id = config.id;
    this.kind = config.kind;
    this.callbacks = callbacks;

    const nativeReady =
      config.kind !== 'stage-display' && externalDisplayBridge.isAvailable();

    this.info = {
      id: config.id,
      kind: config.kind,
      name: config.name,
      description: config.description,
      status: nativeReady ? 'disconnected' : 'unavailable',
      available: nativeReady,
      reservedPhase: nativeReady ? undefined : config.reservedPhase,
      connectedClients: 0,
      displays: [],
      detail: nativeReady
        ? 'Native iPadOS display bridge ready · Connect an HDMI adapter or AirPlay Extended display.'
        : config.kind === 'stage-display'
          ? 'Reserved for Phase 2B Stage Confidence Monitor.'
          : 'Requires the installed native iPadOS app (Capacitor + Swift UIWindowScene). Browser runtimes cannot drive independent HDMI or AirPlay outputs.',
    };
  }

  public getInfo(): OutputAdapterInfo {
    return this.info;
  }

  public async connect(): Promise<void> {
    if (!this.info.available || this.kind === 'stage-display') {
      return;
    }

    // Subscribe to real-time HDMI / AirPlay scene connection, disconnection & resolution events
    if (!this.unsubDisplayChanges && this.kind === 'native-hdmi') {
      this.unsubDisplayChanges = await externalDisplayBridge.subscribeDisplayChanges(
        ({ screens, reason }) => {
          this.handleScreensSnapshot(screens, reason);
        },
      );
      this.unsubBridgeErrors = await externalDisplayBridge.subscribeErrors(({ message }) => {
        this.updateInfo({ status: 'error', detail: message });
        this.callbacks.onBridgeError?.(message);
      });
    }

    await this.refreshDisplays();
  }

  public async refreshDisplays(): Promise<ConnectedDisplayDescriptor[]> {
    if (!this.info.available || this.kind === 'stage-display') {
      return [];
    }

    const { screens, error } = await externalDisplayBridge.refreshDisplays();
    if (error) {
      this.updateInfo({ status: 'error', detail: error });
      this.callbacks.onBridgeError?.(error);
      return [];
    }

    this.handleScreensSnapshot(screens, 'refresh');
    return screens;
  }

  public async startOutput(screenId?: string): Promise<boolean> {
    if (!this.info.available || this.kind === 'stage-display') {
      return false;
    }
    this.selectedScreenId = screenId ?? this.selectedScreenId;
    const res = await externalDisplayBridge.start('/output', this.selectedScreenId);
    if (!res.ok) {
      this.updateInfo({
        status: res.error ? 'error' : 'disconnected',
        detail: res.error ?? 'No independent external display connected.',
      });
      if (res.error) this.callbacks.onBridgeError?.(res.error);
      return false;
    }

    this.updateInfo({
      status: 'connected',
      connectedClients: 1,
      detail: res.screen
        ? `Active on ${res.screen.name} (${res.screen.width}×${res.screen.height}).`
        : 'Active on independent external display.',
    });

    if (this.latestState) {
      void externalDisplayBridge.pushState(this.latestState);
    }
    return true;
  }

  public async disconnect(): Promise<void> {
    this.unsubDisplayChanges?.();
    this.unsubDisplayChanges = null;
    this.unsubBridgeErrors?.();
    this.unsubBridgeErrors = null;

    if (!this.info.available || this.kind === 'stage-display') {
      return;
    }

    await externalDisplayBridge.stop();
    this.updateInfo({
      status: 'disconnected',
      connectedClients: 0,
      detail: 'External display output stopped.',
    });
  }

  public publishState(state: OutputState): void {
    this.latestState = state;
    if (!this.info.available || this.kind === 'stage-display') {
      return;
    }
    if (this.info.status === 'connected') {
      void externalDisplayBridge.pushState(state).then((res) => {
        if (!res.ok && res.error) {
          this.callbacks.onBridgeError?.(res.error);
        }
      });
    }
  }

  public subscribeInfo(listener: (info: OutputAdapterInfo) => void): () => void {
    this.infoListeners.add(listener);
    return () => {
      this.infoListeners.delete(listener);
    };
  }

  private handleScreensSnapshot(screens: ConnectedDisplayDescriptor[], reason?: string): void {
    const matchingScreens = screens.filter((screen) => {
      if (this.kind === 'native-airplay') {
        return screen.transport === 'airplay-extended' || screen.transport === 'airplay-mirroring';
      }
      return screen.transport === 'hdmi' || screen.transport === 'external';
    });

    const activeIndependent = matchingScreens.find((s) => s.isIndependent && s.isActiveOutput);
    const availableIndependent = matchingScreens.find((s) => s.isIndependent);
    const mirroredOnly = !availableIndependent && matchingScreens.some((s) => s.isMirrored);

    if (activeIndependent) {
      this.updateInfo({
        status: 'connected',
        connectedClients: 1,
        displays: matchingScreens,
        detail: `Independent output active: ${activeIndependent.name} (${activeIndependent.width}×${activeIndependent.height}).`,
      });
      if (this.latestState) {
        void externalDisplayBridge.pushState(this.latestState);
      }
    } else if (availableIndependent) {
      this.updateInfo({
        status: 'disconnected',
        connectedClients: 0,
        displays: matchingScreens,
        detail: `Ready: ${availableIndependent.name} (${availableIndependent.width}×${availableIndependent.height}) detected.`,
      });
    } else if (mirroredOnly) {
      this.updateInfo({
        status: 'disconnected',
        connectedClients: 0,
        displays: matchingScreens,
        detail:
          'Screen Mirroring detected (NOT independent audience output). Disable Mirroring in iPadOS Display Settings to use independent presentation output.',
      });
    } else {
      this.updateInfo({
        status: 'disconnected',
        connectedClients: 0,
        displays: matchingScreens,
        detail:
          this.kind === 'native-airplay'
            ? 'No independent AirPlay Extended Display connected.'
            : 'No HDMI external display detected. Connect a USB-C / Lightning HDMI adapter.',
      });
    }

    this.callbacks.onDisplaysUpdated?.(screens, reason);
  }

  private updateInfo(partial: Partial<OutputAdapterInfo>): void {
    this.info = { ...this.info, ...partial };
    for (const listener of this.infoListeners) {
      listener(this.info);
    }
  }
}
