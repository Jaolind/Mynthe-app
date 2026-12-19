import { useEffect, useState } from 'react';
import { LETTER_IDS } from '../content/letters';
import { TAL_CURRICULUM } from '../content/numbers';
import { BUILD_WORDS } from '../content/words';
import {
  letterRows,
  numberRows,
  sessionLabel,
  STATUS_ICON,
  STATUS_TEXT,
  wordRows,
  type Status,
} from '../engine/overview';
import type { ItemId, ItemProgress } from '../engine/types';
import { getAllProgress, getAllSessions, type SessionLog } from '../storage/db';

const TAL_1_TIL_10 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const SENESTE_ANTAL = 8;

/** Status som ikon og tekst, så det ikke kun står i farven. */
function StatusTag({ status }: { status: Status }) {
  return (
    <span className={`status status--${status}`}>
      <span aria-hidden="true">{STATUS_ICON[status]}</span>
      {STATUS_TEXT[status]}
    </span>
  );
}

const opgaver = (n: number) => `${n} ${n === 1 ? 'opgave' : 'opgaver'}`;

/**
 * Forældreoverblik: mestringen for bogstaver, tal og ord, og de seneste sessioner.
 * Alt læses lokalt. Der er ingen streaks, ingen point og ingen røde advarsler.
 */
export function Overblik() {
  const [data, setData] = useState<{ progress: Map<ItemId, ItemProgress>; sessions: SessionLog[] } | null>(null);

  useEffect(() => {
    let aktiv = true;
    void Promise.all([getAllProgress(), getAllSessions()]).then(([progress, sessions]) => {
      if (aktiv) setData({ progress, sessions });
    });
    return () => {
      aktiv = false;
    };
  }, []);

  if (!data) return <p className="muted">Henter …</p>;

  const bogstaver = letterRows(data.progress, LETTER_IDS);
  const tal = numberRows(data.progress, TAL_CURRICULUM, TAL_1_TIL_10);
  const ord = wordRows(data.progress, BUILD_WORDS.map((w) => w.id));
  const seneste = [...data.sessions].sort((a, b) => b.endedAt - a.endedAt).slice(0, SENESTE_ANTAL);

  return (
    <>
      <h3>Mestring</h3>
      <p className="small">
        <StatusTag status="ny" /> · <StatusTag status="i_gang" /> · <StatusTag status="mestret" />
      </p>
      <p className="muted small">Mestret betyder, at barnet har svaret rigtigt flere gange, spredt over flere dage.</p>

      <h3>Bogstavlyde</h3>
      <table className="overview-table">
        <thead>
          <tr>
            <th>Bogstav</th>
            <th>Status</th>
            <th>Brugt i appen</th>
          </tr>
        </thead>
        <tbody>
          {bogstaver.map((r) => (
            <tr key={r.letter}>
              <td>{r.letter}</td>
              <td>
                <StatusTag status={r.status} />
              </td>
              <td>{r.usedInApp ? 'Ja' : 'Nej'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">
        Brugt i appen betyder, at bogstavet selv har været med i en opgave. Opgaver, der kun øver forlyden, tæller ikke med.
      </p>

      <h3>Tal</h3>
      <table className="overview-table">
        <thead>
          <tr>
            <th>Tal</th>
            <th>Status</th>
            <th>Brugt i appen</th>
          </tr>
        </thead>
        <tbody>
          {tal.map((r) => (
            <tr key={r.n}>
              <td>{r.n}</td>
              <td>
                <StatusTag status={r.status} />
              </td>
              <td>{r.usedInApp ? 'Ja' : 'Nej'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Brugt i appen betyder for tal, at tallet har været med i mindst én opgave.</p>

      <h3>Ord på lertavlen</h3>
      <ul className="overview-list">
        {ord.map((r) => (
          <li key={r.word}>
            <span>{r.word}</span>
            <StatusTag status={r.status} />
          </li>
        ))}
      </ul>

      <h3>Seneste sessioner</h3>
      {seneste.length === 0 ? (
        <p className="muted">Ingen sessioner endnu.</p>
      ) : (
        <ul className="overview-list">
          {seneste.map((s) => (
            <li key={s.id}>
              <span>{sessionLabel(s.activity)}</span>
              <span className="muted">
                {new Date(s.endedAt).toLocaleString('da-DK')} · {opgaver(s.items)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
