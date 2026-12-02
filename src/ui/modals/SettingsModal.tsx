import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Keyboard,
  Lock,
  Monitor,
  RefreshCw,
  RotateCcw,
  Shield,
  Smartphone,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import { exportWorkspaceJson } from '@/db/repository';
import { getPlatformCapabilities } from '@/native/capabilities';
import { useSyncStore, useWorkspaceStore, type SettingsTab } from '@/store';
import { OutputSettingsPanel } from './OutputSettingsPanel';

const TABS: Array<{ id: SettingsTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'outputs', label: 'Output Settings', icon: Monitor },
  { id: 'sync', label: 'Wireless Sync & Pairing', icon: Wifi },
  { id: 'native', label: 'Native iPadOS', icon: Smartphone },
  { id: 'shortcuts', label: 'Backup & Shortcuts', icon: Keyboard },
];

export const SettingsModal: React.FC = () => {
  const settingsOpen = useWorkspaceStore((s) => s.settingsOpen);
  const settingsTab = useWorkspaceStore((s) => s.settingsTab);
  const openSettings = useWorkspaceStore((s) => s.openSettings);
  const closeSettings = useWorkspaceStore((s) => s.closeSettings);
  const resetToSampleService = useWorkspaceStore((s) => s.resetToSampleService);
  const importServiceBackup = useWorkspaceStore((s) => s.importServiceBackup);
  const showToast = useWorkspaceStore((s) => s.showToast);

  const serverInfo = useSyncStore((s) => s.serverInfo);
  const presence = useSyncStore((s) => s.presence);
  const refreshServerInfo = useSyncStore((s) => s.refreshServerInfo);
  const regeneratePin = useSyncStore((s) => s.regeneratePin);
  const revokeDevice = useSyncStore((s) => s.revokeDevice);
  const setAudiencePinEnabled = useSyncStore((s) => s.setAudiencePinEnabled);
  const openPairingModal = useSyncStore((s) => s.openPairingModal);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (settingsOpen) {
      void refreshServerInfo();
    }
  }, [settingsOpen, refreshServerInfo]);

  if (!settingsOpen) return null;

  const caps = getPlatformCapabilities();

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      showToast(value);
    }
  };

  const handleExportJson = async () => {
    const json = await exportWorkspaceJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `worshipflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported offline workspace backup JSON.');
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const text = await file.text();
      const res = await importServiceBackup(text);
      setImportFeedback(res);
    } catch {
      setImportFeedback({ ok: false, message: 'Could not read selected backup file.' });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="WorshipFlow settings"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="flex h-[600px] max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xs border border-[#303640] bg-[#1C2027] shadow-2xl">
        {/* Modal Header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-[#303640] px-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#3B82F6]" />
            <h2 className="text-sm font-semibold text-[#F5F5F5]">WorshipFlow Settings</h2>
          </div>
          <button
            type="button"
            onClick={() => closeSettings()}
            aria-label="Close settings"
            className="flex h-8 w-8 items-center justify-center rounded-xs text-[#9CA3AF] hover:bg-[#101216] hover:text-[#F5F5F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body Split */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Navigation Rail */}
          <nav className="w-52 shrink-0 border-r border-[#303640] bg-[#101216] p-2">
            <ul className="space-y-1">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const active = settingsTab === tab.id;
                return (
                  <li key={tab.id}>
                    <button
                      type="button"
                      onClick={() => openSettings(tab.id)}
                      className={`flex h-10 w-full items-center gap-2 rounded-xs px-2.5 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#3B82F6]/20 text-[#3B82F6] ring-1 ring-[#3B82F6]/50'
                          : 'text-[#9CA3AF] hover:bg-[#1C2027] hover:text-[#F5F5F5]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {tab.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Active Tab Content */}
          <div className="flex-1 overflow-y-auto p-4 text-xs">
            {settingsTab === 'outputs' && <OutputSettingsPanel />}

            {settingsTab === 'sync' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F5F5]">
                    Local Wi-Fi Synchronization (LAN Only)
                  </h3>
                  <p className="mt-1 text-[#9CA3AF]">
                    Connect browser audience screens (`/output`) and companion controllers on the
                    same local Wi-Fi network. Control access is restricted to paired devices.
                  </p>
                </div>

                {/* LAN URLs */}
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-xs border border-[#303640] bg-[#101216] p-3">
                    <div className="text-[10px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
                      LAN Controller URL
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <code className="truncate font-mono text-[11px] text-[#3B82F6]">
                        {serverInfo?.controllerUrl ??
                          (caps.isNativeCapacitor
                            ? 'Standalone Offline (No Host Needed)'
                            : window.location.origin)}
                      </code>
                      {serverInfo?.controllerUrl && (
                        <button
                          type="button"
                          onClick={() => void copyText('ctrl', serverInfo.controllerUrl)}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-xs border border-[#303640] text-[#9CA3AF] hover:text-[#F5F5F5]"
                        >
                          {copiedKey === 'ctrl' ? (
                            <Check className="h-3 w-3 text-[#22C55E]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xs border border-[#303640] bg-[#101216] p-3">
                    <div className="text-[10px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
                      Audience Display URL (/output)
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <code className="truncate font-mono text-[11px] text-[#22C55E]">
                        {serverInfo?.audienceUrl ??
                          (caps.isNativeCapacitor
                            ? 'Native HDMI / AirPlay Output'
                            : `${window.location.origin}/output`)}
                      </code>
                      {serverInfo?.audienceUrl && (
                        <button
                          type="button"
                          onClick={() => void copyText('out', serverInfo.audienceUrl)}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-xs border border-[#303640] text-[#9CA3AF] hover:text-[#F5F5F5]"
                        >
                          {copiedKey === 'out' ? (
                            <Check className="h-3 w-3 text-[#22C55E]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Pairing PIN Card */}
                <div className="rounded-xs border border-[#303640] bg-[#101216] p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
                        Remote Controller Pairing PIN
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                        Enter this 6-digit PIN on a secondary LAN controller to authorize control.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {serverInfo?.pairingPin ? (
                        <span className="rounded-xs border border-[#3B82F6]/60 bg-[#3B82F6]/15 px-3 py-1.5 font-mono text-base font-bold tracking-[0.25em] text-[#F5F5F5]">
                          {serverInfo.pairingPin}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            closeSettings();
                            openPairingModal();
                          }}
                          className="h-8 rounded-xs bg-[#3B82F6] px-3 text-xs font-medium text-white"
                        >
                          Pair This Device
                        </button>
                      )}
                      {serverInfo?.pairingPin && (
                        <button
                          type="button"
                          onClick={() => void regeneratePin()}
                          title="Generate a new 6-digit pairing PIN"
                          className="flex h-8 w-8 items-center justify-center rounded-xs border border-[#303640] bg-[#1C2027] text-[#9CA3AF] hover:border-[#3B82F6] hover:text-[#F5F5F5]"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {serverInfo && (
                    <div className="mt-3 flex items-center justify-between border-t border-[#303640] pt-3">
                      <div className="flex items-center gap-2">
                        <Lock className="h-3.5 w-3.5 text-[#9CA3AF]" />
                        <div>
                          <div className="font-medium text-[#F5F5F5]">
                            Optional Audience Display PIN Lock
                          </div>
                          <div className="text-[10px] text-[#9CA3AF]">
                            {serverInfo.audiencePinEnabled && serverInfo.audiencePin
                              ? `Enabled · Audience PIN: ${serverInfo.audiencePin}`
                              : 'Disabled · /output displays on LAN join in read-only mode immediately.'}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void setAudiencePinEnabled(!serverInfo.audiencePinEnabled)}
                        className={`h-7 rounded-xs border px-2.5 text-[11px] font-medium ${
                          serverInfo.audiencePinEnabled
                            ? 'border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]'
                            : 'border-[#303640] bg-[#1C2027] text-[#9CA3AF] hover:text-[#F5F5F5]'
                        }`}
                      >
                        {serverInfo.audiencePinEnabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Authorized Paired Devices */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="text-[11px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
                      Authorized Controller Devices ({presence.pairedDevices.length})
                    </span>
                    <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                      Live Audiences: {presence.connectedAudiences}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {presence.pairedDevices.map((dev) => (
                      <div
                        key={dev.id}
                        className="flex items-center justify-between rounded-xs border border-[#303640] bg-[#101216] px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              dev.connected ? 'bg-[#22C55E]' : 'bg-[#4B5563]'
                            }`}
                          />
                          <div>
                            <div className="font-medium text-[#F5F5F5]">
                              {dev.name}{' '}
                              {dev.isLocalHost && (
                                <span className="ml-1 rounded-xs bg-[#3B82F6]/20 px-1 py-0.5 text-[9px] text-[#3B82F6]">
                                  HOST
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-[#9CA3AF]">
                              {dev.connected ? 'Connected now' : 'Paired offline'} · Role:{' '}
                              {dev.role}
                            </div>
                          </div>
                        </div>
                        {!dev.isLocalHost && (
                          <button
                            type="button"
                            onClick={() => void revokeDevice(dev.id)}
                            className="flex h-7 items-center gap-1 rounded-xs border border-[#303640] px-2 text-[11px] text-[#9CA3AF] hover:border-[#EF4444] hover:text-[#EF4444]"
                          >
                            <Trash2 className="h-3 w-3" />
                            Revoke
                          </button>
                        )}
                      </div>
                    ))}
                    {presence.pairedDevices.length === 0 && (
                      <div className="rounded-xs border border-dashed border-[#303640] p-3 text-center text-[#9CA3AF]">
                        No active wireless LAN server connected. WorshipFlow operates 100% offline
                        locally.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {settingsTab === 'native' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F5F5]">
                    Native iPadOS Application Architecture
                  </h3>
                  <p className="mt-1 text-[#9CA3AF]">
                    WorshipFlow targets <strong>iPadOS {caps.minSupportedIPadOS}+</strong> via
                    Capacitor 9 (Swift Package Manager) with an embedded Swift/UIKit external
                    display engine that requires no Safari, no internet connection, and no Windows
                    computer for HDMI presentations.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xs border border-[#303640] bg-[#101216] p-3">
                    <div className="text-[10px] text-[#9CA3AF] uppercase">Current Runtime</div>
                    <div className="mt-1 font-semibold text-[#F5F5F5]">{caps.runtimeLabel}</div>
                  </div>
                  <div className="rounded-xs border border-[#303640] bg-[#101216] p-3">
                    <div className="text-[10px] text-[#9CA3AF] uppercase">Durable Media Storage</div>
                    <div className="mt-1 font-semibold text-[#F5F5F5]">
                      {caps.supportsNativeFilesystem
                        ? 'Capacitor Directory.Data + Dexie'
                        : 'Dexie IndexedDB (Browser Mode)'}
                    </div>
                  </div>
                  <div className="rounded-xs border border-[#303640] bg-[#101216] p-3">
                    <div className="text-[10px] text-[#9CA3AF] uppercase">Native HDMI / AirPlay</div>
                    <div
                      className={`mt-1 font-semibold ${
                        caps.supportsNativeHdmi ? 'text-[#22C55E]' : 'text-[#F59E0B]'
                      }`}
                    >
                      {caps.supportsNativeHdmi
                        ? 'Active · Swift UIWindowScene Bridge'
                        : 'Implemented in ios/ · Requires macOS Build'}
                    </div>
                  </div>
                  <div className="rounded-xs border border-[#303640] bg-[#101216] p-3">
                    <div className="text-[10px] text-[#9CA3AF] uppercase">Bundle Identifier</div>
                    <div className="mt-1 font-mono text-[11px] font-semibold text-[#3B82F6]">
                      app.worshipflow.ipad
                    </div>
                  </div>
                </div>

                <div className="rounded-xs border border-[#303640] bg-[#101216] p-3 text-[11px] leading-relaxed text-[#9CA3AF]">
                  <div className="mb-1 font-semibold text-[#F5F5F5]">
                    Integrated Native iPadOS Components (`ios/App/App/WorshipFlow/`)
                  </div>
                  <ul className="list-disc space-y-1 pl-4">
                    <li>
                      <code className="text-[#F5F5F5]">WorshipFlowBundleSchemeHandler.swift</code> —
                      offline WKURLSchemeHandler serving bundled `/output` assets &amp; durable local
                      media (`/__wf_media__/`) with HTTP Range video streaming.
                    </li>
                    <li>
                      <code className="text-[#F5F5F5]">ExternalDisplayManager.swift</code> &amp;{' '}
                      <code className="text-[#F5F5F5]">ExternalDisplaySceneDelegate.swift</code> —
                      independent `UIWindowScene` lifecycle for HDMI &amp; AirPlay Extended displays
                      with strict `/output`-only navigation guard and mirroring detection.
                    </li>
                    <li>
                      <code className="text-[#F5F5F5]">ExternalDisplayPlugin.swift</code> &amp;{' '}
                      <code className="text-[#F5F5F5]">ScreenWakePlugin.swift</code> — registered in{' '}
                      <code className="text-[#F5F5F5]">WorshipFlowBridgeViewController.swift</code>.
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {settingsTab === 'shortcuts' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F5F5]">
                    Offline Service Backup &amp; Restore
                  </h3>
                  <p className="mt-1 text-[#9CA3AF]">
                    Export playlists, presentations, and songs to a JSON backup file, or restore a
                    validated backup atomically (invalid files are rejected without affecting
                    existing service data).
                  </p>

                  <input
                    ref={backupInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => void handleRestoreFile(e)}
                    className="hidden"
                    aria-label="Import service backup JSON"
                  />

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleExportJson()}
                      className="flex h-9 items-center gap-1.5 rounded-xs border border-[#303640] bg-[#101216] px-3 text-xs font-medium text-[#F5F5F5] hover:border-[#3B82F6]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export Backup JSON
                    </button>

                    <button
                      type="button"
                      onClick={() => backupInputRef.current?.click()}
                      className="flex h-9 items-center gap-1.5 rounded-xs border border-[#3B82F6]/60 bg-[#3B82F6]/15 px-3 text-xs font-medium text-[#F5F5F5] hover:bg-[#3B82F6]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Restore Backup JSON
                    </button>

                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="flex h-9 items-center gap-1.5 rounded-xs border border-[#EF4444]/60 bg-[#EF4444]/10 px-3 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/20"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset Sample Service
                      </button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await resetToSampleService();
                            setConfirmReset(false);
                          }}
                          className="h-9 rounded-xs bg-[#EF4444] px-3 text-xs font-semibold text-white"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="h-9 rounded-xs border border-[#303640] bg-[#101216] px-2.5 text-xs text-[#9CA3AF]"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>

                  {importFeedback && (
                    <div
                      role="status"
                      className={`mt-2.5 rounded-xs border px-3 py-2 text-xs ${
                        importFeedback.ok
                          ? 'border-[#22C55E]/60 bg-[#22C55E]/15 text-[#22C55E]'
                          : 'border-[#EF4444]/60 bg-[#EF4444]/15 text-[#EF4444]'
                      }`}
                    >
                      {importFeedback.message}
                    </div>
                  )}
                </div>

                <div className="border-t border-[#303640] pt-4">
                  <h3 className="text-sm font-semibold text-[#F5F5F5]">
                    Hardware Keyboard &amp; Trackpad Shortcuts
                  </h3>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {[
                      ['→ / ↓ / Space', 'Next slide'],
                      ['← / ↑', 'Previous slide'],
                      ['B', 'Toggle Blackout'],
                      ['R', 'Restore output'],
                      ['C', 'Clear text layer'],
                      ['T', 'Toggle 16:9 Test Pattern'],
                      ['E', 'Toggle Live / Edit mode'],
                      ['O', 'Open Output Settings'],
                    ].map(([key, desc]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between rounded-xs border border-[#303640] bg-[#101216] px-2.5 py-2"
                      >
                        <span className="text-[#9CA3AF]">{desc}</span>
                        <kbd className="rounded-xs border border-[#303640] bg-[#1C2027] px-1.5 py-0.5 font-mono text-[10px] text-[#F5F5F5]">
                          {key}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
