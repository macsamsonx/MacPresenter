import { create } from 'zustand';
import type {
  BiblePassage,
  MediaAsset,
  MediaBackgroundRef,
  MediaFilterCategory,
  Presentation,
  PresentationCategory,
  PresentationTemplate,
  ServiceItem,
  ServicePlaylist,
  Slide,
  SongRecord,
} from '@/types';
import {
  deleteMediaAssetById,
  deletePlaylistById,
  deleteSongById,
  importWorkspaceBackupJson,
  loadWorkspaceData,
  resetDatabaseToSample,
  saveAppSettings,
  saveMediaAsset,
  savePlaylist,
  savePresentation,
  saveSong,
} from '@/db/repository';
import {
  createSlide,
  deleteSlideInList,
  duplicateSlideInList,
  reorderSlidesInList,
} from '@/engine/slideUtils';
import { presentationEngine } from '@/engine/PresentationEngine';
import { buildPresentationFromSong } from '@/modules/songs/songToPresentation';
import { buildPresentationFromBiblePassage } from '@/modules/bible/bibleToPresentation';
import {
  getOrCreateAssetObjectUrl,
  processImportedMediaFiles,
  revokeAssetObjectUrl,
} from '@/modules/media/mediaImporter';
import { DEFAULT_BACKGROUND_REF, mediaAssetToBackgroundRef } from '@/modules/media/builtinAssets';
import { uploadMediaToLanRelay } from '@/sync/socketClient';
import { mediaStorageAdapter, storageAdapter } from '@/native';

export type WorkspaceMode = 'live' | 'edit';
export type LeftSidebarTab = 'playlists' | 'songs' | 'bible' | 'media' | 'templates';
export type SettingsTab = 'outputs' | 'sync' | 'native' | 'shortcuts';

interface WorkspaceStoreState {
  isHydrated: boolean;
  isLoading: boolean;
  mode: WorkspaceMode;
  leftTab: LeftSidebarTab;
  mediaFilter: MediaFilterCategory;
  settingsOpen: boolean;
  settingsTab: SettingsTab;
  toastMessage: string | null;

  leftSidebarWidth: number;
  rightSidebarWidth: number;
  bottomPanelHeight: number;
  bottomPanelCollapsed: boolean;
  slideGridScale: number;

  playlists: ServicePlaylist[];
  presentations: Record<string, Presentation>;
  songs: SongRecord[];
  biblePassages: BiblePassage[];
  mediaAssets: MediaAsset[];
  templates: PresentationTemplate[];

  activePlaylistId: string | null;
  activeServiceItemId: string | null;
  selectedSlideId: string | null;

  hydrate: () => Promise<void>;
  resetToSampleService: () => Promise<void>;
  importServiceBackup: (rawJson: string) => Promise<{ ok: boolean; message: string }>;
  showToast: (message: string) => void;
  clearToast: () => void;

  setMode: (mode: WorkspaceMode) => void;
  setLeftTab: (tab: LeftSidebarTab) => void;
  setMediaFilter: (filter: MediaFilterCategory) => void;
  openSettings: (tab?: SettingsTab) => void;
  closeSettings: () => void;
  setLeftSidebarWidth: (width: number) => void;
  setRightSidebarWidth: (width: number) => void;
  setBottomPanelHeight: (height: number) => void;
  toggleBottomPanelCollapsed: () => void;
  setSlideGridScale: (scale: number) => void;
  persistLayoutSettings: () => Promise<void>;

  selectPlaylist: (playlistId: string) => Promise<void>;
  createPlaylist: (name: string) => Promise<void>;
  renamePlaylist: (playlistId: string, name: string) => Promise<void>;
  deletePlaylist: (playlistId: string) => Promise<void>;
  selectServiceItem: (itemId: string) => Promise<void>;
  createBlankServiceItem: (title: string, category: PresentationCategory) => Promise<void>;
  reorderServiceItems: (fromIndex: number, toIndex: number) => Promise<void>;
  removeServiceItem: (itemId: string) => Promise<void>;

