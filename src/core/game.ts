import { advance, isNight, sleep, timeOfDay, waitForNight } from './clock';
import { boatSpeed, canBuy, holdCapacity, nextUpgradePrice } from './economy';
import { getFish, sellValue } from './fish';
import { type FishingContext, stepFishing } from './fishing';
import type { Rng } from './rng';
import type { GameState } from './state';
import { LETTERS } from './story';
import type { GameEvent, Input, UpgradeKind, Vec2 } from './types';
import { isLandPx, TILE, tileCenter, type World, ZONE_HULL, zoneAtPx } from './world';

export const PORT_RADIUS = 3 * TILE;
export const BOTTLE_RADIUS = 1.6 * TILE;
export const LEGEND_RADIUS = 4.5 * TILE;

export type ContextAction = 'port' | 'bottle' | 'fish' | 'none';

const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Index de la prochaine bouteille de l'histoire, ou -1 si toutes sont trouvées. */
export const nextBottle = (s: GameState): number => s.bottles.findIndex((b) => !b);

export function bottleVisible(s: GameState, index: number): boolean {
  if (index !== nextBottle(s) || index < 0) return false;
  const letter = LETTERS[index];
  if (!letter) return false;
  return !letter.night || (isNight(s.clock.hour) && s.upgrades.lanterne >= 1);
}

export function legendReady(s: GameState, w: World): boolean {
  return (
    !s.ended &&
    nextBottle(s) === -1 &&
    isNight(s.clock.hour) &&
    s.upgrades.lanterne >= 2 &&
    s.upgrades.canne >= 3 &&
    dist(s.boat, tileCenter(w.legendSpot)) <= LEGEND_RADIUS
  );
}

export function contextAction(s: GameState, w: World): ContextAction {
  if (s.mode === 'port') return 'none';
  if (dist(s.boat, tileCenter(w.dock)) <= PORT_RADIUS) return 'port';
  const b = nextBottle(s);
  const pos = w.bottles[b];
  if (b >= 0 && pos && bottleVisible(s, b) && dist(s.boat, tileCenter(pos)) <= BOTTLE_RADIUS) return 'bottle';
  return 'fish';
}

function fishingContext(s: GameState, w: World): FishingContext {
  return {
    zone: zoneAtPx(w, s.boat.x, s.boat.y),
    time: timeOfDay(s.clock.hour),
    rodTier: s.upgrades.canne,
    legendReady: legendReady(s, w),
  };
}

function sailBoat(s: GameState, w: World, input: Input, dt: number, events: GameEvent[]): void {
  const b = s.boat;
  const mag = Math.min(1, Math.hypot(input.steer.x, input.steer.y));
  const max = boatSpeed(s.upgrades.coque);
  if (mag > 0.08) {
    const target = Math.atan2(input.steer.y, input.steer.x);
    let diff = target - b.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    b.angle += Math.max(-1, Math.min(1, diff)) * Math.min(1, dt * 5);
    b.angle = Math.atan2(Math.sin(b.angle), Math.cos(b.angle));
    const align = Math.max(0.2, Math.cos(diff));
    b.speed += (max * mag * align - b.speed) * Math.min(1, dt * 1.8);
  } else {
    b.speed *= Math.max(0, 1 - dt * 1.4);
  }
  const nx = b.x + Math.cos(b.angle) * b.speed * dt;
  const ny = b.y + Math.sin(b.angle) * b.speed * dt;
  const forbidden = (x: number, y: number): boolean => ZONE_HULL[zoneAtPx(w, x, y)] > s.upgrades.coque;
  const bounce = (x: number, y: number): void => {
    b.speed = -Math.abs(b.speed) * 0.3;
    if (s.blockedCooldown <= 0) {
      events.push({ type: 'blocked', zone: zoneAtPx(w, x, y) });
      s.blockedCooldown = 3;
    }
  };
  if (forbidden(nx, ny)) {
    bounce(nx, ny);
    return;
  }
  const moved = Math.hypot(nx - b.x, ny - b.y);
  if (!isLandPx(w, nx, ny)) {
    b.x = nx;
    b.y = ny;
  } else if (!isLandPx(w, nx, b.y)) {
    // Glissade le long de la côte : la case d'arrivée doit elle aussi être permise à la coque.
    if (forbidden(nx, b.y)) return bounce(nx, b.y);
    b.x = nx;
    b.speed *= 0.7;
  } else if (!isLandPx(w, b.x, ny)) {
    if (forbidden(b.x, ny)) return bounce(b.x, ny);
    b.y = ny;
    b.speed *= 0.7;
  } else {
    b.speed *= -0.25;
    return;
  }
  s.stats.distance += moved;
}

