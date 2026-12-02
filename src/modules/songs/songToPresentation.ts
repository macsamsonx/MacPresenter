import type { MediaBackgroundRef, Presentation, Slide, SongRecord } from '@/types';
import { createSlide, DEFAULT_SLIDE_STYLE } from '@/engine/slideUtils';
import { DEFAULT_BACKGROUND_REF } from '@/modules/media/builtinAssets';

export function buildPresentationFromSong(
  song: SongRecord,
  background: MediaBackgroundRef = DEFAULT_BACKGROUND_REF,
): Presentation {
  const now = Date.now();
  const titleSlide: Slide = createSlide({
    label: 'Title',
    sectionType: 'intro',
    title: song.title,
    body: song.author,
    footer: song.keySignature ? `Key of ${song.keySignature}` : song.copyrightNote,
    style: {
      ...DEFAULT_SLIDE_STYLE,
      fontSize: 52,
      fontWeight: 500,
    },
  });

  const sectionSlides: Slide[] = song.sections.map((section) =>
    createSlide({
      label: section.label,
      sectionType: section.sectionType,
      body: section.lyrics,
      footer: `${song.title} · ${section.label}`,
      style: {
        ...DEFAULT_SLIDE_STYLE,
        fontSize: 74,
        fontWeight: 600,
      },
    }),
  );

  return {
    id: `pres-song-${song.id}-${now.toString(36)}`,
    title: song.title,
    subtitle: song.author,
    category: 'worship',
    slides: [titleSlide, ...sectionSlides],
    defaultBackground: background,
    createdAt: now,
    updatedAt: now,
  };
}
