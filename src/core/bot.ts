import { timeOfDay } from './clock';
import { holdCapacity, nextUpgradePrice } from './economy';
import { eligibleFish, sellValue } from './fish';
import { bottleVisible, contextAction, nextBottle, type PortCommand } from './game';
import { findPath, nearestPassable, passable } from './path';
import type { GameState } from './state';
import type { Input, UpgradeKind, Vec2, ZoneId } from './types';
import { depthAtTile, TILE, tileCenter, type World, ZONE_HULL, ZONES, zoneOfDepth } from './world';

/** Ordre d'achat des améliorations suivi par le pilote automatique. */
export const BOT_UPGRADE_PLAN: readonly UpgradeKind[] = [
  'canne', 'cale', 'lanterne', 'coque', 'canne', 'cale', 'lanterne', 'coque', 'canne',
];

type Goal = { kind: 'port' } | { kind: 'bottle'; index: number } | { kind: 'fish'; tile: Vec2; legend: boolean };

export interface BotDecision {
  input: Input;
  commands: PortCommand[];
}

/** Prochaine amélioration du plan (en tenant compte de ce qui est déjà acheté). */
export function nextPlannedUpgrade(s: GameState): UpgradeKind | null {
  const owned: Record<UpgradeKind, number> = { coque: 0, canne: 0, cale: 0, lanterne: 0 };
  for (const k of BOT_UPGRADE_PLAN) {
    owned[k] += 1;
    if (s.upgrades[k] < owned[k]) return k;
  }
  return null;
}

/** Pilote automatique : joue la partie complète avec les mêmes entrées qu'un humain. */
export class Bot {
  private path: Vec2[] = [];
  private pathKey = '';
  private stuck = 0;
  private last: Vec2 = { x: 0, y: 0 };
  private spots = new Map<string, Vec2>();

  constructor(private readonly world: World) {}

  decide(s: GameState): BotDecision {
    const none: Input = { steer: { x: 0, y: 0 }, held: false, pressed: false };
    if (s.ended) return { input: none, commands: [] };
    if (s.mode === 'port') return { input: none, commands: this.portPlan(s) };
    const goal = this.goal(s);
    if (s.mode === 'fish') return { input: this.fishInput(s, goal), commands: [] };
    return { input: this.sail(s, goal), commands: [] };
  }

  private portPlan(s: GameState): PortCommand[] {
    const cmds: PortCommand[] = [{ type: 'sell' }];
    let coins = s.coins + s.hold.reduce((a, c) => a + sellValue(c.fishId, c.sizeCm), 0);
    const sim = { ...s, upgrades: { ...s.upgrades } };
    for (;;) {
      const k = nextPlannedUpgrade(sim);
      if (!k) break;
      const price = nextUpgradePrice(sim.upgrades, k);
      if (price === null || price > coins) break;
      coins -= price;
      sim.upgrades[k] += 1;
      cmds.push({ type: 'buy', kind: k });
    }
    cmds.push({ type: 'leave' });
    return cmds;
  }

  private goal(s: GameState): Goal {
    const holdValue = s.hold.reduce((a, c) => a + sellValue(c.fishId, c.sizeCm), 0);
    const planned = nextPlannedUpgrade(s);
    const price = planned ? nextUpgradePrice(s.upgrades, planned) : null;
    if (s.hold.length >= holdCapacity(s.upgrades.cale)) return { kind: 'port' };
    if (price !== null && s.hold.length > 0 && s.coins + holdValue >= price) return { kind: 'port' };
    const b = nextBottle(s);
    const pos = this.world.bottles[b];
    if (b >= 0 && pos && bottleVisible(s, b) && passable(this.world, pos.x, pos.y, s.upgrades.coque)) return { kind: 'bottle', index: b };
    if (b === -1 && planned === null) {
      const tile = nearestPassable(this.world, this.world.legendSpot, s.upgrades.coque) ?? this.world.legendSpot;
      return { kind: 'fish', tile, legend: true };
    }
    return { kind: 'fish', tile: this.fishingSpot(s), legend: false };
  }

