import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openDB } from 'idb';
import { LETTER_IDS } from '../src/content/letters';
import type { PaperTest } from '../src/engine/paperTest';
import { db, deletePaperTest, getAllProgress, getPaperTests, savePaperTest } from '../src/storage/db';

const papirtest = (createdAt: number): PaperTest => ({
  id: `paper-${createdAt}`,
  date: '2026-12-18',
  createdAt,
  letters: LETTER_IDS.map((letter) => ({ letter, correct: true, usedInApp: false })),
});

describe('papirtests i IndexedDB', () => {
  // Skal køre først: den simulerer en telefon, der allerede har version 2 uden papirtests.
  it('opgraderer fra version 2 og beholder fremskridt', async () => {
    const gammel = await openDB('mynthe', 2, {
      upgrade(d) {
        d.createObjectStore('progress', { keyPath: 'id' });
        const s = d.createObjectStore('sessions', { keyPath: 'id' });
        s.createIndex('byStart', 'startedAt');
        d.createObjectStore('settings');
        d.createObjectStore('recordings', { keyPath: 'id' });
        d.createObjectStore('storiesRead', { keyPath: 'nr' });
      },
    });
    await gammel.put('progress', { id: 'letter:m', attempts: 1, correct: 1, runInItem: 1, box: 1, lastSeen: 1, dueAt: 1 });
    gammel.close();

    expect(await getPaperTests()).toEqual([]);
    expect((await getAllProgress()).get('letter:m')?.box).toBe(1);

    // Alle stores og indekset skal stadig være der efter opgraderingen, ikke kun progress.
    const d = await db();
    expect(Array.from(d.objectStoreNames).sort()).toEqual([
      'paperTests',
      'progress',
      'recordings',
      'sessions',
      'settings',
      'storiesRead',
    ]);
    expect(d.transaction('sessions').store.indexNames.contains('byStart')).toBe(true);
  });

  it('gemmer og henter en papirtest', async () => {
    await savePaperTest(papirtest(1_000));
    expect(await getPaperTests()).toContainEqual(papirtest(1_000));
  });

  it('sletter en papirtest og lader de andre blive', async () => {
    await savePaperTest(papirtest(2_000));
    await deletePaperTest('paper-1000');
    const ids = (await getPaperTests()).map((t) => t.id);
    expect(ids).not.toContain('paper-1000');
    expect(ids).toContain('paper-2000');
  });
});
