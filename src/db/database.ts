import Dexie, { type Table } from 'dexie';
import type {
  AppSettingsRecord,
  BiblePassage,
  MediaAsset,
  Presentation,
  PresentationTemplate,
  ServicePlaylist,
  SongRecord,
} from '@/types';

export class WorshipFlowDatabase extends Dexie {
  playlists!: Table<ServicePlaylist, string>;
  presentations!: Table<Presentation, string>;
  songs!: Table<SongRecord, string>;
  biblePassages!: Table<BiblePassage, string>;
  mediaAssets!: Table<MediaAsset, string>;
  templates!: Table<PresentationTemplate, string>;
  appSettings!: Table<AppSettingsRecord, string>;

  constructor(databaseName = 'WorshipFlowDB') {
    super(databaseName);

    this.version(1).stores({
      playlists: 'id, name, updatedAt',
      presentations: 'id, title, category, updatedAt',
      songs: 'id, title, author, updatedAt',
      biblePassages: 'id, book, chapter',
      mediaAssets: 'id, name, kind, category, isBuiltin, createdAt',
      templates: 'id, name, category',
      appSettings: 'id',
    });
  }
}

export const db = new WorshipFlowDatabase();
