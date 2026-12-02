import { getPlatformCapabilities } from './capabilities';

export interface ImportedFileResult {
  file: File;
  source: 'web-file-input' | 'native-ios-picker';
}

/**
 * Platform file import abstraction.
 * Phase 1 uses the standard browser File API (which also integrates with iPadOS Files & Photos in Safari).
 * Phase 2 Capacitor builds can plug into UIDocumentPickerViewController via this same contract.
 */
export const nativeFileBridge = {
  getMode(): 'web-file-input' | 'native-ios-picker' {
    return getPlatformCapabilities().supportsNativeFilePicker
      ? 'native-ios-picker'
      : 'web-file-input';
  },

  normalizeFiles(fileList: FileList | File[]): ImportedFileResult[] {
    const source = this.getMode();
    return Array.from(fileList).map((file) => ({ file, source }));
  },
};
