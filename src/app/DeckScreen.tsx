import { useEffect, useRef, useState } from 'react';
import { Art, Backdrop } from '../art/Art';
import type { ArtId } from '../art/assets';
import { audio } from '../audio/AudioEngine';
import { say, stopVoice } from '../audio/voice';
import { KOMPAS_REPLIK } from '../content/voices';
import { dagensLeg, needleBearing } from '../engine/kompas';
import { getAllSessions } from '../storage/db';

export type Station = 'lyde' | 'tal' | 'bog';

/** Nålen drejer i 1,4 s, ligesom .compass__needle-overgangen i styles.css. */
const NEEDLE_MS = 1400;
/** Nålens hvile, som før kompasset fik en funktion. */
const REST_DEG = 30;

const pause = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));

/** Venter højst ms. Fejl og timeout giver fallback, så kompasset aldrig hænger. */
function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const t = window.setTimeout(() => resolve(fallback), ms);
    p.then(
      (v) => {
        window.clearTimeout(t);
        resolve(v);
      },
      () => {
        window.clearTimeout(t);
        resolve(fallback);
      },
    );
  });
}

/**
 * Hjemskærmen: dækket på skibet Hvorfor.
 * Lertavlen = Lyde, ostekassen = Tal, skattekisten = Bogen.
 * Knurhår og Pip reagerer, når man trykker på dem.
 * Spørgekompasset peger på dagens leg og fører dertil. Er dagen klaret, siger det godt arbejde.
 */
export function DeckScreen({ onGo, onParent }: { onGo: (s: Station) => void; onParent: () => void }) {
  const [cat, setCat] = useState<ArtId>('knurhaar-nysgerrig');
  const [pip, setPip] = useState<'pip-kigger' | 'pip-jubler'>('pip-kigger');
  const [spin, setSpin] = useState(0);
  const [aim, setAim] = useState(REST_DEG);
  const [locked, setLocked] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  const kompasRef = useRef<HTMLButtonElement>(null);
  const tabletRef = useRef<HTMLButtonElement>(null);
  const cheeseRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopVoice();
    };
  }, []);

  const pose = <T extends string>(set: (v: T) => void, active: T, rest: T, ms = 1600) => {
    set(active);
    setTimeout(() => set(rest), ms);
  };

  /** Hvor nålen skal pege: mod lertavlen eller ostekassen, målt i skærmkoordinater. */
  const aimAt = (mål: HTMLElement | null): number => {
    const k = kompasRef.current?.getBoundingClientRect();
    const m = mål?.getBoundingClientRect();
    if (!k || !m) return REST_DEG;
    return needleBearing(
      m.left + m.width / 2 - (k.left + k.width / 2),
      m.top + m.height / 2 - (k.top + k.height / 2),
    );
  };

  const trykKompas = async () => {
    if (busy.current) return;
    busy.current = true;
    stopVoice();
    setLocked(true);
    const dag = dagensLeg(await withTimeout(getAllSessions(), 2000, []), new Date());
    if (!mounted.current) return;
    if (dag.klaret) {
      await withTimeout(say('knurhaar-godt-arbejde'), 8000, undefined);
      busy.current = false;
      setLocked(false);
      return;
    }
    setAim(aimAt(dag.leg === 'lyde' ? tabletRef.current : cheeseRef.current));
    setSpin((s) => s + 1);
    void audio.play('test-melodi');
    await pause(NEEDLE_MS); // melodien er 1,26 s, så den er færdig før replikken
    if (!mounted.current) return;
    await withTimeout(say(KOMPAS_REPLIK[dag.leg]), 8000, undefined);
    if (mounted.current) onGo(dag.leg); // låsen står, til tågen har skiftet skærm
  };

  return (
    <div className="stage deck">
      <Backdrop id="bg-daek-dag" />

      <button
        ref={kompasRef}
        type="button"
        className="deck__item deck__compass"
        aria-label="Spørgekompasset"
        onClick={() => void trykKompas()}
      >
        <Art id="kompas-hus" className="compass__body" />
        <span className="compass__needle" style={{ transform: `rotate(${spin * 720 + aim}deg)` }}>
          <Art id="kompas-naal" />
        </span>
      </button>

      <button
        type="button"
        className="deck__item deck__cat"
        aria-label="Kaptajn Knurhår"
        disabled={locked}
        onClick={() => {
          pose(setCat, 'knurhaar-hilser' as ArtId, 'knurhaar-nysgerrig' as ArtId, 2600);
          stopVoice();
          void say('knurhaar-hej');
        }}
      >
        <Art id={cat} className="idle-bob" />
      </button>

      <button
        type="button"
        className={`deck__item deck__pip ${pip === 'pip-jubler' ? 'pip--up' : ''}`}
        aria-label="Pip"
        disabled={locked}
        onClick={() => {
          pose(setPip, 'pip-jubler', 'pip-kigger', 1800);
          stopVoice();
          void say('pip-hej');
        }}
      >
        <Art id={pip} />
      </button>

      <button
        ref={tabletRef}
        type="button"
        className="deck__item deck__station deck__tablet"
        aria-label="Pips skrivetavle"
        disabled={locked}
        onClick={() => onGo('lyde')}
      >
        <Art id="lertavle" />
      </button>
      <button
        ref={cheeseRef}
        type="button"
        className="deck__item deck__station deck__cheese"
        aria-label="Pips ostelager"
        disabled={locked}
        onClick={() => onGo('tal')}
      >
        <Art id="ostekasse" />
      </button>
      <button
        type="button"
        className="deck__item deck__station deck__chest"
        aria-label="Skattekisten"
        disabled={locked}
        onClick={() => onGo('bog')}
      >
        <Art id="skattekiste-lukket" />
      </button>

      <button type="button" className="parent-corner" aria-label="For voksne" disabled={locked} onClick={onParent}>
        ⚙︎
      </button>
    </div>
  );
}
