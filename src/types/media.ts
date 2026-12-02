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
  sizeBytes?: number;
  isBuiltin: boolean;
  createdAt: number;
}

/**
 * Serializable background reference safe for Socket.IO and BroadcastChannel transport.
 * Binary Blob payloads stay in local IndexedDB or are served through the LAN media relay.
 */
export interface MediaBackgroundRef {
  assetId: string;
  name: string;
  kind: MediaKind;
  color?: string;
  builtinKey?: string;
  lanUrl?: string;
  mimeType?: string;
}
