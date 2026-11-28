import { describe, expect, it } from 'vitest';
import { simulate } from '../src/core/simulate';
import { newGame } from '../src/core/state';
import { generateWorld } from '../src/core/world';

const w = generateWorld();

/** Le pilote automatique doit finir l'histoire quelles que soient la graine et l'heure de départ. */
describe('parcours complet : variantes', () => {
  const cases = [
    { seed: 1, hour: 7 },
    { seed: 0xdeadbeef, hour: 22 },
    { seed: 424242, hour: 2 },
    { seed: 99, hour: 19.5 },
  ];
  for (const { seed, hour } of cases) {
    it(`graine ${seed}, départ à ${hour} h : six bouteilles puis le phare`, () => {
      const start = newGame(w, seed);
      start.clock.hour = hour;
      const run = simulate(w, 4 * 3600, 1 / 20, start);
      expect(run.state.ended).toBe(true);
      expect(run.state.bottles.every(Boolean)).toBe(true);
      expect(run.state.bestiary.opaline).toBeDefined();
      expect(run.events.filter((e) => e.type === 'ending')).toHaveLength(1);
      expect(run.state.stats.playSeconds).toBeGreaterThan(15 * 60);
    });
  }
});
