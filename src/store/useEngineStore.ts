import { create } from 'zustand';
import type { MediaBackgroundRef, OutputState, Presentation } from '@/types';
import { presentationEngine, type ActiveDeckContext } from '@/engine/PresentationEngine';
import { storageAdapter } from '@/native/storageAdapter';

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
  setTestPattern: (enabled: boolean) => void;
  toggleTestPattern: () => void;
  setOutputEnabled: (enabled: boolean) => void;
  restoreOutput: () => void;
  syncPresentationUpdate: (presentation: Presentation) => void;
  restoreRecoverySnapshot: (snapshot: OutputState) => void;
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
  setTestPattern: (enabled) => presentationEngine.setTestPattern(enabled),
  toggleTestPattern: () => presentationEngine.toggleTestPattern(),
  setOutputEnabled: (enabled) => presentationEngine.setOutputEnabled(enabled),
  restoreOutput: () => presentationEngine.restoreOutput(),
  syncPresentationUpdate: (presentation) =>
    presentationEngine.syncPresentationUpdate(presentation),
  restoreRecoverySnapshot: (snapshot) => presentationEngine.restoreRecoverySnapshot(snapshot),
}));

// Keep Zustand store synchronized and persist lightweight live crash/background recovery snapshots
presentationEngine.subscribe((nextState) => {
  useEngineStore.setState({ outputState: nextState });
  if (nextState.liveSlide) {
    storageAdapter.saveRecoverySnapshot(nextState);
  }
});