  selectSlide: (slideId: string | null) => void;
  triggerSlideLive: (slideId: string) => void;
  addSlide: (partial?: Partial<Slide>) => Promise<void>;
  duplicateSlide: (slideId: string) => Promise<void>;
  deleteSlide: (slideId: string) => Promise<void>;
  reorderSlides: (fromIndex: number, toIndex: number) => Promise<void>;
  updateSlide: (slideId: string, patch: Partial<Slide>) => Promise<void>;

  saveSongRecord: (song: SongRecord) => Promise<void>;
  deleteSongRecord: (songId: string) => Promise<void>;
  addSongToActiveService: (songId: string) => Promise<void>;
  addBiblePassageToActiveService: (passageId: string, versesPerSlide?: number) => Promise<void>;
  applyTemplateToActivePresentation: (templateId: string) => Promise<void>;
  createServiceItemFromTemplate: (templateId: string) => Promise<void>;

  importMediaFiles: (files: FileList | File[]) => Promise<void>;
  deleteMediaAsset: (assetId: string) => Promise<void>;
  markMediaAssetMissing: (assetId: string) => void;
  applyMediaAssetToOutput: (assetId: string) => void;
  applyMediaAssetToSelectedSlide: (assetId: string | null) => Promise<void>;
  resolveBackgroundUrl: (ref: MediaBackgroundRef) => string | undefined;
}

