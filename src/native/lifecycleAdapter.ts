import { App as CapacitorApp } from '@capacitor/app';
import { getPlatformCapabilities } from './capabilities';

export interface LifecycleCallbacks {
  onBackground?: () => void;
  onForeground?: () => void;
}

/**
 * Platform application lifecycle adapter.
 * Saves live recovery state on backgrounding and refreshes external displays / wake locks on foregrounding.
 */
export const lifecycleAdapter = {
  async subscribe(callbacks: LifecycleCallbacks): Promise<() => void> {
    const cleanups: Array<() => void> = [];

    if (getPlatformCapabilities().isNativeCapacitor) {
      try {
        const handle = await CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            callbacks.onForeground?.();
          } else {
            callbacks.onBackground?.();
          }
        });
        cleanups.push(() => {
          void handle.remove();
        });
      } catch {
        // Fall through to web lifecycle events
      }
    }

    if (typeof document !== 'undefined') {
      const handleVisibility = () => {
        if (document.visibilityState === 'hidden') {
          callbacks.onBackground?.();
        } else {
          callbacks.onForeground?.();
        }
      };
      const handlePageHide = () => {
        callbacks.onBackground?.();
      };
      document.addEventListener('visibilitychange', handleVisibility);
      window.addEventListener('pagehide', handlePageHide);
      cleanups.push(() => {
        document.removeEventListener('visibilitychange', handleVisibility);
        window.removeEventListener('pagehide', handlePageHide);
      });
    }

    return () => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    };
  },
};
