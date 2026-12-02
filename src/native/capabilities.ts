import { Capacitor } from '@capacitor/core';

export const MIN_SUPPORTED_IPADOS_VERSION = '16.0';

export interface PlatformCapabilities {
  platform: 'ios' | 'android' | 'web';
  runtimeLabel: string;
  isNativeCapacitor: boolean;
  isIPadDevice: boolean;
  isWindowsDevBrowser: boolean;
  minSupportedIPadOS: string;
  supportsNativeHdmi: boolean;
  supportsNativeAirPlay: boolean;
  supportsNativeFilesystem: boolean;
  supportsNativeWakeLock: boolean;
  supportsWebWakeLock: boolean;
  supportsNativeFilePicker: boolean;
  /**
   * True inside standalone Capacitor iPadOS builds so the app never assumes
   * localhost:5173 or a co-located Vite proxy exists for wireless sync.
   */
  requiresExplicitSyncServer: boolean;
  offlineStorageEngine: 'indexeddb-dexie' | 'dexie-plus-native-filesystem';
}

export function getPlatformCapabilities(): PlatformCapabilities {
  const rawPlatform = Capacitor.getPlatform();
  const platform: 'ios' | 'android' | 'web' =
    rawPlatform === 'ios' || rawPlatform === 'android' ? rawPlatform : 'web';
  const isNativeCapacitor = Capacitor.isNativePlatform();

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const navPlatform = typeof navigator !== 'undefined' ? navigator.platform : '';
  const maxTouchPoints =
    typeof navigator !== 'undefined' && typeof navigator.maxTouchPoints === 'number'
      ? navigator.maxTouchPoints
      : 0;

  const isIPadDevice =
    (isNativeCapacitor && platform === 'ios') ||
    /iPad/i.test(ua) ||
    (navPlatform === 'MacIntel' && maxTouchPoints > 1);

  const isWindowsDevBrowser = !isNativeCapacitor && /Windows/i.test(ua);
  const supportsWebWakeLock =
    typeof navigator !== 'undefined' && 'wakeLock' in navigator && Boolean(navigator.wakeLock);

  const isNativeIos = isNativeCapacitor && platform === 'ios';

  return {
    platform,
    runtimeLabel: isNativeIos
      ? 'Native iPadOS App (Capacitor)'
      : isIPadDevice
        ? 'iPadOS Web Browser (Safari)'
        : isWindowsDevBrowser
          ? 'Windows Desktop Browser'
          : 'Web Browser Runtime',
    isNativeCapacitor,
    isIPadDevice,
    isWindowsDevBrowser,
    minSupportedIPadOS: MIN_SUPPORTED_IPADOS_VERSION,
    supportsNativeHdmi: isNativeIos,
    supportsNativeAirPlay: isNativeIos,
    supportsNativeFilesystem: isNativeIos,
    supportsNativeWakeLock: isNativeIos,
    supportsWebWakeLock,
    supportsNativeFilePicker: isNativeIos,
    requiresExplicitSyncServer: isNativeCapacitor,
    offlineStorageEngine: isNativeIos ? 'dexie-plus-native-filesystem' : 'indexeddb-dexie',
  };
}
