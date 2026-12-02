import type { OutputAdapter, OutputAdapterInfo, OutputState } from '@/types';
import type { PresentationEngine } from '@/engine/PresentationEngine';

export type OutputManagerListener = (adapters: OutputAdapterInfo[]) => void;

/**
 * Coordinates all registered OutputAdapters (Wireless Browser Receiver, Local BroadcastChannel,
 * Native iPadOS HDMI, Native AirPlay Extended Display, and future Stage Display) from a single
 * UI-independent PresentationEngine subscription.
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

  public getAdapter<T extends OutputAdapter = OutputAdapter>(id: string): T | undefined {
    return this.adapters.get(id) as T | undefined;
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

  public async reconnectAdapter(id: string): Promise<void> {
    const adapter = this.adapters.get(id);
    if (!adapter) return;
    await Promise.resolve(adapter.disconnect());
    await Promise.resolve(adapter.connect());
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
