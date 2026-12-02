import React, { useEffect } from 'react';
import {
  BookOpen,
  Image as ImageIcon,
  LayoutTemplate,
  ListMusic,
  Music,
} from 'lucide-react';
import { useEngineStore, useSyncStore, useWorkspaceStore, type LeftSidebarTab } from '@/store';
import { PlaylistPanel } from '@/modules/playlists/PlaylistPanel';
import { SongLibraryPanel } from '@/modules/songs/SongLibraryPanel';
import { BibleLibraryPanel } from '@/modules/bible/BibleLibraryPanel';
import { MediaBinPanel } from '@/modules/media/MediaBinPanel';
import { TemplatesPanel } from '@/modules/templates/TemplatesPanel';
import { TopToolbar } from './TopToolbar';
import { ResizeHandle } from './ResizeHandle';
import { SlideGrid } from '@/ui/workspace/SlideGrid';
import { RightOutputSidebar } from '@/ui/output-deck/RightOutputSidebar';
import { SettingsModal } from '@/ui/modals/SettingsModal';
import { PairingPromptModal } from '@/ui/modals/PairingPromptModal';

const LEFT_NAV_ITEMS: Array<{
  id: LeftSidebarTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'songs', label: 'Songs', icon: Music },
  { id: 'bible', label: 'Bible', icon: BookOpen },
  { id: 'media', label: 'Media', icon: ImageIcon },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
];

