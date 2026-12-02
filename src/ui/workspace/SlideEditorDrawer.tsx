import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Play,
  X,
} from 'lucide-react';
import type { Slide, SlideSectionType, TextAlign, VerticalAlign } from '@/types';
import { SECTION_METADATA } from '@/types';

interface SlideEditorDrawerProps {
  slide: Slide;
  onUpdate: (patch: Partial<Slide>) => void;
  onSendLive: () => void;
  onClearBackgroundOverride: () => void;
  onCloseEditMode: () => void;
}

const SECTION_TYPES = Object.keys(SECTION_METADATA) as SlideSectionType[];

export const SlideEditorDrawer: React.FC<SlideEditorDrawerProps> = ({
  slide,
  onUpdate,
  onSendLive,
  onClearBackgroundOverride,
  onCloseEditMode,
}) => {
  return (
    <aside
      aria-label="Slide editor"
      className="flex w-[310px] shrink-0 flex-col border-l border-[#303640] bg-[#1C2027] overflow-hidden"
    >
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#303640] px-3">
        <span className="text-[11px] font-semibold tracking-wider text-[#3B82F6] uppercase">
          Slide Inspector
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSendLive}
            className="flex h-6 items-center gap-1 rounded-xs bg-[#22C55E] px-2 text-[10px] font-bold text-black hover:bg-[#16A34A]"
          >
            <Play className="h-3 w-3" />
            Send Live
          </button>
          <button
            type="button"
            onClick={onCloseEditMode}
            title="Return to Live Mode"
            className="flex h-6 w-6 items-center justify-center rounded-xs text-[#9CA3AF] hover:bg-[#101216] hover:text-[#F5F5F5]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3 text-xs">
        {/* Section & Label */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10px] font-semibold text-[#9CA3AF] uppercase">
              Section Type
            </label>
            <select
              aria-label="Slide section type"
              value={slide.sectionType}
              onChange={(e) => onUpdate({ sectionType: e.target.value as SlideSectionType })}
              className="h-8 w-full rounded-xs border border-[#303640] bg-[#101216] px-2 text-xs text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
            >
              {SECTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {SECTION_METADATA[type].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-semibold text-[#9CA3AF] uppercase">
              Slide Label
            </label>
            <input
              type="text"
              aria-label="Slide label"
              value={slide.label}
              onChange={(e) => onUpdate({ label: e.target.value })}
              className="h-8 w-full rounded-xs border border-[#303640] bg-[#101216] px-2 text-xs text-[#F5F5F5] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>
        </div>

        {/* Title / Heading */}
        <div>
          <label className="mb-1 block text-[10px] font-semibold text-[#9CA3AF] uppercase">
            Header / Title (Optional)
          </label>
          <input
            type="text"
            aria-label="Slide header"
            value={slide.title ?? ''}
            onChange={(e) => onUpdate({ title: e.target.value })}
            placeholder="e.g., PSALMS 23:1-2"
            className="h-8 w-full rounded-xs border border-[#303640] bg-[#101216] px-2 text-xs text-[#F5F5F5] placeholder-[#9CA3AF]/50 focus:border-[#3B82F6] focus:outline-none"
          />
        </div>

        {/* Main Body Text */}
        <div>
          <label className="mb-1 block text-[10px] font-semibold text-[#9CA3AF] uppercase">
            Slide Text
          </label>
          <textarea
            rows={5}
            aria-label="Slide body text"
            value={slide.body}
            onChange={(e) => onUpdate({ body: e.target.value })}
            placeholder="Enter lyrics, scripture, or sermon text…"
            className="w-full rounded-xs border border-[#303640] bg-[#101216] p-2 font-sans text-xs leading-relaxed text-[#F5F5F5] placeholder-[#9CA3AF]/50 focus:border-[#3B82F6] focus:outline-none"
          />
        </div>

        {/* Footer / Reference */}
        <div>
          <label className="mb-1 block text-[10px] font-semibold text-[#9CA3AF] uppercase">
            Footer / Credit (Optional)
          </label>
          <input
            type="text"
            aria-label="Slide footer"
            value={slide.footer ?? ''}
            onChange={(e) => onUpdate({ footer: e.target.value })}
            placeholder="Song credit or reference"
            className="h-8 w-full rounded-xs border border-[#303640] bg-[#101216] px-2 text-xs text-[#F5F5F5] placeholder-[#9CA3AF]/50 focus:border-[#3B82F6] focus:outline-none"
          />
        </div>

        {/* Typography & Alignment Controls */}
        <div className="space-y-2.5 border-t border-[#303640] pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-[#9CA3AF] uppercase">
              Font Size
            </span>
            <span className="font-mono text-[11px] text-[#F5F5F5] tabular-nums">
              {slide.style.fontSize}px
            </span>
          </div>
          <input
            type="range"
            min={36}
            max={108}
            step={2}
            aria-label="Slide font size"
            value={slide.style.fontSize}
            onChange={(e) =>
              onUpdate({ style: { ...slide.style, fontSize: Number(e.target.value) } })
            }
            className="w-full accent-[#3B82F6]"
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className="mb-1 block text-[10px] font-semibold text-[#9CA3AF] uppercase">
                Horizontal
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(['left', 'center', 'right'] as TextAlign[]).map((align) => {
                  const Icon =
                    align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight;
                  const active = slide.style.align === align;
                  return (
                    <button
                      key={align}
                      type="button"
                      onClick={() => onUpdate({ style: { ...slide.style, align } })}
                      className={`flex h-7 items-center justify-center rounded-xs border ${
                        active
                          ? 'border-[#3B82F6] bg-[#3B82F6]/20 text-[#3B82F6]'
                          : 'border-[#303640] bg-[#101216] text-[#9CA3AF] hover:text-[#F5F5F5]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="mb-1 block text-[10px] font-semibold text-[#9CA3AF] uppercase">
                Vertical
              </span>
              <select
                aria-label="Vertical alignment"
                value={slide.style.verticalAlign}
                onChange={(e) =>
                  onUpdate({
                    style: { ...slide.style, verticalAlign: e.target.value as VerticalAlign },
                  })
                }
                className="h-7 w-full rounded-xs border border-[#303640] bg-[#101216] px-2 text-xs text-[#F5F5F5]"
              >
                <option value="top">Top</option>
                <option value="middle">Middle</option>
                <option value="bottom">Bottom</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[#F5F5F5]">
              <input
                type="checkbox"
                checked={Boolean(slide.style.uppercase)}
                onChange={(e) =>
                  onUpdate({ style: { ...slide.style, uppercase: e.target.checked } })
                }
                className="accent-[#3B82F6]"
              />
              Uppercase
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-[#F5F5F5]">
              <input
                type="checkbox"
                checked={slide.style.shadow !== false}
                onChange={(e) =>
                  onUpdate({ style: { ...slide.style, shadow: e.target.checked } })
                }
                className="accent-[#3B82F6]"
              />
              Drop Shadow
            </label>
          </div>
        </div>

        {/* Per-Slide Background Override */}
        <div className="border-t border-[#303640] pt-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[10px] font-semibold text-[#9CA3AF] uppercase">
              Slide Background Override
            </span>
            {slide.backgroundOverride && (
              <button
                type="button"
                onClick={onClearBackgroundOverride}
                className="text-[10px] text-[#EF4444] hover:underline"
              >
                Reset
              </button>
            )}
          </div>
          <div className="rounded-xs border border-[#303640] bg-[#101216] px-2 py-1.5 text-[11px] text-[#9CA3AF]">
            {slide.backgroundOverride
              ? `Pinned: ${slide.backgroundOverride.name}`
              : 'Inherits live Media Bin background. Use "Slide" button in Media Bin to pin a custom background.'}
          </div>
        </div>
      </div>
    </aside>
  );
};
