import { describe, expect, it, vi } from 'vitest';
import { PresentationEngine } from '@/engine/PresentationEngine';
import { createSlide } from '@/engine/slideUtils';
import type { MediaBackgroundRef, Presentation } from '@/types';

function makeSamplePresentation(): Presentation {
  const now = Date.now();
  return {
    id: 'pres-test-1',
    title: 'Morning Praise',
    category: 'worship',
    createdAt: now,
    updatedAt: now,
    slides: [
      createSlide({ id: 's1', label: 'Verse 1', sectionType: 'verse', body: 'Line one of verse one' }),
      createSlide({ id: 's2', label: 'Chorus', sectionType: 'chorus', body: 'Chorus lyrics here' }),
      createSlide({ id: 's3', label: 'Bridge', sectionType: 'bridge', body: 'Bridge lyrics here' }),
    ],
  };
}

describe('PresentationEngine', () => {
  it('goes live on a slide and resolves next slide accurately', () => {
    const engine = new PresentationEngine();
    const deck = makeSamplePresentation();
    const listener = vi.fn();
    engine.subscribe(listener);

    engine.setActiveDeck({ playlistId: 'pl-1', playlistItemId: 'item-1', presentation: deck });
    expect(engine.getState().nextSlide?.id).toBe('s1');

    const ok = engine.goLiveSlide('s1');
    expect(ok).toBe(true);
    expect(engine.getState().liveSlide?.id).toBe('s1');
    expect(engine.getState().liveSlideIndex).toBe(0);
    expect(engine.getState().nextSlide?.id).toBe('s2');
    expect(listener).toHaveBeenCalled();
  });

  it('navigates cleanly with nextSlide and previousSlide', () => {
    const engine = new PresentationEngine();
    const deck = makeSamplePresentation();
    engine.setActiveDeck({ playlistId: 'pl-1', playlistItemId: 'item-1', presentation: deck });

    expect(engine.nextSlide()).toBe(true);
    expect(engine.getState().liveSlide?.id).toBe('s1');

    expect(engine.nextSlide()).toBe(true);
    expect(engine.getState().liveSlide?.id).toBe('s2');
    expect(engine.getState().nextSlide?.id).toBe('s3');

    expect(engine.nextSlide()).toBe(true);
    expect(engine.getState().liveSlide?.id).toBe('s3');
    expect(engine.getState().nextSlide).toBeNull();

    // At end of deck
    expect(engine.nextSlide()).toBe(false);

    expect(engine.previousSlide()).toBe(true);
    expect(engine.getState().liveSlide?.id).toBe('s2');
  });

  it('clears text and background independently, and supports blackout and restore', () => {
    const engine = new PresentationEngine();
    const deck = makeSamplePresentation();
    engine.setActiveDeck({ playlistId: 'pl-1', playlistItemId: 'item-1', presentation: deck });
    engine.goLiveSlide('s1');

    const customBg: MediaBackgroundRef = {
      assetId: 'media-solid-navy',
      name: 'Midnight Navy',
      kind: 'solid',
      color: '#0F172A',
    };
    engine.applyBackground(customBg);
    expect(engine.getState().background?.assetId).toBe('media-solid-navy');

    // Clear text independently of background
    engine.clearText();
    expect(engine.getState().layers.textVisible).toBe(false);
    expect(engine.getState().layers.backgroundVisible).toBe(true);

    // Restore, then clear background independently of text
    engine.restoreOutput();
    expect(engine.getState().layers.textVisible).toBe(true);
    engine.clearBackground();
    expect(engine.getState().layers.backgroundVisible).toBe(false);
    expect(engine.getState().layers.textVisible).toBe(true);

    // Clear all
    engine.clearAll();
    expect(engine.getState().layers.textVisible).toBe(false);
    expect(engine.getState().layers.backgroundVisible).toBe(false);

    // Blackout and restore
    engine.toggleBlackout();
    expect(engine.getState().layers.blackout).toBe(true);

    engine.restoreOutput();
    expect(engine.getState().layers.blackout).toBe(false);
    expect(engine.getState().layers.textVisible).toBe(true);
    expect(engine.getState().layers.backgroundVisible).toBe(true);
  });

  it('reflects live edits and handles deletion of the currently live slide safely', () => {
    const engine = new PresentationEngine();
    const deck = makeSamplePresentation();
    engine.setActiveDeck({ playlistId: 'pl-1', playlistItemId: 'item-1', presentation: deck });
    engine.goLiveSlide('s2');

    const editedDeck: Presentation = {
      ...deck,
      slides: deck.slides.map((s) =>
        s.id === 's2' ? { ...s, body: 'Updated live chorus text' } : s,
      ),
    };
    engine.syncPresentationUpdate(editedDeck);
    expect(engine.getState().liveSlide?.body).toBe('Updated live chorus text');

    const prunedDeck: Presentation = {
      ...deck,
      slides: deck.slides.filter((s) => s.id !== 's2'),
    };
    engine.syncPresentationUpdate(prunedDeck);
    expect(engine.getState().liveSlide).toBeNull();
    expect(engine.getState().totalSlides).toBe(2);
  });
});
