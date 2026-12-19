import { LETTER_IDS } from '../content/letters';
import { localDateKey } from './kompas';

/**
 * Papirtesten (målingen): hver fjerde uge siger Mynthe 10 bogstavlyde, og den voksne markerer
 * rigtigt eller forkert. Ren logik uden React og database, så den kan testes i node.
 */

/** Papirtesten tages hver fjerde uge. */
export const PAPER_TEST_INTERVAL_DAYS = 28;

/** Ét bogstav på papirtesten. "Brugt i appen" er et øjebliksbillede af progress på testdagen. */
export interface PaperTestLetter {
  letter: string;
  correct: boolean;
  usedInApp: boolean;
}

/** En papirtest. Ligger kun på enheden. */
export interface PaperTest {
  id: string; // "paper-" efterfulgt af createdAt
  date: string; // lokal kalenderdag som ÅÅÅÅ-MM-DD
  createdAt: number;
  letters: PaperTestLetter[]; // altid de 10 bogstaver fra LETTER_IDS, i samme rækkefølge
  words?: number; // lydér ord: rigtige ud af 5
  countTo?: number; // "Tæl til" (1 til 20)
  note?: string;
}

export interface PaperTestSummary {
  correct: number;
  total: number;
  usedCorrect: number;
  usedTotal: number;
  unusedCorrect: number;
  unusedTotal: number;
}

const DAG_MS = 24 * 60 * 60 * 1000;
const DATO_FORM = /^\d{4}-\d{2}-\d{2}$/;

/** Parser ÅÅÅÅ-MM-DD som UTC-midnat, så sommertid og tidszone ikke driller. */
function utcFraDato(dato: string): Date {
  const [aar, maaned, dag] = dato.split('-').map(Number);
  const d = new Date(0);
  d.setUTCFullYear(aar, maaned - 1, dag);
  return d;
}

function datoFraUtc(d: Date): string {
  const aar = String(d.getUTCFullYear()).padStart(4, '0');
  const maaned = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dag = String(d.getUTCDate()).padStart(2, '0');
  return `${aar}-${maaned}-${dag}`;
}

/** En gyldig dato i formen ÅÅÅÅ-MM-DD. Den rundtur-tjekkes, så 2026-02-30 bliver afvist. */
function erDatoKey(s: unknown): boolean {
  if (typeof s !== 'string' || !DATO_FORM.test(s)) return false;
  return datoFraUtc(utcFraDato(s)) === s;
}

function erHeltal(v: unknown, min: number, max: number): boolean {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}

/**
 * Er x en gyldig papirtest? Bruges ved import, så en ødelagt fil ikke kan knække forældreområdet.
 * Valgfrie felter tjekkes kun, når de findes.
 */
export function isPaperTest(x: unknown): x is PaperTest {
  if (typeof x !== 'object' || x === null) return false;
  const t = x as Record<string, unknown>;
  if (typeof t.id !== 'string' || t.id === '') return false;
  if (!erDatoKey(t.date)) return false;
  if (typeof t.createdAt !== 'number' || !Number.isFinite(t.createdAt)) return false;
  if (!Array.isArray(t.letters) || t.letters.length !== LETTER_IDS.length) return false;

  const bogstaver: unknown[] = t.letters;
  const bogstaverOk = LETTER_IDS.every((letter, i) => {
    const b = bogstaver[i] as Record<string, unknown> | null | undefined;
    return (
      typeof b === 'object' &&
      b !== null &&
      b.letter === letter &&
      typeof b.correct === 'boolean' &&
      typeof b.usedInApp === 'boolean'
    );
  });
  if (!bogstaverOk) return false;

  if (t.words !== undefined && !erHeltal(t.words, 0, 5)) return false;
  if (t.countTo !== undefined && !erHeltal(t.countTo, 1, 20)) return false;
  if (t.note !== undefined && typeof t.note !== 'string') return false;
  return true;
}

/** Hvor mange der sagde lyden rigtigt, og hvordan det fordeler sig på brugt og ikke brugt i appen. */
export function paperTestSummary(t: PaperTest): PaperTestSummary {
  const s: PaperTestSummary = {
    correct: 0,
    total: LETTER_IDS.length,
    usedCorrect: 0,
    usedTotal: 0,
    unusedCorrect: 0,
    unusedTotal: 0,
  };
  for (const b of t.letters) {
    if (b.correct) s.correct++;
    if (b.usedInApp) {
      s.usedTotal++;
      if (b.correct) s.usedCorrect++;
    } else {
      s.unusedTotal++;
      if (b.correct) s.unusedCorrect++;
    }
  }
  return s;
}

/** Lægger n dage til en dato som ÅÅÅÅ-MM-DD. Regnes i UTC, så sommertid ikke giver en forskydning. */
export function addDays(date: string, n: number): string {
  const d = utcFraDato(date);
  d.setUTCDate(d.getUTCDate() + n);
  return datoFraUtc(d);
}

/** Dagens lokale dato som ÅÅÅÅ-MM-DD. */
export function todayKey(d: Date = new Date()): string {
  return localDateKey(d);
}

/**
 * Antal dage fra today til næste papirtest (seneste test + 28 dage).
 * Nul betyder i dag, og et negativt tal betyder, at testen er forfalden.
 * Seneste test er den med størst dato, og ved lighed den med størst createdAt.
 */
export function daysUntilNextPaperTest(tests: readonly PaperTest[], today: string): number | null {
  if (tests.length === 0) return null;
  const seneste = tests.reduce((a, b) => (b.date > a.date || (b.date === a.date && b.createdAt > a.createdAt) ? b : a));
  const naeste = addDays(seneste.date, PAPER_TEST_INTERVAL_DAYS);
  return Math.round((utcFraDato(naeste).getTime() - utcFraDato(today).getTime()) / DAG_MS);
}
