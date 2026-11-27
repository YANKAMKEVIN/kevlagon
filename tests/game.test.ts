import { describe, expect, it } from 'vitest';
import { bottleVisible, contextAction, legendReady, nextBottle, portCommand, step } from '../src/core/game';
import { createRng } from '../src/core/rng';
import { newGame, type GameState } from '../src/core/state';
import type { GameEvent, Input } from '../src/core/types';
import { generateWorld, isLandPx, TILE, tileCenter, zoneAtPx } from '../src/core/world';

const w = generateWorld();
const idle: Input = { steer: { x: 0, y: 0 }, held: false, pressed: false };
const press: Input = { ...idle, pressed: true };

function tick(s: GameState, input: Input, n = 1, dt = 0.05): GameEvent[] {
  const rng = createRng(s.rngState);
  const ev: GameEvent[] = [];
  for (let i = 0; i < n; i++) ev.push(...step(s, w, input, dt, rng));
  return ev;
}

function at(s: GameState, tile: { x: number; y: number }): GameState {
  const c = tileCenter(tile);
  s.boat.x = c.x;
  s.boat.y = c.y;
  return s;
}

describe('navigation', () => {
  it('le bateau démarre sur l’eau près du quai', () => {
    const s = newGame(w);
    expect(isLandPx(w, s.boat.x, s.boat.y)).toBe(false);
    expect(contextAction(s, w)).toBe('port');
  });
  it('le bateau avance dans la direction demandée', () => {
    const s = newGame(w);
    const y0 = s.boat.y;
    tick(s, { ...idle, steer: { x: 0, y: 1 } }, 40);
    expect(s.boat.y).toBeGreaterThan(y0 + 20);
    expect(s.stats.distance).toBeGreaterThan(20);
  });
  it('le bateau ralentit sans entrée', () => {
    const s = newGame(w);
    tick(s, { ...idle, steer: { x: 0, y: 1 } }, 40);
    const v = s.boat.speed;
    tick(s, idle, 40);
    expect(s.boat.speed).toBeLessThan(v * 0.5);
  });
  it('le bateau ne traverse jamais la terre', () => {
    const s = newGame(w);
    for (let i = 0; i < 400; i++) {
      tick(s, { ...idle, steer: { x: 0, y: -1 } });
      expect(isLandPx(w, s.boat.x, s.boat.y)).toBe(false);
    }
  });
  it('la barque est repoussée hors du grand large', () => {
    // Une case de récif dont le voisin est du grand large.
    let from: { x: number; y: number } | null = null;
    for (let y = 2; y < w.size - 2 && !from; y++) {
      for (let x = 2; x < w.size - 2 && !from; x++) {
        if (zoneAtPx(w, (x + 0.5) * TILE, (y + 0.5) * TILE) === 'recif' && !w.land[y * w.size + x]
          && zoneAtPx(w, (x + 1.5) * TILE, (y + 0.5) * TILE) === 'large' && !w.land[y * w.size + x + 1]) from = { x, y };
      }
    }
    expect(from).not.toBeNull();
    const s = at(newGame(w), from!);
    s.boat.angle = 0;
    const ev: GameEvent[] = [];
    for (let i = 0; i < 400; i++) {
      ev.push(...tick(s, { ...idle, steer: { x: 1, y: 0 } }));
      expect(['lagon', 'recif']).toContain(zoneAtPx(w, s.boat.x, s.boat.y));
    }
    expect(ev.some((e) => e.type === 'blocked')).toBe(true);
  });
  it('l’angle du bateau reste normalisé', () => {
    const s = newGame(w);
    for (let i = 0; i < 500; i++) tick(s, { ...idle, steer: { x: Math.cos(i), y: Math.sin(i) } });
    expect(Math.abs(s.boat.angle)).toBeLessThanOrEqual(Math.PI + 1e-9);
  });
});

