import type { OutputAdapter, OutputAdapterInfo, OutputState } from '@/types';
import type { PresentationEngine } from '@/engine/PresentationEngine';

export type OutputManagerListener = (adapters: OutputAdapterInfo[]) => void;

/**
 * Coordinates all registered OutputAdapters (Wireless Browser Receiver, Local BroadcastChannel,
 * and future Native HDMI / AirPlay / Stage Display adapters) from a single engine subscription.
 */
export class OutputManager {
  private adapters = new Map<string, OutputAdapter>();
  private adapterUnsubscribers = new Map<string, () => void>();
  private engineUnsubscribe: (() => void) | null = null;
  private listeners = new Set<OutputManagerListener>();

  public registerAdapter(adapter: OutputAdapter): void {
    if (this.adapters.has(adapter.id)) return;
    this.adapters.set(adapter.id, adapter);
    const unsub = adapter.subscribeInfo(() => {
      this.notifyListeners();
    });
    this.adapterUnsubscribers.set(adapter.id, unsub);
    this.notifyListeners();
  }

  public attachEngine(engine: PresentationEngine): void {
    this.detachEngine();
    this.engineUnsubscribe = engine.subscribe((state) => {
      this.broadcastState(state);
    });
  }

  public detachEngine(): void {
    this.engineUnsubscribe?.();
    this.engineUnsubscribe = null;
  }

  public async connectAll(): Promise<void> {
    await Promise.all(
      Array.from(this.adapters.values()).map((adapter) => Promise.resolve(adapter.connect())),
    );
    this.notifyListeners();
  }

  public async disconnectAll(): Promise<void> {
    await Promise.all(
      Array.from(this.adapters.values()).map((adapter) => Promise.resolve(adapter.disconnect())),
    );
    this.notifyListeners();
  }

  public broadcastState(state: OutputState): void {
    for (const adapter of this.adapters.values()) {
      adapter.publishState(state);
    }
  }

  public getAdapterInfos(): OutputAdapterInfo[] {
    return Array.from(this.adapters.values()).map((adapter) => adapter.getInfo());
  }

  public subscribe(listener: OutputManagerListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    const snapshot = this.getAdapterInfos();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }
}
