import { useEffect, useMemo, useRef, useState } from 'react';
import { Art } from '../art/Art';
import { audio } from '../audio/AudioEngine';
import { say, sayAll, stopVoice } from '../audio/voice';
import { TAL_CURRICULUM } from '../content/numbers';
import { ActivityShell } from './ActivityShell';
import { missingChoices, pickN } from './choices';
import { EndScreen } from './EndScreen';
import { PipReaction } from './Feedback';
import { useSession } from './useSession';

type Mood = 'idle' | 'yes' | 'oops';

/**
 * Pips ostelager (Tal). Rækkefølgen af items står i src/content/numbers.ts.
 * count:n   = "Hvor mange ostebidder kiggede frem?" (subitizing 1-5)
 * fill:n    = "Læg n ostebidder i ostekassen" (tælle til 10 med en 10-ramme)
 * missing:k = "Hvor mange mangler?" (k tomme huller, 10 - k ostebidder)
 */
export function TalStation({ onHome }: { onHome: () => void }) {
  const s = useSession('tal', TAL_CURRICULUM);
  if (!s.plan) return <div className="screen" />;
  if (s.done) return <EndScreen onHome={onHome} />;
  const [, kind, n] = s.current!.split(':');
  const finish = async (ok: boolean, stillHere: () => boolean) => {
    await s.record(s.current!, ok);
    // Barnet kan være gået hjem, mens svaret blev gemt. Så starter næste runde ikke under tidstågen.
    if (stillHere()) s.next();
  };
  const props = { n: Number(n), onDone: finish, onHome, total: s.plan.length, index: s.index };
  if (kind === 'count') return <HowManyRound key={s.index} {...props} />;
  if (kind === 'missing') return <MissingRound key={s.index} {...props} />;
  return <FillRound key={s.index} {...props} />;
}

interface RoundProps {
  n: number;
  /** Svaret gemmes. stillHere() er falsk, hvis barnet er gået hjem, og så går runden ikke videre. */
  onDone: (firstTryCorrect: boolean, stillHere: () => boolean) => void;
  onHome: () => void;
  total: number;
  index: number;
}

/** Terningmønstre gør små mængder lette at se på én gang. */
const DICE: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
};

