import { describe, expect, it } from 'vitest';
import { TAL_CURRICULUM } from '../src/content/numbers';
import { VOICE_LINES } from '../src/content/voices';

/** De 14 items, Tal-sporet havde før "Hvor mange mangler?". Rækkefølgen skal blive den samme. */
const EARLIER_ITEMS = [
  'num:count:2', 'num:fill:2', 'num:count:3', 'num:fill:3', 'num:count:1', 'num:count:4', 'num:fill:4',
  'num:count:5', 'num:fill:5', 'num:fill:6', 'num:fill:7', 'num:fill:8', 'num:fill:9', 'num:fill:10',
];

/** Replikker, Tal-stationen bruger (src/activities/TalStation.tsx). */
const TALSTATION_VOICE_IDS = [
  'knurhaar-hvor-mange',
  'knurhaar-laeg-i-kassen',
  'knurhaar-mangler',
  'pip-ost',
  'pip-ups',
  'pip-jubel',
  ...Array.from({ length: 10 }, (_, i) => `tal-${i + 1}`),
];

describe('Tal-sporet (Pips ostelager)', () => {
  it('ingen dubletter', () => {
    expect(new Set(TAL_CURRICULUM).size).toBe(TAL_CURRICULUM.length);
  });

  it('alle num:missing:k har k i 1..9', () => {
    const missing = TAL_CURRICULUM.filter((id) => id.startsWith('num:missing:'));
    expect(missing).toHaveLength(9);
    for (const id of missing) {
      const k = Number(id.split(':')[2]);
      expect(k).toBeGreaterThanOrEqual(1);
      expect(k).toBeLessThanOrEqual(9);
    }
  });

  it('num:missing står efter alle num:fill', () => {
    const lastFill = TAL_CURRICULUM.map((id) => id.startsWith('num:fill:')).lastIndexOf(true);
    const firstMissing = TAL_CURRICULUM.findIndex((id) => id.startsWith('num:missing:'));
    expect(firstMissing).toBeGreaterThan(lastFill);
  });

  it('de 14 gamle items står i samme rækkefølge som før', () => {
    expect(TAL_CURRICULUM.slice(0, EARLIER_ITEMS.length)).toEqual(EARLIER_ITEMS);
  });

  it('num:missing kommer i rækkefølgen 5, 4, 6, 3, 7, 2, 8, 1, 9', () => {
    expect(TAL_CURRICULUM.slice(EARLIER_ITEMS.length)).toEqual([5, 4, 6, 3, 7, 2, 8, 1, 9].map((k) => `num:missing:${k}`));
  });

  it('alle replikker Tal-stationen bruger findes i VOICE_LINES', () => {
    const ids = new Set(VOICE_LINES.map((v) => v.id));
    const missingIds = TALSTATION_VOICE_IDS.filter((id) => !ids.has(id));
    expect(missingIds).toEqual([]);
  });
});
