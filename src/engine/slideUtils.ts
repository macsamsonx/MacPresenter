import type { Slide, SlideSectionType, SlideStyle } from '@/types';

export const DEFAULT_SLIDE_STYLE: SlideStyle = {
  fontSize: 70,
  fontWeight: 600,
  textColor: '#F5F5F5',
  align: 'center',
  verticalAlign: 'middle',
  uppercase: false,
  shadow: true,
  scrimOpacity: 0.28,
};

export function createSlideId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `slide-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `slide-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createSlide(partial?: Partial<Slide>): Slide {
  const sectionType: SlideSectionType = partial?.sectionType ?? 'verse';
  return {
    id: partial?.id ?? createSlideId(),
    label: partial?.label ?? 'New Slide',
    sectionType,
    title: partial?.title ?? '',
    body: partial?.body ?? 'Enter slide text here',
    footer: partial?.footer ?? '',
    notes: partial?.notes ?? '',
    style: {
      ...DEFAULT_SLIDE_STYLE,
      ...(partial?.style ?? {}),
    },
    backgroundOverride: partial?.backgroundOverride ?? null,
  };
}

export function duplicateSlideInList(slides: Slide[], slideId: string): {
  slides: Slide[];
  duplicatedSlide: Slide | null;
} {
  const index = slides.findIndex((s) => s.id === slideId);
  if (index === -1) {
    return { slides, duplicatedSlide: null };
  }
  const source = slides[index];
  const copy: Slide = {
    ...source,
    id: createSlideId(),
    label: source.label.endsWith('(Copy)') ? source.label : `${source.label} (Copy)`,
    style: { ...source.style },
    backgroundOverride: source.backgroundOverride ? { ...source.backgroundOverride } : null,
  };
  const next = [...slides.slice(0, index + 1), copy, ...slides.slice(index + 1)];
  return { slides: next, duplicatedSlide: copy };
}

export function deleteSlideInList(slides: Slide[], slideId: string): Slide[] {
  return slides.filter((s) => s.id !== slideId);
}

export function reorderSlidesInList(slides: Slide[], fromIndex: number, toIndex: number): Slide[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= slides.length ||
    toIndex >= slides.length ||
    fromIndex === toIndex
  ) {
    return slides;
  }
  const copy = [...slides];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function getNextSlideFromList(slides: Slide[], currentSlideId: string | null): Slide | null {
  if (!currentSlideId || slides.length === 0) {
    return slides[0] ?? null;
  }
  const index = slides.findIndex((s) => s.id === currentSlideId);
  if (index === -1) {
    return slides[0] ?? null;
  }
  return slides[index + 1] ?? null;
}
