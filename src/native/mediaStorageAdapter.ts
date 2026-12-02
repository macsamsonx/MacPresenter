import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import type { MediaAsset, MediaBackgroundRef } from '@/types';
import { getPlatformCapabilities } from './capabilities';

export const NATIVE_MEDIA_DIR = 'worshipflow-media';
export const EXTERNAL_MEDIA_URL_PREFIX = '/__wf_media__/';

export interface PersistedNativeMediaResult {
  nativeFilePath: string;
  nativeExternalPath: string;
  controllerUri: string;
}

const nativeUriCache = new Map<string, string>();

function extensionForMime(mimeType: string, fallbackName: string): string {
  const fromName = /\.([a-zA-Z0-9]{2,5})$/.exec(fallbackName)?.[1]?.toLowerCase();
  if (fromName) return fromName;
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/svg+xml': 'svg',
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
    'video/webm': 'webm',
  };
  return map[mimeType] ?? 'bin';
}

async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read media file bytes.'));
      reader.onload = () => {
        const result = String(reader.result ?? '');
        const commaIndex = result.indexOf(',');
        resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
      };
      reader.readAsDataURL(blob);
    });
  }
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Durable app-local media storage adapter.
 * - On Native iPadOS: writes media files to `Directory.Data/worshipflow-media/` via @capacitor/filesystem
 *   so large worship images and videos survive IndexedDB eviction and load natively in the external HDMI WKWebView.
 * - On Web / Windows Dev: keeps Dexie Blob storage intact cleanly.
 */
export const mediaStorageAdapter = {
  isNativeFilesystemActive(): boolean {
    return getPlatformCapabilities().supportsNativeFilesystem;
  },

  async saveMediaFile(
    assetId: string,
    file: Blob,
    fileName: string,
    mimeType: string,
  ): Promise<PersistedNativeMediaResult | null> {
    if (!this.isNativeFilesystemActive()) {
      return null;
    }

    const ext = extensionForMime(mimeType, fileName);
    const safeFileName = `${assetId}.${ext}`;
    const relativePath = `${NATIVE_MEDIA_DIR}/${safeFileName}`;

    const base64Data = await blobToBase64(file);
    await Filesystem.writeFile({
      path: relativePath,
      data: base64Data,
      directory: Directory.Data,
      recursive: true,
    });

    const uriRes = await Filesystem.getUri({
      path: relativePath,
      directory: Directory.Data,
    });

    const controllerUri = Capacitor.convertFileSrc(uriRes.uri);
    nativeUriCache.set(assetId, controllerUri);

    return {
      nativeFilePath: relativePath,
      nativeExternalPath: `${EXTERNAL_MEDIA_URL_PREFIX}${encodeURIComponent(safeFileName)}`,
      controllerUri,
    };
  },

  async resolveControllerUri(asset: MediaAsset): Promise<string | undefined> {
    if (!this.isNativeFilesystemActive() || !asset.nativeFilePath) {
      return undefined;
    }
    const cached = nativeUriCache.get(asset.id);
    if (cached) return cached;

    try {
      await Filesystem.stat({
        path: asset.nativeFilePath,
        directory: Directory.Data,
      });
      const uriRes = await Filesystem.getUri({
        path: asset.nativeFilePath,
        directory: Directory.Data,
      });
      const converted = Capacitor.convertFileSrc(uriRes.uri);
      nativeUriCache.set(asset.id, converted);
      return converted;
    } catch {
      return undefined;
    }
  },

  getCachedControllerUri(assetId: string): string | undefined {
    return nativeUriCache.get(assetId);
  },

  async verifyMediaExists(asset: MediaAsset): Promise<boolean> {
    if (asset.isBuiltin) return true;
    if (this.isNativeFilesystemActive() && asset.nativeFilePath) {
      try {
        await Filesystem.stat({
          path: asset.nativeFilePath,
          directory: Directory.Data,
        });
        await this.resolveControllerUri(asset);
        return true;
      } catch {
        // Fallback to Dexie Blob if present
        return Boolean(asset.blob && asset.blob.size > 0);
      }
    }
    return Boolean((asset.blob && asset.blob.size > 0) || asset.lanUrl);
  },

  async deleteMediaFile(asset: MediaAsset): Promise<void> {
    nativeUriCache.delete(asset.id);
    if (!this.isNativeFilesystemActive() || !asset.nativeFilePath) {
      return;
    }
    try {
      await Filesystem.deleteFile({
        path: asset.nativeFilePath,
        directory: Directory.Data,
      });
    } catch {
      // Ignore already-deleted files
    }
  },

  /**
   * Resolves a media reference inside the external-display WKWebView (`worshipflow://localhost/output`).
   */
  resolveExternalDisplayUrl(ref: MediaBackgroundRef): string | undefined {
    if (ref.nativeExternalPath && getPlatformCapabilities().isNativeCapacitor) {
      return ref.nativeExternalPath;
    }
    return ref.lanUrl;
  },
};
