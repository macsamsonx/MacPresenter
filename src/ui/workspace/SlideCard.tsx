import React from 'react';
import { ArrowLeft, ArrowRight, Copy, Play, Trash2 } from 'lucide-react';
import type { MediaBackgroundRef, Slide } from '@/types';
import { SECTION_METADATA } from '@/types';
import { SlideStage } from '@/renderer';

interface SlideCardProps {
  slide: Slide;
  index: number;
  totalSlides: number;
  isLive: boolean;
  isNext: boolean;
  isSelected: boolean;
  mode: 'live' | 'edit';
  fallbackBackground: MediaBackgroundRef | null;
  resolveAssetUrl: (ref: MediaBackgroundRef) => string | undefined;
  onActivate: () => void;
  onSendLive: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMovePrev: () => void;
  onMoveNext: () => void;
  onDragStart: () => void;
  onDropOnCard: () => void;
}

export const SlideCard: React.FC<SlideCardProps> = ({
  slide,
  index,
  totalSlides,
  isLive,
  isNext,
  isSelected,
  mode,
  fallbackBackground,
  resolveAssetUrl,
  onActivate,
  onSendLive,
  onDuplicate,
  onDelete,
  onMovePrev,
  onMoveNext,
  onDragStart,
  onDropOnCard,
}) => {
  const sectionMeta = SECTION_METADATA[slide.sectionType] ?? SECTION_METADATA.verse;

  const ringClass = isLive
    ? 'border-[#22C55E] ring-2 ring-[#22C55E]/70'
    : isSelected && mode === 'edit'
      ? 'border-[#3B82F6] ring-2 ring-[#3B82F6]/60'
      : isNext
        ? 'border-[#F59E0B] ring-1 ring-[#F59E0B]/70'
        : isSelected
          ? 'border-[#3B82F6]'
          : 'border-[#303640] hover:border-[#4B5563]';

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDropOnCard}
      data-testid={`slide-card-${slide.id}`}
      className={`group flex flex-col overflow-hidden rounded-xs border bg-[#1C2027] transition-all duration-150 ${ringClass}`}
    >
      {/* ProPresenter-style Color-Coded Section Header */}
      <div
        className="flex h-6 items-center justify-between gap-1.5 px-2 text-[10px] font-semibold tracking-wide text-white"
        style={{ backgroundColor: sectionMeta.color }}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="rounded-xs bg-black/30 px-1 py-0.5 font-mono text-[9px] tabular-nums">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className="truncate">{slide.label}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isLive && (
            <span className="rounded-xs bg-[#22C55E] px-1 py-0.5 text-[9px] font-bold text-black uppercase">
              LIVE
            </span>
          )}
          {!isLive && isNext && (
            <span className="rounded-xs bg-[#F59E0B] px-1 py-0.5 text-[9px] font-bold text-black uppercase">
              NEXT
            </span>
          )}
        </div>
      </div>

      {/* True 16:9 Scaled Slide Preview */}
      <button
        type="button"
        onClick={onActivate}
        aria-label={`Slide ${index + 1}: ${slide.label}`}
        className="relative block w-full cursor-pointer text-left focus:outline-none"
      >
        <SlideStage
          slide={slide}
          background={fallbackBackground}
          resolveAssetUrl={resolveAssetUrl}
          animateMotion={false}
        />
      </button>

      {/* Compact Control Footer */}
      <div className="flex h-7 items-center justify-between gap-1 border-t border-[#303640] bg-[#101216] px-1.5">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={index === 0}
            onClick={onMovePrev}
            title="Move slide earlier"
            aria-label={`Move ${slide.label} earlier`}
            className="flex h-5 w-5 items-center justify-center rounded-xs text-[#9CA3AF] hover:bg-[#1C2027] hover:text-[#F5F5F5] disabled:opacity-25"
          >
            <ArrowLeft className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={index === totalSlides - 1}
            onClick={onMoveNext}
            title="Move slide later"
            aria-label={`Move ${slide.label} later`}
            className="flex h-5 w-5 items-center justify-center rounded-xs text-[#9CA3AF] hover:bg-[#1C2027] hover:text-[#F5F5F5] disabled:opacity-25"
          >
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          {mode === 'edit' && (
            <button
              type="button"
              onClick={onSendLive}
              title="Send this slide live"
              aria-label={`Send ${slide.label} live`}
              className="flex h-5 items-center gap-0.5 rounded-xs bg-[#22C55E]/20 px-1.5 text-[9px] font-semibold text-[#22C55E] hover:bg-[#22C55E] hover:text-black"
            >
              <Play className="h-2.5 w-2.5" />
              Live
            </button>
          )}
          <button
            type="button"
            onClick={onDuplicate}
            title="Duplicate slide"
            aria-label={`Duplicate ${slide.label}`}
            className="flex h-5 w-5 items-center justify-center rounded-xs text-[#9CA3AF] hover:bg-[#1C2027] hover:text-[#F5F5F5]"
          >
            <Copy className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={totalSlides <= 1}
            onClick={onDelete}
            title="Delete slide"
            aria-label={`Delete ${slide.label}`}
            className="flex h-5 w-5 items-center justify-center rounded-xs text-[#9CA3AF] hover:bg-[#1C2027] hover:text-[#EF4444] disabled:opacity-25"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
