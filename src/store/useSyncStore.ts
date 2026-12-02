import { create } from 'zustand';
import type { OutputAdapterInfo, ServerInfoResponse, SyncPresencePayload } from '@/types';
import { presentationEngine } from '@/engine/PresentationEngine';
import {
  LocalBroadcastAdapter,
  NativeExternalAdapter,
  OutputManager,
  WirelessSocketAdapter,
} from '@/output';
import {
  fetchServerInfo,
  pairControllerWithPin,
  regeneratePairingPin,
  revokePairedDevice,
  toggleAudiencePinLock,
} from '@/sync/socketClient';

interface SyncStoreState {
  initialized: boolean;
  adapters: OutputAdapterInfo[];
  serverInfo: ServerInfoResponse | null;
  presence: SyncPresencePayload;
  pairingRequired: boolean;
  pairingMessage: string | null;
  pairingError: string | null;
  isPairingSubmitting: boolean;
  initSync: () => Promise<void>;
  refreshServerInfo: () => Promise<void>;
  submitPairingPin: (pin: string, deviceName: string) => Promise<boolean>;
  regeneratePin: () => Promise<void>;
  revokeDevice: (deviceId: string) => Promise<void>;
  setAudiencePinEnabled: (enabled: boolean) => Promise<void>;
  dismissPairingModal: () => void;
  openPairingModal: () => void;
}

const outputManager = new OutputManager();
let wirelessAdapter: WirelessSocketAdapter | null = null;

function setupOutputManager(): void {
  if (wirelessAdapter) return;

  wirelessAdapter = new WirelessSocketAdapter({
    onPresence: (presence) => {
      useSyncStore.setState({ presence });
    },
    onRemoteState: (remoteState) => {
      presentationEngine.hydrateRemoteState(remoteState);
    },
    onAuthRequired: (reason) => {
      useSyncStore.setState({
        pairingRequired: true,
        pairingMessage: reason,
      });
    },
  });

  const localBroadcast = new LocalBroadcastAdapter();
  const nativeHdmi = new NativeExternalAdapter({
    id: 'adapter-native-hdmi',
    kind: 'native-hdmi',
    name: 'Native iPadOS HDMI Output',
    description: 'Independent hardware UIWindowScene over USB-C / Lightning HDMI adapter.',
    reservedPhase: 'Phase 2 · Native iPadOS',
  });
  const nativeAirPlay = new NativeExternalAdapter({
    id: 'adapter-native-airplay',
    kind: 'native-airplay',
    name: 'Native AirPlay Extended Display',
    description: 'Dedicated wireless AirPlay audience window without screen mirroring.',
    reservedPhase: 'Phase 2 · Native iPadOS',
  });
  const stageDisplay = new NativeExternalAdapter({
    id: 'adapter-stage-display',
    kind: 'stage-display',
    name: 'Stage Confidence Display',
    description: 'Dedicated worship-team confidence monitor with current/next lyrics and clock.',
    reservedPhase: 'Phase 2 · Stage Display',
  });

  outputManager.registerAdapter(wirelessAdapter);
  outputManager.registerAdapter(localBroadcast);
  outputManager.registerAdapter(nativeHdmi);
  outputManager.registerAdapter(nativeAirPlay);
  outputManager.registerAdapter(stageDisplay);
  outputManager.attachEngine(presentationEngine);

  outputManager.subscribe((adapters) => {
    useSyncStore.setState({ adapters });
  });
}

export const useSyncStore = create<SyncStoreState>((set, get) => ({
  initialized: false,
  adapters: [],
  serverInfo: null,
  presence: {
    connectedAudiences: 0,
    connectedControllers: 0,
    pairedDevices: [],
  },
  pairingRequired: false,
  pairingMessage: null,
  pairingError: null,
  isPairingSubmitting: false,

  initSync: async () => {
    if (get().initialized) return;
    setupOutputManager();
    set({ initialized: true, adapters: outputManager.getAdapterInfos() });
    await outputManager.connectAll();
    await get().refreshServerInfo();
  },

  refreshServerInfo: async () => {
    try {
      const info = await fetchServerInfo();
      set({ serverInfo: info });
    } catch {
      // Sync server may not be running in standalone offline mode
    }
  },

  submitPairingPin: async (pin, deviceName) => {
    set({ isPairingSubmitting: true, pairingError: null });
    try {
      const paired = await pairControllerWithPin(pin, deviceName);
      wirelessAdapter?.reconnectWithToken(paired.deviceToken);
      set({
        isPairingSubmitting: false,
        pairingRequired: false,
        pairingMessage: null,
        pairingError: null,
      });
      await get().refreshServerInfo();
      return true;
    } catch (error) {
      set({
        isPairingSubmitting: false,
        pairingError: error instanceof Error ? error.message : 'Pairing failed.',
      });
      return false;
    }
  },

  regeneratePin: async () => {
    try {
      const pairingPin = await regeneratePairingPin();
      set((state) => ({
        serverInfo: state.serverInfo ? { ...state.serverInfo, pairingPin } : null,
      }));
    } catch {
      // ignore if offline
    }
  },

  revokeDevice: async (deviceId) => {
    try {
      await revokePairedDevice(deviceId);
      await get().refreshServerInfo();
    } catch {
      // ignore
    }
  },

  setAudiencePinEnabled: async (enabled) => {
    try {
      const res = await toggleAudiencePinLock(enabled);
      set((state) => ({
        serverInfo: state.serverInfo
          ? {
              ...state.serverInfo,
              audiencePinEnabled: res.audiencePinEnabled,
              audiencePin: res.audiencePin,
            }
          : null,
      }));
    } catch {
      // ignore
    }
  },

  dismissPairingModal: () => set({ pairingRequired: false }),
  openPairingModal: () => set({ pairingRequired: true, pairingError: null }),
}));