function getActivePresentationFromState(state: {
  playlists: ServicePlaylist[];
  presentations: Record<string, Presentation>;
  activePlaylistId: string | null;
  activeServiceItemId: string | null;
}): { playlist: ServicePlaylist | null; item: ServiceItem | null; presentation: Presentation | null } {
  const playlist =
    state.playlists.find((p) => p.id === state.activePlaylistId) ?? state.playlists[0] ?? null;
  if (!playlist) return { playlist: null, item: null, presentation: null };
  const item =
    playlist.items.find((i) => i.id === state.activeServiceItemId) ?? playlist.items[0] ?? null;
  if (!item) return { playlist, item: null, presentation: null };
  const presentation = state.presentations[item.presentationId] ?? null;
  return { playlist, item, presentation };
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useWorkspaceStore = create<WorkspaceStoreState>((set, get) => ({
  isHydrated: false,
  isLoading: true,
  mode: 'live',
  leftTab: 'playlists',
  mediaFilter: 'all',
  settingsOpen: false,
  settingsTab: 'outputs',
  toastMessage: null,

  leftSidebarWidth: 272,
  rightSidebarWidth: 332,
  bottomPanelHeight: 168,
  bottomPanelCollapsed: false,
  slideGridScale: 1,

  playlists: [],
  presentations: {},
  songs: [],
  biblePassages: [],
  mediaAssets: [],
  templates: [],

  activePlaylistId: null,
  activeServiceItemId: null,
  selectedSlideId: null,

  showToast: (message) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage: message });
    toastTimer = setTimeout(() => {
      set({ toastMessage: null });
    }, 3600);
  },

  clearToast: () => set({ toastMessage: null }),

  hydrate: async () => {
    set({ isLoading: true });
    const data = await loadWorkspaceData();

    // Verify local media availability (native Directory.Data files or Dexie Blobs) gracefully
    const verifiedMedia: MediaAsset[] = [];
    for (const asset of data.mediaAssets) {
      if (asset.isBuiltin) {
        verifiedMedia.push(asset);
        continue;
      }

      const exists = await mediaStorageAdapter.verifyMediaExists(asset);
      if (exists && asset.blob) {
        getOrCreateAssetObjectUrl(asset);
        if (asset.mimeType) {
          void uploadMediaToLanRelay(asset.id, asset.blob, asset.mimeType).then((lanUrl) => {
            if (lanUrl && lanUrl !== asset.lanUrl) {
              const updated = { ...asset, lanUrl };
              void saveMediaAsset(updated);
              set((state) => ({
                mediaAssets: state.mediaAssets.map((m) => (m.id === asset.id ? updated : m)),
              }));
            }
          });
        }
      }
      verifiedMedia.push({ ...asset, missing: !exists });
    }

    const activePlaylist =
      data.playlists.find((p) => p.id === data.settings.activePlaylistId) ??
      data.playlists[0] ??
      null;
    const activeItem =
      activePlaylist?.items.find((i) => i.id === data.settings.activeServiceItemId) ??
      activePlaylist?.items[0] ??
      null;
    const activePresentation = activeItem
      ? data.presentations[activeItem.presentationId] ?? null
      : null;
    const initialSlideId = activePresentation?.slides[0]?.id ?? null;

    set({
      isHydrated: true,
      isLoading: false,
      playlists: data.playlists,
      presentations: data.presentations,
      songs: data.songs,
      biblePassages: data.biblePassages,
      mediaAssets: verifiedMedia,
      templates: data.templates,
      activePlaylistId: activePlaylist?.id ?? null,
      activeServiceItemId: activeItem?.id ?? null,
      selectedSlideId: initialSlideId,
      leftSidebarWidth: data.settings.leftSidebarWidth,
      rightSidebarWidth: data.settings.rightSidebarWidth,
      bottomPanelHeight: data.settings.bottomPanelHeight,
      slideGridScale: data.settings.slideGridScale,
    });

    if (activePresentation) {
      presentationEngine.setActiveDeck({
        playlistId: activePlaylist?.id ?? null,
        playlistItemId: activeItem?.id ?? null,
        presentation: activePresentation,
      });
    }
  },

  resetToSampleService: async () => {
    const data = await resetDatabaseToSample();
    storageAdapter.clearRecoverySnapshot();
    const activePlaylist = data.playlists[0] ?? null;
    const activeItem =
      activePlaylist?.items.find((i) => i.id === data.settings.activeServiceItemId) ??
      activePlaylist?.items[0] ??
      null;
    const activePresentation = activeItem
      ? data.presentations[activeItem.presentationId] ?? null
      : null;

    set({
      playlists: data.playlists,
      presentations: data.presentations,
      songs: data.songs,
      biblePassages: data.biblePassages,
      mediaAssets: data.mediaAssets,
      templates: data.templates,
      activePlaylistId: activePlaylist?.id ?? null,
      activeServiceItemId: activeItem?.id ?? null,
      selectedSlideId: activePresentation?.slides[0]?.id ?? null,
    });

    presentationEngine.setActiveDeck({
      playlistId: activePlaylist?.id ?? null,
      playlistItemId: activeItem?.id ?? null,
      presentation: activePresentation,
    });
    get().showToast('Restored default Sunday Morning Service sample.');
  },

  importServiceBackup: async (rawJson) => {
    try {
      const result = await importWorkspaceBackupJson(rawJson);
      await get().hydrate();
      const message = `Restored ${result.playlistsRestored} playlist(s) and ${result.presentationsRestored} presentation(s).`;
      get().showToast(message);
      return { ok: true, message };
    } catch (err) {
      const message =
        err instanceof Error
          ? `Backup import failed (existing data untouched): ${err.message}`
          : 'Backup import failed (existing data untouched).';
      get().showToast(message);
      return { ok: false, message };
    }
  },

  setMode: (mode) => set({ mode }),
  setLeftTab: (leftTab) => set({ leftTab }),
  setMediaFilter: (mediaFilter) => set({ mediaFilter }),
  openSettings: (tab = 'outputs') => set({ settingsOpen: true, settingsTab: tab }),
  closeSettings: () => set({ settingsOpen: false }),

  setLeftSidebarWidth: (width) => set({ leftSidebarWidth: Math.max(210, Math.min(420, width)) }),
  setRightSidebarWidth: (width) => set({ rightSidebarWidth: Math.max(280, Math.min(460, width)) }),
  setBottomPanelHeight: (height) =>
    set({ bottomPanelHeight: Math.max(120, Math.min(340, height)), bottomPanelCollapsed: false }),
  toggleBottomPanelCollapsed: () =>
    set((state) => ({ bottomPanelCollapsed: !state.bottomPanelCollapsed })),
  setSlideGridScale: (scale) => {
    const clamped = Math.max(0.75, Math.min(1.5, scale));
    set({ slideGridScale: clamped });
    void saveAppSettings({ slideGridScale: clamped });
  },

  persistLayoutSettings: async () => {
    const { leftSidebarWidth, rightSidebarWidth, bottomPanelHeight, slideGridScale } = get();
    await saveAppSettings({
      leftSidebarWidth,
      rightSidebarWidth,
      bottomPanelHeight,
      slideGridScale,
    });
  },

  selectPlaylist: async (playlistId) => {
    const playlist = get().playlists.find((p) => p.id === playlistId);
    if (!playlist) return;
    const firstItem = playlist.items[0] ?? null;
    const pres = firstItem ? get().presentations[firstItem.presentationId] ?? null : null;

    set({
      activePlaylistId: playlist.id,
      activeServiceItemId: firstItem?.id ?? null,
      selectedSlideId: pres?.slides[0]?.id ?? null,
    });
    presentationEngine.setActiveDeck({
      playlistId: playlist.id,
      playlistItemId: firstItem?.id ?? null,
      presentation: pres,
    });
    await saveAppSettings({
      activePlaylistId: playlist.id,
      activeServiceItemId: firstItem?.id ?? null,
    });
  },

  createPlaylist: async (name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const now = Date.now();
    const blankPresId = `pres-welcome-${now.toString(36)}`;
    const blankPres: Presentation = {
      id: blankPresId,
      title: 'Welcome',
      category: 'welcome',
      defaultBackground: DEFAULT_BACKGROUND_REF,
      createdAt: now,
      updatedAt: now,
      slides: [
        createSlide({
          label: 'Welcome',
          sectionType: 'welcome',
          title: trimmed.toUpperCase(),
          body: 'Welcome to Worship',
          footer: new Date().toLocaleDateString(),
        }),
      ],
    };

    const newItem: ServiceItem = {
      id: `item-${now.toString(36)}`,
      title: 'Welcome',
      category: 'welcome',
      presentationId: blankPresId,
      order: 0,
    };

    const newPlaylist: ServicePlaylist = {
      id: `playlist-${now.toString(36)}`,
      name: trimmed,
      serviceDate: new Date().toISOString().slice(0, 10),
      items: [newItem],
      createdAt: now,
      updatedAt: now,
    };

    await savePresentation(blankPres);
    await savePlaylist(newPlaylist);

    set((state) => ({
      playlists: [newPlaylist, ...state.playlists],
      presentations: { ...state.presentations, [blankPres.id]: blankPres },
      activePlaylistId: newPlaylist.id,
      activeServiceItemId: newItem.id,
      selectedSlideId: blankPres.slides[0]?.id ?? null,
    }));

    presentationEngine.setActiveDeck({
      playlistId: newPlaylist.id,
      playlistItemId: newItem.id,
      presentation: blankPres,
    });
    await saveAppSettings({
      activePlaylistId: newPlaylist.id,
      activeServiceItemId: newItem.id,
    });
    get().showToast(`Created service "${trimmed}".`);
  },

  renamePlaylist: async (playlistId, name) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const existing = get().playlists.find((p) => p.id === playlistId);
    if (!existing) return;
    const updated: ServicePlaylist = { ...existing, name: trimmed, updatedAt: Date.now() };
    set((state) => ({
      playlists: state.playlists.map((p) => (p.id === playlistId ? updated : p)),
    }));
    await savePlaylist(updated);
  },

  deletePlaylist: async (playlistId) => {
    const current = get().playlists;
    if (current.length <= 1) {
      get().showToast('At least one service playlist must remain.');
      return;
    }
    await deletePlaylistById(playlistId);
    const remaining = current.filter((p) => p.id !== playlistId);
    const nextActive = remaining[0];
    const nextItem = nextActive?.items[0] ?? null;
    const nextPres = nextItem ? get().presentations[nextItem.presentationId] ?? null : null;

    set({
      playlists: remaining,
      activePlaylistId: nextActive?.id ?? null,
      activeServiceItemId: nextItem?.id ?? null,
      selectedSlideId: nextPres?.slides[0]?.id ?? null,
    });

    await saveAppSettings({
      activePlaylistId: nextActive?.id ?? null,
      activeServiceItemId: nextItem?.id ?? null,
    });
  },

  selectServiceItem: async (itemId) => {
    const { playlist } = getActivePresentationFromState(get());
    if (!playlist) return;
    const item = playlist.items.find((i) => i.id === itemId);
    if (!item) return;
    const pres = get().presentations[item.presentationId] ?? null;

    set({
      activeServiceItemId: item.id,
      selectedSlideId: pres?.slides[0]?.id ?? null,
    });

    presentationEngine.setActiveDeck({
      playlistId: playlist.id,
      playlistItemId: item.id,
      presentation: pres,
    });

    await saveAppSettings({
      activePlaylistId: playlist.id,
      activeServiceItemId: item.id,
    });
  },

  createBlankServiceItem: async (title, category) => {
    const { playlist } = getActivePresentationFromState(get());
    if (!playlist) return;
    const now = Date.now();
    const cleanTitle = title.trim() || 'New Service Item';
    const pres: Presentation = {
      id: `pres-${now.toString(36)}`,
      title: cleanTitle,
      category,
      defaultBackground: DEFAULT_BACKGROUND_REF,
      createdAt: now,
      updatedAt: now,
      slides: [
        createSlide({
          label: 'Slide 1',
          sectionType:
            category === 'worship' ? 'verse' : category === 'custom' ? 'intro' : category,
          title: cleanTitle.toUpperCase(),
          body: 'Switch to Edit Mode to customize this slide.',
        }),
      ],
    };

    const newItem: ServiceItem = {
      id: `item-${now.toString(36)}`,
      title: cleanTitle,
      category,
      presentationId: pres.id,
      order: playlist.items.length,
    };

    const updatedPlaylist: ServicePlaylist = {
      ...playlist,
      items: [...playlist.items, newItem],
      updatedAt: now,
    };

    await savePresentation(pres);
    await savePlaylist(updatedPlaylist);

    set((state) => ({
      presentations: { ...state.presentations, [pres.id]: pres },
      playlists: state.playlists.map((p) => (p.id === playlist.id ? updatedPlaylist : p)),
      activeServiceItemId: newItem.id,
      selectedSlideId: pres.slides[0]?.id ?? null,
    }));

    presentationEngine.setActiveDeck({
      playlistId: updatedPlaylist.id,
      playlistItemId: newItem.id,
      presentation: pres,
    });
    get().showToast(`Added "${cleanTitle}" to service.`);
  },

  reorderServiceItems: async (fromIndex, toIndex) => {
    const { playlist } = getActivePresentationFromState(get());
    if (!playlist) return;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= playlist.items.length ||
      toIndex >= playlist.items.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const items = [...playlist.items];
    const [moved] = items.splice(fromIndex, 1);
    items.splice(toIndex, 0, moved);
    const reindexed = items.map((item, idx) => ({ ...item, order: idx }));
    const updatedPlaylist: ServicePlaylist = {
      ...playlist,
      items: reindexed,
      updatedAt: Date.now(),
    };
    set((state) => ({
      playlists: state.playlists.map((p) => (p.id === playlist.id ? updatedPlaylist : p)),
    }));
    await savePlaylist(updatedPlaylist);
  },

  removeServiceItem: async (itemId) => {
    const { playlist } = getActivePresentationFromState(get());
    if (!playlist) return;
    const remaining = playlist.items
      .filter((i) => i.id !== itemId)
      .map((item, idx) => ({ ...item, order: idx }));
    const updatedPlaylist: ServicePlaylist = {
      ...playlist,
      items: remaining,
      updatedAt: Date.now(),
    };
    await savePlaylist(updatedPlaylist);

    const nextSelectedItem =
      get().activeServiceItemId === itemId
        ? remaining[0] ?? null
        : remaining.find((i) => i.id === get().activeServiceItemId) ?? remaining[0] ?? null;
    const nextPres = nextSelectedItem
      ? get().presentations[nextSelectedItem.presentationId] ?? null
      : null;

    set((state) => ({
      playlists: state.playlists.map((p) => (p.id === playlist.id ? updatedPlaylist : p)),
      activeServiceItemId: nextSelectedItem?.id ?? null,
      selectedSlideId: nextPres?.slides[0]?.id ?? null,
    }));

    presentationEngine.setActiveDeck({
      playlistId: updatedPlaylist.id,
      playlistItemId: nextSelectedItem?.id ?? null,
      presentation: nextPres,
    });
  },

  selectSlide: (slideId) => set({ selectedSlideId: slideId }),

  triggerSlideLive: (slideId) => {
    const { playlist, item, presentation } = getActivePresentationFromState(get());
    if (!presentation) return;
    set({ selectedSlideId: slideId });
    presentationEngine.goLiveSlide(slideId, {
      playlistId: playlist?.id ?? null,
      playlistItemId: item?.id ?? null,
      presentation,
    });
  },

  addSlide: async (partial) => {
    const { presentation } = getActivePresentationFromState(get());
    if (!presentation) return;

    const slideCount = presentation.slides.length + 1;
    const newSlide = createSlide({
      label: partial?.label ?? `Slide ${slideCount}`,
      sectionType:
        partial?.sectionType ??
        (presentation.category === 'worship'
          ? 'verse'
          : presentation.category === 'custom'
            ? 'intro'
            : presentation.category),
      body: partial?.body ?? 'New slide content',
      title: partial?.title ?? '',
      footer: partial?.footer ?? '',
      style: presentation.slides[presentation.slides.length - 1]?.style,
    });

    const updated: Presentation = {
      ...presentation,
      slides: [...presentation.slides, newSlide],
      updatedAt: Date.now(),
    };

    set((state) => ({
      presentations: { ...state.presentations, [updated.id]: updated },
      selectedSlideId: newSlide.id,
    }));
    presentationEngine.syncPresentationUpdate(updated);
    await savePresentation(updated);
  },

  duplicateSlide: async (slideId) => {
    const { presentation } = getActivePresentationFromState(get());
    if (!presentation) return;
    const { slides, duplicatedSlide } = duplicateSlideInList(presentation.slides, slideId);
    if (!duplicatedSlide) return;

    const updated: Presentation = { ...presentation, slides, updatedAt: Date.now() };
    set((state) => ({
      presentations: { ...state.presentations, [updated.id]: updated },
      selectedSlideId: duplicatedSlide.id,
    }));
    presentationEngine.syncPresentationUpdate(updated);
    await savePresentation(updated);
  },

  deleteSlide: async (slideId) => {
    const { presentation } = getActivePresentationFromState(get());
    if (!presentation) return;
    if (presentation.slides.length <= 1) {
      get().showToast('A presentation must contain at least one slide.');
      return;
    }

    const oldIndex = presentation.slides.findIndex((s) => s.id === slideId);
    const slides = deleteSlideInList(presentation.slides, slideId);
    const updated: Presentation = { ...presentation, slides, updatedAt: Date.now() };

    const nextSelected = slides[Math.max(0, oldIndex - 1)]?.id ?? slides[0]?.id ?? null;
    set((state) => ({
      presentations: { ...state.presentations, [updated.id]: updated },
      selectedSlideId: state.selectedSlideId === slideId ? nextSelected : state.selectedSlideId,
    }));
    presentationEngine.syncPresentationUpdate(updated);
    await savePresentation(updated);
  },

  reorderSlides: async (fromIndex, toIndex) => {
    const { presentation } = getActivePresentationFromState(get());
    if (!presentation) return;
    const slides = reorderSlidesInList(presentation.slides, fromIndex, toIndex);
    if (slides === presentation.slides) return;

    const updated: Presentation = { ...presentation, slides, updatedAt: Date.now() };
    set((state) => ({
      presentations: { ...state.presentations, [updated.id]: updated },
    }));
    presentationEngine.syncPresentationUpdate(updated);
    await savePresentation(updated);
  },

  updateSlide: async (slideId, patch) => {
    const { presentation } = getActivePresentationFromState(get());
    if (!presentation) return;

    const slides = presentation.slides.map((slide) =>
      slide.id === slideId
        ? {
            ...slide,
            ...patch,
            style: patch.style ? { ...slide.style, ...patch.style } : slide.style,
          }
        : slide,
    );

    const updated: Presentation = { ...presentation, slides, updatedAt: Date.now() };
    set((state) => ({
      presentations: { ...state.presentations, [updated.id]: updated },
    }));
    presentationEngine.syncPresentationUpdate(updated);
    await savePresentation(updated);
  },

  saveSongRecord: async (song) => {
    await saveSong(song);
    set((state) => {
      const exists = state.songs.some((s) => s.id === song.id);
      const songs = exists
        ? state.songs.map((s) => (s.id === song.id ? song : s))
        : [song, ...state.songs];
      return { songs: songs.sort((a, b) => a.title.localeCompare(b.title)) };
    });
    get().showToast(`Saved song "${song.title}".`);
  },

  deleteSongRecord: async (songId) => {
    await deleteSongById(songId);
    set((state) => ({
      songs: state.songs.filter((s) => s.id !== songId),
    }));
  },

  addSongToActiveService: async (songId) => {
    const song = get().songs.find((s) => s.id === songId);
    const { playlist } = getActivePresentationFromState(get());
    if (!song || !playlist) return;

    const pres = buildPresentationFromSong(song);
    const newItem: ServiceItem = {
      id: `item-song-${Date.now().toString(36)}`,
      title: song.title,
      category: 'worship',
      presentationId: pres.id,
      order: playlist.items.length,
    };

    const updatedPlaylist: ServicePlaylist = {
      ...playlist,
      items: [...playlist.items, newItem],
      updatedAt: Date.now(),
    };

    await savePresentation(pres);
    await savePlaylist(updatedPlaylist);

    set((state) => ({
      presentations: { ...state.presentations, [pres.id]: pres },
      playlists: state.playlists.map((p) => (p.id === playlist.id ? updatedPlaylist : p)),
      activeServiceItemId: newItem.id,
      selectedSlideId: pres.slides[0]?.id ?? null,
      leftTab: 'playlists',
    }));

    presentationEngine.setActiveDeck({
      playlistId: updatedPlaylist.id,
      playlistItemId: newItem.id,
      presentation: pres,
    });
    get().showToast(`Added "${song.title}" to ${playlist.name}.`);
  },

  addBiblePassageToActiveService: async (passageId, versesPerSlide = 2) => {
    const passage = get().biblePassages.find((b) => b.id === passageId);
    const { playlist } = getActivePresentationFromState(get());
    if (!passage || !playlist) return;

    const pres = buildPresentationFromBiblePassage(passage, versesPerSlide);
    const newItem: ServiceItem = {
      id: `item-bible-${Date.now().toString(36)}`,
      title: `${passage.book} ${passage.chapter}`,
      category: 'scripture',
      presentationId: pres.id,
      order: playlist.items.length,
    };

    const updatedPlaylist: ServicePlaylist = {
      ...playlist,
      items: [...playlist.items, newItem],
      updatedAt: Date.now(),
    };

    await savePresentation(pres);
    await savePlaylist(updatedPlaylist);

    set((state) => ({
      presentations: { ...state.presentations, [pres.id]: pres },
      playlists: state.playlists.map((p) => (p.id === playlist.id ? updatedPlaylist : p)),
      activeServiceItemId: newItem.id,
      selectedSlideId: pres.slides[0]?.id ?? null,
      leftTab: 'playlists',
    }));

    presentationEngine.setActiveDeck({
      playlistId: updatedPlaylist.id,
      playlistItemId: newItem.id,
      presentation: pres,
    });
    get().showToast(`Added ${passage.book} ${passage.chapter} to ${playlist.name}.`);
  },

  applyTemplateToActivePresentation: async (templateId) => {
    const template = get().templates.find((t) => t.id === templateId);
    const { presentation } = getActivePresentationFromState(get());
    if (!template || !presentation) return;

    const slides = presentation.slides.map((slide) => ({
      ...slide,
      style: { ...template.style },
    }));

    const updated: Presentation = {
      ...presentation,
      slides,
      defaultBackground: { ...template.defaultBackground },
      templateId: template.id,
      updatedAt: Date.now(),
    };

    await savePresentation(updated);
    set((state) => ({
      presentations: { ...state.presentations, [updated.id]: updated },
    }));
    presentationEngine.applyBackground(template.defaultBackground);
    presentationEngine.syncPresentationUpdate(updated);
    get().showToast(`Applied template "${template.name}".`);
  },

  createServiceItemFromTemplate: async (templateId) => {
    const template = get().templates.find((t) => t.id === templateId);
    const { playlist } = getActivePresentationFromState(get());
    if (!template || !playlist) return;

    const now = Date.now();
    const pres: Presentation = {
      id: `pres-tpl-${now.toString(36)}`,
      title: `${template.name} Deck`,
      category: template.category,
      templateId: template.id,
      defaultBackground: { ...template.defaultBackground },
      createdAt: now,
      updatedAt: now,
      slides: [
        createSlide({
          label: 'Slide 1',
          sectionType:
            template.category === 'worship'
              ? 'verse'
              : template.category === 'custom'
                ? 'intro'
                : template.category,
          title: template.name.toUpperCase(),
          body: 'Customize this templated slide in Edit Mode.',
          style: { ...template.style },
        }),
      ],
    };

    const newItem: ServiceItem = {
      id: `item-tpl-${now.toString(36)}`,
      title: pres.title,
      category: template.category,
      presentationId: pres.id,
      order: playlist.items.length,
    };

    const updatedPlaylist: ServicePlaylist = {
      ...playlist,
      items: [...playlist.items, newItem],
      updatedAt: now,
    };

    await savePresentation(pres);
    await savePlaylist(updatedPlaylist);

    set((state) => ({
      presentations: { ...state.presentations, [pres.id]: pres },
      playlists: state.playlists.map((p) => (p.id === playlist.id ? updatedPlaylist : p)),
      activeServiceItemId: newItem.id,
      selectedSlideId: pres.slides[0]?.id ?? null,
      leftTab: 'playlists',
    }));

    presentationEngine.setActiveDeck({
      playlistId: updatedPlaylist.id,
      playlistItemId: newItem.id,
      presentation: pres,
    });
    get().showToast(`Created deck from "${template.name}".`);
  },

  importMediaFiles: async (files) => {
    const { imported, errors } = await processImportedMediaFiles(files);
    for (const asset of imported) {
      await saveMediaAsset(asset);
    }
    if (imported.length > 0) {
      set((state) => ({
        mediaAssets: [...imported, ...state.mediaAssets],
      }));
      get().showToast(
        imported.length === 1
          ? `Imported "${imported[0].name}" locally.`
          : `Imported ${imported.length} media assets locally.`,
      );
    }
    if (errors.length > 0) {
      get().showToast(errors[0]);
    }
  },

  deleteMediaAsset: async (assetId) => {
    const target = get().mediaAssets.find((m) => m.id === assetId);
    if (!target || target.isBuiltin) return;
    await mediaStorageAdapter.deleteMediaFile(target);
    await deleteMediaAssetById(assetId);
    revokeAssetObjectUrl(assetId);
    set((state) => ({
      mediaAssets: state.mediaAssets.filter((m) => m.id !== assetId),
    }));
    get().showToast(`Removed "${target.name}".`);
  },

  markMediaAssetMissing: (assetId) => {
    set((state) => ({
      mediaAssets: state.mediaAssets.map((m) =>
        m.id === assetId ? { ...m, missing: true } : m,
      ),
    }));
    get().showToast('Media file unavailable locally — switched safely to dark background fallback.');
  },

  applyMediaAssetToOutput: (assetId) => {
    const asset = get().mediaAssets.find((m) => m.id === assetId);
    if (!asset) return;
    if (asset.missing) {
      get().showToast(`"${asset.name}" is missing from local storage. Re-import to restore.`);
      return;
    }
    const ref = mediaAssetToBackgroundRef(asset);
    presentationEngine.applyBackground(ref);
  },

  applyMediaAssetToSelectedSlide: async (assetId) => {
    const slideId = get().selectedSlideId;
    if (!slideId) return;
    if (!assetId) {
      await get().updateSlide(slideId, { backgroundOverride: null });
      return;
    }
    const asset = get().mediaAssets.find((m) => m.id === assetId);
    if (!asset || asset.missing) return;
    await get().updateSlide(slideId, { backgroundOverride: mediaAssetToBackgroundRef(asset) });
  },

  resolveBackgroundUrl: (ref) => {
    const asset = get().mediaAssets.find((m) => m.id === ref.assetId);
    if (asset && !asset.isBuiltin) {
      return getOrCreateAssetObjectUrl(asset);
    }
    return ref.lanUrl;
  },
}));
