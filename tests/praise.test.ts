import { describe, expect, it } from 'vitest';
import { FISH } from '../src/core/fish';
import { CATCH_TITLES, catchTitle, fmtSize, LOST, nextReward, performanceLine } from '../src/core/praise';
import { newGame } from '../src/core/state';
import { generateWorld } from '../src/core/world';

const w = generateWorld();

describe('prise : titres et performance', () => {
  it('six à huit titres de victoire, tous différents, qui changent d’une prise à l’autre', () => {
    expect(CATCH_TITLES.length).toBeGreaterThanOrEqual(6);
    expect(CATCH_TITLES.length).toBeLessThanOrEqual(8);
    expect(new Set(CATCH_TITLES).size).toBe(CATCH_TITLES.length);
    const seen = new Set<string>();
    for (let n = 1; n <= 8; n++) seen.add(catchTitle(n, 'sardine'));
    expect(seen.size).toBe(CATCH_TITLES.length);
    expect(catchTitle(3, 'sardine')).not.toBe(catchTitle(4, 'sardine'));
  });
  it('nomme la performance : espèce neuve, record, taille', () => {
    const s = newGame(w);
    s.bestiary = { sardine: { count: 1, bestCm: 15 } };
    expect(performanceLine(s, 'sardine', 15, true, false)).toMatch(new RegExp(`1 sur ${FISH.length}`));
    expect(performanceLine(s, 'sardine', 19, false, true)).toContain('record');
    expect(performanceLine(s, 'sardine', 19.5, false, false)).toContain('plus grands');
    expect(performanceLine(s, 'sardine', 16, false, false)).toMatch(/belle taille, \d+ pièces/);
    expect(performanceLine(s, 'sardine', 12.2, false, false)).toContain('jeune');
    expect(performanceLine(s, 'opaline', 300, true, false)).toContain('phare');
  });
  it('tailles lisibles en centimètres et en mètres', () => {
    expect(fmtSize(38.5)).toBe('38,5 cm');
    expect(fmtSize(120)).toBe('1,20 m');
  });
});

describe('prochaine récompense', () => {
  it('l’amélioration la moins chère, avec ce qu’il manque', () => {
    const s = newGame(w);
    expect(nextReward(s)).toBe('Encore 180 pièces pour : Canne de carbone.');
    s.hold = [{ fishId: 'sardine', sizeCm: 16 }];
    expect(nextReward(s)).toMatch(/Encore 1[67]\d pièces/);
  });
  it('de quoi acheter : direction le port', () => {
    const s = newGame(w);
    s.coins = 200;
    expect(nextReward(s)).toContain('Canne de carbone');
    expect(nextReward(s)).toContain('port');
  });
  it('cale pleine : il faut rentrer vendre', () => {
    const s = newGame(w);
    s.hold = Array.from({ length: 6 }, () => ({ fishId: 'sardine', sizeCm: 14 }));
    expect(nextReward(s)).toContain('Cale pleine');
  });
  it('tout acheté : le bestiaire prend le relais', () => {
    const s = newGame(w);
    s.upgrades = { coque: 2, canne: 3, cale: 2, lanterne: 2 };
    expect(nextReward(s)).toBe(`Encore ${FISH.length} espèces à découvrir.`);
    for (const f of FISH) s.bestiary[f.id] = { count: 1, bestCm: 1 };
    expect(nextReward(s)).toContain('Bestiaire complet');
    s.bestiary = {};
    for (const f of FISH.slice(1)) s.bestiary[f.id] = { count: 1, bestCm: 1 };
    expect(nextReward(s)).toBe('Encore 1 espèce à découvrir.');
  });
});

describe('échec court', () => {
  it('dit pourquoi et comment relancer, pour chaque raison', () => {
    for (const line of Object.values(LOST)) {
      expect(line).toContain('Relancer');
      expect(line.length).toBeLessThanOrEqual(90);
    }
    expect(LOST.snapped).toContain('tension');
    expect(LOST.missed).toContain('ferre');
    expect(LOST.escaped).toContain('molle');
  });
});
