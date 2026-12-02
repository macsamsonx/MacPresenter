import type { MediaBackgroundRef } from './media';
import type { Slide } from './presentation';

export interface OutputLayers {
  textVisible: boolean;
  backgroundVisible: boolean;
  blackout: boolean;
  testPattern?: boolean;
  outputEnabled?: boolean;
}

export interface OutputState {
  revision: number;
  updatedAt: number;
  playlistId: string | null;
  playlistItemId: string | null;
  presentationId: string | null;
  presentationTitle: string | null;
  liveSlide: Slide | null;
  liveSlideIndex: number;
  totalSlides: number;
  nextSlide: Slide | null;
  background: MediaBackgroundRef | null;
  layers: OutputLayers;
}

export type OutputAdapterKind =
  | 'wireless-browser'
  | 'local-broadcast'
  | 'native-hdmi'
  | 'native-airplay'
  | 'stage-display';

export type OutputConnectionStatus =
  | 'connected'
  | 'connecting'
  | 'disconnected'
  | 'auth-required'
  | 'unavailable'
  | 'error';

export type ExternalDisplayTransport =
  | 'hdmi'
  | 'airplay-extended'
  | 'airplay-mirroring'
  | 'wireless-browser'
  | 'local-broadcast'
  | 'external'
  | 'unsupported';

export interface ConnectedDisplayDescriptor {
  screenId: string;
  name: string;
  width: number;
  height: number;
  scale?: number;
  refreshRate?: number;
  transport: ExternalDisplayTransport;
  /** True only for independent extended screens (HDMI / AirPlay Extended / Browser /output), NEVER mirroring */
  isIndependent: boolean;
  isMirrored: boolean;
  isActiveOutput: boolean;
  status: OutputConnectionStatus;
  detail?: string;
}

export interface OutputAdapterInfo {
  id: string;
  kind: OutputAdapterKind;
  name: string;
  description: string;
  status: OutputConnectionStatus;
  available: boolean;
  reservedPhase?: string;
  connectedClients?: number;
  detail?: string;
  displays?: ConnectedDisplayDescriptor[];
}

export interface OutputAdapter {
  readonly id: string;
  readonly kind: OutputAdapterKind;
  getInfo(): OutputAdapterInfo;
  connect(): Promise<void> | void;
  disconnect(): Promise<void> | void;
  publishState(state: OutputState): void;
  subscribeInfo(listener: (info: OutputAdapterInfo) => void): () => void;
}
