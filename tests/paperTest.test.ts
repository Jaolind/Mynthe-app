import { describe, expect, it } from 'vitest';
import { LETTER_IDS } from '../src/content/letters';
import {
  addDays,
  daysUntilNextPaperTest,
  isPaperTest,
  paperTestSummary,
  todayKey,
  type PaperTest,
} from '../src/engine/paperTest';

const CREATED_AT = 1_797_600_000_000;

/** En gyldig papirtest. De første fire bogstaver er brugt i appen. */
const gyldig = (): PaperTest => ({
  id: `paper-${CREATED_AT}`,
  date: '2026-12-18',
  createdAt: CREATED_AT,
  letters: LETTER_IDS.map((letter, i) => ({ letter, correct: i % 2 === 0, usedInApp: i < 4 })),
  words: 3,
  countTo: 12,
  note: 'Mus var svær',
});

/** En papirtest med en bestemt dato. Kun datoen har betydning for de næste dage. */
const medDato = (date: string, createdAt = CREATED_AT): PaperTest => ({ ...gyldig(), date, createdAt, id: `paper-${createdAt}` });

describe('isPaperTest', () => {
  it('godkender en gyldig post', () => {
    expect(isPaperTest(gyldig())).toBe(true);
  });

  it('godkender en post uden de valgfrie felter', () => {
    const { id, date, createdAt, letters } = gyldig();
    expect(isPaperTest({ id, date, createdAt, letters })).toBe(true);
  });

  it('afviser en forkert bogstavrækkefølge', () => {
    const t = gyldig();
    [t.letters[0], t.letters[1]] = [t.letters[1], t.letters[0]];
    expect(isPaperTest(t)).toBe(false);
  });

  it('afviser en dato i forkert format', () => {
    expect(isPaperTest({ ...gyldig(), date: '18-12-2026' })).toBe(false);
    expect(isPaperTest({ ...gyldig(), date: '2026-1-5' })).toBe(false);
  });

  it('afviser en dato, der ikke findes', () => {
    expect(isPaperTest({ ...gyldig(), date: '2026-02-30' })).toBe(false);
    expect(isPaperTest({ ...gyldig(), date: '2026-13-01' })).toBe(false);
  });

  it('afviser words over 5', () => {
    expect(isPaperTest({ ...gyldig(), words: 6 })).toBe(false);
  });

  it('afviser countTo under 1', () => {
    expect(isPaperTest({ ...gyldig(), countTo: 0 })).toBe(false);
  });

  it('afviser en post uden createdAt', () => {
    const t: Record<string, unknown> = { ...gyldig() };
    delete t.createdAt;
    expect(isPaperTest(t)).toBe(false);
  });

  it('afviser ting, der slet ikke er en papirtest', () => {
    expect(isPaperTest(null)).toBe(false);
    expect(isPaperTest('paper')).toBe(false);
    expect(isPaperTest({})).toBe(false);
  });
});

describe('paperTestSummary', () => {
  it('tæller rigtige, brugt og ikke brugt i appen', () => {
    const t: PaperTest = {
      id: 'paper-1',
      date: '2026-12-18',
      createdAt: 1,
      letters: [
        { letter: 'm', correct: true, usedInApp: true },
        { letter: 's', correct: true, usedInApp: true },
        { letter: 'a', correct: false, usedInApp: true },
        { letter: 'l', correct: true, usedInApp: false },
        { letter: 'i', correct: true, usedInApp: false },
        { letter: 'r', correct: false, usedInApp: false },
        { letter: 'o', correct: true, usedInApp: false },
        { letter: 'f', correct: true, usedInApp: true },
        { letter: 'u', correct: false, usedInApp: false },
        { letter: 'n', correct: true, usedInApp: false },
      ],
    };
    expect(paperTestSummary(t)).toEqual({
      correct: 7,
      total: 10,
      usedCorrect: 3,
      usedTotal: 4,
      unusedCorrect: 4,
      unusedTotal: 6,
    });
  });
});

describe('addDays og todayKey', () => {
  it('lægger dage til over årsskifte', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('lægger én dag til omkring sommertidsskiftet', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-10-24', 1)).toBe('2026-10-25');
  });

  it('giver lokal dato for todayKey', () => {
    expect(todayKey(new Date(2026, 11, 18, 23, 59))).toBe('2026-12-18');
  });
});

describe('daysUntilNextPaperTest', () => {
  it('giver null uden papirtests', () => {
    expect(daysUntilNextPaperTest([], '2026-12-18')).toBeNull();
  });

  it('giver 0, når der er gået 28 dage', () => {
    const t = medDato('2026-12-18');
    expect(addDays('2026-12-18', 28)).toBe('2027-01-15');
    expect(daysUntilNextPaperTest([t], '2027-01-15')).toBe(0);
  });

  it('giver et positivt tal, når testen ligger længere ude', () => {
    expect(daysUntilNextPaperTest([medDato('2026-12-18')], '2027-01-05')).toBe(10);
  });

  it('giver et negativt tal, når testen er forfalden', () => {
    expect(daysUntilNextPaperTest([medDato('2026-12-18')], '2027-01-20')).toBe(-5);
  });

  it('regner fra 31. januar plus 28 dage til 28. februar', () => {
    expect(addDays('2026-01-31', 28)).toBe('2026-02-28');
    expect(daysUntilNextPaperTest([medDato('2026-01-31')], '2026-02-28')).toBe(0);
  });

  it('bruger den seneste test, uanset rækkefølgen i listen', () => {
    const tidligere = medDato('2026-11-20', 1);
    const seneste = medDato('2026-12-18', 2);
    expect(daysUntilNextPaperTest([seneste, tidligere], '2027-01-15')).toBe(0);
    expect(daysUntilNextPaperTest([tidligere, seneste], '2027-01-15')).toBe(0);
  });
});
