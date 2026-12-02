import { create } from 'zustand';
import type {
  ConnectedDisplayDescriptor,
  OutputAdapterInfo,
  ServerInfoResponse,
  SyncPresencePayload,
} from '@/types';
import { presentationEngine } from '@/engine/PresentationEngine';
import {
  LocalBroadcastAdapter,
  NativeExternalAdapter,
  OutputManager,
  WirelessSocketAdapter,
} from '@/output';
import {
  fetchServerInfo,
  getCustomSyncServerUrl,
  pairControllerWithPin,
  regeneratePairingPin,
  revokePairedDevice,
  setCustomSyncServerUrl,
  toggleAudiencePinLock,
} from '@/sync/socketClient';
import {
  lifecycleAdapter,
  networkAdapter,
  storageAdapter,
  wakeLockAdapter,
  type NetworkStatusSnapshot,
  type WakeLockStatus,
} from '@/native';

interface SyncStoreState {
  initialized: boolean;
  adapters: OutputAdapterInfo[];
  connectedDisplays: ConnectedDisplayDescriptor[];
  selectedDisplayId: string | null;
  serverInfo: ServerInfoResponse | null;
  presence: SyncPresencePayload;
  networkStatus: NetworkStatusSnapshot;
  wakeLockStatus: WakeLockStatus;
  keepScreenAwake: boolean;
  customSyncServerUrl: string | null;
  lastBridgeError: string | null;
  pairingRequired: boolean;
  pairingMessage: string | null;
  pairingError: string | null;
  isPairingSubmitting: boolean;

  initSync: () => Promise<void>;
  refreshServerInfo: () => Promise<void>;
  refreshNativeDisplays: () => Promise<void>;
  selectAudienceDisplay: (screenId: string) => void;
  startNativeDisplayOutput: (screenId?: string) => Promise<boolean>;
  stopNativeDisplayOutput: () => Promise<void>;
  reconnectWirelessSync: () => Promise<void>;
  updateCustomSyncServerUrl: (url: string | null) => Promise<void>;
  setKeepScreenAwake: (enabled: boolean) => Promise<void>;
  clearBridgeError: () => void;

  submitPairingPin: (pin: string, deviceName: string) => Promise<boolean>;
  regeneratePin: () => Promise<void>;
  revokeDevice: (deviceId: string) => Promise<void>;
  setAudiencePinEnabled: (enabled: boolean) => Promise<void>;
  dismissPairingModal: () => void;
  openPairingModal: () => void;
}

const outputManager = new OutputManager();
let wirelessAdapter: WirelessSocketAdapter | null = null;
let nativeHdmiAdapter: NativeExternalAdapter | null = null;
let nativeAirPlayAdapter: NativeExternalAdapter | null = null;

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

  nativeHdmiAdapter = new NativeExternalAdapter(
    {
      id: 'adapter-native-hdmi',
      kind: 'native-hdmi',
      name: 'Native iPadOS HDMI Output',
      description: 'Independent hardware UIWindowScene over USB-C / Lightning HDMI adapter.',
      reservedPhase: 'Native iPadOS App',
    },
    {
      onDisplaysUpdated: (displays) => {
        const active = displays.find((d) => d.isActiveOutput && d.isIndependent);
        useSyncStore.setState((state) => ({
          connectedDisplays: displays,
          selectedDisplayId: active?.screenId ?? state.selectedDisplayId ?? displays.find((d) => d.isIndependent)?.screenId ?? null,
        }));
      },
      onBridgeError: (message) => {
        useSyncStore.setState({ lastBridgeError: message });
      },
    },
  );

  nativeAirPlayAdapter = new NativeExternalAdapter({
    id: 'adapter-native-airplay',
    kind: 'native-airplay',
    name: 'Native AirPlay Extended Display',
    description: 'Independent AirPlay Extended Desktop display (screen mirroring is excluded).',
    reservedPhase: 'Native iPadOS App',
  });

  const stageDisplay = new NativeExternalAdapter({
    id: 'adapter-stage-display',
    kind: 'stage-display',
    name: 'Stage Confidence Display',
    description: 'Dedicated worship-team confidence monitor with current/next lyrics and clock.',
    reservedPhase: 'Phase 2B · Stage Display',
  });

  outputManager.registerAdapter(nativeHdmiAdapter);
  outputManager.registerAdapter(nativeAirPlayAdapter);
  outputManager.registerAdapter(wirelessAdapter);
  outputManager.registerAdapter(localBroadcast);
  outputManager.registerAdapter(stageDisplay);
  outputManager.attachEngine(presentationEngine);

  outputManager.subscribe((adapters) => {
    useSyncStore.setState({ adapters });
  });
}

