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
      testPattern: false,
      outputEnabled: true,
    },
  };
}

/**
 * UI-independent Presentation Engine.
 * Manages active deck state, live/next slide transitions, independent text & background layers,
 * blackout/restore overrides, broadcast test pattern, output enable/disable, and emits immutable
 * OutputState snapshots to all output adapters and UI stores.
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

    if (this.state.presentationId === presentation.id && this.state.liveSlide) {
      this.syncPresentationUpdate(presentation);
      return;
    }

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
        testPattern: false,
        backgroundVisible:
          resolvedBackground !== null ? true : this.state.layers.backgroundVisible,
      },
    });

    return true;
  }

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

  public setTestPattern(enabled: boolean): void {
    if (Boolean(this.state.layers.testPattern) === enabled) {
      return;
    }
    this.commit({
      ...this.state,
      layers: {
        ...this.state.layers,
        testPattern: enabled,
        outputEnabled: enabled ? true : this.state.layers.outputEnabled,
      },
    });
  }

  public toggleTestPattern(): void {
    this.setTestPattern(!this.state.layers.testPattern);
  }

  public setOutputEnabled(enabled: boolean): void {
    if ((this.state.layers.outputEnabled !== false) === enabled) {
      return;
    }
    this.commit({
      ...this.state,
      layers: {
        ...this.state.layers,
        outputEnabled: enabled,
      },
    });
  }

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
        testPattern: false,
        outputEnabled: true,
      },
    });
  }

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

  public hydrateRemoteState(remoteState: OutputState): void {
    if (remoteState.revision <= this.state.revision && this.state.liveSlide !== null) {
      return;
    }
    this.globalBackground = remoteState.background;
    this.state = {
      ...remoteState,
      layers: {
        textVisible: remoteState.layers.textVisible,
        backgroundVisible: remoteState.layers.backgroundVisible,
        blackout: remoteState.layers.blackout,
        testPattern: Boolean(remoteState.layers.testPattern),
        outputEnabled: remoteState.layers.outputEnabled !== false,
      },
    };
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  /**
   * Restores a locally saved recovery snapshot after app backgrounding or unexpected restart.
   */
  public restoreRecoverySnapshot(snapshot: OutputState): void {
    this.globalBackground = snapshot.background;
    this.state = {
      ...snapshot,
      revision: Math.max(this.state.revision + 1, snapshot.revision + 1),
      updatedAt: Date.now(),
      layers: {
        textVisible: snapshot.layers.textVisible,
        backgroundVisible: snapshot.layers.backgroundVisible,
        blackout: snapshot.layers.blackout,
        testPattern: false,
        outputEnabled: snapshot.layers.outputEnabled !== false,
      },
    };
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
