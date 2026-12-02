import type { OutputAdapter, OutputAdapterInfo, OutputAdapterKind, OutputState } from '@/types';
import { externalDisplayBridge } from '@/native/externalDisplayBridge';

/**
 * Output adapter contract for future native iPadOS external displays (HDMI, AirPlay, Stage Display).
 * Honestly reports `unavailable` in browser runtimes and never simulates native HDMI/AirPlay output.
 */
export class NativeExternalAdapter implements OutputAdapter {
  public readonly id: string;
  public readonly kind: OutputAdapterKind;
  private infoListeners = new Set<(info: OutputAdapterInfo) => void>();
  private info: OutputAdapterInfo;

  constructor(config: {
    id: string;
    kind: 'native-hdmi' | 'native-airplay' | 'stage-display';
    name: string;
    description: string;
    reservedPhase: string;
  }) {
    this.id = config.id;
    this.kind = config.kind;
    const nativeReady =
      config.kind !== 'stage-display' && externalDisplayBridge.isAvailable();
    this.info = {
      id: config.id,
      kind: config.kind,
      name: config.name,
      description: config.description,
      status: nativeReady ? 'disconnected' : 'unavailable',
      available: nativeReady,
      reservedPhase: config.reservedPhase,
      detail: nativeReady
        ? 'Native iPadOS runtime detected. Ready for external screen.'
        : 'Requires compiled Capacitor + Swift iPadOS app (macOS/Xcode Phase 2).',
    };
  }

  public getInfo(): OutputAdapterInfo {
    return this.info;
  }

  public async connect(): Promise<void> {
    if (!this.info.available || this.kind === 'stage-display') {
      return;
    }
    const started = await externalDisplayBridge.start('/output');
    this.updateInfo({ status: started ? 'connected' : 'disconnected' });
  }

  public async disconnect(): Promise<void> {
    if (!this.info.available || this.kind === 'stage-display') {
      return;
    }
    await externalDisplayBridge.stop();
    this.updateInfo({ status: 'disconnected' });
  }

  public publishState(state: OutputState): void {
    if (!this.info.available || this.info.status !== 'connected') {
      return;
    }
    void externalDisplayBridge.pushState(state);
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
