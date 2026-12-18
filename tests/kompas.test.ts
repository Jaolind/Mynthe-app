import { describe, expect, it } from 'vitest';
import { KOMPAS_LEGE, dagensLeg, localDateKey, needleBearing, type KompasLeg, type KompasSession } from '../src/engine/kompas';
import { KOMPAS_REPLIK, VOICE_LINES, voiceById } from '../src/content/voices';

// Alle datoer bygges med lokale konstruktører, så testene giver det samme i alle tidszoner.
// Måned 11 er december. dagOffset er antal dage fra 18. december 2026 (0 = i dag).
const NU = new Date(2026, 11, 18, 12, 0);
const tid = (dagOffset: number, time = 12, minut = 0) => new Date(2026, 11, 18 + dagOffset, time, minut).getTime();
const s = (activity: string, endedAt: number): KompasSession => ({ activity, endedAt });

/** Simpel, seedet generator (LCG), så den egenskabsbaserede test altid kører det samme. */
function lcg(seed: number) {
  let v = seed;
  return () => {
    v = (v * 1664525 + 1013904223) % 4294967296;
    return v / 4294967296;
  };
}

describe('localDateKey', () => {
  it('giver lokal dato som ÅÅÅÅ-MM-DD', () => {
    expect(localDateKey(new Date(2026, 11, 18, 23, 59))).toBe('2026-12-18');
    expect(localDateKey(new Date(2026, 11, 19, 0, 0))).toBe('2026-12-19');
  });

  it('holder styr på dagen ved sommertidsskiftet', () => {
    expect(localDateKey(new Date(2026, 2, 29, 12))).toBe('2026-03-29');
  });
});

describe('dagensLeg: tom historik', () => {
  it('giver Lyde, når der ikke er spillet noget', () => {
    expect(dagensLeg([], NU)).toEqual({ leg: 'lyde', klaret: false });
    expect(dagensLeg(null, NU)).toEqual({ leg: 'lyde', klaret: false });
    expect(dagensLeg(undefined, NU)).toEqual({ leg: 'lyde', klaret: false });
  });
});

describe('dagensLeg: skifte og længst siden', () => {
  it('skifter fra Lyde til Tal dagen efter', () => {
    expect(dagensLeg([s('lyde', tid(-1))], NU)).toEqual({ leg: 'tal', klaret: false });
  });

  it('skifter fra Tal til Lyde dagen efter', () => {
    expect(dagensLeg([s('tal', tid(-1))], NU)).toEqual({ leg: 'lyde', klaret: false });
  });

  it('vælger den leg, der er spillet længst tilbage', () => {
    expect(dagensLeg([s('tal', tid(-3)), s('lyde', tid(-1))], NU).leg).toBe('tal');
  });

  it('ser på den seneste gang pr. leg, uanset rækkefølge', () => {
    // Lyde senest 2 dage siden, Tal senest i går: Lyde har været længst væk.
    expect(dagensLeg([s('lyde', tid(-3)), s('tal', tid(-1)), s('lyde', tid(-2))], NU).leg).toBe('lyde');
  });

  it('en leg, der er spillet for længe siden, vinder over Tal i går', () => {
    expect(dagensLeg([s('lyde', tid(-10)), s('tal', tid(-1))], NU).leg).toBe('lyde');
  });
});

describe('dagensLeg: én rolig rejse pr. dag', () => {
  it('er klaret, når Lyde er spillet i dag', () => {
    expect(dagensLeg([s('lyde', tid(0, 8))], NU).klaret).toBe(true);
  });

  it('er klaret, når både Tal og Lyde er spillet i dag', () => {
    const dag = dagensLeg([s('tal', tid(0, 8)), s('lyde', tid(0, 12))], NU);
    expect(dag.klaret).toBe(true);
    expect(dag.leg).toBe('lyde'); // ingen tidligere dage, så Lyde ved lighed
  });

  it('en leg, der er spillet i går, gør ikke dagen klaret', () => {
    expect(dagensLeg([s('lyde', tid(-1))], NU).klaret).toBe(false);
  });
});

describe('dagensLeg: i dag ændrer ikke legen', () => {
  it('legen følger de tidligere dage, også når der er spillet i dag', () => {
    expect(dagensLeg([s('lyde', tid(-1))], NU)).toEqual({ leg: 'tal', klaret: false });
    expect(dagensLeg([s('lyde', tid(-1)), s('tal', tid(0, 8))], NU)).toEqual({ leg: 'tal', klaret: true });
  });
});

describe('dagensLeg: bogen tæller ikke', () => {
  it('bog, bog:3 og bog:1 i dag gør ikke dagen klaret', () => {
    expect(dagensLeg([s('bog', tid(0, 8))], NU).klaret).toBe(false);
    expect(dagensLeg([s('bog:3', tid(0, 8))], NU).klaret).toBe(false);
    expect(dagensLeg([s('bog:1', tid(0, 8))], NU).klaret).toBe(false);
  });

  it('bog i dag ændrer ikke legen', () => {
    expect(dagensLeg([s('tal', tid(-1)), s('bog:1', tid(0))], NU).leg).toBe('lyde');
  });

  it('bog er aldrig dagens leg, heller ikke efter lang tid med bog', () => {
    const bog = [s('bog', tid(-5)), s('bog:2', tid(-9)), s('bog:7', tid(-30))];
    expect(KOMPAS_LEGE).not.toContain('bog');
    expect(dagensLeg(bog, NU)).toEqual({ leg: 'lyde', klaret: false });
    expect(dagensLeg([...bog, s('tal', tid(-1))], NU).leg).toBe('lyde');
  });
});

