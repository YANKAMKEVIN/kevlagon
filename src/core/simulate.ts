import { Bot } from './bot';
import { portCommand, step } from './game';
import { createRng } from './rng';
import { newGame, type GameState } from './state';
import type { GameEvent } from './types';
import type { World } from './world';

export interface SimResult {
  state: GameState;
  events: GameEvent[];
  steps: number;
}

/** Joue une partie complète avec le pilote automatique, sans rendu. */
export function simulate(world: World, maxGameSeconds: number, dt = 1 / 20, start?: GameState): SimResult {
  const s = start ?? newGame(world);
  const rng = createRng(s.rngState);
  const bot = new Bot(world);
  const events: GameEvent[] = [];
  let steps = 0;
  while (!s.ended && s.stats.playSeconds < maxGameSeconds) {
    const d = bot.decide(s);
    for (const c of d.commands) events.push(...portCommand(s, c));
    events.push(...step(s, world, d.input, dt, rng));
    steps++;
  }
  return { state: s, events, steps };
}
