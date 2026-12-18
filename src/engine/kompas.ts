/**
 * Spørgekompasset (v0.6): vælger dagens leg, Lyde eller Tal.
 * Ren logik uden React, database og lyd, så den kan testes i node.
 * Bogen (skattekisten) er ikke en leg, og den tæller aldrig.
 */

/** De to lege, kompasset kan pege på. */
export const KOMPAS_LEGE = ['lyde', 'tal'] as const;
export type KompasLeg = (typeof KOMPAS_LEGE)[number];

/** Den del af en session, som kompasset har brug for. */
export interface KompasSession {
  activity: string;
  endedAt: number;
}

export interface KompasDag {
  leg: KompasLeg;
  /** Er en lyde- eller tal-session spillet i dag? Så sender kompasset ikke videre. */
  klaret: boolean;
}

/** Lokal kalenderdag som ÅÅÅÅ-MM-DD. Lokale felter, så sommertid og tidszone ikke driller. */
export function localDateKey(d: Date): string {
  const aar = String(d.getFullYear()).padStart(4, '0');
  const maaned = String(d.getMonth() + 1).padStart(2, '0');
  const dato = String(d.getDate()).padStart(2, '0');
  return `${aar}-${maaned}-${dato}`;
}

const erLeg = (activity: string) => (KOMPAS_LEGE as readonly string[]).includes(activity);

/**
 * Dagens leg og om dagen er klaret.
 * 1) Kun 'lyde' og 'tal' tæller. 2) Er en af dem spillet i dag, er dagen klaret.
 * 3) Ellers vinder den leg, der er spillet længst tilbage. En leg, der aldrig er spillet, vinder,
 *    og ved lighed vinder 'lyde'. Kun sessioner før i dag tæller i punkt 3, så legen ikke skifter i løbet af dagen.
 */
export function dagensLeg(sessioner: readonly KompasSession[] | null | undefined, nu: Date): KompasDag {
  const i = localDateKey(nu);
  const gyldige = (sessioner ?? []).filter((s) => s != null && erLeg(s.activity) && Number.isFinite(s.endedAt));
  const klaret = gyldige.some((s) => localDateKey(new Date(s.endedAt)) === i);

  // Seneste spilletid for legen før i dag. Aldrig spillet giver -Infinity.
  const sidst = (leg: KompasLeg) =>
    gyldige
      .filter((s) => s.activity === leg && localDateKey(new Date(s.endedAt)) < i)
      .reduce((senest, s) => Math.max(senest, s.endedAt), -Infinity);

  const leg: KompasLeg = sidst('tal') < sidst('lyde') ? 'tal' : 'lyde';
  return { leg, klaret };
}

/**
 * Vinkel i grader med uret fra op, så den kan bruges som CSS rotate.
 * dx og dy er vektoren fra kompasset til målet i skærmkoordinater, hvor y peger nedad.
 */
export function needleBearing(dx: number, dy: number): number {
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}
