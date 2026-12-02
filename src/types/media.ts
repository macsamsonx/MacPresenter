export type MediaKind = 'solid' | 'image' | 'video' | 'motion';

export type MediaFilterCategory = 'all' | 'image' | 'video' | 'solid';

export interface MediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  category: 'solid' | 'image' | 'video';
  color?: string;
  builtinKey?: string;
  mimeType?: string;
  blob?: Blob;
  lanUrl?: string;
  /** Durable relative path in Capacitor Directory.Data (e.g., worshipflow-media/asset.jpg) */
  nativeFilePath?: string;
  /** External-display WKWebView scheme path (e.g., /__wf_media__/asset.jpg) */
  nativeExternalPath?: string;
  sizeBytes?: number;
  isBuiltin: boolean;
  missing?: boolean;
  createdAt: number;
}

/**
 * Serializable background reference safe for Socket.IO, BroadcastChannel,
 * and native Swift WKWebView JSON transport.
 */
export interface MediaBackgroundRef {
  assetId: string;
  name: string;
  kind: MediaKind;
  color?: string;
  builtinKey?: string;
  lanUrl?: string;
  nativeFilePath?: string;
  nativeExternalPath?: string;
  mimeType?: string;
}
