import { isMastered } from './mastery';
import type { ItemId, ItemProgress } from './types';

/**
 * Forældreoverblikket (v0.7): hvordan hvert bogstav, tal og ord står.
 * Ren logik uden React og database, så den kan testes i node.
 */

/** Mestring som voksne ser den: ny, i gang eller mestret. */
export type Status = 'ny' | 'i_gang' | 'mestret';

/** Status for ét item. Ingen post og ingen forsøg giver 'ny'. */
export function statusOf(p: ItemProgress | undefined): Status {
  if (!p || p.attempts === 0) return 'ny';
  if (isMastered(p)) return 'mestret';
  return 'i_gang';
}

export interface LetterRow {
  letter: string;
  status: Status;
  usedInApp: boolean;
}

export interface NumberRow {
  n: number;
  status: Status;
  usedInApp: boolean;
}

export interface WordRow {
  word: string;
  status: Status;
  usedInApp: boolean;
}

/** "Brugt i appen" betyder, at mindst ét forsøg er lavet. */
const harForsoeg = (p: ItemProgress | undefined) => (p?.attempts ?? 0) > 0;

export function letterRows(progress: ReadonlyMap<ItemId, ItemProgress>, letters: readonly string[]): LetterRow[] {
  return letters.map((letter) => {
    const p = progress.get(`letter:${letter}` as ItemId);
    return { letter, status: statusOf(p), usedInApp: harForsoeg(p) };
  });
}

/** Items for tallet n er de id'er i curriculum, der har formen num:<art>:<n>. */
function numberItems(curriculum: readonly ItemId[], n: number): ItemId[] {
  return curriculum.filter((id) => {
    const dele = id.split(':');
    return dele.length === 3 && dele[0] === 'num' && dele[2] === String(n);
  });
}

/**
 * Status for tallene. "Mestret" kræver, at alle items for tallet er mestret, og at der er mindst ét.
 * "I gang" kræver, at mindst ét item er forsøgt. Ellers er tallet "ny".
 */
export function numberRows(
  progress: ReadonlyMap<ItemId, ItemProgress>,
  curriculum: readonly ItemId[],
  numbers: readonly number[],
): NumberRow[] {
  return numbers.map((n) => {
    const ps = numberItems(curriculum, n).map((id) => progress.get(id));
    const mestret = ps.length > 0 && ps.every((p) => statusOf(p) === 'mestret');
    const forsoegt = ps.some(harForsoeg);
    const status: Status = mestret ? 'mestret' : forsoegt ? 'i_gang' : 'ny';
    return { n, status, usedInApp: forsoegt };
  });
}

export function wordRows(progress: ReadonlyMap<ItemId, ItemProgress>, words: readonly string[]): WordRow[] {
  return words.map((word) => {
    const p = progress.get(`word:${word}` as ItemId);
    return { word, status: statusOf(p), usedInApp: harForsoeg(p) };
  });
}

export const STATUS_TEXT: Record<Status, string> = {
  ny: 'ikke prøvet endnu',
  i_gang: 'i gang',
  mestret: 'mestret',
};

export const STATUS_ICON: Record<Status, string> = {
  ny: '○',
  i_gang: '◐',
  mestret: '●',
};

/** Navnet på en session, som den voksne ser det. Ukendte aktiviteter vises, som de er. */
export function sessionLabel(activity: string): string {
  if (activity === 'lyde') return 'Pips skrivetavle';
  if (activity === 'tal') return 'Pips ostelager';
  const bog = /^bog:(\d+)$/.exec(activity);
  if (bog) return `Skattekisten, historie ${bog[1]}`;
  return activity;
}
