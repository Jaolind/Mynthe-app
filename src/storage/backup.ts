import { db, DEFAULT_SETTINGS, type SessionLog, type Settings, type StoryRead } from './db';
import type { ItemProgress } from '../engine/types';
import { isPaperTest, type PaperTest } from '../engine/paperTest';

export interface Backup {
  app: 'mynthe';
  /** 1 = før papirtests (v0.6), 2 = med papirtests (v0.7). */
  version: 1 | 2;
  exportedAt: string;
  settings: Settings;
  progress: ItemProgress[];
  sessions: SessionLog[];
  storiesRead?: StoryRead[];
  /** Findes kun i version 2. */
  paperTests?: PaperTest[];
}

/** Eksport af fremskridt, indstillinger og papirtests som JSON (optagelser er ikke med). */
export async function exportBackup(): Promise<Backup> {
  const d = await db();
  return {
    app: 'mynthe',
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: { ...DEFAULT_SETTINGS, ...(await d.get('settings', 'settings')) },
    progress: await d.getAll('progress'),
    sessions: await d.getAll('sessions'),
    storiesRead: await d.getAll('storiesRead'),
    paperTests: await d.getAll('paperTests'),
  };
}

export function isBackup(x: unknown): x is Backup {
  const b = x as Backup;
  return (
    !!b &&
    b.app === 'mynthe' &&
    (b.version === 1 || b.version === 2) &&
    Array.isArray(b.progress) &&
    Array.isArray(b.sessions)
  );
}

export async function importBackup(b: Backup) {
  // En v1-backup har ingen papirtests med, og de røres derfor ikke. Ellers ville en gammel fil slette
  // den voksnes målinger. En v2-fil erstatter papirtests, men kun hvis alle posterne er gyldige.
  // Listen tjekkes før den første skrivning, så en ugyldig fil afvises uden at slette noget.
  const papirtests = Array.isArray(b.paperTests) ? b.paperTests : null;
  if (papirtests && !papirtests.every((t) => isPaperTest(t))) {
    throw new Error('Filen har ugyldige papirtests. Importen er afbrudt, og ingen data er ændret.');
  }

  const d = await db();
  const tx = d.transaction(['progress', 'sessions', 'settings', 'storiesRead', 'paperTests'], 'readwrite');
  await tx.objectStore('progress').clear();
  await tx.objectStore('sessions').clear();
  for (const p of b.progress) await tx.objectStore('progress').put(p);
  for (const s of b.sessions) await tx.objectStore('sessions').put(s);
  await tx.objectStore('storiesRead').clear();
  for (const r of b.storiesRead ?? []) await tx.objectStore('storiesRead').put(r);
  await tx.objectStore('settings').put({ ...DEFAULT_SETTINGS, ...b.settings }, 'settings');
  if (papirtests) {
    await tx.objectStore('paperTests').clear();
    for (const t of papirtests) await tx.objectStore('paperTests').put(t);
  }
  await tx.done;
}

export function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
