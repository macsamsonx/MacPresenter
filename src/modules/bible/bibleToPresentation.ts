import type { BiblePassage, Presentation, Slide } from '@/types';
import { createSlide, DEFAULT_SLIDE_STYLE } from '@/engine/slideUtils';

export function buildPresentationFromBiblePassage(
  passage: BiblePassage,
  versesPerSlide = 2,
): Presentation {
  const now = Date.now();
  const safePerSlide = Math.max(1, Math.min(4, versesPerSlide));
  const slides: Slide[] = [];

  for (let i = 0; i < passage.verses.length; i += safePerSlide) {
    const chunk = passage.verses.slice(i, i + safePerSlide);
    const firstVerse = chunk[0].verse;
    const lastVerse = chunk[chunk.length - 1].verse;
    const rangeLabel =
      firstVerse === lastVerse
        ? `${passage.book} ${passage.chapter}:${firstVerse}`
        : `${passage.book} ${passage.chapter}:${firstVerse}–${lastVerse}`;

    const body = chunk.map((v) => `${v.verse}  ${v.text}`).join('\n\n');

    slides.push(
      createSlide({
        label: rangeLabel,
        sectionType: 'scripture',
        title: rangeLabel,
        body,
        footer: passage.translation,
        style: {
          ...DEFAULT_SLIDE_STYLE,
          fontSize: 56,
          fontWeight: 500,
          align: 'left',
          verticalAlign: 'middle',
          scrimOpacity: 0.36,
        },
      }),
    );
  }

  return {
    id: `pres-bible-${passage.id}-${now.toString(36)}`,
    title: `${passage.book} ${passage.chapter}`,
    subtitle: passage.translation,
    category: 'scripture',
    slides,
    defaultBackground: {
      assetId: 'media-builtin-warm-stone',
      name: 'Warm Sanctuary Stone',
      kind: 'image',
      builtinKey: 'warm-stone',
    },
    createdAt: now,
    updatedAt: now,
  };
}
