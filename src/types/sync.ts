import type { OutputState } from './output';

export type DeviceRole = 'controller' | 'audience';

export interface PairedDeviceInfo {
  id: string;
  name: string;
  role: DeviceRole;
  isLocalHost: boolean;
  pairedAt: number;
  lastSeenAt: number;
  connected: boolean;
}

export interface ServerInfoResponse {
  serverVersion: string;
  lanIp: string;
  clientPort: number;
  syncPort: number;
  controllerUrl: string;
  audienceUrl: string;
  pairingRequired: boolean;
  pairingPin?: string;
  audiencePinEnabled: boolean;
  audiencePin?: string;
  connectedAudiences: number;
  connectedControllers: number;
}

export interface SyncPresencePayload {
  connectedAudiences: number;
  connectedControllers: number;
  pairedDevices: PairedDeviceInfo[];
}

export interface PairingSuccessResponse {
  deviceId: string;
  deviceToken: string;
  deviceName: string;
  role: DeviceRole;
  isLocalHost: boolean;
}

export interface SyncAuthErrorPayload {
  code: 'AUTH_REQUIRED' | 'INVALID_TOKEN' | 'FORBIDDEN_ROLE' | 'AUDIENCE_PIN_REQUIRED';
  message: string;
}

export interface ClientToServerEvents {
  'output:push': (state: OutputState, ack?: (res: { ok: boolean; error?: string }) => void) => void;
  'output:request-state': () => void;
  'presence:request': () => void;
}

export interface ServerToClientEvents {
  'output:state': (state: OutputState) => void;
  'sync:presence': (presence: SyncPresencePayload) => void;
  'auth:error': (error: SyncAuthErrorPayload) => void;
}
