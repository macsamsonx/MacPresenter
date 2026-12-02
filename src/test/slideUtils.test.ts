import { describe, expect, it } from 'vitest';
import {
  createSlide,
  deleteSlideInList,
  duplicateSlideInList,
  getNextSlideFromList,
  reorderSlidesInList,
} from '@/engine/slideUtils';

describe('slideUtils', () => {
  it('duplicates a slide immediately after the source slide with a unique id', () => {
    const slides = [
      createSlide({ id: 'a', label: 'Verse 1', body: 'First' }),
      createSlide({ id: 'b', label: 'Chorus', body: 'Second' }),
    ];

    const { slides: next, duplicatedSlide } = duplicateSlideInList(slides, 'a');
    expect(next).toHaveLength(3);
    expect(duplicatedSlide).not.toBeNull();
    expect(duplicatedSlide?.id).not.toBe('a');
    expect(next[1].label).toBe('Verse 1 (Copy)');
    expect(next[2].id).toBe('b');
  });

  it('reorders slides and deletes slides cleanly', () => {
    const slides = [
      createSlide({ id: 'a', label: 'Slide A' }),
      createSlide({ id: 'b', label: 'Slide B' }),
      createSlide({ id: 'c', label: 'Slide C' }),
    ];

    const reordered = reorderSlidesInList(slides, 0, 2);
    expect(reordered.map((s) => s.id)).toEqual(['b', 'c', 'a']);

    const afterDelete = deleteSlideInList(reordered, 'c');
    expect(afterDelete.map((s) => s.id)).toEqual(['b', 'a']);
  });

  it('computes the next upcoming slide accurately', () => {
    const slides = [
      createSlide({ id: 'a', label: 'One' }),
      createSlide({ id: 'b', label: 'Two' }),
    ];
    expect(getNextSlideFromList(slides, null)?.id).toBe('a');
    expect(getNextSlideFromList(slides, 'a')?.id).toBe('b');
    expect(getNextSlideFromList(slides, 'b')).toBeNull();
  });
});