function HowManyRound({ n, onDone, onHome, total, index }: RoundProps) {
  const options = useMemo(() => {
    const pool = [1, 2, 3, 4, 5].filter((x) => x !== n);
    const count = n <= 2 ? 2 : 3;
    return pickN([n, ...pickN(pool, count - 1)], count).sort((a, b) => a - b);
  }, [n]);
  const [visible, setVisible] = useState(false);
  const [mood, setMood] = useState<Mood>('idle');
  const [locked, setLocked] = useState(true);
  const firstTry = useRef(true);
  const active = useRef(true); // false, når runden er forladt: så starter ingen nye replikker.

  const show = async () => {
    if (!active.current) return;
    setLocked(true);
    setVisible(true);
    await say('knurhaar-hvor-mange');
    await new Promise((r) => setTimeout(r, 1200));
    setVisible(false);
    setLocked(false);
  };

  useEffect(() => {
    active.current = true; // Strict Mode kører effekten to gange.
    void show();
    return () => {
      active.current = false;
      stopVoice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Hjem: ingen nye replikker, også hvis en replik stadig spiller under tidstågen. */
  const leave = () => {
    active.current = false;
    onHome();
  };

  const answer = async (x: number) => {
    if (locked) return;
    setLocked(true);
    if (x === n) {
      setVisible(true);
      setMood('yes');
      void audio.play('test-3');
      await sayAll([`tal-${n}`, 'pip-ost']);
      onDone(firstTry.current, () => active.current);
    } else {
      firstTry.current = false;
      setMood('oops');
      await say('pip-ups');
      if (!active.current) return;
      setMood('idle');
      await show();
    }
  };

  return (
    <ActivityShell onHome={leave} onRepeat={() => !locked && void show()} total={total} index={index}>
      <div className="cheese-field" aria-hidden>
        <div className={`cheese-field__cover ${visible ? '' : 'cheese-field__cover--on'}`}>
          <Art id="pip-kigger" />
        </div>
        {DICE[n].map(([x, y], i) => (
          <span key={i} className={`cheese ${visible ? 'cheese--on' : ''}`} style={{ left: `${x}%`, top: `${y}%` }}>
            <Art id="ostebid" />
          </span>
        ))}
      </div>
      <div className="numbers">
        {options.map((x) => (
          <button key={x} type="button" className="number-btn" aria-label={`${x}`} data-correct={x === n} onClick={() => void answer(x)}>
            {x}
          </button>
        ))}
      </div>
      <PipReaction mood={mood} />
    </ActivityShell>
  );
}

/**
 * Hvor mange mangler? Ostekassen har ti huller. Ostebidderne ligger i de fyldte pladser,
 * og barnet svarer på antallet af tomme huller. Pladserne kan ikke trykkes.
 */
function MissingRound({ n, onDone, onHome, total, index }: RoundProps) {
  const options = useMemo(() => missingChoices(n, 3), [n]);
  const [mood, setMood] = useState<Mood>('idle');
  const [locked, setLocked] = useState(true);
  const firstTry = useRef(true);
  const active = useRef(true); // false, når runden er forladt: så starter ingen nye replikker.

  const prompt = async () => {
    if (!active.current) return;
    setLocked(true);
    await say('knurhaar-mangler');
    setLocked(false);
  };

  useEffect(() => {
    active.current = true; // Strict Mode kører effekten to gange.
    void prompt();
    return () => {
      active.current = false;
      stopVoice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Hjem: ingen nye replikker, også hvis en replik stadig spiller under tidstågen. */
  const leave = () => {
    active.current = false;
    onHome();
  };

  const answer = async (x: number) => {
    if (locked) return;
    setLocked(true);
    if (x === n) {
      setMood('yes');
      void audio.play('test-3');
      await sayAll([`tal-${n}`, 'pip-ost']);
      onDone(firstTry.current, () => active.current);
    } else {
      firstTry.current = false;
      setMood('oops');
      await say('pip-ups');
      if (!active.current) return;
      setMood('idle');
      await prompt();
    }
  };

  return (
    <ActivityShell onHome={leave} onRepeat={() => !locked && void prompt()} total={total} index={index}>
      <div className="ten-frame" aria-hidden>
        {Array.from({ length: 10 }, (_, i) =>
          i < 10 - n ? (
            <div key={i} className="ten-frame__slot ten-frame__slot--full">
              <Art id="ostebid" />
            </div>
          ) : (
            <div key={i} className="ten-frame__slot" />
          ),
        )}
      </div>
      <div className="numbers">
        {options.map((x) => (
          <button key={x} type="button" className="number-btn" aria-label={`${x}`} data-correct={x === n} onClick={() => void answer(x)}>
            {x}
          </button>
        ))}
      </div>
      <PipReaction mood={mood} />
    </ActivityShell>
  );
}

function FillRound({ n, onDone, onHome, total, index }: RoundProps) {
  const [placed, setPlaced] = useState(0);
  const [mood, setMood] = useState<Mood>('idle');
  const [locked, setLocked] = useState(true);
  const firstTry = useRef(true);
  const active = useRef(true); // false, når runden er forladt: så starter ingen nye replikker.

  const prompt = async () => {
    if (!active.current) return;
    await sayAll(['knurhaar-laeg-i-kassen', `tal-${n}`]);
  };
  useEffect(() => {
    active.current = true; // Strict Mode kører effekten to gange.
    void prompt().then(() => setLocked(false));
    return () => {
      active.current = false;
      stopVoice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Hjem: ingen nye replikker, også hvis en replik stadig spiller under tidstågen. */
  const leave = () => {
    active.current = false;
    onHome();
  };

  const add = () => {
    if (locked || placed >= 10) return;
    const k = placed + 1;
    setPlaced(k);
    stopVoice();
    void say(`tal-${k}`);
  };
  const remove = () => {
    if (locked || placed === 0) return;
    setPlaced(placed - 1);
  };
  const check = async () => {
    if (locked) return;
    setLocked(true);
    if (placed === n) {
      setMood('yes');
      void audio.play('test-3');
      await sayAll(['pip-jubel']);
      onDone(firstTry.current, () => active.current);
    } else {
      firstTry.current = false;
      setMood('oops');
      await say('pip-ups');
      if (!active.current) return;
      await prompt();
      setMood('idle');
      setLocked(false);
    }
  };

  return (
    <ActivityShell onHome={leave} onRepeat={() => !locked && void prompt()} total={total} index={index}>
      <div className="target-number" aria-label={`Læg ${n}`} data-n={n}>
        {n}
      </div>
      <div className="ten-frame" role="group" aria-label="Ostekassen">
        {Array.from({ length: 10 }, (_, i) => (
          <button
            key={i}
            type="button"
            className={`ten-frame__slot ${i < placed ? 'ten-frame__slot--full' : ''}`}
            aria-label={i < placed ? 'Tag en ostebid op' : 'Tom plads'}
            onClick={() => i < placed && remove()}
          >
            {i < placed && <Art id="ostebid" />}
          </button>
        ))}
      </div>
      <div className="fill-actions">
        <button type="button" className="cheese-pile" aria-label="Læg en ostebid i kassen" onClick={add}>
          <Art id="ostebid" />
          <Art id="ostebid" />
          <Art id="ostebid" />
        </button>
        <button type="button" className="done-btn" aria-label="Færdig" onClick={() => void check()}>
          ✓
        </button>
      </div>
      <PipReaction mood={mood} />
    </ActivityShell>
  );
}
