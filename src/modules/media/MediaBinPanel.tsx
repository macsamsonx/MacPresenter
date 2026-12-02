import React, { useMemo, useRef } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Film,
  Image as ImageIcon,
  Palette,
  Trash2,
  Upload,
} from 'lucide-react';
import type { MediaAsset, MediaFilterCategory } from '@/types';
import { useEngineStore, useWorkspaceStore } from '@/store';
import { ACCEPTED_MEDIA_MIME_TYPES } from '@/native/nativeFileBridge';
import { BUILTIN_BACKDROPS } from './builtinAssets';
import { getOrCreateAssetObjectUrl } from './mediaImporter';

interface MediaBinPanelProps {
  variant: 'bottom' | 'sidebar';
}

const FILTER_TABS: Array<{ id: MediaFilterCategory; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'all', label: 'All Media', icon: ImageIcon },
  { id: 'image', label: 'Image Backgrounds', icon: ImageIcon },
  { id: 'video', label: 'Video Backgrounds', icon: Film },
  { id: 'solid', label: 'Solid Colors', icon: Palette },
];

const MediaTilePreview: React.FC<{ asset: MediaAsset }> = ({ asset }) => {
  if (asset.kind === 'solid') {
    return (
      <div
        className="h-full w-full"
        style={{ backgroundColor: asset.color ?? '#0A0C10' }}
      />
    );
  }

  if (asset.kind === 'motion') {
    const def = asset.builtinKey ? BUILTIN_BACKDROPS[asset.builtinKey] : undefined;
    return (
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden"
        style={{ backgroundColor: def?.previewBg ?? '#111B2E' }}
      >
        <div
          className="absolute inset-0 opacity-75"
          style={{
            background:
              def?.motionVariant === 'horizon-pulse'
                ? 'radial-gradient(circle at 50% 60%, rgba(245,158,11,0.45), transparent 70%)'
                : def?.motionVariant === 'deep-indigo-waves'
                  ? 'radial-gradient(circle at 38% 42%, rgba(99,102,241,0.45), transparent 72%)'
                  : 'radial-gradient(circle at 46% 38%, rgba(59,130,246,0.45), transparent 72%)',
          }}
        />
        <span className="relative z-10 rounded-xs bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-[#F5F5F5] uppercase">
          Motion
        </span>
      </div>
    );
  }

  if (asset.kind === 'image') {
    const builtin = asset.builtinKey ? BUILTIN_BACKDROPS[asset.builtinKey] : undefined;
    const src = asset.isBuiltin ? builtin?.svgDataUri : getOrCreateAssetObjectUrl(asset);
    if (!src) {
      return <div className="h-full w-full bg-[#101216]" />;
    }
    return <img src={src} alt={asset.name} draggable={false} className="h-full w-full object-cover" />;
  }

  // Imported HTML5 video background
  const videoSrc = getOrCreateAssetObjectUrl(asset);
  return (
    <div className="relative h-full w-full bg-black">
      {videoSrc && (
        <video
          src={videoSrc}
          muted
          playsInline
          preload="metadata"
          className="h-full w-full object-cover"
        />
      )}
      <span className="absolute right-1 bottom-1 rounded-xs bg-black/80 px-1 py-0.5 text-[9px] font-semibold text-[#F5F5F5] uppercase">
        MP4/Video
      </span>
    </div>
  );
};

