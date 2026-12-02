import type { MediaAsset } from '@/types';
import { nativeFileBridge } from '@/native/nativeFileBridge';
import { uploadMediaToLanRelay } from '@/sync/socketClient';

const objectUrlCache = new Map<string, string>();

const SUPPORTED_IMAGE_PREFIX = 'image/';
const SUPPORTED_VIDEO_PREFIX = 'video/';

export function getOrCreateAssetObjectUrl(asset: MediaAsset): string | undefined {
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
    const isImage = file.type.startsWith(SUPPORTED_IMAGE_PREFIX);
    const isVideo = file.type.startsWith(SUPPORTED_VIDEO_PREFIX);

    if (!isImage && !isVideo) {
      errors.push(`Unsupported file type "${file.name}" (${file.type || 'unknown'}).`);
      continue;
    }

    const id = `media-user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const cleanName = file.name.replace(/\.[^/.]+$/, '') || file.name;

    // Upload to local LAN relay if sync server is reachable so /output on other devices can render it
    const lanUrl = await uploadMediaToLanRelay(id, file, file.type);

    const asset: MediaAsset = {
      id,
      name: cleanName,
      kind: isVideo ? 'video' : 'image',
      category: isVideo ? 'video' : 'image',
      mimeType: file.type,
      blob: file,
      lanUrl,
      sizeBytes: file.size,
      isBuiltin: false,
      createdAt: Date.now(),
    };

    getOrCreateAssetObjectUrl(asset);
    imported.push(asset);
  }

  return { imported, errors };
}
