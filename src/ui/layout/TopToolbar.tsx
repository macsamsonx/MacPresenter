import React, { useState } from 'react';
import {
  Check,
  Edit3,
  ExternalLink,
  Grid,
  HdmiPort,
  Monitor,
  Pencil,
  Radio,
  Settings,
  ShieldAlert,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getPlatformCapabilities } from '@/native/capabilities';
import { useEngineStore, useSyncStore, useWorkspaceStore } from '@/store';

export const TopToolbar: React.FC = () => {
  const playlists = useWorkspaceStore((s) => s.playlists);
  const activePlaylistId = useWorkspaceStore((s) => s.activePlaylistId);
  const renamePlaylist = useWorkspaceStore((s) => s.renamePlaylist);
  const mode = useWorkspaceStore((s) => s.mode);
  const setMode = useWorkspaceStore((s) => s.setMode);
  const openSettings = useWorkspaceStore((s) => s.openSettings);

  const adapters = useSyncStore((s) => s.adapters);
  const presence = useSyncStore((s) => s.presence);
  const connectedDisplays = useSyncStore((s) => s.connectedDisplays);
  const wakeLockStatus = useSyncStore((s) => s.wakeLockStatus);
  const openPairingModal = useSyncStore((s) => s.openPairingModal);

  const blackout = useEngineStore((s) => s.outputState.layers.blackout);
  const testPattern = useEngineStore((s) => Boolean(s.outputState.layers.testPattern));
  const outputEnabled = useEngineStore((s) => s.outputState.layers.outputEnabled !== false);
  const hasLiveSlide = useEngineStore((s) => s.outputState.liveSlide !== null);

  const activePlaylist =
    playlists.find((p) => p.id === activePlaylistId) ?? playlists[0] ?? null;

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');

  const caps = getPlatformCapabilities();
  const wirelessAdapter = adapters.find((a) => a.kind === 'wireless-browser');
  const wirelessStatus = wirelessAdapter?.status ?? 'disconnected';
  const activeNativeDisplay = connectedDisplays.find((d) => d.isIndependent && d.isActiveOutput);

  const startRename = () => {
    if (!activePlaylist) return;
    setDraftName(activePlaylist.name);
    setEditingName(true);
  };

  const commitRename = async () => {
    if (activePlaylist && draftName.trim()) {
      await renamePlaylist(activePlaylist.id, draftName.trim());
    }
    setEditingName(false);
  };

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#303640] bg-[#1C2027] px-3 select-none">
      {/* Left: Brand Mark + Active Service Name */}
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex shrink-0 items-center gap-2">
          <svg
            width="24"
            height="24"
            viewBox="0 0 32 32"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="32" height="32" rx="3" fill="#101216" stroke="#303640" strokeWidth="1.5" />
            <path
              d="M7 10L11.5 22L16 12L20.5 22L25 10"
              fill="none"
              stroke="#3B82F6"
              strokeWidth="2.6"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
            <circle cx="16" cy="7.5" r="1.8" fill={blackout ? '#EF4444' : '#22C55E'} />
          </svg>
          <div className="leading-none">
            <div className="text-xs font-bold tracking-tight text-[#F5F5F5]">WorshipFlow</div>
            <div className="mt-0.5 text-[9px] font-medium tracking-wider text-[#9CA3AF] uppercase">
              {caps.isNativeCapacitor ? 'iPadOS Native' : 'Production Console'}
            </div>
          </div>
        </div>

        <div className="h-5 w-px bg-[#303640]" />

        {editingName ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void commitRename();
            }}
            className="flex items-center gap-1"
          >
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={() => void commitRename()}
              autoFocus
              aria-label="Service name"
              className="h-8 w-44 rounded-xs border border-[#3B82F6] bg-[#101216] px-2 text-xs font-medium text-[#F5F5F5] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Save service name"
              className="flex h-8 w-8 items-center justify-center rounded-xs bg-[#3B82F6] text-white"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={startRename}
            title="Click to rename current service"
            className="group flex min-w-0 items-center gap-1.5 rounded-xs border border-transparent px-2 py-1 text-left transition-colors hover:border-[#303640] hover:bg-[#101216]"
          >
            <span className="truncate text-xs font-semibold text-[#F5F5F5]">
              {activePlaylist?.name ?? 'Sunday Morning Service'}
            </span>
            <Pencil className="h-3 w-3 shrink-0 text-[#9CA3AF] opacity-60 group-hover:opacity-100" />
          </button>
        )}
      </div>

      {/* Center: Mode Switcher (Live Mode / Edit Mode) */}
      <div
        role="tablist"
        aria-label="Workspace mode"
        className="flex shrink-0 items-center rounded-xs border border-[#303640] bg-[#101216] p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'live'}
          onClick={() => setMode('live')}
          className={`flex h-8 items-center gap-1.5 rounded-xs px-3 text-xs font-semibold transition-colors ${
            mode === 'live'
              ? 'bg-[#22C55E]/20 text-[#22C55E] ring-1 ring-[#22C55E]/60'
              : 'text-[#9CA3AF] hover:text-[#F5F5F5]'
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          Live Mode
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'edit'}
          onClick={() => setMode('edit')}
          className={`flex h-8 items-center gap-1.5 rounded-xs px-3 text-xs font-semibold transition-colors ${
            mode === 'edit'
              ? 'bg-[#3B82F6]/20 text-[#3B82F6] ring-1 ring-[#3B82F6]/60'
              : 'text-[#9CA3AF] hover:text-[#F5F5F5]'
          }`}
        >
          <Edit3 className="h-3.5 w-3.5" />
          Edit Mode
        </button>
      </div>

      {/* Right: Output Tally + Output Management Pill + Settings */}
      <div className="flex shrink-0 items-center gap-1.5">
        {blackout ? (
          <span className="flex h-8 items-center gap-1.5 rounded-xs border border-[#EF4444]/60 bg-[#EF4444]/20 px-2 text-[11px] font-bold tracking-wider text-[#EF4444] uppercase">
            <span className="h-2 w-2 rounded-full bg-[#EF4444]" />
            Blackout
          </span>
        ) : !outputEnabled ? (
          <span className="flex h-8 items-center gap-1.5 rounded-xs border border-[#F59E0B]/60 bg-[#F59E0B]/15 px-2 text-[11px] font-bold tracking-wider text-[#F59E0B] uppercase">
            Output Off
          </span>
        ) : testPattern ? (
          <span className="flex h-8 items-center gap-1.5 rounded-xs border border-[#3B82F6]/60 bg-[#3B82F6]/20 px-2 text-[11px] font-bold tracking-wider text-[#3B82F6] uppercase">
            <Grid className="h-3 w-3" />
            Test
          </span>
        ) : hasLiveSlide ? (
          <span className="hidden h-8 items-center gap-1.5 rounded-xs border border-[#22C55E]/50 bg-[#22C55E]/15 px-2 text-[11px] font-bold tracking-wider text-[#22C55E] uppercase lg:flex">
            <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
            On Air
          </span>
        ) : null}

        {wakeLockStatus === 'active' && (
          <span
            title="Screen wake lock active (auto-sleep prevented)"
            className="hidden h-8 w-8 items-center justify-center rounded-xs border border-[#303640] bg-[#101216] text-[#F59E0B] xl:flex"
          >
            <Sun className="h-3.5 w-3.5" />
          </span>
        )}

        {/* Primary Output Status / Display Manager Trigger */}
        {wirelessStatus === 'auth-required' ? (
          <button
            type="button"
            onClick={() => openPairingModal()}
            className="flex h-9 items-center gap-1.5 rounded-xs border border-[#F59E0B] bg-[#F59E0B]/15 px-2.5 text-xs font-medium text-[#F59E0B] hover:bg-[#F59E0B]/25"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Pair Device
          </button>
        ) : activeNativeDisplay ? (
          <button
            type="button"
            onClick={() => openSettings('outputs')}
            title="Manage HDMI / AirPlay outputs"
            className="flex h-9 items-center gap-1.5 rounded-xs border border-[#22C55E]/60 bg-[#22C55E]/15 px-2.5 text-xs font-semibold text-[#22C55E]"
          >
            <HdmiPort className="h-3.5 w-3.5" />
            <span>
              {activeNativeDisplay.transport === 'airplay-extended' ? 'AirPlay' : 'HDMI'} Live
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => openSettings('outputs')}
            title="Open Output Settings & Display Manager"
            className="flex h-9 items-center gap-1.5 rounded-xs border border-[#303640] bg-[#101216] px-2.5 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#3B82F6]"
          >
            {wirelessStatus === 'connected' ? (
              <Wifi className="h-3.5 w-3.5 text-[#22C55E]" />
            ) : caps.isNativeCapacitor ? (
              <Monitor className="h-3.5 w-3.5 text-[#9CA3AF]" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-[#F59E0B]" />
            )}
            <span className="hidden sm:inline">
              {wirelessStatus === 'connected'
                ? 'LAN Sync'
                : caps.isNativeCapacitor
                  ? 'Outputs'
                  : 'Offline Mode'}
            </span>
            {!caps.isNativeCapacitor && (
              <span className="rounded-xs bg-[#1C2027] px-1.5 py-0.5 text-[10px] text-[#9CA3AF] tabular-nums">
                {presence.connectedAudiences} out
              </span>
            )}
          </button>
        )}

        {!caps.isNativeCapacitor && (
          <a
            href="/output"
            target="_blank"
            rel="noopener noreferrer"
            title="Open independent audience display (/output)"
            className="hidden h-9 items-center gap-1.5 rounded-xs border border-[#303640] bg-[#101216] px-2.5 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#3B82F6] hover:text-[#3B82F6] md:flex"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Audience
          </a>
        )}

        <button
          type="button"
          onClick={() => openSettings('outputs')}
          aria-label="Open settings"
          title="Settings & Output Management"
          className="flex h-9 items-center gap-1.5 rounded-xs border border-[#303640] bg-[#101216] px-2.5 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#3B82F6]"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Settings</span>
        </button>
      </div>
    </header>
  );
};
