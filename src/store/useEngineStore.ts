import { create } from 'zustand';
import type { MediaBackgroundRef, OutputState, Presentation } from '@/types';
import { presentationEngine, type ActiveDeckContext } from '@/engine/PresentationEngine';

interface EngineStoreState {
  outputState: OutputState;
  setActiveDeck: (context: ActiveDeckContext) => void;
  goLiveSlide: (slideId: string, overrideDeck?: ActiveDeckContext) => boolean;
  nextSlide: () => boolean;
  previousSlide: () => boolean;
  applyBackground: (background: MediaBackgroundRef | null) => void;
  clearText: () => void;
  clearBackground: () => void;
  clearAll: () => void;
  setBlackout: (enabled: boolean) => void;
  toggleBlackout: () => void;
  restoreOutput: () => void;
  syncPresentationUpdate: (presentation: Presentation) => void;
}

export const useEngineStore = create<EngineStoreState>(() => ({
  outputState: presentationEngine.getState(),
  setActiveDeck: (context) => presentationEngine.setActiveDeck(context),
  goLiveSlide: (slideId, overrideDeck) => presentationEngine.goLiveSlide(slideId, overrideDeck),
  nextSlide: () => presentationEngine.nextSlide(),
  previousSlide: () => presentationEngine.previousSlide(),
  applyBackground: (background) => presentationEngine.applyBackground(background),
  clearText: () => presentationEngine.clearText(),
  clearBackground: () => presentationEngine.clearBackground(),
  clearAll: () => presentationEngine.clearAll(),
  setBlackout: (enabled) => presentationEngine.setBlackout(enabled),
  toggleBlackout: () => presentationEngine.toggleBlackout(),
  restoreOutput: () => presentationEngine.restoreOutput(),
  syncPresentationUpdate: (presentation) =>
    presentationEngine.syncPresentationUpdate(presentation),
}));

// Keep Zustand store synchronized with every pure-engine mutation
presentationEngine.subscribe((nextState) => {
  useEngineStore.setState({ outputState: nextState });
});