describe('dagensLeg: midnat', () => {
  const kl0030 = new Date(2026, 11, 18, 0, 30);
  const startAfDag = new Date(2026, 11, 18).getTime();

  it('en session 1 ms før midnat tæller som i går', () => {
    expect(dagensLeg([s('lyde', startAfDag - 1)], kl0030).klaret).toBe(false);
  });

  it('en session præcis ved midnat tæller som i dag', () => {
    expect(dagensLeg([s('lyde', startAfDag)], kl0030).klaret).toBe(true);
  });
});

describe('dagensLeg: ugyldige rækker', () => {
  it('ignoreres uden kast og giver samme resultat som tom historik', () => {
    const tom = dagensLeg([], NU);
    expect(dagensLeg([s('lyde', NaN)], NU)).toEqual(tom);
    expect(dagensLeg([s('lyde', Infinity)], NU)).toEqual(tom);
    expect(dagensLeg([s('x', tid(0))], NU)).toEqual(tom);
    expect(dagensLeg([{ activity: 42, endedAt: tid(0) } as unknown as KompasSession], NU)).toEqual(tom);
  });

  it('ugyldige rækker ændrer ikke de gyldige', () => {
    expect(dagensLeg([s('lyde', tid(-1)), s('tal', NaN)], NU).leg).toBe('tal');
  });

  it('ændrer ikke historikken', () => {
    const historik = [s('tal', tid(-1)), s('lyde', tid(0, 8))];
    const kopi = JSON.parse(JSON.stringify(historik));
    dagensLeg(historik, NU);
    expect(historik).toEqual(kopi);
  });
});

describe('dagensLeg: stabilitet på dagen', () => {
  const historik = [s('lyde', tid(-1)), s('tal', tid(-2))];

  it('samme historik giver samme leg kl. 06, 12 og 18:30', () => {
    for (const [time, minut] of [[6, 0], [12, 0], [18, 30]] as const) {
      expect(dagensLeg(historik, new Date(2026, 11, 18, time, minut))).toEqual({ leg: 'tal', klaret: false });
    }
  });

  it('en session fra i dag ændrer kun klaret', () => {
    for (const [time, minut] of [[6, 0], [12, 0], [18, 30]] as const) {
      expect(dagensLeg([...historik, s('lyde', tid(0, 8))], new Date(2026, 11, 18, time, minut))).toEqual({
        leg: 'tal',
        klaret: true,
      });
    }
  });
});

describe('dagensLeg over flere dage', () => {
  it('14 dage med én session pr. dag giver 7 Lyde og 7 Tal, og ingen to dage i træk er ens', () => {
    const historik: KompasSession[] = [];
    const legs: KompasLeg[] = [];
    for (let d = -13; d <= 0; d++) {
      const nu = new Date(2026, 11, 18 + d, 12, 0);
      const dag = dagensLeg(historik, nu);
      expect(dag.klaret).toBe(false);
      legs.push(dag.leg);
      historik.push(s(dag.leg, nu.getTime()));
    }
    expect(legs.filter((l) => l === 'lyde')).toHaveLength(7);
    expect(legs.filter((l) => l === 'tal')).toHaveLength(7);
    for (let k = 1; k < legs.length; k++) expect(legs[k]).not.toBe(legs[k - 1]);
  });
});

describe('dagensLeg: egenskab', () => {
  it('300 seedede historikker: leg er altid en af KOMPAS_LEGE, og klaret er sand præcis når der er en lyde/tal-session i dag', () => {
    const rnd = lcg(20261218);
    const aktiviteter = ['lyde', 'tal', 'bog', 'bog:2'];
    const i = localDateKey(NU);
    for (let k = 0; k < 300; k++) {
      const historik: KompasSession[] = [];
      const antal = Math.floor(rnd() * 12);
      for (let j = 0; j < antal; j++) {
        const dagOffset = -Math.floor(rnd() * 5); // 0 til -4 dage
        const minut = Math.floor(rnd() * 24 * 60);
        const activity = aktiviteter[Math.floor(rnd() * aktiviteter.length)];
        historik.push(s(activity, new Date(2026, 11, 18 + dagOffset, 0, minut).getTime()));
      }
      const { leg, klaret } = dagensLeg(historik, NU);
      expect(KOMPAS_LEGE).toContain(leg);
      const forventet = historik.some(
        (h) => (h.activity === 'lyde' || h.activity === 'tal') && localDateKey(new Date(h.endedAt)) === i,
      );
      expect(klaret).toBe(forventet);
    }
  });
});

describe('needleBearing', () => {
  it('giver grader med uret fra op', () => {
    expect(needleBearing(0, 100)).toBeCloseTo(180); // ned
    expect(needleBearing(100, 0)).toBeCloseTo(90); // til højre
    expect(needleBearing(-100, 0)).toBeCloseTo(-90); // til venstre
    expect(needleBearing(0, -100)).toBeCloseTo(0); // op
  });
});

describe('kompasets replikker', () => {
  it('hver leg har en knurhaar-replik med tekst', () => {
    for (const leg of KOMPAS_LEGE) {
      const id = KOMPAS_REPLIK[leg];
      expect(VOICE_LINES.map((v) => v.id)).toContain(id);
      const linje = voiceById.get(id);
      expect(linje?.speaker).toBe('knurhaar');
      expect(linje?.text.trim().length ?? 0).toBeGreaterThan(0);
    }
  });

  it('godt-arbejde-replikken findes stadig', () => {
    expect(voiceById.get('knurhaar-godt-arbejde')?.speaker).toBe('knurhaar');
  });
});
