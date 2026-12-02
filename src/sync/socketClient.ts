import type { PairingSuccessResponse, ServerInfoResponse } from '@/types';
import { getPlatformCapabilities } from '@/native/capabilities';
import { storageAdapter } from '@/native/storageAdapter';

const TOKEN_STORAGE_KEY = 'worshipflow_controller_token_v1';
const DEVICE_NAME_STORAGE_KEY = 'worshipflow_device_name_v1';
const AUDIENCE_PIN_STORAGE_KEY = 'worshipflow_audience_pin_v1';
const CUSTOM_SYNC_URL_STORAGE_KEY = 'worshipflow_custom_sync_url_v2';

export function getStoredControllerToken(): string | null {
  return storageAdapter.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredControllerToken(token: string | null): void {
  if (token) {
    storageAdapter.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    storageAdapter.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function getStoredDeviceName(): string {
  const saved = storageAdapter.getItem(DEVICE_NAME_STORAGE_KEY);
  if (saved) return saved;
  const caps = getPlatformCapabilities();
  if (caps.isNativeCapacitor && caps.platform === 'ios') return 'WorshipFlow iPad (Native)';
  if (caps.isIPadDevice) return 'iPad Controller';
  if (caps.isWindowsDevBrowser) return 'Windows Console';
  return 'WorshipFlow Console';
}

export function setStoredDeviceName(name: string): void {
  storageAdapter.setItem(DEVICE_NAME_STORAGE_KEY, name);
}

export function getStoredAudiencePin(): string {
  return storageAdapter.getItem(AUDIENCE_PIN_STORAGE_KEY) ?? '';
}

export function setStoredAudiencePin(pin: string): void {
  if (pin) {
    storageAdapter.setItem(AUDIENCE_PIN_STORAGE_KEY, pin);
  } else {
    storageAdapter.removeItem(AUDIENCE_PIN_STORAGE_KEY);
  }
}

export function getCustomSyncServerUrl(): string | null {
  const raw = storageAdapter.getItem(CUSTOM_SYNC_URL_STORAGE_KEY)?.trim();
  return raw ? raw.replace(/\/+$/, '') : null;
}

export function setCustomSyncServerUrl(url: string | null): void {
  const cleaned = url?.trim().replace(/\/+$/, '') ?? '';
  if (cleaned) {
    storageAdapter.setItem(CUSTOM_SYNC_URL_STORAGE_KEY, cleaned);
  } else {
    storageAdapter.removeItem(CUSTOM_SYNC_URL_STORAGE_KEY);
  }
}

export function isBrowserLocalhost(): boolean {
  if (getPlatformCapabilities().isNativeCapacitor) return false;
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

/**
 * Resolves the optional local wireless sync server origin.
 * - On Native iPadOS: returns `null` unless the operator explicitly enters a companion LAN server URL.
 *   Never relies on localhost:5173 or a dev server in production iPad builds.
 * - On Web / Windows Dev: uses custom URL if set, otherwise `window.location.origin` (Vite proxy).
 */
export function getSyncServerOrigin(): string | null {
  const custom = getCustomSyncServerUrl();
  if (custom) return custom;

  if (getPlatformCapabilities().requiresExplicitSyncServer) {
    return null;
  }

  if (typeof window === 'undefined') return null;
  const protocol = window.location.protocol;
  if (protocol !== 'http:' && protocol !== 'https:') {
    return null;
  }
  return window.location.origin;
}

function authHeaders(token?: string | null): Record<string, string> {
  const active = token ?? getStoredControllerToken();
  return active ? { 'x-worshipflow-token': active } : {};
}

export async function fetchServerInfo(token?: string | null): Promise<ServerInfoResponse | null> {
  const origin = getSyncServerOrigin();
  if (!origin) return null;
  const res = await fetch(`${origin}/api/server-info`, {
    headers: {
      ...authHeaders(token),
    },
  });
  if (!res.ok) {
    throw new Error(`Sync server unavailable (${res.status})`);
  }
  return (await res.json()) as ServerInfoResponse;
}

export async function bootstrapLocalHostController(
  deviceName = getStoredDeviceName(),
): Promise<PairingSuccessResponse> {
  const origin = getSyncServerOrigin();
  if (!origin) {
    throw new Error('No local wireless sync server configured.');
  }
  const res = await fetch(`${origin}/api/pair/local-host`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deviceName }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? 'Local host auto-pairing denied');
  }
  const data = (await res.json()) as PairingSuccessResponse;
  setStoredControllerToken(data.deviceToken);
  setStoredDeviceName(data.deviceName);
  return data;
}

export async function pairControllerWithPin(
  pin: string,
  deviceName = getStoredDeviceName(),
): Promise<PairingSuccessResponse> {
  const origin = getSyncServerOrigin();
  if (!origin) {
    throw new Error('Configure a companion LAN sync server URL before pairing.');
  }
  const res = await fetch(`${origin}/api/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin, deviceName, role: 'controller' }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? 'Invalid pairing PIN');
  }
  const data = (await res.json()) as PairingSuccessResponse;
  setStoredControllerToken(data.deviceToken);
  setStoredDeviceName(data.deviceName);
  return data;
}

export async function regeneratePairingPin(): Promise<string | null> {
  const origin = getSyncServerOrigin();
  if (!origin) return null;
  const res = await fetch(`${origin}/api/pairing/regenerate-pin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
  });
  if (!res.ok) {
    throw new Error('Could not regenerate pairing PIN');
  }
  const data = (await res.json()) as { pairingPin: string };
  return data.pairingPin;
}

export async function revokePairedDevice(deviceId: string): Promise<void> {
  const origin = getSyncServerOrigin();
  if (!origin) return;
  const res = await fetch(`${origin}/api/pairing/revoke`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify({ deviceId }),
  });
  if (!res.ok) {
    throw new Error('Could not revoke paired device');
  }
}

export async function toggleAudiencePinLock(enabled: boolean): Promise<{
  audiencePinEnabled: boolean;
  audiencePin: string;
} | null> {
  const origin = getSyncServerOrigin();
  if (!origin) return null;
  const res = await fetch(`${origin}/api/pairing/audience-pin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
    },
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) {
    throw new Error('Could not update audience display lock');
  }
  return (await res.json()) as { audiencePinEnabled: boolean; audiencePin: string };
}

export async function uploadMediaToLanRelay(
  assetId: string,
  blob: Blob,
  mimeType: string,
): Promise<string | undefined> {
  const origin = getSyncServerOrigin();
  if (!origin) return undefined;
  try {
    const res = await fetch(`${origin}/api/media/${encodeURIComponent(assetId)}`, {
      method: 'POST',
      headers: {
        'Content-Type': mimeType || blob.type || 'application/octet-stream',
        ...authHeaders(),
      },
      body: blob,
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { lanUrl?: string };
    return data.lanUrl;
  } catch {
    return undefined;
  }
}
