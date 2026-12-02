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

export interface WorkspaceBackupPayload {
  exportedAt: string;
  app: 'WorshipFlow';
  version: string;
  playlists: ServicePlaylist[];
  presentations: Presentation[];
  songs: SongRecord[];
  settings?: Partial<AppSettingsRecord>;
}

export interface BackupImportResult {
  ok: true;
  playlistsRestored: number;
  presentationsRestored: number;
  songsRestored: number;
}

export async function ensureSeeded(database: WorshipFlowDatabase = db): Promise<void> {
  const playlistCount = await database.playlists.count();
  if (playlistCount > 0) {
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

  const settings: AppSettingsRecord = {
    id: 'primary',
    activePlaylistId: settingsRow?.activePlaylistId ?? fallbackPlaylist?.id ?? null,
    activeServiceItemId: settingsRow?.activeServiceItemId ?? fallbackItem?.id ?? null,
    leftSidebarWidth: settingsRow?.leftSidebarWidth ?? 272,
    rightSidebarWidth: settingsRow?.rightSidebarWidth ?? 332,
    bottomPanelHeight: settingsRow?.bottomPanelHeight ?? 168,
    slideGridScale: settingsRow?.slideGridScale ?? 1,
    keepScreenAwake: settingsRow?.keepScreenAwake ?? true,
    customSyncServerUrl: settingsRow?.customSyncServerUrl ?? null,
    preferredOutputScreenId: settingsRow?.preferredOutputScreenId ?? null,
    updatedAt: settingsRow?.updatedAt ?? Date.now(),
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
    keepScreenAwake: existing?.keepScreenAwake ?? true,
    customSyncServerUrl: existing?.customSyncServerUrl ?? null,
    preferredOutputScreenId: existing?.preferredOutputScreenId ?? null,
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
  const serializable: WorkspaceBackupPayload = {
    exportedAt: new Date().toISOString(),
    app: 'WorshipFlow',
    version: '0.2.0',
    playlists: data.playlists,
    presentations: Object.values(data.presentations),
    songs: data.songs,
    settings: data.settings,
  };
  return JSON.stringify(serializable, null, 2);
}

export function validateWorkspaceBackupJson(rawJson: string): WorkspaceBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON syntax in backup file.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file must contain a JSON object.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'WorshipFlow') {
    throw new Error('Unrecognized backup format (expected app: "WorshipFlow").');
  }

  if (!Array.isArray(obj.playlists) || obj.playlists.length === 0) {
    throw new Error('Backup must contain at least one service playlist.');
  }

  if (!Array.isArray(obj.presentations) || obj.presentations.length === 0) {
    throw new Error('Backup must contain at least one presentation.');
  }

  const presentationIds = new Set<string>();
  for (const pres of obj.presentations) {
    if (!pres || typeof pres !== 'object') {
      throw new Error('Backup contains a malformed presentation entry.');
    }
    const p = pres as Partial<Presentation>;
    if (typeof p.id !== 'string' || !p.id || typeof p.title !== 'string' || !Array.isArray(p.slides)) {
      throw new Error('Each presentation must include id, title, and slides.');
    }
    for (const slide of p.slides) {
      if (
        !slide ||
        typeof slide !== 'object' ||
        typeof slide.id !== 'string' ||
        typeof slide.body !== 'string' ||
        !slide.style
      ) {
        throw new Error(`Presentation "${p.title}" contains an invalid slide entry.`);
      }
    }
    presentationIds.add(p.id);
  }

  for (const pl of obj.playlists) {
    if (!pl || typeof pl !== 'object') {
      throw new Error('Backup contains a malformed playlist entry.');
    }
    const playlist = pl as Partial<ServicePlaylist>;
    if (
      typeof playlist.id !== 'string' ||
      !playlist.id ||
      typeof playlist.name !== 'string' ||
      !Array.isArray(playlist.items)
    ) {
      throw new Error('Each playlist must include id, name, and items.');
    }
    for (const item of playlist.items) {
      if (!item || typeof item.presentationId !== 'string' || !presentationIds.has(item.presentationId)) {
        throw new Error(
          `Playlist "${playlist.name}" references a missing presentation (${item?.presentationId ?? 'unknown'}).`,
        );
      }
    }
  }

  const songs = Array.isArray(obj.songs) ? (obj.songs as SongRecord[]) : [];
  for (const song of songs) {
    if (!song || typeof song.id !== 'string' || typeof song.title !== 'string' || !Array.isArray(song.sections)) {
      throw new Error('Backup contains an invalid song entry.');
    }
  }

  return {
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    app: 'WorshipFlow',
    version: typeof obj.version === 'string' ? obj.version : '0.2.0',
    playlists: obj.playlists as ServicePlaylist[],
    presentations: obj.presentations as Presentation[],
    songs,
    settings:
      obj.settings && typeof obj.settings === 'object'
        ? (obj.settings as Partial<AppSettingsRecord>)
        : undefined,
  };
}

/**
 * Validates and atomically restores a WorshipFlow service backup into Dexie.js.
 * Any validation or database failure leaves existing service data completely intact.
 */
export async function importWorkspaceBackupJson(
  rawJson: string,
  database: WorshipFlowDatabase = db,
): Promise<BackupImportResult> {
  const validated = validateWorkspaceBackupJson(rawJson);

  await database.transaction(
    'rw',
    [database.playlists, database.presentations, database.songs, database.appSettings],
    async () => {
      await database.playlists.clear();
      await database.presentations.clear();
      await database.playlists.bulkPut(validated.playlists);
      await database.presentations.bulkPut(validated.presentations);
      if (validated.songs.length > 0) {
        await database.songs.bulkPut(validated.songs);
      }
      const firstPlaylist = validated.playlists[0];
      const firstItem = firstPlaylist?.items[0] ?? null;
      const existingSettings = await database.appSettings.get('primary');
      await database.appSettings.put({
        id: 'primary',
        activePlaylistId: validated.settings?.activePlaylistId ?? firstPlaylist?.id ?? null,
        activeServiceItemId: validated.settings?.activeServiceItemId ?? firstItem?.id ?? null,
        leftSidebarWidth: existingSettings?.leftSidebarWidth ?? 272,
        rightSidebarWidth: existingSettings?.rightSidebarWidth ?? 332,
        bottomPanelHeight: existingSettings?.bottomPanelHeight ?? 168,
        slideGridScale: existingSettings?.slideGridScale ?? 1,
        keepScreenAwake: existingSettings?.keepScreenAwake ?? true,
        customSyncServerUrl: existingSettings?.customSyncServerUrl ?? null,
        preferredOutputScreenId: existingSettings?.preferredOutputScreenId ?? null,
        updatedAt: Date.now(),
      });
    },
  );

  return {
    ok: true,
    playlistsRestored: validated.playlists.length,
    presentationsRestored: validated.presentations.length,
    songsRestored: validated.songs.length,
  };
}
