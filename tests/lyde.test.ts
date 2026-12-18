import { describe, expect, it } from 'vitest';
import { LETTER_IDS } from '../src/content/letters';
import { LYDE_CURRICULUM } from '../src/content/lyde';
import { VOICE_LINES } from '../src/content/voices';
import { BUILD_WORDS } from '../src/content/words';

const voiceIds = new Set(VOICE_LINES.map((v) => v.id));

describe('Lyde-sporet', () => {
  it('ingen dubletter', () => {
    expect(new Set(LYDE_CURRICULUM).size).toBe(LYDE_CURRICULUM.length);
  });

  it('alle word-items står efter alle letter-items', () => {
    const letterIdx = LYDE_CURRICULUM.flatMap((id, i) => (id.startsWith('letter:') ? [i] : []));
    const wordIdx = LYDE_CURRICULUM.flatMap((id, i) => (id.startsWith('word:') ? [i] : []));
    expect(wordIdx).toHaveLength(BUILD_WORDS.length);
    expect(Math.min(...wordIdx)).toBeGreaterThan(Math.max(...letterIdx));
  });

  it('hvert ord i BUILD_WORDS er et word-item i sporet', () => {
    for (const w of BUILD_WORDS) expect(LYDE_CURRICULUM).toContain(`word:${w.id}`);
  });
});

describe('Byg ord: replikker og bogstaver', () => {
  it('hvert ord i BUILD_WORDS har en replik med id "ord-" + ordet', () => {
    for (const w of BUILD_WORDS) expect(voiceIds.has(`ord-${w.id}`)).toBe(true);
  });

  it('alle bogstaver i hvert ord er bogstaver i LETTER_IDS og har en lydreplik', () => {
    for (const w of BUILD_WORDS) {
      for (const l of w.id) {
        expect(LETTER_IDS).toContain(l);
        expect(voiceIds.has(`lyd-${l}`)).toBe(true);
      }
    }
  });

  it('knurhår-replikken og de to nye ord findes, og ord-linjerne har teksten', () => {
    expect(voiceIds.has('knurhaar-byg-ordet')).toBe(true);
    expect(VOICE_LINES.find((v) => v.id === 'ord-mor')?.text).toBe('mor');
    expect(VOICE_LINES.find((v) => v.id === 'ord-far')?.text).toBe('far');
  });
});
