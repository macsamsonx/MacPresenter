import React, { useMemo, useState } from 'react';
import { BookOpen, PlusCircle, Search } from 'lucide-react';
import { useWorkspaceStore } from '@/store';

export const BibleLibraryPanel: React.FC = () => {
  const passages = useWorkspaceStore((s) => s.biblePassages);
  const addBiblePassageToActiveService = useWorkspaceStore(
    (s) => s.addBiblePassageToActiveService,
  );

  const [query, setQuery] = useState('');
  const [versesPerSlide, setVersesPerSlide] = useState(2);
  const [expandedId, setExpandedId] = useState<string | null>(passages[0]?.id ?? null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return passages;
    return passages.filter(
      (p) =>
        `${p.book} ${p.chapter}`.toLowerCase().includes(q) ||
        p.verses.some((v) => v.text.toLowerCase().includes(q)),
    );
  }, [passages, query]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <div className="border-b border-[#303640] p-2.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-[#9CA3AF] uppercase">
            Bible Library (Offline)
          </span>
          <label className="flex items-center gap-1 text-[10px] text-[#9CA3AF]">
            <span>Verses/slide</span>
            <select
              aria-label="Verses per slide"
              value={versesPerSlide}
              onChange={(e) => setVersesPerSlide(Number(e.target.value))}
              className="h-6 rounded-xs border border-[#303640] bg-[#101216] px-1 text-[11px] text-[#F5F5F5]"
            >
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </label>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reference or keyword…"
            className="h-8 w-full rounded-xs border border-[#303640] bg-[#101216] pr-2 pl-8 text-xs text-[#F5F5F5] placeholder-[#9CA3AF]/60 focus:border-[#3B82F6] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
        {filtered.map((passage) => {
          const isExpanded = expandedId === passage.id;
          return (
            <div
              key={passage.id}
              className="rounded-xs border border-[#303640] bg-[#101216] transition-colors hover:border-[#F59E0B]/60"
            >
              <div className="flex items-center justify-between gap-2 p-2">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : passage.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-[#F5F5F5]">
                      {passage.book} {passage.chapter}
                    </div>
                    <div className="text-[10px] text-[#9CA3AF]">
                      {passage.verses.length} verses · Offline Sample
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void addBiblePassageToActiveService(passage.id, versesPerSlide)}
                  className="flex h-7 shrink-0 items-center gap-1 rounded-xs bg-[#3B82F6] px-2 text-[11px] font-medium text-white hover:bg-[#2563EB]"
                >
                  <PlusCircle className="h-3 w-3" />
                  Add
                </button>
              </div>

              {isExpanded && (
                <div className="border-t border-[#303640] bg-[#161920] px-2.5 py-2 text-[11px] leading-relaxed text-[#9CA3AF]">
                  {passage.verses.map((v) => (
                    <p key={v.verse} className="mb-1.5 last:mb-0">
                      <span className="mr-1 font-semibold text-[#F59E0B] tabular-nums">
                        {v.verse}
                      </span>
                      <span className="text-[#F5F5F5]/90">{v.text}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        <div className="rounded-xs border border-dashed border-[#303640] p-2 text-[10px] leading-relaxed text-[#9CA3AF]">
          Offline sample study passages included for Phase 1. Full USFX / OSIS offline Bible
          module import is planned for Phase 2.
        </div>
      </div>
    </div>
  );
};
