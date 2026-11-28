import { describe, expect, it } from 'vitest';
import { step } from '../src/core/game';
import { createRng } from '../src/core/rng';
import { newGame } from '../src/core/state';
import type { Input } from '../src/core/types';
import { generateWorld, TILE, type World, ZONE_HULL, zoneAtPx } from '../src/core/world';

const base = generateWorld();

/** Petit coin de carte synthétique : lagon au centre, terre en diagonale, abysse navigable à l'est. */
function corner(): World {
  const depth = new Float32Array(base.depth);
  const land = new Uint8Array(base.land);
  const set = (x: number, y: number, d: number, l: 0 | 1): void => {
    depth[y * base.size + x] = d;
    land[y * base.size + x] = l;
  };
  for (let y = 8; y <= 12; y++) for (let x = 8; x <= 12; x++) set(x, y, 0.1, 0);
  set(11, 10, 0.95, 0); // abysse, eau
  set(11, 11, 0.1, 1); // terre (zone lagon)
  set(10, 11, 0.1, 1); // terre
  return { ...base, depth, land };
}

describe('coque et zones', () => {
  it('glisser le long d’une côte ne fait pas entrer la barque dans une zone interdite', () => {
    const w = corner();
    const s = newGame(w);
    s.boat.x = 11 * TILE - 2;
    s.boat.y = 11 * TILE - 2;
    s.boat.angle = Math.PI / 4;
    s.boat.speed = 120;
    const rng = createRng(1);
    const input: Input = { steer: { x: Math.SQRT1_2, y: Math.SQRT1_2 }, held: false, pressed: false };
    for (let i = 0; i < 120; i++) {
      step(s, w, input, 1 / 30, rng);
      expect(ZONE_HULL[zoneAtPx(w, s.boat.x, s.boat.y)]).toBeLessThanOrEqual(s.upgrades.coque);
    }
  });

  it('avec la coque adaptée, la même manœuvre passe', () => {
    const w = corner();
    const s = newGame(w);
    s.upgrades.coque = 2;
    s.boat.x = 11 * TILE - 2;
    s.boat.y = 11 * TILE - 2;
    s.boat.angle = Math.PI / 4;
    s.boat.speed = 120;
    const rng = createRng(1);
    const input: Input = { steer: { x: Math.SQRT1_2, y: Math.SQRT1_2 }, held: false, pressed: false };
    let reached = false;
    for (let i = 0; i < 120; i++) {
      step(s, w, input, 1 / 30, rng);
      if (zoneAtPx(w, s.boat.x, s.boat.y) === 'abysse') reached = true;
    }
    expect(reached).toBe(true);
  });
});