  /** Zone la plus profonde accessible où des poissons mordent à cette heure. */
  private fishingSpot(s: GameState): Vec2 {
    let best: ZoneId = 'lagon';
    for (const z of ZONES) {
      if (ZONE_HULL[z] <= s.upgrades.coque && eligibleFish(z, timeOfDay(s.clock.hour), s.upgrades.canne).length >= 2) best = z;
    }
    const cached = this.spots.get(best);
    if (cached) return cached;
    const w = this.world;
    const dock = w.dock;
    let found: Vec2 = dock;
    let bestD = Infinity;
    for (let y = 2; y < w.size - 2; y++) {
      for (let x = 2; x < w.size - 2; x++) {
        if (zoneOfDepth(depthAtTile(w, x, y)) !== best || !passable(w, x, y, ZONE_HULL[best])) continue;
        // Une case au cœur de la zone, pas sur sa frontière.
        if (zoneOfDepth(depthAtTile(w, x + 2, y)) !== best || zoneOfDepth(depthAtTile(w, x, y + 2)) !== best) continue;
        const d = Math.hypot(x - dock.x, y - dock.y);
        if (d > 6 && d < bestD) {
          bestD = d;
          found = { x, y };
        }
      }
    }
    this.spots.set(best, found);
    return found;
  }

  private targetTile(goal: Goal): Vec2 {
    if (goal.kind === 'port') return this.world.dock;
    if (goal.kind === 'bottle') return this.world.bottles[goal.index] ?? this.world.dock;
    return goal.tile;
  }

  private arrived(s: GameState, goal: Goal): boolean {
    const t = tileCenter(this.targetTile(goal));
    const d = Math.hypot(s.boat.x - t.x, s.boat.y - t.y);
    const act = contextAction(s, this.world);
    if (goal.kind === 'port') return act === 'port';
    if (goal.kind === 'bottle') return act === 'bottle';
    return d < TILE * (goal.legend ? 2 : 1.5) && act === 'fish';
  }

  private sail(s: GameState, goal: Goal): Input {
    if (this.arrived(s, goal)) {
      this.path = [];
      return { steer: { x: 0, y: 0 }, held: false, pressed: Math.abs(s.boat.speed) < 25 };
    }
    const here = { x: Math.floor(s.boat.x / TILE), y: Math.floor(s.boat.y / TILE) };
    const target = this.targetTile(goal);
    const key = `${goal.kind}:${target.x},${target.y}:${s.upgrades.coque}`;
    const moved = Math.hypot(s.boat.x - this.last.x, s.boat.y - this.last.y);
    this.stuck = moved < 0.5 ? this.stuck + 1 : 0;
    this.last = { x: s.boat.x, y: s.boat.y };
    if (key !== this.pathKey || this.path.length === 0 || this.stuck > 40) {
      const dest = passable(this.world, target.x, target.y, s.upgrades.coque)
        ? target
        : (nearestPassable(this.world, target, s.upgrades.coque) ?? target);
      this.path = findPath(this.world, here, dest, s.upgrades.coque) ?? [];
      this.pathKey = key;
      this.stuck = 0;
    }
    while (this.path.length > 1) {
      const c = tileCenter(this.path[0] as Vec2);
      if (Math.hypot(c.x - s.boat.x, c.y - s.boat.y) > TILE * 0.8) break;
      this.path.shift();
    }
    const wp = this.path[0] ? tileCenter(this.path[0]) : tileCenter(target);
    const dx = wp.x - s.boat.x;
    const dy = wp.y - s.boat.y;
    const len = Math.hypot(dx, dy) || 1;
    const slow = this.path.length <= 2 ? Math.min(1, len / (TILE * 2)) : 1;
    return { steer: { x: (dx / len) * Math.max(0.35, slow), y: (dy / len) * Math.max(0.35, slow) }, held: false, pressed: false };
  }

  private fishInput(s: GameState, goal: Goal): Input {
    const f = s.fishing;
    const none: Input = { steer: { x: 0, y: 0 }, held: false, pressed: false };
    const stay = goal.kind === 'fish' && this.arrived({ ...s, mode: 'sail' }, goal);
    switch (f.phase) {
      case 'idle':
        if (!stay) return this.leave(s, goal);
        return { ...none, pressed: true };
      case 'waiting':
        return none;
      case 'bite':
        return { ...none, pressed: true };
      case 'reeling':
        return { ...none, held: f.tension < (f.surge > 0 ? 0.45 : 0.72) };
      case 'result':
        return none;
    }
  }

  private leave(s: GameState, goal: Goal): Input {
    const t = tileCenter(this.targetTile(goal));
    const dx = t.x - s.boat.x;
    const dy = t.y - s.boat.y;
    const len = Math.hypot(dx, dy) || 1;
    return { steer: { x: dx / len, y: dy / len }, held: false, pressed: false };
  }
}
