import React, { useMemo, useState } from 'react';
import { Copy, Minus, Plus, Trash2 } from 'lucide-react';
import { SECTION_METADATA } from '@/types';
import { useEngineStore, useWorkspaceStore } from '@/store';
import { SlideCard } from './SlideCard';
import { SlideEditorDrawer } from './SlideEditorDrawer';

export const SlideGrid: React.FC = () => {
  const playlists = useWorkspaceStore((s) => s.playlists);
  const presentations = useWorkspaceStore((s) => s.presentations);
  const activePlaylistId = useWorkspaceStore((s) => s.activePlaylistId);
  const activeServiceItemId = useWorkspaceStore((s) => s.activeServiceItemId);
  const selectedSlideId = useWorkspaceStore((s) => s.selectedSlideId);
  const mode = useWorkspaceStore((s) => s.mode);
  const setMode = useWorkspaceStore((s) => s.setMode);
  const slideGridScale = useWorkspaceStore((s) => s.slideGridScale);
  const setSlideGridScale = useWorkspaceStore((s) => s.setSlideGridScale);

  const selectSlide = useWorkspaceStore((s) => s.selectSlide);
  const triggerSlideLive = useWorkspaceStore((s) => s.triggerSlideLive);
  const addSlide = useWorkspaceStore((s) => s.addSlide);
  const duplicateSlide = useWorkspaceStore((s) => s.duplicateSlide);
  const deleteSlide = useWorkspaceStore((s) => s.deleteSlide);
  const reorderSlides = useWorkspaceStore((s) => s.reorderSlides);
  const updateSlide = useWorkspaceStore((s) => s.updateSlide);
  const applyMediaAssetToSelectedSlide = useWorkspaceStore((s) => s.applyMediaAssetToSelectedSlide);
  const resolveBackgroundUrl = useWorkspaceStore((s) => s.resolveBackgroundUrl);

  const outputState = useEngineStore((s) => s.outputState);

  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const activePlaylist =
    playlists.find((p) => p.id === activePlaylistId) ?? playlists[0] ?? null;
  const activeItem =
    activePlaylist?.items.find((i) => i.id === activeServiceItemId) ??
    activePlaylist?.items[0] ??
    null;
  const presentation = activeItem ? presentations[activeItem.presentationId] ?? null : null;

  const selectedSlide = useMemo(() => {
    if (!presentation) return null;
    return (
      presentation.slides.find((s) => s.id === selectedSlideId) ??
      presentation.slides[0] ??
      null
    );
  }, [presentation, selectedSlideId]);

  // Distinct verse/chorus/section pills for rapid worship navigation
  const sectionGroups = useMemo(() => {
    if (!presentation) return [];
    return presentation.slides.map((slide) => ({
      id: slide.id,
      label: slide.label,
      color: SECTION_METADATA[slide.sectionType]?.color ?? '#3B82F6',
    }));
  }, [presentation]);

  const cardMinWidth = Math.round(212 * slideGridScale);

  if (!presentation) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#101216] p-6 text-sm text-[#9CA3AF]">
        Select or create a service item from the left sidebar to begin presenting.
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[#101216]">
      {/* Center Workspace Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#303640] bg-[#1C2027] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-sm font-semibold text-[#F5F5F5]">{presentation.title}</h1>
          <span className="rounded-xs border border-[#303640] bg-[#101216] px-1.5 py-0.5 text-[10px] font-medium text-[#9CA3AF] tabular-nums">
            {presentation.slides.length} {presentation.slides.length === 1 ? 'slide' : 'slides'}
          </span>
          <span
            className={`hidden rounded-xs px-1.5 py-0.5 text-[10px] font-semibold uppercase sm:inline ${
              mode === 'live'
                ? 'bg-[#22C55E]/15 text-[#22C55E]'
                : 'bg-[#3B82F6]/15 text-[#3B82F6]'
            }`}
          >
            {mode === 'live' ? 'Tap slide → Live' : 'Tap slide → Edit'}
          </span>
        </div>

        {/* Slide CRUD + Grid Scale Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void addSlide()}
            className="flex h-7 items-center gap-1 rounded-xs bg-[#3B82F6] px-2.5 text-xs font-medium text-white transition-colors hover:bg-[#2563EB]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Slide
          </button>
          <button
            type="button"
            disabled={!selectedSlide}
            onClick={() => selectedSlide && void duplicateSlide(selectedSlide.id)}
            title="Duplicate selected slide"
            className="flex h-7 items-center gap-1 rounded-xs border border-[#303640] bg-[#101216] px-2 text-xs font-medium text-[#F5F5F5] transition-colors hover:border-[#3B82F6] disabled:opacity-40"
          >
            <Copy className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Duplicate</span>
          </button>
          <button
            type="button"
            disabled={!selectedSlide || presentation.slides.length <= 1}
            onClick={() => selectedSlide && void deleteSlide(selectedSlide.id)}
            title="Delete selected slide"
            className="flex h-7 items-center gap-1 rounded-xs border border-[#303640] bg-[#101216] px-2 text-xs font-medium text-[#9CA3AF] transition-colors hover:border-[#EF4444] hover:text-[#EF4444] disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Delete</span>
          </button>

          <div className="mx-1 h-4 w-px bg-[#303640]" />

          <div className="flex items-center rounded-xs border border-[#303640] bg-[#101216]">
            <button
              type="button"
              onClick={() => setSlideGridScale(slideGridScale - 0.15)}
              title="Smaller slide thumbnails"
              aria-label="Zoom out slide grid"
              className="flex h-7 w-7 items-center justify-center text-[#9CA3AF] hover:text-[#F5F5F5]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="px-1 font-mono text-[10px] text-[#9CA3AF] tabular-nums">
              {Math.round(slideGridScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setSlideGridScale(slideGridScale + 0.15)}
              title="Larger slide thumbnails"
              aria-label="Zoom in slide grid"
              className="flex h-7 w-7 items-center justify-center text-[#9CA3AF] hover:text-[#F5F5F5]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Rapid Section Organization Strip (Verse / Chorus / Bridge / Sermon Points) */}
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#303640] bg-[#14171D] px-3 py-1.5">
        <span className="shrink-0 text-[10px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
          Sections
        </span>
        {sectionGroups.map((sec) => {
          const isLive = outputState.liveSlide?.id === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => (mode === 'live' ? triggerSlideLive(sec.id) : selectSlide(sec.id))}
              className={`flex h-6 shrink-0 items-center gap-1.5 rounded-xs border px-2 text-[10px] font-medium transition-colors ${
                isLive
                  ? 'border-[#22C55E] bg-[#22C55E]/20 text-[#F5F5F5]'
                  : 'border-[#303640] bg-[#1C2027] text-[#F5F5F5] hover:border-[#3B82F6]'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: sec.color }}
              />
              {sec.label}
            </button>
          );
        })}
      </div>

      {/* Main Grid + Optional Slide Inspector Drawer (in Edit Mode) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex-1 overflow-y-auto p-3">
          <div
            className="grid gap-3"
            style={{
              gridTemplateColumns: `repeat(auto-fill, minmax(${cardMinWidth}px, 1fr))`,
            }}
          >
            {presentation.slides.map((slide, idx) => {
              const isLive = outputState.liveSlide?.id === slide.id;
              const isNext = outputState.nextSlide?.id === slide.id;
              const isSelected = selectedSlide?.id === slide.id;

              return (
                <SlideCard
                  key={slide.id}
                  slide={slide}
                  index={idx}
                  totalSlides={presentation.slides.length}
                  isLive={isLive}
                  isNext={isNext}
                  isSelected={isSelected}
                  mode={mode}
                  fallbackBackground={outputState.background ?? presentation.defaultBackground ?? null}
                  resolveAssetUrl={resolveBackgroundUrl}
                  onActivate={() => {
                    if (mode === 'live') {
                      triggerSlideLive(slide.id);
                    } else {
                      selectSlide(slide.id);
                    }
                  }}
                  onSendLive={() => triggerSlideLive(slide.id)}
                  onDuplicate={() => void duplicateSlide(slide.id)}
                  onDelete={() => void deleteSlide(slide.id)}
                  onMovePrev={() => void reorderSlides(idx, idx - 1)}
                  onMoveNext={() => void reorderSlides(idx, idx + 1)}
                  onDragStart={() => setDragIndex(idx)}
                  onDropOnCard={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      void reorderSlides(dragIndex, idx);
                    }
                    setDragIndex(null);
                  }}
                />
              );
            })}
          </div>
        </div>

        {mode === 'edit' && selectedSlide && (
          <SlideEditorDrawer
            slide={selectedSlide}
            onUpdate={(patch) => void updateSlide(selectedSlide.id, patch)}
            onSendLive={() => triggerSlideLive(selectedSlide.id)}
            onClearBackgroundOverride={() => void applyMediaAssetToSelectedSlide(null)}
            onCloseEditMode={() => setMode('live')}
          />
        )}
      </div>
    </div>
  );
};