export const useSyncStore = create<SyncStoreState>((set, get) => ({
  initialized: false,
  adapters: [],
  connectedDisplays: [],
  selectedDisplayId: null,
  serverInfo: null,
  presence: {
    connectedAudiences: 0,
    connectedControllers: 0,
    pairedDevices: [],
  },
  networkStatus: { connected: true, connectionType: 'unknown' },
  wakeLockStatus: 'inactive',
  keepScreenAwake: true,
  customSyncServerUrl: getCustomSyncServerUrl(),
  lastBridgeError: null,
  pairingRequired: false,
  pairingMessage: null,
  pairingError: null,
  isPairingSubmitting: false,

  initSync: async () => {
    if (get().initialized) return;
    setupOutputManager();
    set({ initialized: true, adapters: outputManager.getAdapterInfos() });

    await wakeLockAdapter.configureNativeChrome();

    const initialNet = await networkAdapter.getStatus();
    set({ networkStatus: initialNet });

    void networkAdapter.subscribe((status) => {
      set({ networkStatus: status });
      if (status.connected) {
        void get().refreshServerInfo();
      }
    });

    void lifecycleAdapter.subscribe({
      onBackground: () => {
        const current = presentationEngine.getState();
        if (current.liveSlide) {
          storageAdapter.saveRecoverySnapshot(current);
        }
      },
      onForeground: () => {
        void wakeLockAdapter.reacquireIfNeeded().then((wakeLockStatus) => {
          set({ wakeLockStatus });
        });
        void get().refreshNativeDisplays();
      },
    });

    if (get().keepScreenAwake) {
      const wakeStatus = await wakeLockAdapter.setKeepAwake(true);
      set({ wakeLockStatus: wakeStatus });
    }

    await outputManager.connectAll();
    await get().refreshServerInfo();
  },

  refreshServerInfo: async () => {
    try {
      const info = await fetchServerInfo();
      set({ serverInfo: info });
    } catch {
      set({ serverInfo: null });
    }
  },

  refreshNativeDisplays: async () => {
    set({ lastBridgeError: null });
    if (nativeHdmiAdapter) {
      const screens = await nativeHdmiAdapter.refreshDisplays();
      set({ connectedDisplays: screens });
    }
    if (nativeAirPlayAdapter) {
      await nativeAirPlayAdapter.refreshDisplays();
    }
  },

  selectAudienceDisplay: (screenId) => {
    set({ selectedDisplayId: screenId });
  },

  startNativeDisplayOutput: async (screenId) => {
    set({ lastBridgeError: null });
    const targetId = screenId ?? get().selectedDisplayId ?? undefined;
    const targetDisplay = get().connectedDisplays.find((d) => d.screenId === targetId);
    const adapter =
      targetDisplay?.transport === 'airplay-extended' ? nativeAirPlayAdapter : nativeHdmiAdapter;
    if (!adapter) return false;
    const ok = await adapter.startOutput(targetId);
    if (ok) {
      await get().refreshNativeDisplays();
    }
    return ok;
  },

  stopNativeDisplayOutput: async () => {
    await nativeHdmiAdapter?.disconnect();
    await nativeAirPlayAdapter?.disconnect();
    await get().refreshNativeDisplays();
  },

  reconnectWirelessSync: async () => {
    await outputManager.reconnectAdapter('adapter-wireless-browser');
    await get().refreshServerInfo();
  },

  updateCustomSyncServerUrl: async (url) => {
    setCustomSyncServerUrl(url);
    set({ customSyncServerUrl: getCustomSyncServerUrl() });
    await outputManager.reconnectAdapter('adapter-wireless-browser');
    await get().refreshServerInfo();
  },

  setKeepScreenAwake: async (enabled) => {
    const status = await wakeLockAdapter.setKeepAwake(enabled);
    set({ keepScreenAwake: enabled, wakeLockStatus: status });
  },

  clearBridgeError: () => set({ lastBridgeError: null }),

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
      if (!pairingPin) return;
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
      if (!res) return;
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
