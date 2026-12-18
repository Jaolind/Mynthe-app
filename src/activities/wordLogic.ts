import { LETTER_IDS } from '../content/letters';
import { pickN } from './choices';

/** Et rektangel på skærmen, sådan som getBoundingClientRect giver det. */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Brikkerne til et ord: ordets bogstaver plus ét ekstra bogstav, der ikke står i ordet.
 * Det ekstra tages fra known, når der er et, og ellers fra alle bogstaver.
 * Rækkefølgen er tilfældig. Ordet må ikke have gentagne bogstaver (se BUILD_WORDS).
 */
export function buildTiles(word: string, known: readonly string[], rng = Math.random): string[] {
  const own = [...new Set(word)];
  const notInWord = (xs: readonly string[]) => xs.filter((l) => !own.includes(l));
  const fromKnown = notInWord(known);
  const extra = pickN(fromKnown.length > 0 ? fromKnown : notInWord(LETTER_IDS), 1, rng)[0];
  return pickN([...own, extra], own.length + 1, rng);
}

/** Sand kun, når bogstavet passer til netop den plads. */
export function acceptsLetter(word: string, slot: number, letter: string): boolean {
  return letter === word[slot];
}

/**
 * Hvilken plads ligger under punktet? Et punkt inde i en plads vinder altid. Først derefter
 * tæller udvidelsen med pad på alle sider, så et lidt forkert slip stadig tæller. Uden det
 * første trin kunne udvidelsen tage et korrekt slip fra naboen, fordi pad er større end
 * afstanden mellem pladserne. Returnerer -1, hvis ingen plads rammes.
 */
export function slotAt(x: number, y: number, rects: readonly Rect[], pad = 0): number {
  const hit = (r: Rect, p: number) => x >= r.left - p && x <= r.right + p && y >= r.top - p && y <= r.bottom + p;
  const direct = rects.findIndex((r) => hit(r, 0));
  return direct >= 0 ? direct : rects.findIndex((r) => hit(r, pad));
}

/**
 * Hvilket bogstav blinker som hint? Efter to fejl i runden (i alt, ikke pr. plads) blinker
 * brikken til den første plads, der ikke er udfyldt endnu, ligesom Lyde-rundene peger på ét svar.
 * Returnerer null før to fejl, og når ordet er bygget.
 */
export function hintLetter(word: string, filled: readonly (string | null)[], misses: number): string | null {
  if (misses < 2) return null;
  const letters = [...word];
  const next = letters.findIndex((_, i) => filled[i] === null);
  return next >= 0 ? letters[next] : null;
}
