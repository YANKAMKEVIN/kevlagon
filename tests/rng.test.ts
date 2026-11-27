import { describe, expect, it } from 'vitest';
import { createRng, hash2, hashString, int, next, range, weighted } from '../src/core/rng';
import { fbm, valueNoise } from '../src/core/noise';

describe('rng', () => {
  it('est déterministe pour une même graine', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i++) expect(next(a)).toBe(next(b));
  });
  it('reste dans [0, 1)', () => {
    const r = createRng(1);
    for (let i = 0; i < 5000; i++) {
      const v = next(r);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('range et int respectent leurs bornes', () => {
    const r = createRng(7);
    for (let i = 0; i < 2000; i++) {
      const v = range(r, -3, 5);
      expect(v).toBeGreaterThanOrEqual(-3);
      expect(v).toBeLessThan(5);
      const n = int(r, 2, 4);
      expect([2, 3, 4]).toContain(n);
    }
  });
  it('weighted ignore les poids nuls et renvoie -1 si tout est nul', () => {
    const r = createRng(3);
    for (let i = 0; i < 500; i++) expect(weighted(r, [0, 1, 0])).toBe(1);
    expect(weighted(r, [0, 0])).toBe(-1);
    expect(weighted(r, [])).toBe(-1);
  });
  it('weighted respecte grossièrement les proportions', () => {
    const r = createRng(11);
    const counts = [0, 0];
    for (let i = 0; i < 10000; i++) counts[weighted(r, [1, 3])]! += 1;
    expect(counts[1]! / 10000).toBeGreaterThan(0.7);
    expect(counts[1]! / 10000).toBeLessThan(0.8);
  });
  it('hashString est stable et sensible au contenu', () => {
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(hashString('abc')).not.toBe(hashString('abd'));
  });
  it('hash2 et le bruit restent dans [0, 1)', () => {
    for (let i = 0; i < 500; i++) {
      const x = i * 1.37;
      const y = i * -0.73;
      for (const v of [hash2(i, -i, 5), valueNoise(x, y, 9), fbm(x, y, 9)]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(1);
      }
    }
  });
  it('le bruit de valeur est continu', () => {
    const a = valueNoise(10.5, 3.2, 1);
    const b = valueNoise(10.5001, 3.2, 1);
    expect(Math.abs(a - b)).toBeLessThan(0.01);
  });
});
