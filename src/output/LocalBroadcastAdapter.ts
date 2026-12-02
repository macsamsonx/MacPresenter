import type { OutputAdapter, OutputAdapterInfo, OutputState } from '@/types';

export const WORSHIPFLOW_BROADCAST_CHANNEL = 'worshipflow-output-channel-v1';

interface BroadcastMessage {
  type: 'state' | 'request-state';
  payload?: OutputState;
}

/**
 * Zero-latency same-device output adapter using the browser BroadcastChannel API.
 * Ensures `/output` in another window on the same machine works 100% offline even
 * if the local Node.js sync server is stopped.
 */
export class LocalBroadcastAdapter implements OutputAdapter {
  public readonly id = 'adapter-local-broadcast';
  public readonly kind = 'local-broadcast' as const;

  private channel: BroadcastChannel | null = null;
  private latestState: OutputState | null = null;
  private infoListeners = new Set<(info: OutputAdapterInfo) => void>();
  private info: OutputAdapterInfo = {
    id: this.id,
    kind: this.kind,
    name: 'Local Same-Device Channel',
    description: 'Instant offline synchronization for /output windows opened on this device.',
    status: 'disconnected',
    available: typeof BroadcastChannel !== 'undefined',
  };

  public getInfo(): OutputAdapterInfo {
    return this.info;
  }

  public connect(): void {
    if (typeof BroadcastChannel === 'undefined') {
      this.updateInfo({ status: 'unavailable', available: false });
      return;
    }
    if (this.channel) return;

    this.channel = new BroadcastChannel(WORSHIPFLOW_BROADCAST_CHANNEL);
    this.channel.onmessage = (event: MessageEvent<BroadcastMessage>) => {
      if (event.data?.type === 'request-state' && this.latestState) {
        this.channel?.postMessage({ type: 'state', payload: this.latestState });
      }
    };
    this.updateInfo({ status: 'connected', available: true });
  }

  public disconnect(): void {
    this.channel?.close();
    this.channel = null;
    this.updateInfo({ status: 'disconnected' });
  }

  public publishState(state: OutputState): void {
    this.latestState = state;
    if (!this.channel) return;
    try {
      this.channel.postMessage({ type: 'state', payload: state } satisfies BroadcastMessage);
    } catch {
      // Ignore closed channel errors during teardown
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
