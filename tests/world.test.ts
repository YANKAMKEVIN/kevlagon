import { describe, expect, it } from 'vitest';
import { findPath, nearestPassable, passable } from '../src/core/path';
import {
  BOTTLE_ZONES, depthAtTile, generateWorld, isLandPx, isLandTile, TILE, WORLD_TILES, zoneAtPx, zoneOfDepth, ZONES,
} from '../src/core/world';

const w = generateWorld();

describe('monde', () => {
  it('est identique à chaque génération', () => {
    const w2 = generateWorld();
    expect(Array.from(w2.land)).toEqual(Array.from(w.land));
    expect(w2.bottles).toEqual(w.bottles);
  });
  it('contient les quatre zones en proportions jouables', () => {
    const counts: Record<string, number> = {};
    for (let i = 0; i < w.depth.length; i++) {
      if (w.land[i]) continue;
      const z = zoneOfDepth(w.depth[i]!);
      counts[z] = (counts[z] ?? 0) + 1;
    }
    for (const z of ZONES) expect(counts[z]! / w.depth.length).toBeGreaterThan(0.05);
  });
  it('a un archipel : entre 3 % et 20 % de terre', () => {
    const land = w.land.reduce((a, v) => a + v, 0) / w.land.length;
    expect(land).toBeGreaterThan(0.03);
    expect(land).toBeLessThan(0.2);
  });
  it('place le port sur la terre et le quai sur l’eau', () => {
    expect(isLandTile(w, w.port.x, w.port.y)).toBe(true);
    expect(isLandTile(w, w.dock.x, w.dock.y)).toBe(false);
    expect(zoneOfDepth(depthAtTile(w, w.dock.x, w.dock.y))).toBe('lagon');
  });
  it('place le phare sur une île', () => {
    expect(isLandTile(w, w.lighthouse.x, w.lighthouse.y)).toBe(true);
  });
  it('place chaque bouteille sur l’eau dans la zone prévue, sauf l’ancre du phare', () => {
    expect(w.bottles).toHaveLength(6);
    w.bottles.forEach((b, i) => {
      expect(isLandTile(w, b.x, b.y)).toBe(false);
      if (i !== 4) expect(zoneOfDepth(depthAtTile(w, b.x, b.y))).toBe(BOTTLE_ZONES[i]);
    });
  });
  it('place la Veilleuse dans les abysses', () => {
    expect(zoneOfDepth(depthAtTile(w, w.legendSpot.x, w.legendSpot.y))).toBe('abysse');
  });
  it('considère le hors-carte comme de la terre profonde', () => {
    expect(isLandTile(w, -1, 0)).toBe(true);
    expect(depthAtTile(w, WORLD_TILES, 0)).toBe(1);
    expect(isLandPx(w, -5, -5)).toBe(true);
  });
  it('zoneOfDepth suit les seuils', () => {
    expect(zoneOfDepth(0.1)).toBe('lagon');
    expect(zoneOfDepth(0.4)).toBe('recif');
    expect(zoneOfDepth(0.6)).toBe('large');
    expect(zoneOfDepth(0.9)).toBe('abysse');
  });
  it('zoneAtPx convertit les pixels en cases', () => {
    expect(zoneAtPx(w, (w.dock.x + 0.5) * TILE, (w.dock.y + 0.5) * TILE)).toBe('lagon');
  });
  it('génère des palmiers sur les îles', () => {
    expect(w.palms.length).toBeGreaterThan(10);
    for (const p of w.palms) expect(isLandTile(w, p.x, p.y)).toBe(true);
  });
});

describe('chemins', () => {
  it('relie le quai à chaque bouteille avec la coque maximale', () => {
    for (const b of w.bottles) {
      const p = findPath(w, w.dock, b, 2);
      expect(p, `bouteille ${b.x},${b.y}`).not.toBeNull();
      expect(p!.at(-1)).toEqual(b);
    }
  });
  it('relie le quai à la fosse avec la coque maximale', () => {
    const t = nearestPassable(w, w.legendSpot, 2)!;
    expect(findPath(w, w.dock, t, 2)).not.toBeNull();
  });
  it('la barque de départ ne peut pas atteindre les abysses', () => {
    expect(passable(w, w.legendSpot.x, w.legendSpot.y, 0)).toBe(false);
    expect(findPath(w, w.dock, w.legendSpot, 0)).toBeNull();
  });
  it('un chemin ne traverse jamais la terre ni ne coupe un coin', () => {
    const p = findPath(w, w.dock, w.bottles[3]!, 1)!;
    let prev = w.dock;
    for (const c of p) {
      expect(passable(w, c.x, c.y, 1)).toBe(true);
      expect(Math.max(Math.abs(c.x - prev.x), Math.abs(c.y - prev.y))).toBe(1);
      if (c.x !== prev.x && c.y !== prev.y) {
        expect(passable(w, c.x, prev.y, 1)).toBe(true);
        expect(passable(w, prev.x, c.y, 1)).toBe(true);
      }
      prev = c;
    }
  });
  it('nearestPassable renvoie null quand rien n’est praticable dans le rayon', () => {
    expect(nearestPassable(w, w.port, 0, 1)).toBeNull();
    expect(nearestPassable(w, w.port, 0, 8)).not.toBeNull();
  });
  it('findPath renvoie un chemin vide quand départ = arrivée', () => {
    expect(findPath(w, w.dock, w.dock, 0)).toEqual([]);
  });
});
