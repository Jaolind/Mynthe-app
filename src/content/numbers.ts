import type { ItemId } from '../engine/types';

/**
 * Tal-sporet (Pips ostelager), i den pædagogiske rækkefølge. Scheduleren introducerer items i denne rækkefølge.
 * count:n   = "Hvor mange ostebidder kiggede frem?" (subitizing 1-5)
 * fill:n    = "Læg n ostebidder i ostekassen" (tælle til 10 med en 10-ramme)
 * missing:k = "Hvor mange mangler?" (tal-venner til 10: k er antal huller, og ostekassen viser 10 - k ostebidder)
 */
export const TAL_CURRICULUM: ItemId[] = [
  'num:count:2', 'num:fill:2', 'num:count:3', 'num:fill:3', 'num:count:1', 'num:count:4', 'num:fill:4',
  'num:count:5', 'num:fill:5', 'num:fill:6', 'num:fill:7', 'num:fill:8', 'num:fill:9', 'num:fill:10',
  // k er svaret. Rækkefølgen går fra midten (5) og udad.
  'num:missing:5', 'num:missing:4', 'num:missing:6', 'num:missing:3', 'num:missing:7',
  'num:missing:2', 'num:missing:8', 'num:missing:1', 'num:missing:9',
];
