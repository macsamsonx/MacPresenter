import React from 'react';
import { LayoutTemplate, Plus, Wand2 } from 'lucide-react';
import type { Slide } from '@/types';
import { SlideStage } from '@/renderer';
import { useWorkspaceStore } from '@/store';

export const TemplatesPanel: React.FC = () => {
  const templates = useWorkspaceStore((s) => s.templates);
  const applyTemplateToActivePresentation = useWorkspaceStore(
    (s) => s.applyTemplateToActivePresentation,
  );
  const createServiceItemFromTemplate = useWorkspaceStore(
    (s) => s.createServiceItemFromTemplate,
  );

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-[#303640] p-2.5">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
          <LayoutTemplate className="h-3.5 w-3.5 text-[#3B82F6]" />
          Slide Templates ({templates.length})
        </div>
        <p className="mt-1 text-[10px] text-[#9CA3AF]">
          Apply consistent broadcast typography and backdrop styling to the active deck.
        </p>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-2">
        {templates.map((tpl) => {
          const previewSlide: Slide = {
            id: `preview-${tpl.id}`,
            label: tpl.name,
            sectionType: tpl.category === 'worship' ? 'verse' : tpl.category === 'custom' ? 'intro' : tpl.category,
            title: tpl.category === 'sermon' || tpl.category === 'scripture' ? tpl.name.toUpperCase() : '',
            body: 'We lift our voices\nIn quiet gratitude',
            footer: tpl.category === 'scripture' ? 'Psalms 23:1' : '',
            style: tpl.style,
          };

          return (
            <div
              key={tpl.id}
              className="overflow-hidden rounded-xs border border-[#303640] bg-[#101216]"
            >
              <SlideStage
                slide={previewSlide}
                background={tpl.defaultBackground}
                animateMotion={false}
              />
              <div className="p-2">
                <div className="text-xs font-semibold text-[#F5F5F5]">{tpl.name}</div>
                <p className="mt-0.5 text-[10px] leading-snug text-[#9CA3AF]">
                  {tpl.description}
                </p>
                <div className="mt-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void applyTemplateToActivePresentation(tpl.id)}
                    className="flex h-7 flex-1 items-center justify-center gap-1 rounded-xs bg-[#3B82F6] text-[11px] font-medium text-white hover:bg-[#2563EB]"
                  >
                    <Wand2 className="h-3 w-3" />
                    Apply Style
                  </button>
                  <button
                    type="button"
                    onClick={() => void createServiceItemFromTemplate(tpl.id)}
                    className="flex h-7 items-center justify-center gap-1 rounded-xs border border-[#303640] bg-[#1C2027] px-2 text-[11px] font-medium text-[#F5F5F5] hover:border-[#3B82F6]"
                  >
                    <Plus className="h-3 w-3" />
                    New Deck
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
