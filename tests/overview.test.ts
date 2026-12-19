import { describe, expect, it } from 'vitest';
import { newProgress } from '../src/engine/mastery';
import { letterRows, numberRows, sessionLabel, statusOf, wordRows } from '../src/engine/overview';
import type { ItemId, ItemProgress } from '../src/engine/types';
import { TAL_CURRICULUM } from '../src/content/numbers';

const NU = 1_700_000_000_000;

/** Et item med de givne forsøg og boks. */
const prog = (id: ItemId, attempts: number, box: ItemProgress['box']): ItemProgress => ({
  id,
  attempts,
  correct: attempts,
  runInItem: 0,
  box,
  lastSeen: NU,
  dueAt: NU,
});

/** Alle items for tallet n i Tal-sporet. */
const itemsFor = (n: number): ItemId[] => TAL_CURRICULUM.filter((id) => id.split(':')[2] === String(n));

describe('statusOf', () => {
  it('giver ny, når der ingen post er', () => {
    expect(statusOf(undefined)).toBe('ny');
  });

  it('giver ny, når der ingen forsøg er', () => {
    expect(statusOf(newProgress('letter:m', NU))).toBe('ny');
  });

  it('giver i gang, når der er forsøg, men ikke mestring', () => {
    expect(statusOf(prog('letter:m', 3, 2))).toBe('i_gang');
  });

  it('giver mestret i boks 4', () => {
    expect(statusOf(prog('letter:m', 9, 4))).toBe('mestret');
  });
});

describe('letterRows', () => {
  it('slår bogstaverne op og sætter usedInApp ud fra forsøg', () => {
    const progress = new Map<ItemId, ItemProgress>([
      ['letter:m', prog('letter:m', 2, 1)],
      ['letter:s', newProgress('letter:s', NU)],
    ]);
    expect(letterRows(progress, ['m', 's', 'a'])).toEqual([
      { letter: 'm', status: 'i_gang', usedInApp: true },
      { letter: 's', status: 'ny', usedInApp: false },
      { letter: 'a', status: 'ny', usedInApp: false },
    ]);
  });

  it('viser mestret for et bogstav i boks 4', () => {
    const progress = new Map<ItemId, ItemProgress>([['letter:m', prog('letter:m', 9, 4)]]);
    expect(letterRows(progress, ['m'])[0]).toEqual({ letter: 'm', status: 'mestret', usedInApp: true });
  });
});

describe('numberRows', () => {
  it('giver mestret, når alle items for tallet er mestret', () => {
    const progress = new Map<ItemId, ItemProgress>(itemsFor(3).map((id): [ItemId, ItemProgress] => [id, prog(id, 9, 4)]));
    expect(numberRows(progress, TAL_CURRICULUM, [3])).toEqual([{ n: 3, status: 'mestret', usedInApp: true }]);
  });

  it('giver i gang, når bare ét item er prøvet', () => {
    const [forste] = itemsFor(3);
    const progress = new Map<ItemId, ItemProgress>([[forste, prog(forste, 1, 1)]]);
    expect(numberRows(progress, TAL_CURRICULUM, [3])).toEqual([{ n: 3, status: 'i_gang', usedInApp: true }]);
  });

  it('giver ny, når intet item er prøvet', () => {
    expect(numberRows(new Map(), TAL_CURRICULUM, [3])).toEqual([{ n: 3, status: 'ny', usedInApp: false }]);
  });

  it('giver ny for et tal uden items', () => {
    expect(numberRows(new Map(), TAL_CURRICULUM, [11])).toEqual([{ n: 11, status: 'ny', usedInApp: false }]);
  });

  it('har præcis den numbers-liste, der sendes ind, i samme rækkefølge', () => {
    const rows = numberRows(new Map(), TAL_CURRICULUM, [7, 2, 9]);
    expect(rows.map((r) => r.n)).toEqual([7, 2, 9]);
  });
});

describe('wordRows', () => {
  it('slår ordene op under word:', () => {
    const progress = new Map<ItemId, ItemProgress>([['word:mus', prog('word:mus', 1, 0)]]);
    expect(wordRows(progress, ['mus', 'sol'])).toEqual([
      { word: 'mus', status: 'i_gang', usedInApp: true },
      { word: 'sol', status: 'ny', usedInApp: false },
    ]);
  });
});

describe('sessionLabel', () => {
  it('giver navnene for lyde, tal og bog', () => {
    expect(sessionLabel('lyde')).toBe('Pips skrivetavle');
    expect(sessionLabel('tal')).toBe('Pips ostelager');
    expect(sessionLabel('bog:3')).toBe('Skattekisten, historie 3');
    expect(sessionLabel('bog:12')).toBe('Skattekisten, historie 12');
  });

  it('returnerer andre aktiviteter uændret', () => {
    expect(sessionLabel('bog')).toBe('bog');
    expect(sessionLabel('ukendt')).toBe('ukendt');
  });
});
