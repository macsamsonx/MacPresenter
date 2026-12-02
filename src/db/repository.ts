import type {
  AppSettingsRecord,
  BiblePassage,
  MediaAsset,
  Presentation,
  PresentationTemplate,
  ServicePlaylist,
  SongRecord,
} from '@/types';
import { db, type WorshipFlowDatabase } from './database';
import { createSeedData } from './seedData';

export interface HydratedWorkspaceData {
  playlists: ServicePlaylist[];
  presentations: Record<string, Presentation>;
  songs: SongRecord[];
  biblePassages: BiblePassage[];
  mediaAssets: MediaAsset[];
  templates: PresentationTemplate[];
  settings: AppSettingsRecord;
}

export async function ensureSeeded(database: WorshipFlowDatabase = db): Promise<void> {
  const playlistCount = await database.playlists.count();
  if (playlistCount > 0) {
    // Ensure built-in templates and media assets exist even after partial clears
    const mediaCount = await database.mediaAssets.count();
    const templateCount = await database.templates.count();
    if (mediaCount === 0 || templateCount === 0) {
      const seed = createSeedData();
      if (mediaCount === 0) await database.mediaAssets.bulkPut(seed.mediaAssets);
      if (templateCount === 0) await database.templates.bulkPut(seed.templates);
    }
    return;
  }

  const seed = createSeedData();
  await database.transaction(
    'rw',
    [
      database.playlists,
      database.presentations,
      database.songs,
      database.biblePassages,
      database.mediaAssets,
      database.templates,
      database.appSettings,
    ],
    async () => {
      await database.playlists.bulkPut(seed.playlists);
      await database.presentations.bulkPut(seed.presentations);
      await database.songs.bulkPut(seed.songs);
      await database.biblePassages.bulkPut(seed.biblePassages);
      await database.mediaAssets.bulkPut(seed.mediaAssets);
      await database.templates.bulkPut(seed.templates);
      await database.appSettings.put(seed.settings);
    },
  );
}

export async function loadWorkspaceData(
  database: WorshipFlowDatabase = db,
): Promise<HydratedWorkspaceData> {
  await ensureSeeded(database);

  const [playlists, presentationList, songs, biblePassages, mediaAssets, templates, settingsRow] =
    await Promise.all([
      database.playlists.orderBy('updatedAt').reverse().toArray(),
      database.presentations.toArray(),
      database.songs.orderBy('title').toArray(),
      database.biblePassages.toArray(),
      database.mediaAssets.orderBy('createdAt').reverse().toArray(),
      database.templates.toArray(),
      database.appSettings.get('primary'),
    ]);

  const presentations: Record<string, Presentation> = {};
  for (const pres of presentationList) {
    presentations[pres.id] = pres;
  }

  const fallbackPlaylist = playlists[0] ?? null;
  const fallbackItem = fallbackPlaylist?.items[0] ?? null;

  const settings: AppSettingsRecord = settingsRow ?? {
    id: 'primary',
    activePlaylistId: fallbackPlaylist?.id ?? null,
    activeServiceItemId: fallbackItem?.id ?? null,
    leftSidebarWidth: 272,
    rightSidebarWidth: 332,
    bottomPanelHeight: 168,
    slideGridScale: 1,
    updatedAt: Date.now(),
  };

  return {
    playlists,
    presentations,
    songs,
    biblePassages,
    mediaAssets,
    templates,
    settings,
  };
}

export async function savePlaylist(
  playlist: ServicePlaylist,
  database: WorshipFlowDatabase = db,
): Promise<void> {
  await database.playlists.put({ ...playlist, updatedAt: Date.now() });
}

export async function deletePlaylistById(
  playlistId: string,
  database: WorshipFlowDatabase = db,
): Promise<void> {
  await database.playlists.delete(playlistId);
}

export async function savePresentation(
  presentation: Presentation,
  database: WorshipFlowDatabase = db,
): Promise<void> {
  await database.presentations.put({ ...presentation, updatedAt: Date.now() });
}

export async function saveSong(
  song: SongRecord,
  database: WorshipFlowDatabase = db,
): Promise<void> {
  await database.songs.put({ ...song, updatedAt: Date.now() });
}

export async function deleteSongById(
  songId: string,
  database: WorshipFlowDatabase = db,
): Promise<void> {
  await database.songs.delete(songId);
}

export async function saveMediaAsset(
  asset: MediaAsset,
  database: WorshipFlowDatabase = db,
): Promise<void> {
  await database.mediaAssets.put(asset);
}

export async function deleteMediaAssetById(
  assetId: string,
  database: WorshipFlowDatabase = db,
): Promise<void> {
  await database.mediaAssets.delete(assetId);
}

export async function saveAppSettings(
  partial: Partial<AppSettingsRecord>,
  database: WorshipFlowDatabase = db,
): Promise<AppSettingsRecord> {
  const existing = await database.appSettings.get('primary');
  const next: AppSettingsRecord = {
    id: 'primary',
    activePlaylistId: existing?.activePlaylistId ?? null,
    activeServiceItemId: existing?.activeServiceItemId ?? null,
    leftSidebarWidth: existing?.leftSidebarWidth ?? 272,
    rightSidebarWidth: existing?.rightSidebarWidth ?? 332,
    bottomPanelHeight: existing?.bottomPanelHeight ?? 168,
    slideGridScale: existing?.slideGridScale ?? 1,
    ...partial,
    updatedAt: Date.now(),
  };
  await database.appSettings.put(next);
  return next;
}

export async function resetDatabaseToSample(
  database: WorshipFlowDatabase = db,
): Promise<HydratedWorkspaceData> {
  await database.transaction(
    'rw',
    [
      database.playlists,
      database.presentations,
      database.songs,
      database.biblePassages,
      database.mediaAssets,
      database.templates,
      database.appSettings,
    ],
    async () => {
      await Promise.all([
        database.playlists.clear(),
        database.presentations.clear(),
        database.songs.clear(),
        database.biblePassages.clear(),
        database.mediaAssets.clear(),
        database.templates.clear(),
        database.appSettings.clear(),
      ]);
    },
  );
  return loadWorkspaceData(database);
}

export async function exportWorkspaceJson(
  database: WorshipFlowDatabase = db,
): Promise<string> {
  const data = await loadWorkspaceData(database);
  const serializable = {
    exportedAt: new Date().toISOString(),
    app: 'WorshipFlow',
    version: '0.1.0',
    playlists: data.playlists,
    presentations: Object.values(data.presentations),
    songs: data.songs,
    settings: data.settings,
  };
  return JSON.stringify(serializable, null, 2);
}
