import type { PairingSuccessResponse, ServerInfoResponse } from '@/types';

const TOKEN_STORAGE_KEY = 'worshipflow_controller_token_v1';
const DEVICE_NAME_STORAGE_KEY = 'worshipflow_device_name_v1';
const AUDIENCE_PIN_STORAGE_KEY = 'worshipflow_audience_pin_v1';

export function getStoredControllerToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredControllerToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function getStoredDeviceName(): string {
  try {
    const saved = localStorage.getItem(DEVICE_NAME_STORAGE_KEY);
    if (saved) return saved;
  } catch {
    // ignore
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPad/i.test(ua)) return 'iPad Controller';
  if (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1) {
    return 'iPad Controller';
  }
  if (/Windows/i.test(ua)) return 'Windows Console';
  return 'WorshipFlow Console';
}

export function setStoredDeviceName(name: string): void {
  try {
    localStorage.setItem(DEVICE_NAME_STORAGE_KEY, name);
  } catch {
    // ignore
  }
}

export function getStoredAudiencePin(): string {
  try {
    return localStorage.getItem(AUDIENCE_PIN_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setStoredAudiencePin(pin: string): void {
  try {
    if (pin) {
      localStorage.setItem(AUDIENCE_PIN_STORAGE_KEY, pin);
    } else {
      localStorage.removeItem(AUDIENCE_PIN_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function isBrowserLocalhost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

export function getSyncServerOrigin(): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:3001';
  // Vite dev/preview server proxies /api and /socket.io directly to the local Node.js sync server.
  return window.location.origin;
}

function authHeaders(token?: string | null): Record<string, string> {
  const active = token ?? getStoredControllerToken();
  return active ? { 'x-worshipflow-token': active } : {};
}

export async function fetchServerInfo(token?: string | null): Promise<ServerInfoResponse> {
  const res = await fetch(`${getSyncServerOrigin()}/api/server-info`, {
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
  const res = await fetch(`${getSyncServerOrigin()}/api/pair/local-host`, {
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
  const res = await fetch(`${getSyncServerOrigin()}/api/pair`, {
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

export async function regeneratePairingPin(): Promise<string> {
  const res = await fetch(`${getSyncServerOrigin()}/api/pairing/regenerate-pin`, {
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
  const res = await fetch(`${getSyncServerOrigin()}/api/pairing/revoke`, {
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
}> {
  const res = await fetch(`${getSyncServerOrigin()}/api/pairing/audience-pin`, {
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
  try {
    const res = await fetch(
      `${getSyncServerOrigin()}/api/media/${encodeURIComponent(assetId)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': mimeType || blob.type || 'application/octet-stream',
          ...authHeaders(),
        },
        body: blob,
      },
    );
    if (!res.ok) return undefined;
    const data = (await res.json()) as { lanUrl?: string };
    return data.lanUrl;
  } catch {
    // Offline mode: local IndexedDB Blob still works without LAN sync server
    return undefined;
  }
}
