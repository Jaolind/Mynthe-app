import { describe, expect, it } from 'vitest';
import { acceptsLetter, buildTiles, hintLetter, slotAt } from '../src/activities/wordLogic';
import { LETTER_IDS } from '../src/content/letters';
import { BUILD_WORDS, WORD_CURRICULUM } from '../src/content/words';

/** Tilfældighed med fast frø, så testene altid kører det samme. */
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

describe('Byg ord: ordene', () => {
  it('ingen ord har gentagne bogstaver, så hvert bogstav har præcis én plads', () => {
    for (const { id } of BUILD_WORDS) {
      expect(new Set(id).size).toBe(id.length);
    }
  });

  it('alle bogstaver i ordene er bogstaver, der har en lyd', () => {
    for (const { id } of BUILD_WORDS) {
      for (const l of id) expect(LETTER_IDS).toContain(l);
    }
  });

  it('WORD_CURRICULUM er ordene som word-items, i samme rækkefølge', () => {
    expect(WORD_CURRICULUM).toEqual(BUILD_WORDS.map((w) => `word:${w.id}`));
  });
});

describe('Byg ord: brikker', () => {
  it('for hvert ord: hvert bogstav præcis én gang, præcis ét ekstra, ingen dubletter, alle i LETTER_IDS', () => {
    const rng = seeded(7);
    for (const { id: word } of BUILD_WORDS) {
      for (let k = 0; k < 30; k++) {
        const tiles = buildTiles(word, LETTER_IDS, rng);
        expect(new Set(tiles).size).toBe(tiles.length);
        expect(tiles).toHaveLength(word.length + 1);
        for (const l of word) expect(tiles.filter((t) => t === l)).toHaveLength(1);
        expect(tiles.filter((t) => !word.includes(t))).toHaveLength(1);
        for (const t of tiles) expect(LETTER_IDS).toContain(t);
      }
    }
  });

  it('det ekstra bogstav tages fra known, når et af dem ikke står i ordet', () => {
    for (let k = 1; k <= 10; k++) {
      expect(buildTiles('mor', ['m', 'u'], seeded(k))).toContain('u');
    }
  });

  it('falder tilbage til alle bogstaver, når known kun har bogstaver fra ordet, eller er tom', () => {
    for (const known of [['m', 'o', 'r'], []] as string[][]) {
      for (let k = 1; k <= 10; k++) {
        const tiles = buildTiles('mor', known, seeded(k));
        expect(tiles).toHaveLength(4);
        const extra = tiles.filter((t) => !'mor'.includes(t));
        expect(extra).toHaveLength(1);
        expect(LETTER_IDS).toContain(extra[0]);
      }
    }
  });
});

describe('Byg ord: bogstav og plads', () => {
  it('acceptsLetter er sand for ordets bogstav på netop sin plads, og falsk for alle andre bogstaver', () => {
    for (const { id: word } of BUILD_WORDS) {
      for (let i = 0; i < word.length; i++) {
        expect(acceptsLetter(word, i, word[i])).toBe(true);
        for (const other of LETTER_IDS) {
          if (other !== word[i]) expect(acceptsLetter(word, i, other)).toBe(false);
        }
      }
    }
  });

  it('acceptsLetter er falsk for en plads udenfor ordet', () => {
    expect(acceptsLetter('lam', 3, 'm')).toBe(false);
  });
});

describe('slotAt', () => {
  const rects = [
    { left: 0, top: 0, right: 10, bottom: 10 },
    { left: 20, top: 0, right: 30, bottom: 10 },
  ];

  it('giver indekset på den plads, punktet ligger i', () => {
    expect(slotAt(5, 5, rects)).toBe(0);
    expect(slotAt(25, 5, rects)).toBe(1);
  });

  it('kanten tæller med, og -1 udenfor alle pladser og for en tom liste', () => {
    expect(slotAt(10, 10, rects)).toBe(0);
    expect(slotAt(15, 5, rects)).toBe(-1);
    expect(slotAt(5, 50, rects)).toBe(-1);
    expect(slotAt(-1, 5, rects)).toBe(-1);
    expect(slotAt(5, 5, [])).toBe(-1);
  });

  it('pad udvider hver plads på alle sider', () => {
    expect(slotAt(13, 5, rects)).toBe(-1);
    expect(slotAt(13, 5, rects, 3)).toBe(0);
    expect(slotAt(17, 5, rects, 3)).toBe(1);
    expect(slotAt(5, -2, rects, 2)).toBe(0);
    expect(slotAt(5, -3, rects, 2)).toBe(-1);
  });

  it('giver den første plads, når to rektangler begge rammes', () => {
    expect(slotAt(5, 5, [rects[0], rects[0]])).toBe(0);
  });

  it('et punkt inde i en plads vinder over naboens udvidelse (390 px telefon, "lam")', () => {
    // Pladserne på en 390 px skærm. Pad på 23,4 px rækker ca. 11 px ind i naboens plads.
    const phone = [
      { left: 42.6, top: 0, right: 136.2, bottom: 90 },
      { left: 148.2, top: 0, right: 241.8, bottom: 90 },
    ];
    expect(slotAt(152.2, 45, phone, 23.4)).toBe(1);
    expect(slotAt(140, 45, phone, 23.4)).toBe(0); // mellem pladserne tæller pad stadig
  });
});

describe('hintLetter', () => {
  it('blinker først, når der er to fejl i alt, også når de er på forskellige pladser', () => {
    expect(hintLetter('mor', [null, null, null], 0)).toBeNull();
    expect(hintLetter('mor', [null, null, null], 1)).toBeNull();
    expect(hintLetter('mor', [null, null, null], 2)).toBe('m');
  });

  it('peger på den første ledige plads, og ingen, når ordet er bygget', () => {
    expect(hintLetter('mor', ['m', null, null], 2)).toBe('o');
    expect(hintLetter('mor', ['m', 'o', 'r'], 5)).toBeNull();
  });
});
