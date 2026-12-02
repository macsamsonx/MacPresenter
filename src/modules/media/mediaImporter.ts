import type { MediaAsset } from '@/types';
import { mediaStorageAdapter } from '@/native/mediaStorageAdapter';
import { nativeFileBridge } from '@/native/nativeFileBridge';
import { uploadMediaToLanRelay } from '@/sync/socketClient';

const objectUrlCache = new Map<string, string>();

export function getOrCreateAssetObjectUrl(asset: MediaAsset): string | undefined {
  // Prefer durable native filesystem URI when running inside iPadOS Capacitor shell
  const nativeUri = mediaStorageAdapter.getCachedControllerUri(asset.id);
  if (nativeUri) return nativeUri;

  if (!asset.blob) return asset.lanUrl;
  const cached = objectUrlCache.get(asset.id);
  if (cached) return cached;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return asset.lanUrl;
  }
  const url = URL.createObjectURL(asset.blob);
  objectUrlCache.set(asset.id, url);
  return url;
}

export function revokeAssetObjectUrl(assetId: string): void {
  const existing = objectUrlCache.get(assetId);
  if (existing && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(existing);
  }
  objectUrlCache.delete(assetId);
}

export function clearAllAssetObjectUrls(): void {
  for (const id of Array.from(objectUrlCache.keys())) {
    revokeAssetObjectUrl(id);
  }
}

export async function processImportedMediaFiles(
  fileList: FileList | File[],
): Promise<{ imported: MediaAsset[]; errors: string[] }> {
  const normalized = nativeFileBridge.normalizeFiles(fileList);
  const imported: MediaAsset[] = [];
  const errors: string[] = [];

  for (const { file } of normalized) {
    const validation = nativeFileBridge.validateFile(file);
    if (!validation.ok) {
      errors.push(validation.error);
      continue;
    }

    const id = `media-user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const cleanName = file.name.replace(/\.[^/.]+$/, '') || file.name;
    const mimeType =
      file.type || (validation.kind === 'video' ? 'video/mp4' : 'image/png');

    let nativeFilePath: string | undefined;
    let nativeExternalPath: string | undefined;

    // On Native iPadOS, write durably to app-local Directory.Data before adding to Dexie
    if (mediaStorageAdapter.isNativeFilesystemActive()) {
      try {
        const persisted = await mediaStorageAdapter.saveMediaFile(id, file, file.name, mimeType);
        if (persisted) {
          nativeFilePath = persisted.nativeFilePath;
          nativeExternalPath = persisted.nativeExternalPath;
        }
      } catch (err) {
        errors.push(
          `Failed to save "${file.name}" to app-local storage: ${
            err instanceof Error ? err.message : 'write error'
          }`,
        );
        continue;
      }
    }

    // Upload to local LAN relay only when a sync server is active (skipped cleanly in standalone offline iPad mode)
    const lanUrl = await uploadMediaToLanRelay(id, file, mimeType);

    const asset: MediaAsset = {
      id,
      name: cleanName,
      kind: validation.kind,
      category: validation.kind,
      mimeType,
      // On native iPadOS, the durable file lives in Directory.Data so IndexedDB stays fast and compact;
      // on web, keep the full Blob in Dexie IndexedDB for offline browser persistence.
      blob: mediaStorageAdapter.isNativeFilesystemActive() ? undefined : file,
      lanUrl,
      nativeFilePath,
      nativeExternalPath,
      sizeBytes: file.size,
      isBuiltin: false,
      missing: false,
      createdAt: Date.now(),
    };

    getOrCreateAssetObjectUrl(asset);
    imported.push(asset);
  }

  return { imported, errors };
}
