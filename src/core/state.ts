import type { Clock } from './clock';
import type { FishingState } from './fishing';
import { WORLD_SEED, TILE, type World } from './world';
import type { BestiaryEntry, Catch, Upgrades } from './types';

export type Mode = 'sail' | 'fish' | 'port';

export interface Boat {
  x: number;
  y: number;
  angle: number;
  speed: number;
}

export interface Stats {
  caught: number;
  lost: number;
  distance: number;
  playSeconds: number;
  earned: number;
}

export interface GameState {
  boat: Boat;
  clock: Clock;
  coins: number;
  upgrades: Upgrades;
  hold: Catch[];
  bestiary: Record<string, BestiaryEntry>;
  bottles: boolean[];
  ended: boolean;
  stats: Stats;
  mode: Mode;
  fishing: FishingState;
  rngState: number;
  /** Anti-répétition du message « mer trop agitée ». */
  blockedCooldown: number;
  /** Premier geste guidé fait (la main fantôme ne revient plus). */
  guided: boolean;
}

export function newGame(world: World, seed = WORLD_SEED): GameState {
  return {
    boat: { x: (world.dock.x + 0.5) * TILE, y: (world.dock.y + 1.5) * TILE, angle: Math.PI / 2, speed: 0 },
    clock: { day: 1, hour: 7 },
    coins: 0,
    upgrades: { coque: 0, canne: 0, cale: 0, lanterne: 0 },
    hold: [],
    bestiary: {},
    bottles: world.bottles.map(() => false),
    ended: false,
    stats: { caught: 0, lost: 0, distance: 0, playSeconds: 0, earned: 0 },
    mode: 'sail',
    fishing: { phase: 'idle' },
    rngState: seed >>> 0,
    blockedCooldown: 0,
    guided: false,
  };
}