function recordCatch(s: GameState, fishId: string, sizeCm: number, events: GameEvent[]): void {
  const prev = s.bestiary[fishId];
  const isNew = !prev;
  const record = !!prev && sizeCm > prev.bestCm;
  s.bestiary[fishId] = { count: (prev?.count ?? 0) + 1, bestCm: Math.max(prev?.bestCm ?? 0, sizeCm) };
  s.stats.caught += 1;
  events.push({ type: 'catch', fishId, sizeCm, isNew, record });
  if (getFish(fishId).legendary) {
    s.ended = true;
    events.push({ type: 'ending' });
    return;
  }
  if (s.hold.length >= holdCapacity(s.upgrades.cale)) {
    events.push({ type: 'holdFull' });
    return;
  }
  s.hold.push({ fishId, sizeCm });
}

function updateFishing(s: GameState, w: World, input: Input, dt: number, rng: Rng, events: GameEvent[]): void {
  const phase = s.fishing.phase;
  const steering = Math.hypot(input.steer.x, input.steer.y) > 0.5;
  if (steering && (phase === 'idle' || phase === 'waiting' || phase === 'result')) {
    s.fishing = { phase: 'idle' };
    s.mode = 'sail';
    return;
  }
  s.boat.speed *= Math.max(0, 1 - dt * 3);
  const { state, signal } = stepFishing(s.fishing, dt, input.pressed, input.held, rng, fishingContext(s, w));
  s.fishing = state;
  switch (signal) {
    case 'cast':
      events.push({ type: 'cast' });
      break;
    case 'bite':
      if (state.phase === 'bite') events.push({ type: 'bite', fishId: state.fishId });
      break;
    case 'hook':
      events.push({ type: 'hook' });
      break;
    case 'surge':
      events.push({ type: 'surge' });
      break;
    case 'caught':
      if (state.phase === 'result' && state.fishId) recordCatch(s, state.fishId, state.sizeCm, events);
      break;
    case 'snapped':
    case 'escaped':
    case 'missed':
      s.stats.lost += 1;
      events.push({ type: 'lost', reason: signal });
      break;
    case 'cancel':
      s.mode = 'sail';
      break;
    default:
      break;
  }
}

/** Un pas de simulation. Renvoie les événements pour le son et l'interface. */
export function step(s: GameState, w: World, input: Input, dt: number, rng: Rng): GameEvent[] {
  const events: GameEvent[] = [];
  s.stats.playSeconds += dt;
  s.blockedCooldown = Math.max(0, s.blockedCooldown - dt);
  if (s.mode !== 'port') {
    const t = advance(s.clock, dt);
    if (t) events.push({ type: t });
  }
  if (s.mode === 'sail') {
    if (input.pressed) {
      const act = contextAction(s, w);
      if (act === 'port') {
        s.mode = 'port';
        s.boat.speed = 0;
        events.push({ type: 'enterPort' });
      } else if (act === 'bottle') {
        const i = nextBottle(s);
        s.bottles[i] = true;
        events.push({ type: 'bottle', index: i });
      } else if (act === 'fish') {
        s.mode = 'fish';
        s.guided = true;
        s.fishing = { phase: 'idle' };
        updateFishing(s, w, input, dt, rng, events);
      }
    } else {
      sailBoat(s, w, input, dt, events);
    }
  } else if (s.mode === 'fish') {
    updateFishing(s, w, input, dt, rng, events);
  }
  s.rngState = rng.state;
  return events;
}

export type PortCommand = { type: 'sell' } | { type: 'buy'; kind: UpgradeKind } | { type: 'sleep' } | { type: 'waitNight' } | { type: 'leave' };

export function portCommand(s: GameState, cmd: PortCommand): GameEvent[] {
  if (s.mode !== 'port') return [];
  switch (cmd.type) {
    case 'sell': {
      const coins = s.hold.reduce((sum, c) => sum + sellValue(c.fishId, c.sizeCm), 0);
      const count = s.hold.length;
      s.coins += coins;
      s.stats.earned += coins;
      s.hold = [];
      return count ? [{ type: 'sell', coins, count }] : [];
    }
    case 'buy': {
      if (!canBuy(s.upgrades, s.coins, cmd.kind)) return [];
      s.coins -= nextUpgradePrice(s.upgrades, cmd.kind) ?? 0;
      s.upgrades[cmd.kind] += 1;
      return [{ type: 'buy', kind: cmd.kind, tier: s.upgrades[cmd.kind] }];
    }
    case 'sleep':
      sleep(s.clock);
      return [{ type: 'sleep' }, { type: 'dawn' }];
    case 'waitNight': {
      if (isNight(s.clock.hour)) return [];
      waitForNight(s.clock);
      return [{ type: 'nightfall' }];
    }
    case 'leave':
      s.mode = 'sail';
      return [];
  }
}
