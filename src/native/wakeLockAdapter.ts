import { registerPlugin } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { getPlatformCapabilities } from './capabilities';

interface ScreenWakePluginContract {
  setKeepAwake(options: { enabled: boolean }): Promise<{ enabled: boolean }>;
  isKeepAwake(): Promise<{ enabled: boolean }>;
}

const NativeScreenWake = registerPlugin<ScreenWakePluginContract>('ScreenWake');

export type WakeLockStatus = 'active' | 'inactive' | 'unsupported';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

let webSentinel: WakeLockSentinelLike | null = null;
let desiredKeepAwake = false;

/**
 * Platform screen wake-lock & status-bar adapter.
 * - On Native iPadOS: calls `ScreenWakePlugin.swift` (`UIApplication.shared.isIdleTimerDisabled`)
 *   and configures dark status-bar appearance so the console never dims or locks mid-service.
 * - On Web: uses the standard Screen Wake Lock API when available.
 */
export const wakeLockAdapter = {
  async configureNativeChrome(): Promise<void> {
    if (!getPlatformCapabilities().isNativeCapacitor) return;
    try {
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.setBackgroundColor({ color: '#101216' });
    } catch {
      // Ignore on unsupported simulators or older runtimes
    }
  },

  async setKeepAwake(enabled: boolean): Promise<WakeLockStatus> {
    desiredKeepAwake = enabled;
    const caps = getPlatformCapabilities();

    if (caps.supportsNativeWakeLock) {
      try {
        const res = await NativeScreenWake.setKeepAwake({ enabled });
        return res.enabled ? 'active' : 'inactive';
      } catch {
        return 'unsupported';
      }
    }

    if (caps.supportsWebWakeLock && typeof navigator !== 'undefined' && navigator.wakeLock) {
      try {
        if (enabled) {
          if (!webSentinel || webSentinel.released) {
            webSentinel = (await navigator.wakeLock.request(
              'screen',
            )) as unknown as WakeLockSentinelLike;
          }
          return 'active';
        }
        if (webSentinel && !webSentinel.released) {
          await webSentinel.release();
        }
        webSentinel = null;
        return 'inactive';
      } catch {
        return 'inactive';
      }
    }

    return 'unsupported';
  },

  async reacquireIfNeeded(): Promise<WakeLockStatus> {
    if (!desiredKeepAwake) return 'inactive';
    return this.setKeepAwake(true);
  },
};
