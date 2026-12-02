import { afterEach, describe, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { getPlatformCapabilities, MIN_SUPPORTED_IPADOS_VERSION } from '@/native/capabilities';
import { nativeFileBridge } from '@/native/nativeFileBridge';
import { storageAdapter } from '@/native/storageAdapter';
import { createInitialOutputState } from '@/engine/PresentationEngine';
import {
  getSyncServerOrigin,
  setCustomSyncServerUrl,
} from '@/sync/socketClient';

afterEach(() => {
  vi.restoreAllMocks();
  setCustomSyncServerUrl(null);
  storageAdapter.clearRecoverySnapshot();
});

describe('Platform Detection & Adapters', () => {
  it('identifies web runtime accurately and reports native HDMI unavailable in browsers', () => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('web');
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);

    const caps = getPlatformCapabilities();
    expect(caps.platform).toBe('web');
    expect(caps.isNativeCapacitor).toBe(false);
    expect(caps.supportsNativeHdmi).toBe(false);
    expect(caps.supportsNativeAirPlay).toBe(false);
    expect(caps.supportsNativeFilesystem).toBe(false);
    expect(caps.requiresExplicitSyncServer).toBe(false);
    expect(caps.minSupportedIPadOS).toBe(MIN_SUPPORTED_IPADOS_VERSION);
  });

  it('identifies native iPadOS runtime and removes default localhost sync server dependency', () => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('ios');
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);

    const caps = getPlatformCapabilities();
    expect(caps.platform).toBe('ios');
    expect(caps.isNativeCapacitor).toBe(true);
    expect(caps.isIPadDevice).toBe(true);
    expect(caps.supportsNativeHdmi).toBe(true);
    expect(caps.supportsNativeAirPlay).toBe(true);
    expect(caps.supportsNativeFilesystem).toBe(true);
    expect(caps.requiresExplicitSyncServer).toBe(true);

    // Without an explicitly configured companion LAN URL, native iPadOS never polls localhost:5173
    expect(getSyncServerOrigin()).toBeNull();

    // When an operator explicitly sets a companion LAN host, it is honored cleanly
    setCustomSyncServerUrl('http://192.168.100.50:3001/');
    expect(getSyncServerOrigin()).toBe('http://192.168.100.50:3001');
  });

  it('validates imported media files safely and rejects empty or unsupported files', () => {
    const validPng = new File(['pngbytes'], 'sanctuary.png', { type: 'image/png' });
    expect(nativeFileBridge.validateFile(validPng)).toEqual({ ok: true, kind: 'image' });

    const validMov = new File(['movbytes'], 'worship-loop.mov', { type: 'video/quicktime' });
    expect(nativeFileBridge.validateFile(validMov)).toEqual({ ok: true, kind: 'video' });

    const emptyFile = new File([], 'empty.png', { type: 'image/png' });
    expect(nativeFileBridge.validateFile(emptyFile).ok).toBe(false);

    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    expect(nativeFileBridge.validateFile(badFile).ok).toBe(false);
  });

  it('saves, loads, and clears recovery snapshots via storageAdapter', () => {
    const state = createInitialOutputState();
    state.revision = 42;
    state.presentationTitle = 'Sunday Sermon';

    expect(storageAdapter.saveRecoverySnapshot(state)).toBe(true);
    const loaded = storageAdapter.loadRecoverySnapshot();
    expect(loaded?.revision).toBe(42);
    expect(loaded?.presentationTitle).toBe('Sunday Sermon');

    storageAdapter.clearRecoverySnapshot();
    expect(storageAdapter.loadRecoverySnapshot()).toBeNull();
  });
});
