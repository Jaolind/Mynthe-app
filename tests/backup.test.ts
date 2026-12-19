import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { applyAnswer, newProgress } from '../src/engine/mastery';
import type { PaperTest } from '../src/engine/paperTest';
import { LETTER_IDS } from '../src/content/letters';
import {
  getAllProgress,
  getPaperTests,
  saveProgress,
  saveSettings,
  savePaperTest,
  DEFAULT_SETTINGS,
  getSettings,
} from '../src/storage/db';
import { exportBackup, importBackup, isBackup, type Backup } from '../src/storage/backup';

describe('eksport → slet → import', () => {
  it('genskaber fremskridt og indstillinger', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, bedtimeLockFrom: '18:30' });
    await saveProgress(applyAnswer(newProgress('letter:m', 0), true, 0));
    const backup = JSON.parse(JSON.stringify(await exportBackup()));
    expect(isBackup(backup)).toBe(true);

    await importBackup({ ...backup, progress: [], sessions: [] }); // "slet"
    expect((await getAllProgress()).size).toBe(0);

    await importBackup(backup);
    const restored = await getAllProgress();
    expect(restored.get('letter:m')?.box).toBe(1);
    expect((await getSettings()).bedtimeLockFrom).toBe('18:30');
  });

  it('afviser filer, der ikke er en Mynthe-backup', () => {
    expect(isBackup({ foo: 1 })).toBe(false);
  });
});

describe('papirtests i backup', () => {
  const papirtest = (createdAt: number): PaperTest => ({
    id: `paper-${createdAt}`,
    date: '2026-12-18',
    createdAt,
    letters: LETTER_IDS.map((letter) => ({ letter, correct: true, usedInApp: false })),
  });

  /** En version 1-backup, som den så ud før v0.7. Den har intet paperTests-felt. */
  const v1Backup = (): Backup => ({
    app: 'mynthe',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: DEFAULT_SETTINGS,
    progress: [],
    sessions: [],
  });

  it('eksport er version 2 og indeholder papirtests', async () => {
    await savePaperTest(papirtest(5_000));
    const b = JSON.parse(JSON.stringify(await exportBackup())) as Backup;
    expect(b.version).toBe(2);
    expect(isBackup(b)).toBe(true);
    expect(b.paperTests?.map((t) => t.id)).toContain('paper-5000');
  });

  it('accepterer en version 1-backup', () => {
    expect(isBackup(v1Backup())).toBe(true);
  });

  it('en v1-backup uden papirtests rører ikke de eksisterende', async () => {
    await savePaperTest(papirtest(6_000));
    const foer = await getPaperTests();
    await importBackup(v1Backup());
    expect(await getPaperTests()).toEqual(foer);
  });

  it('en v2-backup erstatter papirtests med filens indhold', async () => {
    await savePaperTest(papirtest(7_000));
    await importBackup({ ...v1Backup(), version: 2, paperTests: [papirtest(8_000)] });
    expect(await getPaperTests()).toEqual([papirtest(8_000)]);
  });

  it('afviser hele importen, når en papirtest er ugyldig, og de eksisterende bliver liggende', async () => {
    await savePaperTest(papirtest(9_000));
    await saveProgress(applyAnswer(newProgress('letter:s', 0), true, 0));
    const foer = await getPaperTests();
    const ugyldig = { ...papirtest(9_500), date: '18-12-2026' } as unknown as PaperTest;
    const fil: Backup = { ...v1Backup(), version: 2, paperTests: [papirtest(9_600), ugyldig] };
    await expect(importBackup(fil)).rejects.toThrow('ugyldige papirtests');
    expect(await getPaperTests()).toEqual(foer);
    expect((await getAllProgress()).has('letter:s')).toBe(true);
  });
});