describe('port', () => {
  it('accoster ouvre le port et arrête le temps', () => {
    const s = newGame(w);
    expect(tick(s, press).some((e) => e.type === 'enterPort')).toBe(true);
    expect(s.mode).toBe('port');
    const h = s.clock.hour;
    tick(s, idle, 100);
    expect(s.clock.hour).toBe(h);
  });
  it('vendre vide la cale et crédite les pièces', () => {
    const s = newGame(w);
    s.mode = 'port';
    s.hold = [{ fishId: 'thon', sizeCm: 100 }, { fishId: 'sardine', sizeCm: 15 }];
    const ev = portCommand(s, { type: 'sell' });
    expect(s.hold).toHaveLength(0);
    expect(s.coins).toBeGreaterThan(0);
    expect(ev[0]).toMatchObject({ type: 'sell', count: 2 });
    expect(portCommand(s, { type: 'sell' })).toEqual([]);
  });
  it('acheter débite et monte le palier, refuse sans fonds', () => {
    const s = newGame(w);
    s.mode = 'port';
    expect(portCommand(s, { type: 'buy', kind: 'canne' })).toEqual([]);
    s.coins = 1000;
    portCommand(s, { type: 'buy', kind: 'canne' });
    expect(s.upgrades.canne).toBe(1);
    expect(s.coins).toBe(820);
  });
  it('dormir passe au matin, partir reprend la navigation', () => {
    const s = newGame(w);
    s.mode = 'port';
    s.clock.hour = 21;
    portCommand(s, { type: 'sleep' });
    expect(s.clock).toEqual({ day: 2, hour: 6 });
    portCommand(s, { type: 'leave' });
    expect(s.mode).toBe('sail');
  });
  it('attendre la nuit avance l’horloge le jour même, sans effet la nuit', () => {
    const s = newGame(w);
    s.mode = 'port';
    s.clock.hour = 10;
    expect(portCommand(s, { type: 'waitNight' })).toEqual([{ type: 'nightfall' }]);
    expect(s.clock.day).toBe(1);
    expect(s.clock.hour).toBeGreaterThanOrEqual(20);
    expect(portCommand(s, { type: 'waitNight' })).toEqual([]);
  });
  it('les commandes de port sont ignorées en mer', () => {
    const s = newGame(w);
    s.hold = [{ fishId: 'thon', sizeCm: 100 }];
    expect(portCommand(s, { type: 'sell' })).toEqual([]);
    expect(s.hold).toHaveLength(1);
  });
});

describe('pêche en jeu', () => {
  function fishUntilDone(s: GameState): GameEvent[] {
    const ev: GameEvent[] = [];
    ev.push(...tick(s, press));
    for (let i = 0; i < 4000; i++) {
      const f = s.fishing;
      const input: Input =
        f.phase === 'bite' ? press : f.phase === 'reeling' ? { ...idle, held: f.tension < (f.surge > 0 ? 0.45 : 0.72) } : idle;
      ev.push(...tick(s, input));
      if (ev.some((e) => e.type === 'catch' || e.type === 'lost')) break;
    }
    return ev;
  }
  it('lancer en mer passe en mode pêche', () => {
    const s = at(newGame(w), { x: w.dock.x, y: w.dock.y + 6 });
    const ev = tick(s, press);
    expect(s.mode).toBe('fish');
    expect(ev.some((e) => e.type === 'cast')).toBe(true);
  });
  it('une prise remplit la cale et le bestiaire', () => {
    const s = at(newGame(w), { x: w.dock.x, y: w.dock.y + 6 });
    const ev = fishUntilDone(s);
    const c = ev.find((e) => e.type === 'catch');
    expect(c).toBeDefined();
    expect(s.hold).toHaveLength(1);
    expect(Object.keys(s.bestiary)).toHaveLength(1);
    expect(c).toMatchObject({ isNew: true });
  });
  it('une cale pleine relâche la prise', () => {
    const s = at(newGame(w), { x: w.dock.x, y: w.dock.y + 6 });
    s.hold = Array.from({ length: 6 }, () => ({ fishId: 'sardine', sizeCm: 14 }));
    const ev = fishUntilDone(s);
    expect(ev.some((e) => e.type === 'holdFull')).toBe(true);
    expect(s.hold).toHaveLength(6);
  });
  it('battre son record est signalé', () => {
    const s = at(newGame(w), { x: w.dock.x, y: w.dock.y + 6 });
    for (const f of ['sardine', 'gobie', 'demoiselle', 'mulet', 'luciole', 'hippocampe']) s.bestiary[f] = { count: 1, bestCm: 0.1 };
    const c = fishUntilDone(s).find((e) => e.type === 'catch');
    expect(c).toMatchObject({ isNew: false, record: true });
  });
  it('donner un coup de barre quitte la pêche', () => {
    const s = at(newGame(w), { x: w.dock.x, y: w.dock.y + 6 });
    tick(s, press);
    tick(s, { ...idle, steer: { x: 1, y: 0 } });
    expect(s.mode).toBe('sail');
  });
  it('rappuyer pendant l’attente ramène la ligne', () => {
    const s = at(newGame(w), { x: w.dock.x, y: w.dock.y + 6 });
    tick(s, press);
    tick(s, idle);
    tick(s, press);
    expect(s.mode).toBe('sail');
  });
});

