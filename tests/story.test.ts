import { describe, expect, it } from 'vitest';
import { ENDING, INTRO, journalHint, LETTERS } from '../src/core/story';
import { BOTTLE_ZONES } from '../src/core/world';

describe('histoire', () => {
  it('six lettres, une par bouteille', () => {
    expect(LETTERS).toHaveLength(BOTTLE_ZONES.length);
    for (const l of LETTERS) expect(l.body.length).toBeGreaterThan(60);
  });
  it('intro et fin existent', () => {
    expect(INTRO.length).toBeGreaterThan(2);
    expect(ENDING.length).toBeGreaterThan(2);
  });
  it('l’indice suit la progression', () => {
    expect(journalHint([false, false, false, false, false, false], false, false)).toMatch(/lagon/);
    expect(journalHint([true, false, false, false, false, false], false, false)).toBe(LETTERS[0]!.hint);
    expect(journalHint([true, true, true, true, true, true], false, false)).toBe(LETTERS[5]!.hint);
    expect(journalHint([true, true, true, true, true, true], true, false)).toMatch(/ligne/);
    expect(journalHint([true, true, true, true, true, true], true, true)).toMatch(/phare/);
  });
});
