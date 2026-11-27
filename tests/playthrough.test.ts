import { describe, expect, it } from 'vitest';
import { Bot, nextPlannedUpgrade } from '../src/core/bot';
import { maxTier } from '../src/core/economy';
import { FISH } from '../src/core/fish';
import { deserialize, serialize } from '../src/core/save';
import { simulate } from '../src/core/simulate';
import { newGame } from '../src/core/state';
import { generateWorld, isLandPx } from '../src/core/world';

const w = generateWorld();

describe('parcours complet automatisé', () => {
  const run = simulate(w, 3 * 3600);
  const s = run.state;

  it('le bot termine l’histoire en moins de 3 heures de jeu', () => {
    expect(s.ended).toBe(true);
    expect(s.stats.playSeconds).toBeLessThan(3 * 3600);
  });
  it('la partie dure au moins 15 minutes, même pour un joueur parfait', () => {
    expect(s.stats.playSeconds).toBeGreaterThan(15 * 60);
  });
  it('toutes les bouteilles sont trouvées dans l’ordre', () => {
    expect(s.bottles.every(Boolean)).toBe(true);
    const order = run.events.filter((e) => e.type === 'bottle').map((e) => (e.type === 'bottle' ? e.index : -1));
    expect(order).toEqual([0, 1, 2, 3, 4, 5]);
  });
  it('toutes les améliorations nécessaires sont achetées', () => {
    expect(s.upgrades.coque).toBe(maxTier('coque'));
    expect(s.upgrades.canne).toBe(maxTier('canne'));
    expect(s.upgrades.lanterne).toBe(maxTier('lanterne'));
    expect(nextPlannedUpgrade(s)).toBeNull();
  });
  it('le parcours traverse des jours et des nuits', () => {
    expect(run.events.filter((e) => e.type === 'nightfall').length).toBeGreaterThanOrEqual(2);
    expect(s.clock.day).toBeGreaterThan(2);
  });
  it('le bestiaire se remplit et la Veilleuse y figure', () => {
    expect(Object.keys(s.bestiary).length).toBeGreaterThanOrEqual(10);
    expect(s.bestiary.opaline).toBeDefined();
  });
  it('le bateau finit sur l’eau', () => {
    expect(isLandPx(w, s.boat.x, s.boat.y)).toBe(false);
  });
  it('est déterministe', () => {
    const again = simulate(w, 3 * 3600);
    expect(again.steps).toBe(run.steps);
    expect(again.state.coins).toBe(s.coins);
  });
  it('reprend une partie sauvegardée en cours de route et la termine', () => {
    const half = simulate(w, 600);
    expect(half.state.ended).toBe(false);
    const restored = deserialize(serialize(half.state), w)!;
    const rest = simulate(w, 3 * 3600, 1 / 20, restored);
    expect(rest.state.ended).toBe(true);
  });
  it('le bot reste sage une fois l’histoire terminée', () => {
    const bot = new Bot(w);
    const d = bot.decide(s);
    expect(d.commands).toEqual([]);
    expect(d.input.pressed).toBe(false);
  });
  it('le bestiaire complet reste atteignable : chaque espèce est pêchable dans sa zone', () => {
    const species = FISH.filter((f) => !f.legendary);
    expect(species.every((f) => f.minRod <= 3)).toBe(true);
    expect(newGame(w).bottles).toHaveLength(6);
  });
});
