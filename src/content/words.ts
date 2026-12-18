import type { ItemId } from '../engine/types';

/**
 * Ordene i "Byg ord på lertavlen" (Lyde). id er ordet, stavet som det siges.
 * Hvert ord har unikke bogstaver, så hvert bogstav har præcis én plads og én brik.
 * Emoji er kun pladsholder for billedet, indtil der findes tegninger.
 */
export interface BuildWord {
  id: string;
  emoji: string;
}

export const BUILD_WORDS: BuildWord[] = [
  { id: 'lam', emoji: '🐑' },
  { id: 'is', emoji: '🍦' },
  { id: 'ris', emoji: '🍚' },
  { id: 'sol', emoji: '☀️' },
  { id: 'orm', emoji: '🪱' },
  { id: 'mor', emoji: '👩' },
  { id: 'far', emoji: '👨' },
  { id: 'mus', emoji: '🐭' },
  { id: 'ur', emoji: '⌚' },
];

/** Ordene i den rækkefølge, de introduceres i Lyde-sporet. */
export const WORD_CURRICULUM: ItemId[] = BUILD_WORDS.map((w) => ('word:' + w.id) as ItemId);
