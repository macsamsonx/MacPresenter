import React, { useState } from 'react';
import {
  AlertTriangle,
  Cast,
  EyeOff,
  Grid,
  HdmiPort,
  Monitor,
  Power,
  RefreshCw,
  RotateCcw,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { ConnectedDisplayDescriptor, ExternalDisplayTransport } from '@/types';
import { getPlatformCapabilities } from '@/native/capabilities';
import { useEngineStore, useSyncStore, useWorkspaceStore } from '@/store';

function transportBadge(transport: ExternalDisplayTransport): {
  label: string;
  classes: string;
} {
  switch (transport) {
    case 'hdmi':
      return {
        label: 'HDMI',
        classes: 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#22C55E]',
      };
    case 'airplay-extended':
      return {
        label: 'AirPlay Extended',
        classes: 'border-[#3B82F6]/50 bg-[#3B82F6]/15 text-[#3B82F6]',
      };
    case 'airplay-mirroring':
      return {
        label: 'Mirroring (Unsupported)',
        classes: 'border-[#EF4444]/60 bg-[#EF4444]/15 text-[#EF4444]',
      };
    case 'wireless-browser':
      return {
        label: 'Browser Receiver',
        classes: 'border-[#3B82F6]/50 bg-[#3B82F6]/15 text-[#3B82F6]',
      };
    case 'local-broadcast':
      return {
        label: 'Local Window',
        classes: 'border-[#303640] bg-[#1C2027] text-[#9CA3AF]',
      };
    default:
      return {
        label: 'External',
        classes: 'border-[#303640] bg-[#1C2027] text-[#9CA3AF]',
      };
  }
}

export const OutputSettingsPanel: React.FC = () => {
  const outputState = useEngineStore((s) => s.outputState);
  const toggleBlackout = useEngineStore((s) => s.toggleBlackout);
  const restoreOutput = useEngineStore((s) => s.restoreOutput);
  const toggleTestPattern = useEngineStore((s) => s.toggleTestPattern);
  const setOutputEnabled = useEngineStore((s) => s.setOutputEnabled);

  const adapters = useSyncStore((s) => s.adapters);
  const connectedDisplays = useSyncStore((s) => s.connectedDisplays);
  const selectedDisplayId = useSyncStore((s) => s.selectedDisplayId);
  const presence = useSyncStore((s) => s.presence);
  const networkStatus = useSyncStore((s) => s.networkStatus);
  const wakeLockStatus = useSyncStore((s) => s.wakeLockStatus);
  const keepScreenAwake = useSyncStore((s) => s.keepScreenAwake);
  const customSyncServerUrl = useSyncStore((s) => s.customSyncServerUrl);
  const lastBridgeError = useSyncStore((s) => s.lastBridgeError);

  const refreshNativeDisplays = useSyncStore((s) => s.refreshNativeDisplays);
  const selectAudienceDisplay = useSyncStore((s) => s.selectAudienceDisplay);
  const startNativeDisplayOutput = useSyncStore((s) => s.startNativeDisplayOutput);
  const stopNativeDisplayOutput = useSyncStore((s) => s.stopNativeDisplayOutput);
  const reconnectWirelessSync = useSyncStore((s) => s.reconnectWirelessSync);
  const updateCustomSyncServerUrl = useSyncStore((s) => s.updateCustomSyncServerUrl);
  const setKeepScreenAwake = useSyncStore((s) => s.setKeepScreenAwake);
  const clearBridgeError = useSyncStore((s) => s.clearBridgeError);

  const showToast = useWorkspaceStore((s) => s.showToast);

  const [syncUrlDraft, setSyncUrlDraft] = useState(customSyncServerUrl ?? '');
  const [refreshing, setRefreshing] = useState(false);

  const caps = getPlatformCapabilities();
  const { blackout, testPattern, outputEnabled } = outputState.layers;
  const isOutputEnabled = outputEnabled !== false;

  const wirelessAdapter = adapters.find((a) => a.kind === 'wireless-browser');
  const localBroadcastAdapter = adapters.find((a) => a.kind === 'local-broadcast');

  // Unified display list combining hardware iPadOS displays + browser wireless receivers
  const browserDisplays: ConnectedDisplayDescriptor[] = [
    {
      screenId: 'browser-wireless-receiver',
      name:
        presence.connectedAudiences > 0
          ? `Browser Audience Receiver (${presence.connectedAudiences} connected)`
          : 'Browser Audience Receiver (/output)',
      width: 1920,
      height: 1080,
      transport: 'wireless-browser',
      isIndependent: true,
      isMirrored: false,
      isActiveOutput: wirelessAdapter?.status === 'connected' && presence.connectedAudiences > 0,
      status: wirelessAdapter?.status ?? 'disconnected',
      detail: wirelessAdapter?.detail,
    },
  ];

  const allDisplays: ConnectedDisplayDescriptor[] = [...connectedDisplays, ...browserDisplays];

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshNativeDisplays();
    await reconnectWirelessSync();
    setRefreshing(false);
    showToast('Refreshed display routes and output connections.');
  };

  const handleSaveCustomSyncUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateCustomSyncServerUrl(syncUrlDraft.trim() || null);
    showToast(
      syncUrlDraft.trim()
        ? `Updated companion LAN server to ${syncUrlDraft.trim()}`
        : 'Cleared companion LAN server URL (standalone offline mode).',
    );
  };

  return (
    <div className="space-y-4 text-xs" data-testid="output-settings-panel">
      {/* Header & Runtime Banner */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#F5F5F5]">Output Management</h3>
          <p className="mt-0.5 text-[#9CA3AF]">
            Runtime: <span className="font-medium text-[#F5F5F5]">{caps.runtimeLabel}</span> ·
            Network:{' '}
            <span className={networkStatus.connected ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
              {networkStatus.connected
                ? networkStatus.connectionType === 'wifi'
                  ? 'Wi-Fi Connected'
                  : 'Online'
                : 'Offline (Local Engine Active)'}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          className="flex h-8 items-center gap-1.5 rounded-xs border border-[#303640] bg-[#101216] px-2.5 text-xs font-medium text-[#F5F5F5] hover:border-[#3B82F6] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Displays
        </button>
      </div>

      {/* Bridge Error Alert (Isolated non-crashing recovery) */}
      {lastBridgeError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-xs border border-[#EF4444]/60 bg-[#EF4444]/15 p-2.5 text-[#EF4444]"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-semibold">External Display Notice</div>
              <div className="mt-0.5 text-[11px] text-[#F5F5F5]/90">{lastBridgeError}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => clearBridgeError()}
            className="text-[10px] font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Master Audience Output Controls: Enable/Disable, Test Pattern, Blackout, Restore */}
      <div className="rounded-xs border border-[#303640] bg-[#101216] p-3">
        <div className="mb-2 text-[10px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
          Audience Output Master Controls
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <button
            type="button"
            aria-pressed={isOutputEnabled}
            onClick={() => setOutputEnabled(!isOutputEnabled)}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xs border text-xs font-semibold transition-colors ${
              isOutputEnabled
                ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]'
                : 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            {isOutputEnabled ? 'Output Enabled' : 'Output Disabled'}
          </button>

          <button
            type="button"
            aria-pressed={Boolean(testPattern)}
            onClick={() => toggleTestPattern()}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xs border text-xs font-semibold transition-colors ${
              testPattern
                ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                : 'border-[#303640] bg-[#1C2027] text-[#F5F5F5] hover:border-[#3B82F6]'
            }`}
          >
            <Grid className="h-3.5 w-3.5" />
            Test Pattern
          </button>

          <button
            type="button"
            aria-pressed={blackout}
            onClick={() => toggleBlackout()}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-xs border text-xs font-semibold transition-colors ${
              blackout
                ? 'border-[#EF4444] bg-[#EF4444] text-white'
                : 'border-[#EF4444]/60 bg-[#EF4444]/15 text-[#EF4444] hover:bg-[#EF4444]/25'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            Blackout
          </button>

          <button
            type="button"
            onClick={() => restoreOutput()}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xs border border-[#22C55E]/60 bg-[#22C55E]/15 text-xs font-semibold text-[#22C55E] hover:bg-[#22C55E]/25"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restore
          </button>
        </div>
      </div>

      {/* Connected Displays & Audience Output Selection */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
            Detected Displays &amp; Output Routes ({allDisplays.length})
          </span>
          {!caps.supportsNativeHdmi && (
            <span className="text-[10px] text-[#F59E0B]">
              Native HDMI/AirPlay requires installed iPadOS app
            </span>
          )}
        </div>

        <div className="space-y-2">
          {allDisplays.map((display) => {
            const badge = transportBadge(display.transport);
            const isSelected = selectedDisplayId === display.screenId;
            const isNativeDisplay =
              display.transport === 'hdmi' ||
              display.transport === 'airplay-extended' ||
              display.transport === 'airplay-mirroring' ||
              display.transport === 'external';

            return (
              <div
                key={display.screenId}
                className={`rounded-xs border p-3 transition-colors ${
                  display.isMirrored
                    ? 'border-[#EF4444]/50 bg-[#EF4444]/5'
                    : isSelected || display.isActiveOutput
                      ? 'border-[#3B82F6] bg-[#101216]'
                      : 'border-[#303640] bg-[#101216]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {display.transport === 'hdmi' ? (
                      <HdmiPort className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                    ) : display.transport === 'airplay-extended' ||
                      display.transport === 'airplay-mirroring' ? (
                      <Cast
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          display.isMirrored ? 'text-[#EF4444]' : 'text-[#3B82F6]'
                        }`}
                      />
                    ) : (
                      <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]" />
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-[#F5F5F5]">{display.name}</span>
                        <span
                          className={`rounded-xs border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#9CA3AF] tabular-nums">
                        {display.width} × {display.height}
                        {display.refreshRate ? ` @ ${display.refreshRate}Hz` : ''} · Status:{' '}
                        <span className="uppercase">{display.status}</span>
                      </div>
                      {display.detail && (
                        <p className="mt-1 text-[11px] text-[#9CA3AF]">{display.detail}</p>
                      )}
                    </div>
                  </div>

                  {/* Per-Display Action Controls */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    {isNativeDisplay && display.isIndependent && (
                      <>
                        <button
                          type="button"
                          onClick={() => selectAudienceDisplay(display.screenId)}
                          className={`h-8 rounded-xs border px-2.5 text-[11px] font-medium ${
                            isSelected
                              ? 'border-[#3B82F6] bg-[#3B82F6]/20 text-[#3B82F6]'
                              : 'border-[#303640] bg-[#1C2027] text-[#F5F5F5]'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Select'}
                        </button>
                        {display.isActiveOutput ? (
                          <button
                            type="button"
                            onClick={() => void stopNativeDisplayOutput()}
                            className="h-8 rounded-xs border border-[#EF4444]/60 bg-[#EF4444]/15 px-2.5 text-[11px] font-semibold text-[#EF4444]"
                          >
                            Stop Output
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void startNativeDisplayOutput(display.screenId)}
                            className="h-8 rounded-xs bg-[#22C55E] px-2.5 text-[11px] font-bold text-black hover:bg-[#16A34A]"
                          >
                            Send Output
                          </button>
                        )}
                      </>
                    )}

                    {display.transport === 'wireless-browser' && (
                      <button
                        type="button"
                        onClick={() => void reconnectWirelessSync()}
                        className="flex h-8 items-center gap-1 rounded-xs border border-[#303640] bg-[#1C2027] px-2.5 text-[11px] font-medium text-[#F5F5F5] hover:border-[#3B82F6]"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Reconnect
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Adapter Capability Matrix (Explicit Separation of HDMI, AirPlay, Browser, Unsupported) */}
      <div>
        <div className="mb-1.5 text-[11px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
          Transport Adapters &amp; Platform Support
        </div>
        <div className="space-y-1.5">
          {adapters.map((adapter) => {
            const isUnsupportedHere = !adapter.available;
            return (
              <div
                key={adapter.id}
                className={`flex items-center justify-between gap-2 rounded-xs border px-3 py-2 ${
                  isUnsupportedHere
                    ? 'border-[#303640]/60 bg-[#101216]/50 opacity-80'
                    : 'border-[#303640] bg-[#101216]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-[#F5F5F5]">{adapter.name}</span>
                    {adapter.reservedPhase && (
                      <span className="rounded-xs border border-[#303640] bg-[#1C2027] px-1.5 py-0.5 text-[9px] text-[#9CA3AF] uppercase">
                        {adapter.reservedPhase}
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[10px] text-[#9CA3AF]">
                    {adapter.detail ?? adapter.description}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-xs border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    adapter.status === 'connected'
                      ? 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#22C55E]'
                      : adapter.status === 'error'
                        ? 'border-[#EF4444]/50 bg-[#EF4444]/15 text-[#EF4444]'
                        : 'border-[#303640] bg-[#1C2027] text-[#9CA3AF]'
                  }`}
                >
                  {isUnsupportedHere ? 'Unsupported Here' : adapter.status}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Screen Wake Lock + Optional Companion LAN Sync Host */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xs border border-[#303640] bg-[#101216] p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sun className="h-4 w-4 text-[#F59E0B]" />
              <div>
                <div className="font-semibold text-[#F5F5F5]">Screen Wake Lock</div>
                <div className="text-[10px] text-[#9CA3AF]">
                  Status: <span className="uppercase">{wakeLockStatus}</span> · Prevents auto-sleep
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-pressed={keepScreenAwake}
              onClick={() => void setKeepScreenAwake(!keepScreenAwake)}
              className={`h-8 rounded-xs border px-2.5 text-[11px] font-semibold ${
                keepScreenAwake
                  ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]'
                  : 'border-[#303640] bg-[#1C2027] text-[#9CA3AF]'
              }`}
            >
              {keepScreenAwake ? 'Active' : 'Off'}
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => void handleSaveCustomSyncUrl(e)}
          className="rounded-xs border border-[#303640] bg-[#101216] p-3"
        >
          <div className="flex items-center gap-1.5 font-semibold text-[#F5F5F5]">
            {wirelessAdapter?.status === 'connected' ? (
              <Wifi className="h-3.5 w-3.5 text-[#22C55E]" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-[#9CA3AF]" />
            )}
            Companion Wireless Sync Host (Optional)
          </div>
          <p className="mt-0.5 text-[10px] text-[#9CA3AF]">
            Leave blank for 100% standalone offline iPad HDMI operation.
          </p>
          <div className="mt-2 flex gap-1.5">
            <input
              type="url"
              value={syncUrlDraft}
              onChange={(e) => setSyncUrlDraft(e.target.value)}
              placeholder="http://192.168.1.50:3001"
              aria-label="Companion LAN sync server URL"
              className="h-8 min-w-0 flex-1 rounded-xs border border-[#303640] bg-[#1C2027] px-2 font-mono text-[11px] text-[#F5F5F5] placeholder-[#9CA3AF]/50 focus:border-[#3B82F6] focus:outline-none"
            />
            <button
              type="submit"
              className="h-8 rounded-xs bg-[#3B82F6] px-2.5 text-[11px] font-medium text-white hover:bg-[#2563EB]"
            >
              Save
            </button>
          </div>
          {localBroadcastAdapter?.status === 'connected' && !caps.isNativeCapacitor && (
            <div className="mt-1.5 text-[10px] text-[#9CA3AF]">
              Same-browser /output tabs stay synced locally even offline.
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
