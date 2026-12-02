export interface StoredLanMedia {
  id: string;
  mimeType: string;
  buffer: Buffer;
  storedAt: number;
}

const MAX_SINGLE_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_TOTAL_BYTES = 150 * 1024 * 1024; // 150 MB

/**
 * Local-LAN ephemeral media relay allowing imported images and videos on the controller
 * to be rendered seamlessly on remote /output audience screens over Wi-Fi.
 */
export class LanMediaStore {
  private items = new Map<string, StoredLanMedia>();
  private totalBytes = 0;

  public put(id: string, mimeType: string, buffer: Buffer): { ok: true } | { ok: false; error: string } {
    if (!id || !/^[a-zA-Z0-9._-]+$/.test(id)) {
      return { ok: false, error: 'Invalid media asset identifier.' };
    }
    if (buffer.byteLength === 0) {
      return { ok: false, error: 'Empty media upload.' };
    }
    if (buffer.byteLength > MAX_SINGLE_FILE_BYTES) {
      return { ok: false, error: 'Media asset exceeds 50 MB local LAN relay limit.' };
    }

    const existing = this.items.get(id);
    if (existing) {
      this.totalBytes -= existing.buffer.byteLength;
      this.items.delete(id);
    }

    // Evict oldest items if exceeding total budget
    while (this.totalBytes + buffer.byteLength > MAX_TOTAL_BYTES && this.items.size > 0) {
      const oldestKey = this.items.keys().next().value;
      if (!oldestKey) break;
      const oldest = this.items.get(oldestKey);
      if (oldest) {
        this.totalBytes -= oldest.buffer.byteLength;
      }
      this.items.delete(oldestKey);
    }

    this.items.set(id, {
      id,
      mimeType: mimeType || 'application/octet-stream',
      buffer,
      storedAt: Date.now(),
    });
    this.totalBytes += buffer.byteLength;
    return { ok: true };
  }

  public get(id: string): StoredLanMedia | undefined {
    return this.items.get(id);
  }

  public delete(id: string): void {
    const existing = this.items.get(id);
    if (existing) {
      this.totalBytes -= existing.buffer.byteLength;
      this.items.delete(id);
    }
  }
}
