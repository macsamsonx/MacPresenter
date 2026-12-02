import type { MediaBackgroundRef, OutputState, Presentation, Slide } from '@/types';
import { DEFAULT_BACKGROUND_REF } from '@/modules/media/builtinAssets';

export type EngineListener = (state: OutputState) => void;

export interface ActiveDeckContext {
  playlistId: string | null;
  playlistItemId: string | null;
  presentation: Presentation | null;
}

export function createInitialOutputState(initialBackground?: MediaBackgroundRef | null): OutputState {
  return {
    revision: 0,
    updatedAt: Date.now(),
    playlistId: null,
    playlistItemId: null,
    presentationId: null,
    presentationTitle: null,
    liveSlide: null,
    liveSlideIndex: -1,
    totalSlides: 0,
    nextSlide: null,
    background: initialBackground === undefined ? DEFAULT_BACKGROUND_REF : initialBackground,
    layers: {
      textVisible: true,
      backgroundVisible: true,
      blackout: false,
    },
  };
}

/**
 * UI-independent Presentation Engine.
 * Manages active deck state, live/next slide transitions, independent text & background layers,
 * blackout/restore overrides, and emits immutable OutputState snapshots to all output adapters and UI stores.
 */
export class PresentationEngine {
  private state: OutputState;
  private deck: ActiveDeckContext = {
    playlistId: null,
    playlistItemId: null,
    presentation: null,
  };
  private globalBackground: MediaBackgroundRef | null;
  private listeners = new Set<EngineListener>();

  constructor(initialBackground?: MediaBackgroundRef | null) {
    this.globalBackground =
      initialBackground === undefined ? DEFAULT_BACKGROUND_REF : initialBackground;
    this.state = createInitialOutputState(this.globalBackground);
  }

  public getState(): OutputState {
    return this.state;
  }

  public getActiveDeck(): ActiveDeckContext {
    return this.deck;
  }

