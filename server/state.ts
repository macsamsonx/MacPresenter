import type { OutputState } from '../src/types/output';

export function createDefaultServerOutputState(): OutputState {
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
    background: {
      assetId: 'media-builtin-sanctuary-dusk',
      name: 'Sanctuary Dusk',
      kind: 'image',
      builtinKey: 'sanctuary-dusk',
    },
    layers: {
      textVisible: true,
      backgroundVisible: true,
      blackout: false,
    },
  };
}

export class SyncStateStore {
  private currentState: OutputState = createDefaultServerOutputState();

  public getState(): OutputState {
    return this.currentState;
  }

  public updateState(next: OutputState): OutputState {
    this.currentState = {
      ...next,
      updatedAt: Date.now(),
    };
    return this.currentState;
  }
}
