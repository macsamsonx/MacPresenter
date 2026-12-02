import type { OutputState } from '@/types';

const RECOVERY_SNAPSHOT_KEY = 'worshipflow_recovery_snapshot_v2';
const RECOVERY_MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12 hours

/**
 * Platform-safe local key-value storage adapter used for lightweight preferences,
 * pairing tokens, and unexpected-restart recovery snapshots.
 */
export const storageAdapter = {
  getItem(key: string): string | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },

  setItem(key: string, value: string): boolean {
    try {
      if (typeof localStorage === 'undefined') return false;
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  },

  removeItem(key: string): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.removeItem(key);
    } catch {
      // ignore restricted storage contexts
    }
  },

  saveRecoverySnapshot(state: OutputState): boolean {
    try {
      const payload = JSON.stringify({
        savedAt: Date.now(),
        state,
      });
      return this.setItem(RECOVERY_SNAPSHOT_KEY, payload);
    } catch {
      return false;
    }
  },

  loadRecoverySnapshot(): OutputState | null {
    const raw = this.getItem(RECOVERY_SNAPSHOT_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as { savedAt?: number; state?: OutputState };
      if (!parsed.savedAt || !parsed.state) return null;
      if (Date.now() - parsed.savedAt > RECOVERY_MAX_AGE_MS) {
        this.removeItem(RECOVERY_SNAPSHOT_KEY);
        return null;
      }
      return parsed.state;
    } catch {
      this.removeItem(RECOVERY_SNAPSHOT_KEY);
      return null;
    }
  },

  clearRecoverySnapshot(): void {
    this.removeItem(RECOVERY_SNAPSHOT_KEY);
  },
};