  public subscribe(listener: EngineListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Loads the currently viewed presentation into the engine context without forcing a live cut,
   * while computing the preview "next slide" if nothing from this presentation is live yet.
   */
  public setActiveDeck(context: ActiveDeckContext): void {
    this.deck = context;

    const presentation = context.presentation;
    if (!presentation) {
      return;
    }

    // If this presentation is currently the live presentation, keep indices & next slide synced.
    if (this.state.presentationId === presentation.id && this.state.liveSlide) {
      this.syncPresentationUpdate(presentation);
      return;
    }

    // If nothing is live yet, cue the first slide into Next Slide Preview so the operator sees what's coming.
    if (!this.state.liveSlide && presentation.slides.length > 0) {
      this.commit({
        ...this.state,
        playlistId: context.playlistId,
        playlistItemId: context.playlistItemId,
        nextSlide: presentation.slides[0],
        totalSlides: presentation.slides.length,
      });
    }
  }

  /**
   * Sends a specific slide live immediately from the active deck (or an explicit presentation).
   */
  public goLiveSlide(slideId: string, overrideDeck?: ActiveDeckContext): boolean {
    if (overrideDeck) {
      this.deck = overrideDeck;
    }
    const presentation = this.deck.presentation;
    if (!presentation) {
      return false;
    }

    const slideIndex = presentation.slides.findIndex((s) => s.id === slideId);
    if (slideIndex === -1) {
      return false;
    }

    const slide = presentation.slides[slideIndex];
    const nextSlide = presentation.slides[slideIndex + 1] ?? null;

    // Background precedence: per-slide override > operator global background > presentation default
    const resolvedBackground =
      slide.backgroundOverride ?? this.globalBackground ?? presentation.defaultBackground ?? null;

    this.commit({
      ...this.state,
      playlistId: this.deck.playlistId,
      playlistItemId: this.deck.playlistItemId,
      presentationId: presentation.id,
      presentationTitle: presentation.title,
      liveSlide: slide,
      liveSlideIndex: slideIndex,
      totalSlides: presentation.slides.length,
      nextSlide,
      background: resolvedBackground,
      layers: {
        ...this.state.layers,
        textVisible: true,
        backgroundVisible:
          resolvedBackground !== null ? true : this.state.layers.backgroundVisible,
      },
    });

    return true;
  }

  /**
   * Advances live output to the next slide in the active presentation.
   * If no slide in the active presentation is live yet, sends slide 0 live.
   */
  public nextSlide(): boolean {
    const presentation = this.deck.presentation;
    if (!presentation || presentation.slides.length === 0) {
      return false;
    }

    if (this.state.presentationId !== presentation.id || !this.state.liveSlide) {
      return this.goLiveSlide(presentation.slides[0].id);
    }

    const currentIndex = presentation.slides.findIndex((s) => s.id === this.state.liveSlide?.id);
    if (currentIndex === -1) {
      return this.goLiveSlide(presentation.slides[0].id);
    }

    const nextIndex = currentIndex + 1;
    if (nextIndex >= presentation.slides.length) {
      return false;
    }

    return this.goLiveSlide(presentation.slides[nextIndex].id);
  }

  /**
   * Moves live output back to the previous slide in the active presentation.
   */
  public previousSlide(): boolean {
    const presentation = this.deck.presentation;
    if (!presentation || presentation.slides.length === 0) {
      return false;
    }

    if (this.state.presentationId !== presentation.id || !this.state.liveSlide) {
      return this.goLiveSlide(presentation.slides[0].id);
    }

    const currentIndex = presentation.slides.findIndex((s) => s.id === this.state.liveSlide?.id);
    if (currentIndex <= 0) {
      return false;
    }

    return this.goLiveSlide(presentation.slides[currentIndex - 1].id);
  }

  /**
   * Applies a media background (solid color, bundled backdrop, image, or video) independently of text.
   */
  public applyBackground(background: MediaBackgroundRef | null): void {
    this.globalBackground = background;
    this.commit({
      ...this.state,
      background,
      layers: {
        ...this.state.layers,
        backgroundVisible: background !== null,
      },
    });
  }

  public clearText(): void {
    this.commit({
      ...this.state,
      layers: {
        ...this.state.layers,
        textVisible: false,
      },
    });
  }

  public clearBackground(): void {
    this.commit({
      ...this.state,
      layers: {
        ...this.state.layers,
        backgroundVisible: false,
      },
    });
  }

  public clearAll(): void {
    this.commit({
      ...this.state,
      layers: {
        ...this.state.layers,
        textVisible: false,
        backgroundVisible: false,
      },
    });
  }

  public setBlackout(enabled: boolean): void {
    if (this.state.layers.blackout === enabled) {
      return;
    }
    this.commit({
      ...this.state,
      layers: {
        ...this.state.layers,
        blackout: enabled,
      },
    });
  }

  public toggleBlackout(): void {
    this.setBlackout(!this.state.layers.blackout);
  }

  /**
   * Restores output from blackout and re-enables both text and background layers.
   */
  public restoreOutput(): void {
    const fallbackBackground =
      this.state.background ??
      this.globalBackground ??
      this.deck.presentation?.defaultBackground ??
      DEFAULT_BACKGROUND_REF;

    this.commit({
      ...this.state,
      background: fallbackBackground,
      layers: {
        textVisible: true,
        backgroundVisible: fallbackBackground !== null,
        blackout: false,
      },
    });
  }

  /**
   * Synchronizes edits, additions, deletions, or reordering of a presentation into live/next previews.
   */
  public syncPresentationUpdate(updatedPresentation: Presentation): void {
    if (this.deck.presentation?.id === updatedPresentation.id) {
      this.deck = {
        ...this.deck,
        presentation: updatedPresentation,
      };
    }

    if (this.state.presentationId !== updatedPresentation.id) {
      if (!this.state.liveSlide && this.deck.presentation?.id === updatedPresentation.id) {
        this.commit({
          ...this.state,
          nextSlide: updatedPresentation.slides[0] ?? null,
          totalSlides: updatedPresentation.slides.length,
        });
      }
      return;
    }

    const liveId = this.state.liveSlide?.id ?? null;
    if (!liveId) {
      this.commit({
        ...this.state,
        presentationTitle: updatedPresentation.title,
        totalSlides: updatedPresentation.slides.length,
        nextSlide: updatedPresentation.slides[0] ?? null,
      });
      return;
    }

    const newIndex = updatedPresentation.slides.findIndex((s) => s.id === liveId);
    if (newIndex === -1) {
      // Live slide was deleted; keep background intact, clear live text reference cleanly.
      this.commit({
        ...this.state,
        presentationTitle: updatedPresentation.title,
        liveSlide: null,
        liveSlideIndex: -1,
        totalSlides: updatedPresentation.slides.length,
        nextSlide: updatedPresentation.slides[0] ?? null,
      });
      return;
    }

    const refreshedSlide: Slide = updatedPresentation.slides[newIndex];
    const refreshedNext: Slide | null = updatedPresentation.slides[newIndex + 1] ?? null;
    const resolvedBackground =
      refreshedSlide.backgroundOverride ?? this.state.background ?? this.globalBackground;

    this.commit({
      ...this.state,
      presentationTitle: updatedPresentation.title,
      liveSlide: refreshedSlide,
      liveSlideIndex: newIndex,
      totalSlides: updatedPresentation.slides.length,
      nextSlide: refreshedNext,
      background: resolvedBackground,
    });
  }

  /**
   * Adopts authoritative state received from the sync server (e.g., when a second controller joins).
   */
  public hydrateRemoteState(remoteState: OutputState): void {
    if (remoteState.revision <= this.state.revision && this.state.liveSlide !== null) {
      return;
    }
    this.globalBackground = remoteState.background;
    this.state = { ...remoteState };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  private commit(nextState: OutputState): void {
    this.state = {
      ...nextState,
      revision: this.state.revision + 1,
      updatedAt: Date.now(),
    };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}

export const presentationEngine = new PresentationEngine();
