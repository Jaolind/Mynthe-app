import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { audio } from '../audio/AudioEngine';
import { say, sayAll, stopVoice } from '../audio/voice';
import { BUILD_WORDS } from '../content/words';
import { ActivityShell } from './ActivityShell';
import { PipReaction } from './Feedback';
import { acceptsLetter, buildTiles, hintLetter, slotAt, type Rect } from './wordLogic';

type Mood = 'idle' | 'yes' | 'oops';

interface WordRoundProps {
  /** Ordets id, stavet som det siges, fx "lam". */
  word: string;
  /** Bogstaver barnet kender. Det ekstra bogstav i bakken tages herfra, når det kan. */
  known: string[];
  /** Svaret gemmes. stillHere() er falsk, hvis barnet er gået hjem, og så går runden ikke videre. */
  onDone: (firstTryCorrect: boolean, stillHere: () => boolean) => void;
  onHome: () => void;
  total: number;
  index: number;
}

/** En plads, der ikke er målt endnu. Sammenligninger med NaN er altid falske, så den kan aldrig rammes. */
const NO_RECT: Rect = { left: NaN, top: NaN, right: NaN, bottom: NaN };

/**
 * Byg ord på lertavlen (Lyde). Mynthe ser billedet og hører ordet. Så trækker hun bogstaverne
 * hen til pladserne. Hvert bogstav siger sin lyd, når det rører en plads. Når ordet er bygget,
 * jubler Pip, og ordet læses højt.
 */
export function WordRound({ word, known, onDone, onHome, total, index }: WordRoundProps) {
  const letters = [...word];
  const [tiles] = useState(() => buildTiles(word, known));
  const [filled, setFilled] = useState<(string | null)[]>(() => letters.map(() => null));
  const [used, setUsed] = useState<boolean[]>(() => tiles.map(() => false));
  const [misses, setMisses] = useState(0); // Fejl i alt i runden, også når de er på forskellige pladser.
  const [mood, setMood] = useState<Mood>('idle');
  const [locked, setLocked] = useState(true);
  const [drag, setDrag] = useState<{ tile: number; x: number; y: number } | null>(null);
  const firstTry = useRef(true);
  const active = useRef(true); // false, når runden er forladt: så starter ingen nye replikker.
  const run = useRef(0); // Den nyeste start vinder, så en ældre replik ikke låser runden op.
  const dragging = useRef<{ pointerId: number; tile: number } | null>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const picture = BUILD_WORDS.find((w) => w.id === word)?.emoji ?? '';

  /** Ordet siges, og så opgaven. Låst under replikkerne, så barnet ikke trækker for tidligt. */
  const start = async () => {
    const me = ++run.current;
    setLocked(true);
    await sayAll([`ord-${word}`, 'knurhaar-byg-ordet']);
    if (active.current && me === run.current) setLocked(false);
  };

  useEffect(() => {
    active.current = true; // Strict Mode kører effekten to gange.
    void start();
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

  /** Ordet er bygget: Pip jubler, og ordet læses højt. Svaret gemmes, også hvis barnet er gået hjem. */
  const complete = async (sound: Promise<void>) => {
    setLocked(true);
    setMood('yes');
    await sound; // Bogstavlyden får lov at blive færdig, så den ikke spiller oveni jublen.
    if (active.current) {
      void audio.play('test-3');
      await sayAll(['pip-jubel', `ord-${word}`]);
    }
    onDone(firstTry.current, () => active.current);
  };

  /** Brikken er sluppet. Bogstavet siger sin lyd ved feltet, og så afgøres det, om det passer. */
  const drop = async (tile: number, x: number, y: number) => {
    const rects: Rect[] = slotRefs.current.map((el) => (el ? el.getBoundingClientRect() : NO_RECT));
    const pad = (rects[0].right - rects[0].left) / 4;
    const slot = slotAt(x, y, rects, pad);
    if (slot < 0) return; // Uden for pladserne: brikken går tilbage, uden lyd.

    const letter = tiles[tile];
    stopVoice();
    // Hvert bogstav siger sin lyd, når det rører feltet. Afgørelsen venter ikke på lyden.
    const sound = say(`lyd-${letter}`);
    if (filled[slot] !== null) return; // Pladsen er allerede fyldt: brikken går tilbage.

    if (acceptsLetter(word, slot, letter)) {
      const nextFilled = filled.map((f, i) => (i === slot ? letter : f));
      setFilled(nextFilled);
      setUsed((u) => u.map((v, i) => v || i === tile));
      if (nextFilled.every((f) => f !== null)) await complete(sound);
      return;
    }

    // Forkert: fejlen er Pips. Runden er låst, så to fejl ikke taler oveni hinanden.
    firstTry.current = false;
    setMisses((m) => m + 1);
    setMood('oops');
    setLocked(true);
    await sound;
    if (!active.current) return;
    await say('pip-ups');
    if (!active.current) return;
    setMood('idle');
    setLocked(false);
  };

  /** Brikken trækkes, og den følger fingeren. pointerId holder styr på, hvilken finger der trækker. */
  const press = (e: ReactPointerEvent<HTMLDivElement>, tile: number) => {
    if (locked || dragging.current || used[tile]) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = { pointerId: e.pointerId, tile };
    setDrag({ tile, x: e.clientX, y: e.clientY });
  };

  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragging.current;
    if (!d || d.pointerId !== e.pointerId) return;
    setDrag({ tile: d.tile, x: e.clientX, y: e.clientY });
  };

  /** Slip, eller afbrydelse. En afbrydelse er et slip uden for pladserne: brikken går tilbage uden lyd. */
  const release = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = dragging.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragging.current = null;
    setDrag(null);
    if (!cancelled) void drop(d.tile, e.clientX, e.clientY);
  };

  /** Efter to fejl i runden blinker den brik, der passer til den første ledige plads. */
  const hint = hintLetter(word, filled, misses);
  const hinted = (letter: string) => letter === hint;

  return (
    <ActivityShell
      className="word-round"
      onHome={leave}
      onRepeat={() => {
        if (!locked && !dragging.current) void start();
      }}
      total={total}
      index={index}
    >
      <div className="word-picture" aria-hidden>
        {picture}
      </div>
      <div className="word-slots">
        {letters.map((_, i) => (
          <div
            key={i}
            ref={(el) => {
              slotRefs.current[i] = el;
            }}
            className={`word-slot ${filled[i] !== null ? 'word-slot--filled' : ''}`}
          >
            {filled[i]}
          </div>
        ))}
      </div>
      <div className="word-tray">
        {tiles.map((letter, i) => (
          <div
            key={letter}
            role="button"
            aria-label={`Bogstavet ${letter}`}
            className={`word-tile ${used[i] ? 'word-tile--used' : ''} ${hinted(letter) ? 'word-tile--hint' : ''} ${drag?.tile === i ? 'word-tile--lifted' : ''}`}
            onPointerDown={(e) => press(e, i)}
            onPointerMove={move}
            onPointerUp={(e) => release(e, false)}
            onPointerCancel={(e) => release(e, true)}
          >
            {letter}
          </div>
        ))}
      </div>
      {drag && (
        <div className="word-tile word-drag" style={{ left: drag.x, top: drag.y }} aria-hidden>
          {tiles[drag.tile]}
        </div>
      )}
      <PipReaction mood={mood} />
    </ActivityShell>
  );
}
