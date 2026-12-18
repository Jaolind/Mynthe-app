import { useEffect, useMemo, useRef, useState } from 'react';
import { Art } from '../art/Art';
import { audio } from '../audio/AudioEngine';
import { say, sayAll, stopVoice } from '../audio/voice';
import type { Word } from '../content/letters';
import { LYDE_CURRICULUM } from '../content/lyde';
import { nextChoiceCount } from '../engine/scheduler';
import { ActivityShell } from './ActivityShell';
import { letterChoices, onsetChoices } from './choices';
import { EndScreen } from './EndScreen';
import { PipReaction } from './Feedback';
import { useSession } from './useSession';
import { WordRound } from './WordRound';

type Mood = 'idle' | 'yes' | 'oops';

/** Pips skrivetavle (Lyde): forlyd og bogstav for hvert bogstav, til sidst ord på lertavlen. */
export function LydeStation({ onHome }: { onHome: () => void }) {
  const s = useSession('lyde', LYDE_CURRICULUM);
  const [choiceCount, setChoiceCount] = useState(2);

  if (!s.plan) return <div className="screen" />;
  if (s.done) return <EndScreen onHome={onHome} />;

  const [kind, id] = s.current!.split(':') as ['onset' | 'letter' | 'word', string];
  const known = [...s.progress.keys()].filter((k) => k.startsWith('letter:')).map((k) => k.slice(7));

  /** Svaret gemmes. Næste runde starter kun, hvis barnet stadig er her. */
  const finish = async (firstTryCorrect: boolean, stillHere: () => boolean) => {
    await s.record(s.current!, firstTryCorrect);
    setChoiceCount((c) => nextChoiceCount(c, s.recent));
    if (stillHere()) s.next();
  };

  if (kind === 'word') {
    return (
      <WordRound key={s.index} word={id} known={known} onDone={finish} onHome={onHome} total={s.plan.length} index={s.index} />
    );
  }
  return kind === 'onset' ? (
    <OnsetRound key={s.index} letter={id} count={choiceCount} onDone={finish} onHome={onHome} total={s.plan.length} index={s.index} />
  ) : (
    <LetterRound
      key={s.index}
      letter={id}
      count={choiceCount}
      known={known}
      onDone={finish}
      onHome={onHome}
      total={s.plan.length}
      index={s.index}
    />
  );
}

interface RoundProps {
  letter: string;
  count: number;
  /** Svaret gemmes. stillHere() er falsk, hvis barnet er gået hjem, og så går runden ikke videre. */
  onDone: (firstTryCorrect: boolean, stillHere: () => boolean) => void;
  onHome: () => void;
  total: number;
  index: number;
}

/**
 * Fælles logik: første forsøg tæller; efter to fejl vises det rigtige svar blidt.
 * prompt får alive() og springer over, når runden er forladt.
 */
function useRound(
  onHome: () => void,
  onDone: (ok: boolean, stillHere: () => boolean) => void,
  prompt: (alive: () => boolean) => Promise<void>,
) {
  const [mood, setMood] = useState<Mood>('idle');
  const [misses, setMisses] = useState(0);
  const [locked, setLocked] = useState(true);
  const firstTry = useRef(true);
  const active = useRef(true); // false, når runden er forladt: så starter ingen nye replikker.
  const alive = () => active.current;

  useEffect(() => {
    active.current = true; // Strict Mode kører effekten to gange.
    void prompt(alive).then(() => {
      if (alive()) setLocked(false);
    });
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

  /** Hør igen: siger spørgsmålet igen, når runden ikke er låst. */
  const repeat = () => {
    if (!locked) void prompt(alive);
  };

  const answer = async (correct: boolean) => {
    if (locked) return;
    setLocked(true);
    if (correct) {
      setMood('yes');
      void audio.play('test-3');
      await say('pip-jubel');
      onDone(firstTry.current, alive);
      return;
    }
    firstTry.current = false;
    setMood('oops');
    setMisses((m) => m + 1);
    await say('pip-ups');
    if (!alive()) return;
    await prompt(alive);
    if (!alive()) return;
    setMood('idle');
    setLocked(false);
  };

  return { mood, misses, answer, leave, repeat };
}

function OnsetRound({ letter, count, onDone, onHome, total, index }: RoundProps) {
  const { answer: target, options } = useMemo(() => onsetChoices(letter, count), [letter, count]);
  const [lit, setLit] = useState<string | null>(null);

  const prompt = async (alive: () => boolean) => {
    if (!alive()) return;
    await sayAll(['knurhaar-starter-med', `lyd-${letter}`]);
    for (const w of options) {
      if (!alive()) return;
      setLit(w.id);
      await say(`ord-${w.id}`);
    }
    setLit(null);
  };
  const r = useRound(onHome, onDone, prompt);

  return (
    <ActivityShell onHome={r.leave} onRepeat={r.repeat} total={total} index={index}>
      <div className="round-head">
        <Art id="knurhaar-lytter" className="round-head__cat" />
        {/* Forlyd trænes på lyden alene, uden at vise bogstavet. */}
        <div className="sound-bubble" aria-hidden>
          👂
        </div>
      </div>
      <div className={`cards cards--${options.length}`}>
        {options.map((w: Word) => (
          <button
            key={w.id}
            type="button"
            aria-label={w.text}
            data-correct={w.id === target.id}
            className={`card-btn ${lit === w.id ? 'card-btn--lit' : ''} ${r.misses >= 2 && w.id === target.id ? 'card-btn--hint' : ''}`}
            onClick={() => void r.answer(w.id === target.id)}
          >
            <span className="card-emoji">{w.emoji}</span>
          </button>
        ))}
      </div>
      <PipReaction mood={r.mood} />
    </ActivityShell>
  );
}

function LetterRound({ letter, count, known, onDone, onHome, total, index }: RoundProps & { known: string[] }) {
  const options = useMemo(() => letterChoices(letter, count, known), [letter, count, known]);
  const [scratched, setScratched] = useState(false);
  const prompt = async (alive: () => boolean) => {
    if (!alive()) return;
    await sayAll(['knurhaar-hvilket-tegn', `lyd-${letter}`]);
  };
  const r = useRound(
    onHome,
    (ok, stillHere) => {
      setScratched(true);
      setTimeout(() => onDone(ok, stillHere), 900);
    },
    prompt,
  );

  return (
    <ActivityShell onHome={r.leave} onRepeat={r.repeat} total={total} index={index}>
      <div className="tablet-big" aria-hidden>
        <Art id="lertavle" className="tablet-big__art" />
        <span className={`tablet-big__letter ${scratched ? 'tablet-big__letter--on' : ''}`}>{letter}</span>
      </div>
      <div className={`letters letters--${options.length}`}>
        {options.map((l) => (
          <button
            key={l}
            type="button"
            aria-label={`Bogstavet ${l}`}
            data-correct={l === letter}
            className={`letter-btn ${r.misses >= 2 && l === letter ? 'letter-btn--hint' : ''}`}
            onClick={() => void r.answer(l === letter)}
          >
            {l}
          </button>
        ))}
      </div>
      <PipReaction mood={r.mood} />
    </ActivityShell>
  );
}
