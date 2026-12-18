import type { ItemId } from '../engine/types';
import { LETTER_IDS } from './letters';
import { WORD_CURRICULUM } from './words';

/**
 * Hele Lyde-sporet i den rækkefølge, de introduceres. For hvert bogstav kommer forlyden
 * ("Hvad starter med …?") før bogstavet ("Hvilket tegn …?"). Til sidst kommer de ord,
 * der bygges på lertavlen.
 */
export const LYDE_CURRICULUM: ItemId[] = [
  ...LETTER_IDS.flatMap((id) => ['onset:' + id, 'letter:' + id] as ItemId[]),
  ...WORD_CURRICULUM,
];
