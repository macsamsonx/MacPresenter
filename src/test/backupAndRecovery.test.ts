import { afterEach, describe, expect, it } from 'vitest';
import { WorshipFlowDatabase } from '@/db/database';
import {
  exportWorkspaceJson,
  importWorkspaceBackupJson,
  loadWorkspaceData,
  savePlaylist,
} from '@/db/repository';
import { PresentationEngine } from '@/engine/PresentationEngine';
import { createSlide } from '@/engine/slideUtils';

const tempDbs: WorshipFlowDatabase[] = [];

function makeDb(tag: string): WorshipFlowDatabase {
  const instance = new WorshipFlowDatabase(`WorshipFlowBackup_${tag}_${Date.now()}`);
  tempDbs.push(instance);
  return instance;
}

afterEach(async () => {
  while (tempDbs.length > 0) {
    const instance = tempDbs.pop();
    if (instance) await instance.delete();
  }
});

describe('Offline Backup, Restore & Corruption Protection', () => {
  it('exports and atomically restores service playlists, presentations, and songs', async () => {
    const db = makeDb('roundtrip');
    const initial = await loadWorkspaceData(db);
    await savePlaylist({ ...initial.playlists[0], name: 'Christmas Eve Service' }, db);

    const backupJson = await exportWorkspaceJson(db);

    // Mutate live database to a completely different state
    await savePlaylist({ ...initial.playlists[0], name: 'Temporary Draft' }, db);
    expect((await loadWorkspaceData(db)).playlists[0].name).toBe('Temporary Draft');

    // Restore validated backup
    const result = await importWorkspaceBackupJson(backupJson, db);
    expect(result.ok).toBe(true);
    expect(result.playlistsRestored).toBe(1);
    expect(result.presentationsRestored).toBeGreaterThanOrEqual(7);

    const restored = await loadWorkspaceData(db);
    expect(restored.playlists[0].name).toBe('Christmas Eve Service');
  });

  it('rejects malformed or corrupt backups without modifying existing service data', async () => {
    const db = makeDb('corrupt');
    const initial = await loadWorkspaceData(db);
    await savePlaylist({ ...initial.playlists[0], name: 'Protected Sunday Service' }, db);

    // 1. Invalid JSON syntax
    await expect(importWorkspaceBackupJson('{ broken json', db)).rejects.toThrow(
      /Invalid JSON syntax/i,
    );

    // 2. Wrong application identifier
    await expect(
      importWorkspaceBackupJson(JSON.stringify({ app: 'OtherApp', playlists: [] }), db),
    ).rejects.toThrow(/Unrecognized backup format/i);

    // 3. Playlist referencing missing presentation ID
    const brokenRef = JSON.stringify({
      app: 'WorshipFlow',
      version: '0.2.0',
      playlists: [
        {
          id: 'pl-x',
          name: 'Broken',
          serviceDate: '2026-12-02',
          items: [{ id: 'it-1', title: 'Missing', category: 'custom', presentationId: 'does-not-exist', order: 0 }],
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      presentations: [
        {
          id: 'pres-other',
          title: 'Other',
          category: 'custom',
          slides: [createSlide({ id: 's1', body: 'Hello' })],
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      songs: [],
    });
    await expect(importWorkspaceBackupJson(brokenRef, db)).rejects.toThrow(/missing presentation/i);

    // Existing Dexie data must remain 100% intact
    const afterFailedImports = await loadWorkspaceData(db);
    expect(afterFailedImports.playlists[0].name).toBe('Protected Sunday Service');
    expect(afterFailedImports.playlists[0].items).toHaveLength(7);
  });

  it('recovers live output state safely from a saved snapshot after unexpected restart', () => {
    const engine = new PresentationEngine();
    const savedState = engine.getState();
    savedState.liveSlide = createSlide({ id: 'rec-1', label: 'Chorus', body: 'Recovered Chorus' });
    savedState.revision = 15;
    savedState.layers.testPattern = true;

    engine.restoreRecoverySnapshot(savedState);
    expect(engine.getState().liveSlide?.body).toBe('Recovered Chorus');
    expect(engine.getState().layers.testPattern).toBe(false); // Test pattern resets safely on restart
    expect(engine.getState().revision).toBeGreaterThan(15);
  });
});
