import { useEffect, useState } from 'react';
import { LETTER_IDS } from '../content/letters';
import { letterRows } from '../engine/overview';
import { daysUntilNextPaperTest, isPaperTest, paperTestSummary, todayKey, type PaperTest } from '../engine/paperTest';
import { deletePaperTest, getAllProgress, getPaperTests, savePaperTest } from '../storage/db';

/** Hjælpeteksten under overskriften. Den er skrevet roligt, ikke som en advarsel. */
function naesteTekst(dage: number | null): string {
  if (dage === null) return 'Første papirtest, når I er klar.';
  if (dage >= 2) return `Næste papirtest om ${dage} dage.`;
  if (dage === 1) return 'Næste papirtest om 1 dag.';
  if (dage === 0) return 'Næste papirtest er i dag.';
  return 'Det er tid til en papirtest.';
}

/** "2026-12-18" bliver til "18. december 2026". Datoen bygges af felterne, så tidszonen ikke flytter dagen. */
function datoTekst(dato: string): string {
  const [aar, maaned, dag] = dato.split('-').map(Number);
  return new Date(aar, maaned - 1, dag).toLocaleDateString('da-DK', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Papirtesten (målingen): hver fjerde uge siger Mynthe 10 bogstavlyde, og den voksne
 * markerer, om de blev sagt rigtigt. Alt gemmes kun på telefonen.
 */
export function PaperTests() {
  const [tests, setTests] = useState<PaperTest[] | null>(null);
  // "Brugt i appen" for hvert bogstav. Værdierne låses, når formularen åbnes. Null betyder, at den er lukket.
  const [laast, setLaast] = useState<boolean[] | null>(null);

  const hent = () => void getPaperTests().then(setTests);
  useEffect(() => {
    hent();
  }, []);

  const aabnFormular = async () => {
    const progress = await getAllProgress();
    setLaast(letterRows(progress, LETTER_IDS).map((r) => r.usedInApp));
  };
  const lukFormular = () => setLaast(null);

  return (
    <>
      {tests && <p className="muted">{naesteTekst(daysUntilNextPaperTest(tests, todayKey()))}</p>}

      {laast === null ? (
        <button type="button" className="small-btn" onClick={() => void aabnFormular()}>
          Ny papirtest
        </button>
      ) : (
        <PaperForm
          laast={laast}
          onSaved={() => {
            lukFormular();
            hent();
          }}
          onCancel={lukFormular}
        />
      )}

      {tests && <PaperLog tests={tests} onChanged={hent} />}
    </>
  );
}

/** Formularen til en ny papirtest. */
function PaperForm({ laast, onSaved, onCancel }: { laast: boolean[]; onSaved: () => void; onCancel: () => void }) {
  const [dato, setDato] = useState(() => todayKey());
  const [svar, setSvar] = useState<(boolean | null)[]>(() => LETTER_IDS.map(() => null));
  const [ord, setOrd] = useState('');
  const [taelTil, setTaelTil] = useState('');
  const [note, setNote] = useState('');
  const [gemmer, setGemmer] = useState(false);

  const ordVaerdi = ord.trim() === '' ? undefined : Number(ord);
  const taelVaerdi = taelTil.trim() === '' ? undefined : Number(taelTil);
  const ordOk = ordVaerdi === undefined || (Number.isInteger(ordVaerdi) && ordVaerdi >= 0 && ordVaerdi <= 5);
  const taelOk = taelVaerdi === undefined || (Number.isInteger(taelVaerdi) && taelVaerdi >= 1 && taelVaerdi <= 20);
  const alleSvar = svar.every((s) => s !== null);

  /** Bygger papirtesten. Valgfrie felter tages kun med, når de er udfyldt. */
  const byg = (createdAt: number): PaperTest => ({
    id: `paper-${createdAt}`,
    date: dato,
    createdAt,
    letters: LETTER_IDS.map((letter, i) => ({ letter, correct: svar[i] === true, usedInApp: laast[i] })),
    ...(ordVaerdi !== undefined ? { words: ordVaerdi } : {}),
    ...(taelVaerdi !== undefined ? { countTo: taelVaerdi } : {}),
    ...(note.trim() !== '' ? { note: note.trim() } : {}),
  });

  // Gem er aktiv, når alle 10 bogstaver har et svar, og papirtesten er gyldig efter samme type-tjek
  // som ved import. Tidspunktet betyder ikke noget her, så 0 bruges som pladsholder.
  const kanGemme = alleSvar && isPaperTest(byg(0));

  const gem = async () => {
    const t = byg(Date.now());
    if (!isPaperTest(t)) return;
    setGemmer(true);
    try {
      await savePaperTest(t);
      onSaved();
    } finally {
      setGemmer(false);
    }
  };

  const saetSvar = (i: number, vaerdi: boolean) => setSvar((s) => s.map((v, j) => (j === i ? vaerdi : v)));

  return (
    <div className="paper-form">
      <label className="paper-field">
        Dato
        <input type="date" value={dato} onChange={(e) => setDato(e.target.value)} />
      </label>

      <p className="muted small">Brugt i appen er låst til, hvad der var, da formularen blev åbnet.</p>
      <table className="overview-table">
        <thead>
          <tr>
            <th>Bogstav</th>
            <th>Sagde lyden</th>
            <th>Brugt i appen</th>
          </tr>
        </thead>
        <tbody>
          {LETTER_IDS.map((letter, i) => (
            <tr key={letter}>
              <td>
                <span className="paper-letter">{letter}</span>
              </td>
              <td>
                <div className="row">
                  <button
                    type="button"
                    className="toggle"
                    aria-label={`${letter}, sagde lyden: ja`}
                    aria-pressed={svar[i] === true}
                    onClick={() => saetSvar(i, true)}
                  >
                    ✓ Ja
                  </button>
                  <button
                    type="button"
                    className="toggle"
                    aria-label={`${letter}, sagde lyden: nej`}
                    aria-pressed={svar[i] === false}
                    onClick={() => saetSvar(i, false)}
                  >
                    ✗ Nej
                  </button>
                </div>
              </td>
              <td>{laast[i] ? 'Ja' : 'Nej'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <label className="paper-field">
        Lydér ord (rigtige ud af 5)
        <input type="number" min={0} max={5} step={1} value={ord} onChange={(e) => setOrd(e.target.value)} />
      </label>
      <label className="paper-field">
        Tæl til
        <input
          type="number"
          min={1}
          max={20}
          step={1}
          value={taelTil}
          onChange={(e) => setTaelTil(e.target.value)}
        />
      </label>
      <label className="paper-field">
        Note
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>

      {!alleSvar && <p className="muted small">Gem bliver aktiv, når alle 10 bogstaver har et svar.</p>}
      {!ordOk && <p className="muted small">Lydér ord skal være et helt tal fra 0 til 5.</p>}
      {!taelOk && <p className="muted small">Tæl til skal være et helt tal fra 1 til 20.</p>}
      {dato === '' && <p className="muted small">Vælg en dato.</p>}

      <div className="row">
        <button type="button" className="small-btn" disabled={!kanGemme || gemmer} onClick={() => void gem()}>
          Gem
        </button>
        <button type="button" className="small-btn" onClick={onCancel}>
          Annullér
        </button>
      </div>
    </div>
  );
}

/** Loggen med de gemte papirtests, nyeste først. */
function PaperLog({ tests, onChanged }: { tests: PaperTest[]; onChanged: () => void }) {
  if (tests.length === 0) return <p className="muted">Ingen papirtest endnu.</p>;
  const nyeste = [...tests].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  return (
    <ul className="paper-log">
      {nyeste.map((t) => (
        <PaperEntry key={t.id} test={t} onChanged={onChanged} />
      ))}
    </ul>
  );
}

function PaperEntry({ test: t, onChanged }: { test: PaperTest; onChanged: () => void }) {
  const [visDetaljer, setVisDetaljer] = useState(false);
  const s = paperTestSummary(t);

  const overskrift = [
    `bogstavlyde ${s.correct}/${s.total}`,
    t.words !== undefined && `ord ${t.words}/5`,
    t.countTo !== undefined && `tæl til ${t.countTo}`,
  ]
    .filter(Boolean)
    .join(' · ');

  // Kun de dele vises, der har mindst ét bogstav.
  const dele = [
    s.usedTotal > 0 && `Brugt i appen: ${s.usedCorrect} af ${s.usedTotal} rigtige`,
    s.unusedTotal > 0 && `Ikke brugt: ${s.unusedCorrect} af ${s.unusedTotal} rigtige`,
  ].filter(Boolean);

  const slet = async () => {
    if (!window.confirm(`Slet papirtesten fra ${datoTekst(t.date)}? Det kan ikke fortrydes.`)) return;
    await deletePaperTest(t.id);
    onChanged();
  };

  return (
    <li>
      <div>
        <strong>{datoTekst(t.date)}</strong> <span className="muted">· {overskrift}</span>
      </div>
      {dele.length > 0 && <p className="paper-summary">{dele.join(' · ')}</p>}
      <div className="row">
        <button
          type="button"
          className="small-btn"
          aria-expanded={visDetaljer}
          onClick={() => setVisDetaljer(!visDetaljer)}
        >
          {visDetaljer ? 'Skjul detaljer' : 'Vis detaljer'}
        </button>
        <button type="button" className="small-btn" onClick={() => void slet()}>
          Slet
        </button>
      </div>
      {visDetaljer && (
        <>
          <table className="overview-table">
            <thead>
              <tr>
                <th>Bogstav</th>
                <th>Sagde lyden</th>
                <th>Brugt i appen</th>
              </tr>
            </thead>
            <tbody>
              {t.letters.map((b) => (
                <tr key={b.letter}>
                  <td>{b.letter}</td>
                  <td>{b.correct ? '✓ Ja' : '✗ Nej'}</td>
                  <td>{b.usedInApp ? 'Ja' : 'Nej'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {t.note && <p className="muted">Note: {t.note}</p>}
        </>
      )}
    </li>
  );
}
