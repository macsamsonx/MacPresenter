import { afterEach, describe, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { PresentationEngine } from '@/engine/PresentationEngine';
import { createSlide } from '@/engine/slideUtils';
import { NativeExternalAdapter } from '@/output/NativeExternalAdapter';
import { OutputManager } from '@/output/OutputManager';
import { externalDisplayBridge } from '@/native/externalDisplayBridge';
import type { ConnectedDisplayDescriptor, Presentation } from '@/types';

afterEach(() => {
  vi.restoreAllMocks();
});

function makeDeck(): Presentation {
  const now = Date.now();
  return {
    id: 'pres-hdmi-test',
    title: 'Worship Set',
    category: 'worship',
    createdAt: now,
    updatedAt: now,
    slides: [createSlide({ id: 's-1', label: 'Verse 1', body: 'HDMI Independent Output' })],
  };
}

describe('Native External Display Adapter & Bridge Reliability', () => {
  it('honestly marks NativeExternalAdapter unavailable in web browser runtimes', async () => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('web');
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);

    const adapter = new NativeExternalAdapter({
      id: 'adapter-native-hdmi',
      kind: 'native-hdmi',
      name: 'Native iPadOS HDMI Output',
      description: 'Independent HDMI screen',
      reservedPhase: 'Native iPadOS App',
    });

    expect(adapter.getInfo().available).toBe(false);
    expect(adapter.getInfo().status).toBe('unavailable');
    expect(await adapter.startOutput()).toBe(false);
  });

  it('tracks independent HDMI connection, cable disconnection, and never labels mirroring as independent', async () => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios');
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);

    const listenerRef: {
      current: ((payload: { screens: ConnectedDisplayDescriptor[]; reason?: string }) => void) | null;
    } = { current: null };

    const hdmiScreen: ConnectedDisplayDescriptor = {
      screenId: 'scene-hdmi-1',
      name: 'HDMI Display 1',
      width: 1920,
      height: 1080,
      scale: 1,
      refreshRate: 60,
      transport: 'hdmi',
      isIndependent: true,
      isMirrored: false,
      isActiveOutput: true,
      status: 'connected',
    };

    const pushSpy = vi
      .spyOn(externalDisplayBridge, 'pushState')
      .mockResolvedValue({ ok: true });
    vi.spyOn(externalDisplayBridge, 'refreshDisplays').mockResolvedValue({
      screens: [hdmiScreen],
    });
    vi.spyOn(externalDisplayBridge, 'subscribeDisplayChanges').mockImplementation(async (cb) => {
      listenerRef.current = cb;
      return () => {};
    });
    vi.spyOn(externalDisplayBridge, 'subscribeErrors').mockResolvedValue(() => {});

    const onDisplaysUpdated = vi.fn();
    const adapter = new NativeExternalAdapter(
      {
        id: 'adapter-native-hdmi',
        kind: 'native-hdmi',
        name: 'Native iPadOS HDMI Output',
        description: 'Independent HDMI screen',
      },
      { onDisplaysUpdated },
    );

    const engine = new PresentationEngine();
    const manager = new OutputManager();
    manager.registerAdapter(adapter);
    manager.attachEngine(engine);

    await manager.connectAll();
    expect(adapter.getInfo().status).toBe('connected');
    expect(adapter.getInfo().connectedClients).toBe(1);

    // Engine slide trigger fans out to the native HDMI bridge
    engine.setActiveDeck({ playlistId: 'pl-1', playlistItemId: 'it-1', presentation: makeDeck() });
    engine.goLiveSlide('s-1');
    expect(pushSpy).toHaveBeenCalled();

    // Simulate HDMI cable unplugged mid-service: adapter reports disconnected, engine stays operational
    listenerRef.current?.({ screens: [], reason: 'disconnected' });
    expect(adapter.getInfo().status).toBe('disconnected');
    expect(adapter.getInfo().connectedClients).toBe(0);

    // Engine continues operating cleanly offline with no display attached
    engine.toggleBlackout();
    expect(engine.getState().layers.blackout).toBe(true);

    // Simulate AirPlay Screen Mirroring (must NEVER be marked connected/independent)
    const airPlayAdapter = new NativeExternalAdapter({
      id: 'adapter-native-airplay',
      kind: 'native-airplay',
      name: 'Native AirPlay Extended Display',
      description: 'AirPlay extended desktop',
    });
    vi.spyOn(externalDisplayBridge, 'refreshDisplays').mockResolvedValue({
      screens: [
        {
          screenId: 'mirrored-0',
          name: 'AirPlay Mirroring (Unsupported)',
          width: 1920,
          height: 1080,
          transport: 'airplay-mirroring',
          isIndependent: false,
          isMirrored: true,
          isActiveOutput: false,
          status: 'disconnected',
        },
      ],
    });
    await airPlayAdapter.refreshDisplays();
    expect(airPlayAdapter.getInfo().status).toBe('disconnected');
    expect(airPlayAdapter.getInfo().detail).toMatch(/NOT independent/i);
  });

  it('isolates native bridge errors cleanly without crashing PresentationEngine', async () => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios');
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(externalDisplayBridge, 'refreshDisplays').mockResolvedValue({
      screens: [],
      error: 'Simulated native bridge failure',
    });

    const onBridgeError = vi.fn();
    const adapter = new NativeExternalAdapter(
      {
        id: 'adapter-native-hdmi',
        kind: 'native-hdmi',
        name: 'Native iPadOS HDMI Output',
        description: 'Independent HDMI screen',
      },
      { onBridgeError },
    );

    await adapter.refreshDisplays();
    expect(adapter.getInfo().status).toBe('error');
    expect(onBridgeError).toHaveBeenCalledWith('Simulated native bridge failure');
  });

  it('supports broadcast Test Pattern and Output Enable/Disable layers in PresentationEngine', () => {
    const engine = new PresentationEngine();
    expect(engine.getState().layers.testPattern).toBe(false);
    expect(engine.getState().layers.outputEnabled).toBe(true);

    engine.toggleTestPattern();
    expect(engine.getState().layers.testPattern).toBe(true);

    engine.setOutputEnabled(false);
    expect(engine.getState().layers.outputEnabled).toBe(false);

    engine.restoreOutput();
    expect(engine.getState().layers.outputEnabled).toBe(true);
    expect(engine.getState().layers.testPattern).toBe(false);
    expect(engine.getState().layers.blackout).toBe(false);
  });
});
