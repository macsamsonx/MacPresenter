import { afterEach, describe, expect, it } from 'vitest';
import { WorshipFlowDatabase } from '@/db/database';
import { loadWorkspaceData, savePlaylist, savePresentation } from '@/db/repository';

const createdDbs: WorshipFlowDatabase[] = [];

function createTempDb(suffix: string): WorshipFlowDatabase {
  const instance = new WorshipFlowDatabase(`WorshipFlowTest_${suffix}_${Date.now()}`);
  createdDbs.push(instance);
  return instance;
}

afterEach(async () => {
  while (createdDbs.length > 0) {
    const instance = createdDbs.pop();
    if (instance) {
      await instance.delete();
    }
  }
});

describe('Offline Dexie.js Persistence', () => {
  it('seeds the sample Sunday service playlist containing all 7 required sections', async () => {
    const testDb = createTempDb('seed');
    const data = await loadWorkspaceData(testDb);

    expect(data.playlists).toHaveLength(1);
    const sunday = data.playlists[0];
    expect(sunday.name).toBe('Sunday Morning Service');

    const titles = sunday.items.map((item) => item.title.toLowerCase());
    expect(titles).toEqual([
      'welcome',
      'opening prayer',
      'praise and worship',
      'scripture reading',
      'sermon',
      'announcements',
      'closing prayer',
    ]);

    expect(data.songs.length).toBeGreaterThanOrEqual(4);
    expect(data.biblePassages.length).toBeGreaterThanOrEqual(4);
    expect(data.templates.length).toBeGreaterThanOrEqual(4);
    expect(data.mediaAssets.length).toBeGreaterThan(8);
  });

  it('persists edited slides and renamed playlists across a simulated database restart', async () => {
    const dbName = `WorshipFlowRestart_${Date.now()}`;
    const firstSession = new WorshipFlowDatabase(dbName);
    createdDbs.push(firstSession);

    const initial = await loadWorkspaceData(firstSession);
    const playlist = initial.playlists[0];
    const worshipPres = initial.presentations['pres-praise-worship'];

    await savePlaylist({ ...playlist, name: 'Easter Sunday Service' }, firstSession);
    await savePresentation(
      {
        ...worshipPres,
        slides: worshipPres.slides.map((s, idx) =>
          idx === 1 ? { ...s, body: 'Persisted custom worship lyrics line' } : s,
        ),
      },
      firstSession,
    );

    firstSession.close();

    // Open a fresh Dexie instance pointing at the same IndexedDB name
    const restartedSession = new WorshipFlowDatabase(dbName);
    createdDbs.push(restartedSession);

    const restored = await loadWorkspaceData(restartedSession);
    expect(restored.playlists[0].name).toBe('Easter Sunday Service');
    expect(restored.presentations['pres-praise-worship'].slides[1].body).toBe(
      'Persisted custom worship lyrics line',
    );
  });
});