export const WorkspaceShell: React.FC = () => {
  const isHydrated = useWorkspaceStore((s) => s.isHydrated);
  const hydrate = useWorkspaceStore((s) => s.hydrate);
  const leftTab = useWorkspaceStore((s) => s.leftTab);
  const setLeftTab = useWorkspaceStore((s) => s.setLeftTab);
  const mode = useWorkspaceStore((s) => s.mode);
  const setMode = useWorkspaceStore((s) => s.setMode);
  const openSettings = useWorkspaceStore((s) => s.openSettings);
  const toastMessage = useWorkspaceStore((s) => s.toastMessage);
  const clearToast = useWorkspaceStore((s) => s.clearToast);

  const leftSidebarWidth = useWorkspaceStore((s) => s.leftSidebarWidth);
  const rightSidebarWidth = useWorkspaceStore((s) => s.rightSidebarWidth);
  const bottomPanelHeight = useWorkspaceStore((s) => s.bottomPanelHeight);
  const bottomPanelCollapsed = useWorkspaceStore((s) => s.bottomPanelCollapsed);
  const setLeftSidebarWidth = useWorkspaceStore((s) => s.setLeftSidebarWidth);
  const setRightSidebarWidth = useWorkspaceStore((s) => s.setRightSidebarWidth);
  const setBottomPanelHeight = useWorkspaceStore((s) => s.setBottomPanelHeight);
  const persistLayoutSettings = useWorkspaceStore((s) => s.persistLayoutSettings);

  const nextSlide = useEngineStore((s) => s.nextSlide);
  const previousSlide = useEngineStore((s) => s.previousSlide);
  const toggleBlackout = useEngineStore((s) => s.toggleBlackout);
  const toggleTestPattern = useEngineStore((s) => s.toggleTestPattern);
  const restoreOutput = useEngineStore((s) => s.restoreOutput);
  const clearText = useEngineStore((s) => s.clearText);

  const initSync = useSyncStore((s) => s.initSync);

  useEffect(() => {
    void hydrate().then(() => {
      void initSync();
    });
  }, [hydrate, initSync]);

  // Production keyboard & iPad hardware keyboard shortcuts (disabled while typing inside inputs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const lower = e.key.toLowerCase();
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        nextSlide();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        previousSlide();
      } else if (lower === 'b') {
        e.preventDefault();
        toggleBlackout();
      } else if (lower === 'r') {
        e.preventDefault();
        restoreOutput();
      } else if (lower === 'c') {
        e.preventDefault();
        clearText();
      } else if (lower === 't') {
        e.preventDefault();
        toggleTestPattern();
      } else if (lower === 'e') {
        e.preventDefault();
        setMode(mode === 'live' ? 'edit' : 'live');
      } else if (lower === 'o') {
        e.preventDefault();
        openSettings('outputs');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    nextSlide,
    previousSlide,
    toggleBlackout,
    toggleTestPattern,
    restoreOutput,
    clearText,
    mode,
    setMode,
    openSettings,
  ]);

  if (!isHydrated) {
    return (
      <div className="wf-safe-shell flex h-screen w-screen items-center justify-center bg-[#101216] text-xs font-medium text-[#9CA3AF]">
        Loading WorshipFlow offline workspace…
      </div>
    );
  }

  return (
    <div className="wf-safe-shell flex h-screen w-screen flex-col overflow-hidden bg-[#101216] text-[#F5F5F5]">
      <TopToolbar />

      {/* Main Production Console Area (Left Sidebar | Center Slide Grid | Right Output Deck) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <aside
          aria-label="Library and playlists sidebar"
          style={{ width: `${leftSidebarWidth}px` }}
          className="flex shrink-0 overflow-hidden border-r border-[#303640] bg-[#1C2027]"
        >
          {/* Compact Vertical Icon Rail (44px Apple HIG touch targets) */}
          <nav
            aria-label="Library sections"
            className="flex w-13 shrink-0 flex-col items-center gap-1 border-r border-[#303640] bg-[#14171D] py-2"
          >
            {LEFT_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = leftTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLeftTab(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? 'page' : undefined}
                  className={`flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-xs text-[9px] font-medium transition-colors ${
                    active
                      ? 'bg-[#3B82F6]/20 text-[#3B82F6] ring-1 ring-[#3B82F6]/60'
                      : 'text-[#9CA3AF] hover:bg-[#1C2027] hover:text-[#F5F5F5]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="min-w-0 flex-1 overflow-hidden">
            {leftTab === 'playlists' && <PlaylistPanel />}
            {leftTab === 'songs' && <SongLibraryPanel />}
            {leftTab === 'bible' && <BibleLibraryPanel />}
            {leftTab === 'media' && <MediaBinPanel variant="sidebar" />}
            {leftTab === 'templates' && <TemplatesPanel />}
          </div>
        </aside>

        <ResizeHandle
          orientation="vertical"
          ariaLabel="Resize left sidebar"
          onDelta={(dx) => setLeftSidebarWidth(leftSidebarWidth + dx)}
          onResizeEnd={() => void persistLayoutSettings()}
        />

        {/* Center Workspace: Slide Grid + Bottom Media Bin */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <main className="flex min-h-0 flex-1 overflow-hidden">
            <SlideGrid />
          </main>

          {!bottomPanelCollapsed && (
            <ResizeHandle
              orientation="horizontal"
              ariaLabel="Resize bottom media panel"
              onDelta={(dy) => setBottomPanelHeight(bottomPanelHeight - dy)}
              onResizeEnd={() => void persistLayoutSettings()}
            />
          )}

          <section
            aria-label="Bottom media bin"
            style={{ height: bottomPanelCollapsed ? '41px' : `${bottomPanelHeight}px` }}
            className="shrink-0 overflow-hidden border-t border-[#303640]"
          >
            <MediaBinPanel variant="bottom" />
          </section>
        </div>

        <ResizeHandle
          orientation="vertical"
          ariaLabel="Resize right output panel"
          onDelta={(dx) => setRightSidebarWidth(rightSidebarWidth - dx)}
          onResizeEnd={() => void persistLayoutSettings()}
        />

        <div
          style={{ width: `${rightSidebarWidth}px` }}
          className="shrink-0 overflow-hidden border-l border-[#303640]"
        >
          <RightOutputSidebar />
        </div>
      </div>

      {/* Transient Toast Banner */}
      {toastMessage && (
        <div
          role="status"
          onClick={() => clearToast()}
          className="fixed bottom-4 left-16 z-40 cursor-pointer rounded-xs border border-[#3B82F6]/60 bg-[#1C2027] px-3 py-2 text-xs font-medium text-[#F5F5F5] shadow-xl"
        >
          {toastMessage}
        </div>
      )}

      <SettingsModal />
      <PairingPromptModal />
    </div>
  );
};
