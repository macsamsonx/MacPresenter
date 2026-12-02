import { Capacitor } from '@capacitor/core';

export interface PlatformCapabilities {
  platform: 'ios' | 'android' | 'web';
  isNativeCapacitor: boolean;
  isIPadDevice: boolean;
  supportsNativeHdmi: boolean;
  supportsNativeAirPlay: boolean;
  supportsNativeFilePicker: boolean;
  offlineStorageEngine: 'indexeddb-dexie' | 'native-sqlite-ready';
}

export function getPlatformCapabilities(): PlatformCapabilities {
  const platform = Capacitor.getPlatform() as 'ios' | 'android' | 'web';
  const isNativeCapacitor = Capacitor.isNativePlatform();
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIPadDevice =
    /iPad/i.test(ua) ||
    (typeof navigator !== 'undefined' &&
      navigator.platform === 'MacIntel' &&
      typeof navigator.maxTouchPoints === 'number' &&
      navigator.maxTouchPoints > 1);

  return {
    platform,
    isNativeCapacitor,
    isIPadDevice,
    // Native HDMI & AirPlay external-screen windows require the Swift/UIKit plugin compiled in Xcode (Phase 2).
    supportsNativeHdmi: isNativeCapacitor && platform === 'ios',
    supportsNativeAirPlay: isNativeCapacitor && platform === 'ios',
    supportsNativeFilePicker: isNativeCapacitor && platform === 'ios',
    offlineStorageEngine: isNativeCapacitor ? 'native-sqlite-ready' : 'indexeddb-dexie',
  };
}
