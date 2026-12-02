import { Network } from '@capacitor/network';
import { getPlatformCapabilities } from './capabilities';

export interface NetworkStatusSnapshot {
  connected: boolean;
  connectionType: 'wifi' | 'cellular' | 'none' | 'unknown';
}

export type NetworkStatusListener = (status: NetworkStatusSnapshot) => void;

function normalizeConnectionType(raw: string | undefined): NetworkStatusSnapshot['connectionType'] {
  if (raw === 'wifi' || raw === 'cellular' || raw === 'none') return raw;
  return 'unknown';
}

/**
 * Platform network connectivity adapter.
 * Keeps offline presentation uninterrupted while accurately reporting Wi-Fi loss/recovery
 * to wireless sync adapters and the operator UI.
 */
export const networkAdapter = {
  async getStatus(): Promise<NetworkStatusSnapshot> {
    if (getPlatformCapabilities().isNativeCapacitor) {
      try {
        const status = await Network.getStatus();
        return {
          connected: status.connected,
          connectionType: normalizeConnectionType(status.connectionType),
        };
      } catch {
        // Fallback safely
      }
    }
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    return {
      connected: online,
      connectionType: online ? 'unknown' : 'none',
    };
  },

  async subscribe(listener: NetworkStatusListener): Promise<() => void> {
    if (getPlatformCapabilities().isNativeCapacitor) {
      try {
        const handle = await Network.addListener('networkStatusChange', (status) => {
          listener({
            connected: status.connected,
            connectionType: normalizeConnectionType(status.connectionType),
          });
        });
        return () => {
          void handle.remove();
        };
      } catch {
        // Fall through to web listeners
      }
    }

    if (typeof window === 'undefined') return () => {};

    const onOnline = () => listener({ connected: true, connectionType: 'unknown' });
    const onOffline = () => listener({ connected: false, connectionType: 'none' });
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  },
};
