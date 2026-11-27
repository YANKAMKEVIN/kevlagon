import { describe, expect, it } from 'vitest';
import { eligibleFish, FISH, getFish, hasFish, LEGEND_ID, sellValue } from '../src/core/fish';
import { ZONES } from '../src/core/world';

describe('bestiaire', () => {
  it('compte 24 espèces aux identifiants uniques', () => {
    expect(FISH).toHaveLength(24);
    expect(new Set(FISH.map((f) => f.id)).size).toBe(24);
  });
  it('chaque espèce a des données cohérentes', () => {
    for (const f of FISH) {
      expect(f.sizeCm[0]).toBeLessThan(f.sizeCm[1]);
      expect(f.power).toBeGreaterThan(0);
      expect(f.power).toBeLessThanOrEqual(1);
      expect(f.minRod).toBeGreaterThanOrEqual(0);
      expect(f.minRod).toBeLessThanOrEqual(3);
      expect(f.lore.length).toBeGreaterThan(20);
      for (const c of f.colors) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
  it('une seule légende, hors des tirages normaux', () => {
    expect(FISH.filter((f) => f.legendary)).toHaveLength(1);
    for (const z of ZONES) for (const t of ['jour', 'nuit'] as const) expect(eligibleFish(z, t, 3).some((f) => f.legendary)).toBe(false);
  });
  it('chaque zone offre au moins deux poissons de jour et de nuit avec la canne requise', () => {
    const rodFor = { lagon: 0, recif: 0, large: 1, abysse: 2 } as const;
    for (const z of ZONES) for (const t of ['jour', 'nuit'] as const) expect(eligibleFish(z, t, rodFor[z]).length).toBeGreaterThanOrEqual(2);
  });
  it('une meilleure canne ne réduit jamais le choix', () => {
    for (const z of ZONES) {
      for (let r = 0; r < 3; r++) expect(eligibleFish(z, 'jour', r + 1).length).toBeGreaterThanOrEqual(eligibleFish(z, 'jour', r).length);
    }
  });
  it('getFish lève une erreur sur un identifiant inconnu', () => {
    expect(() => getFish('licorne')).toThrow();
    expect(hasFish('licorne')).toBe(false);
    expect(getFish(LEGEND_ID).legendary).toBe(true);
  });
  it('la valeur de revente croît avec la taille et reste bornée', () => {
    const f = getFish('thon');
    const small = sellValue('thon', f.sizeCm[0]);
    const big = sellValue('thon', f.sizeCm[1]);
    expect(big).toBeGreaterThan(small);
    expect(small).toBe(Math.round(f.price * 0.8));
    expect(sellValue('thon', 9999)).toBe(big);
    expect(sellValue('thon', -5)).toBe(small);
  });
  it('les poissons des abysses valent plus que ceux du lagon en moyenne', () => {
    const avg = (z: string): number => {
      const l = FISH.filter((f) => f.zone === z && !f.legendary);
      return l.reduce((a, f) => a + f.price, 0) / l.length;
    };
    expect(avg('abysse')).toBeGreaterThan(avg('large'));
    expect(avg('large')).toBeGreaterThan(avg('recif'));
    expect(avg('recif')).toBeGreaterThan(avg('lagon'));
  });
});
