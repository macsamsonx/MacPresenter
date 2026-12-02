import crypto from 'node:crypto';
import fs from 'node:fs';
import type { DeviceRole, PairedDeviceInfo, PairingSuccessResponse } from '../src/types/sync';

export interface PairedDeviceRecord {
  id: string;
  name: string;
  role: DeviceRole;
  tokenHash: string;
  isLocalHost: boolean;
  pairedAt: number;
  lastSeenAt: number;
}

interface PersistedPairingFile {
  devices: PairedDeviceRecord[];
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isLoopbackAddress(address: string | undefined): boolean {
  if (!address) return false;
  const cleaned = address.replace(/^::ffff:/, '');
  return cleaned === '127.0.0.1' || cleaned === '::1' || cleaned === 'localhost';
}

export function isPrivateLanOrigin(origin: string | undefined): boolean {
  // Same-origin / non-browser requests omit Origin header
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local')) {
      return true;
    }
    // RFC1918 private LAN ranges only
    if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
    if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
    const match172 = /^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host);
    if (match172) {
      const secondOctet = Number(match172[1]);
      if (secondOctet >= 16 && secondOctet <= 31) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export class PairingManager {
  private pairingPin: string;
  private audiencePin: string;
  private audiencePinEnabled = false;
  private devices = new Map<string, PairedDeviceRecord>();
  private persistPath: string | null;

  constructor(persistPath: string | null = null) {
    this.persistPath = persistPath;
    this.pairingPin = this.generateSixDigitPin();
    this.audiencePin = this.generateFourDigitPin();
    this.loadFromDisk();
  }

  public getPairingPin(): string {
    return this.pairingPin;
  }

  public getAudiencePin(): string {
    return this.audiencePin;
  }

  public isAudiencePinEnabled(): boolean {
    return this.audiencePinEnabled;
  }

  public setAudiencePinEnabled(enabled: boolean): void {
    this.audiencePinEnabled = enabled;
  }

  public verifyAudiencePin(pin: string | undefined): boolean {
    if (!this.audiencePinEnabled) return true;
    if (!pin) return false;
    return safeCompareStrings(pin.trim(), this.audiencePin);
  }

  public regeneratePairingPin(): string {
    this.pairingPin = this.generateSixDigitPin();
    return this.pairingPin;
  }

  public bootstrapLocalHost(deviceName = 'Host Console (Local)'): PairingSuccessResponse {
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const record: PairedDeviceRecord = {
      id: `dev-local-${crypto.randomUUID().slice(0, 8)}`,
      name: deviceName.slice(0, 64),
      role: 'controller',
      tokenHash: hashToken(token),
      isLocalHost: true,
      pairedAt: now,
      lastSeenAt: now,
    };

    // Keep at most 3 local host tokens so repeated browser restarts don't bloat the list
    const existingLocals = Array.from(this.devices.values())
      .filter((d) => d.isLocalHost)
      .sort((a, b) => a.pairedAt - b.pairedAt);
    while (existingLocals.length >= 3) {
      const oldest = existingLocals.shift();
      if (oldest) this.devices.delete(oldest.id);
    }

    this.devices.set(record.id, record);
    this.saveToDisk();

    return {
      deviceId: record.id,
      deviceToken: token,
      deviceName: record.name,
      role: record.role,
      isLocalHost: true,
    };
  }

  public pairWithPin(
    pin: string,
    deviceName = 'iPad Controller',
    role: DeviceRole = 'controller',
  ): PairingSuccessResponse | null {
    const cleaned = pin.replace(/\s+/g, '');
    if (!safeCompareStrings(cleaned, this.pairingPin)) {
      return null;
    }

    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    const record: PairedDeviceRecord = {
      id: `dev-${crypto.randomUUID().slice(0, 8)}`,
      name: (deviceName.trim() || 'Remote Controller').slice(0, 64),
      role,
      tokenHash: hashToken(token),
      isLocalHost: false,
      pairedAt: now,
      lastSeenAt: now,
    };

    this.devices.set(record.id, record);
    this.saveToDisk();

    return {
      deviceId: record.id,
      deviceToken: token,
      deviceName: record.name,
      role: record.role,
      isLocalHost: false,
    };
  }

  public verifyControllerToken(token: string | undefined): PairedDeviceRecord | null {
    if (!token || token.length < 16) return null;
    const incomingHash = hashToken(token);
    for (const record of this.devices.values()) {
      if (record.role === 'controller' && safeCompareStrings(record.tokenHash, incomingHash)) {
        record.lastSeenAt = Date.now();
        return record;
      }
    }
    return null;
  }

  public revokeDevice(deviceId: string): boolean {
    const removed = this.devices.delete(deviceId);
    if (removed) {
      this.saveToDisk();
    }
    return removed;
  }

  public listDevices(connectedDeviceIds: Set<string>): PairedDeviceInfo[] {
    return Array.from(this.devices.values())
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
      .map((record) => ({
        id: record.id,
        name: record.name,
        role: record.role,
        isLocalHost: record.isLocalHost,
        pairedAt: record.pairedAt,
        lastSeenAt: record.lastSeenAt,
        connected: connectedDeviceIds.has(record.id),
      }));
  }

  private generateSixDigitPin(): string {
    return String(crypto.randomInt(100000, 999999));
  }

  private generateFourDigitPin(): string {
    return String(crypto.randomInt(1000, 9999));
  }

  private loadFromDisk(): void {
    if (!this.persistPath) return;
    try {
      if (!fs.existsSync(this.persistPath)) return;
      const raw = fs.readFileSync(this.persistPath, 'utf8');
      const parsed = JSON.parse(raw) as PersistedPairingFile;
      if (Array.isArray(parsed.devices)) {
        for (const dev of parsed.devices) {
          if (dev.id && dev.tokenHash) {
            this.devices.set(dev.id, dev);
          }
        }
      }
    } catch {
      // Ignore corrupt local cache and start fresh
    }
  }

  private saveToDisk(): void {
    if (!this.persistPath) return;
    try {
      const payload: PersistedPairingFile = {
        devices: Array.from(this.devices.values()),
      };
      fs.writeFileSync(this.persistPath, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // Non-fatal in read-only or ephemeral environments
    }
  }
}
