import { getPlatformCapabilities } from './capabilities';

export interface ImportedFileResult {
  file: File;
  source: 'web-file-input' | 'native-ios-picker';
}

export const ACCEPTED_MEDIA_MIME_TYPES =
  'image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/quicktime,video/webm';

export const MAX_IMPORT_FILE_BYTES = 100 * 1024 * 1024; // 100 MB app-local limit

/**
 * Platform file import adapter.
 * Uses the native iPadOS Files & Photos picker sheet automatically triggered by
 * `<input type="file">` inside WKWebView on iPadOS 16+, with strict type and size validation.
 */
export const nativeFileBridge = {
  getMode(): 'web-file-input' | 'native-ios-picker' {
    return getPlatformCapabilities().supportsNativeFilePicker
      ? 'native-ios-picker'
      : 'web-file-input';
  },

  validateFile(file: File): { ok: true; kind: 'image' | 'video' } | { ok: false; error: string } {
    if (file.size === 0) {
      return { ok: false, error: `"${file.name}" is empty and cannot be imported.` };
    }
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      return {
        ok: false,
        error: `"${file.name}" exceeds the 100 MB per-asset local storage limit.`,
      };
    }

    const mime = file.type.toLowerCase();
    const ext = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase() ?? '';

    const isImage =
      mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext);
    const isVideo =
      mime.startsWith('video/') || ['mp4', 'mov', 'm4v', 'webm'].includes(ext);

    if (!isImage && !isVideo) {
      return {
        ok: false,
        error: `Unsupported file type "${file.name}". Import PNG, JPG, WebP, SVG, MP4, MOV, or WebM files.`,
      };
    }

    return { ok: true, kind: isVideo ? 'video' : 'image' };
  },

  normalizeFiles(fileList: FileList | File[]): ImportedFileResult[] {
    const source = this.getMode();
    return Array.from(fileList).map((file) => ({ file, source }));
  },
};
