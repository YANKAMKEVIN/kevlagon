import { describe, expect, it } from 'vitest';
import { newGame } from '../src/core/state';
import { generateWorld, isLandPx, TILE } from '../src/core/world';
import { bobberPosition, CAST_DISTANCE, castAngle } from '../src/render/bobber';

const w = generateWorld();

describe('position du bouchon', () => {
  it('se lance à tribord quand il y a de l’eau', () => {
    const s = newGame(w);
    expect(castAngle(w, s.boat)).toBeCloseTo(s.boat.angle + Math.PI / 2);
  });

  it('tombe toujours dans l’eau au départ du quai, quelle que soit l’orientation', () => {
    const s = newGame(w);
    const out = { x: 0, y: 0 };
    for (let i = 0; i < 16; i++) {
      s.boat.angle = (i / 16) * Math.PI * 2;
      bobberPosition(w, s.boat, { phase: 'waiting', t: 0, biteAt: 2 }, 0, out);
      expect(isLandPx(w, out.x, out.y)).toBe(false);
      expect(Math.hypot(out.x - s.boat.x, out.y - s.boat.y)).toBeCloseTo(CAST_DISTANCE, 5);
    }
  });

  it('revient vers le bateau pendant le moulinet', () => {
    const s = newGame(w);
    const reel = (distance: number) => ({ phase: 'reeling' as const, fishId: 'sardine', distance, tension: 0, slack: 0, surge: 0, nextSurge: 2, t: 0 });
    const far = { ...bobberPosition(w, s.boat, reel(1), 0, { x: 0, y: 0 }) };
    const near = bobberPosition(w, s.boat, reel(0), 0, { x: 0, y: 0 });
    expect(Math.hypot(far.x - s.boat.x, far.y - s.boat.y)).toBeCloseTo(CAST_DISTANCE, 5);
    expect(Math.hypot(near.x - s.boat.x, near.y - s.boat.y)).toBeCloseTo(18, 5);
  });

  it('écrit dans l’objet fourni, sans allocation', () => {
    const s = newGame(w);
    const out = { x: 0, y: 0 };
    expect(bobberPosition(w, s.boat, { phase: 'idle' }, 1, out)).toBe(out);
  });

  it('garde tribord par défaut quand tout est à terre autour', () => {
    const allLand = { ...w, land: new Uint8Array(w.land.length).fill(1) };
    const s = newGame(w);
    expect(castAngle(allLand, s.boat)).toBeCloseTo(s.boat.angle + Math.PI / 2);
  });

  it('se lance devant quand seuls les deux flancs sont à terre', () => {
    const s = newGame(w);
    s.boat.angle = 0;
    const land = new Uint8Array(w.land.length).fill(1);
    // Seule la case devant le bateau (à l'est) est de l'eau.
    const tx = Math.floor((s.boat.x + CAST_DISTANCE) / TILE);
    const ty = Math.floor(s.boat.y / TILE);
    land[ty * w.size + tx] = 0;
    expect(castAngle({ ...w, land }, s.boat)).toBeCloseTo(0);
  });
});