export const MediaBinPanel: React.FC<MediaBinPanelProps> = ({ variant }) => {
  const mediaAssets = useWorkspaceStore((s) => s.mediaAssets);
  const mediaFilter = useWorkspaceStore((s) => s.mediaFilter);
  const setMediaFilter = useWorkspaceStore((s) => s.setMediaFilter);
  const importMediaFiles = useWorkspaceStore((s) => s.importMediaFiles);
  const deleteMediaAsset = useWorkspaceStore((s) => s.deleteMediaAsset);
  const applyMediaAssetToOutput = useWorkspaceStore((s) => s.applyMediaAssetToOutput);
  const applyMediaAssetToSelectedSlide = useWorkspaceStore((s) => s.applyMediaAssetToSelectedSlide);
  const mode = useWorkspaceStore((s) => s.mode);
  const bottomPanelCollapsed = useWorkspaceStore((s) => s.bottomPanelCollapsed);
  const toggleBottomPanelCollapsed = useWorkspaceStore((s) => s.toggleBottomPanelCollapsed);

  const activeBackground = useEngineStore((s) => s.outputState.background);
  const backgroundVisible = useEngineStore((s) => s.outputState.layers.backgroundVisible);
  const clearBackground = useEngineStore((s) => s.clearBackground);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredAssets = useMemo(() => {
    if (mediaFilter === 'all') return mediaAssets;
    return mediaAssets.filter((asset) => asset.category === mediaFilter);
  }, [mediaAssets, mediaFilter]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await importMediaFiles(e.target.files);
      e.target.value = '';
    }
  };

  const isBottom = variant === 'bottom';

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#1C2027]">
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_MEDIA_MIME_TYPES}
        multiple
        onChange={(e) => void handleFileChange(e)}
        className="hidden"
        aria-label="Import media files"
      />

      {/* Header / Filter Bar */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-[#303640] px-2.5">
        <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
          {isBottom && (
            <span className="mr-1 shrink-0 text-[10px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
              Media
            </span>
          )}
          {FILTER_TABS.map((tab) => {
            const active = mediaFilter === tab.id;
            const shortLabel =
              tab.id === 'all'
                ? 'All'
                : tab.id === 'image'
                  ? 'Images'
                  : tab.id === 'video'
                    ? 'Videos'
                    : 'Solids';
            return (
              <button
                key={tab.id}
                type="button"
                title={tab.label}
                onClick={() => setMediaFilter(tab.id)}
                className={`h-6 shrink-0 rounded-xs px-2 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[#3B82F6] text-white'
                    : 'border border-transparent text-[#9CA3AF] hover:border-[#303640] hover:bg-[#101216] hover:text-[#F5F5F5]'
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isBottom && (
            <button
              type="button"
              onClick={() => clearBackground()}
              title="Clear active background layer"
              className="h-6 rounded-xs border border-[#303640] bg-[#101216] px-2 text-[10px] font-medium text-[#9CA3AF] hover:border-[#F59E0B] hover:text-[#F5F5F5]"
            >
              Clear BG
            </button>
          )}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-6 items-center gap-1 rounded-xs border border-[#3B82F6]/60 bg-[#3B82F6]/15 px-2 text-[10px] font-medium text-[#F5F5F5] transition-colors hover:bg-[#3B82F6]"
          >
            <Upload className="h-3 w-3" />
            Import
          </button>
          {isBottom && (
            <button
              type="button"
              onClick={() => toggleBottomPanelCollapsed()}
              title={bottomPanelCollapsed ? 'Expand media panel' : 'Collapse media panel'}
              className="flex h-6 w-6 items-center justify-center rounded-xs border border-[#303640] bg-[#101216] text-[#9CA3AF] hover:text-[#F5F5F5]"
            >
              {bottomPanelCollapsed ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Media Assets Strip / Grid */}
      {(!isBottom || !bottomPanelCollapsed) && (
        <div
          className={
            isBottom
              ? 'flex flex-1 items-center gap-2 overflow-x-auto overflow-y-hidden px-2.5 py-2'
              : 'grid flex-1 grid-cols-2 content-start gap-2 overflow-y-auto p-2'
          }
        >
          {filteredAssets.map((asset) => {
            const isActiveBg =
              backgroundVisible && activeBackground?.assetId === asset.id;

            return (
              <div
                key={asset.id}
                className={`group relative flex flex-col overflow-hidden rounded-xs border bg-[#101216] transition-colors ${
                  isBottom ? 'w-[144px] shrink-0' : 'w-full'
                } ${
                  isActiveBg
                    ? 'border-[#22C55E] ring-1 ring-[#22C55E]'
                    : 'border-[#303640] hover:border-[#3B82F6]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => applyMediaAssetToOutput(asset.id)}
                  title={`Click to send "${asset.name}" to live background`}
                  className="relative aspect-video w-full overflow-hidden text-left"
                >
                  <MediaTilePreview asset={asset} />
                  {asset.missing ? (
                    <span className="absolute top-1 left-1 rounded-xs bg-[#EF4444] px-1 py-0.5 text-[9px] font-bold tracking-wider text-white uppercase">
                      MISSING
                    </span>
                  ) : isActiveBg ? (
                    <span className="absolute top-1 left-1 rounded-xs bg-[#22C55E] px-1 py-0.5 text-[9px] font-bold tracking-wider text-black uppercase">
                      LIVE BG
                    </span>
                  ) : null}
                </button>

                <div className="flex items-center justify-between gap-1 px-1.5 py-1">
                  <span className="truncate text-[10px] font-medium text-[#F5F5F5]">
                    {asset.name}
                  </span>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {mode === 'edit' && (
                      <button
                        type="button"
                        onClick={() => void applyMediaAssetToSelectedSlide(asset.id)}
                        title="Bind as selected slide background override"
                        className="rounded-xs bg-[#1C2027] px-1 py-0.5 text-[9px] font-medium text-[#3B82F6] hover:bg-[#3B82F6] hover:text-white"
                      >
                        Slide
                      </button>
                    )}
                    {!asset.isBuiltin && (
                      <button
                        type="button"
                        onClick={() => void deleteMediaAsset(asset.id)}
                        title={`Delete imported media "${asset.name}"`}
                        className="flex h-5 w-5 items-center justify-center rounded-xs text-[#9CA3AF] hover:text-[#EF4444]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {filteredAssets.length === 0 && (
            <div className="flex w-full items-center justify-center py-4 text-xs text-[#9CA3AF]">
              No assets in this category yet. Click Import Media to add local images or videos.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