describe('mystère', () => {
  it('seule la prochaine bouteille est visible', () => {
    const s = newGame(w);
    expect(nextBottle(s)).toBe(0);
    expect(bottleVisible(s, 0)).toBe(true);
    expect(bottleVisible(s, 1)).toBe(false);
  });
  it('les bouteilles nocturnes exigent la nuit et une lanterne', () => {
    const s = newGame(w);
    s.bottles = [true, true, false, false, false, false];
    expect(bottleVisible(s, 2)).toBe(false);
    s.clock.hour = 23;
    expect(bottleVisible(s, 2)).toBe(false);
    s.upgrades.lanterne = 1;
    expect(bottleVisible(s, 2)).toBe(true);
  });
  it('ramasser une bouteille l’ajoute au journal', () => {
    const s = at(newGame(w), w.bottles[0]!);
    expect(contextAction(s, w)).toBe('bottle');
    const ev = tick(s, press);
    expect(ev).toContainEqual({ type: 'bottle', index: 0 });
    expect(s.bottles[0]).toBe(true);
    expect(nextBottle(s)).toBe(1);
  });
  it('la Veilleuse exige toutes les conditions', () => {
    const s = at(newGame(w), w.legendSpot);
    s.bottles = s.bottles.map(() => true);
    s.upgrades = { coque: 2, canne: 3, cale: 0, lanterne: 2 };
    s.clock.hour = 12;
    expect(legendReady(s, w)).toBe(false);
    s.clock.hour = 23;
    expect(legendReady(s, w)).toBe(true);
    s.upgrades.lanterne = 1;
    expect(legendReady(s, w)).toBe(false);
    s.upgrades.lanterne = 2;
    s.boat.x += 10 * TILE;
    expect(legendReady(s, w)).toBe(false);
  });
  it('pêcher la Veilleuse termine l’histoire sans remplir la cale', () => {
    const s = at(newGame(w), w.legendSpot);
    s.bottles = s.bottles.map(() => true);
    s.upgrades = { coque: 2, canne: 3, cale: 0, lanterne: 2 };
    s.clock.hour = 22;
    const ev: GameEvent[] = [...tick(s, press)];
    for (let i = 0; i < 6000 && !s.ended; i++) {
      const f = s.fishing;
      const input: Input =
        f.phase === 'bite' || f.phase === 'idle' ? press : f.phase === 'reeling' ? { ...idle, held: f.tension < (f.surge > 0 ? 0.45 : 0.72) } : idle;
      ev.push(...tick(s, input));
    }
    expect(s.ended).toBe(true);
    expect(ev.some((e) => e.type === 'ending')).toBe(true);
    expect(s.hold).toHaveLength(0);
    expect(s.bestiary.opaline?.count).toBe(1);
  });
});
