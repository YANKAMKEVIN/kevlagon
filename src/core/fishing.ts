import { eligibleFish, getFish, LEGEND_ID, RARITY_WEIGHT } from './fish';
import { next, range, type Rng, weighted } from './rng';
import type { TimeOfDay, ZoneId } from './types';

export type FishingState =
  | { phase: 'idle' }
  | { phase: 'waiting'; t: number; biteAt: number }
  | { phase: 'bite'; t: number; window: number; fishId: string }
  | {
      phase: 'reeling';
      fishId: string;
      distance: number;
      tension: number;
      slack: number;
      surge: number;
      nextSurge: number;
      t: number;
    }
  | { phase: 'result'; outcome: 'caught' | 'snapped' | 'escaped' | 'missed'; fishId: string | null; sizeCm: number; t: number };

export interface FishingContext {
  zone: ZoneId;
  time: TimeOfDay;
  rodTier: number;
  /** Conditions de la Veilleuse réunies (lieu, nuit, bouteilles, lanterne). */
  legendReady: boolean;
}

export type FishingSignal = 'cast' | 'bite' | 'hook' | 'surge' | 'caught' | 'snapped' | 'escaped' | 'missed' | 'cancel' | null;

export const BITE_WINDOW = 1.1;
export const SLACK_LIMIT = 2.6;
export const RESULT_HOLD = 2.2;

export function rollFish(rng: Rng, ctx: FishingContext): string {
  if (ctx.legendReady) return LEGEND_ID;
  const pool = eligibleFish(ctx.zone, ctx.time, ctx.rodTier);
  const i = weighted(
    rng,
    pool.map((f) => RARITY_WEIGHT[f.rarity]),
  );
  const chosen = pool[i];
  if (chosen) return chosen.id;
  // Repli : un poisson du lagon est toujours disponible.
  return 'sardine';
}

export const reelSpeed = (rodTier: number): number => 0.17 + 0.035 * rodTier;
export const tensionGain = (power: number, rodTier: number): number => (0.32 + power * 0.55) / (1 + 0.22 * rodTier);

const cast = (rng: Rng, ctx: FishingContext): { state: FishingState; signal: FishingSignal } => ({
  state: { phase: 'waiting', t: 0, biteAt: range(rng, 1.8, ctx.legendReady ? 3 : 5.5) },
  signal: 'cast',
});

/**
 * Fait avancer la partie de pêche d'un pas.
 * `pressed` = appui ponctuel (lancer, ferrer) ; `held` = maintien (mouliner).
 */
export function stepFishing(
  s: FishingState,
  dt: number,
  pressed: boolean,
  held: boolean,
  rng: Rng,
  ctx: FishingContext,
): { state: FishingState; signal: FishingSignal } {
  switch (s.phase) {
    case 'idle':
      if (pressed) return cast(rng, ctx);
      return { state: s, signal: null };
    case 'waiting': {
      if (pressed) return { state: { phase: 'idle' }, signal: 'cancel' };
      const t = s.t + dt;
      if (t >= s.biteAt) {
        return { state: { phase: 'bite', t: 0, window: BITE_WINDOW + 0.1 * ctx.rodTier, fishId: rollFish(rng, ctx) }, signal: 'bite' };
      }
      return { state: { ...s, t }, signal: null };
    }
    case 'bite': {
      if (pressed) {
        return {
          state: { phase: 'reeling', fishId: s.fishId, distance: 1, tension: 0.15, slack: 0, surge: 0, nextSurge: range(rng, 1.2, 3), t: 0 },
          signal: 'hook',
        };
      }
      const t = s.t + dt;
      if (t >= s.window) return { state: { phase: 'result', outcome: 'missed', fishId: null, sizeCm: 0, t: 0 }, signal: 'missed' };
      return { state: { ...s, t }, signal: null };
    }
    case 'reeling':
      return stepReel(s, dt, held, rng, ctx);
    case 'result': {
      const t = s.t + dt;
      // Relance en un toucher : un appui après le résultat relance la ligne aussitôt.
      if (pressed && t > 0.4) return cast(rng, ctx);
      if (t >= RESULT_HOLD) return { state: { phase: 'idle' }, signal: null };
      return { state: { ...s, t }, signal: null };
    }
  }
}

function stepReel(
  s: Extract<FishingState, { phase: 'reeling' }>,
  dt: number,
  held: boolean,
  rng: Rng,
  ctx: FishingContext,
): { state: FishingState; signal: FishingSignal } {
  const fish = getFish(s.fishId);
  let { distance, tension, slack, surge, nextSurge } = s;
  let signal: FishingSignal = null;
  nextSurge -= dt;
  if (nextSurge <= 0 && surge <= 0) {
    surge = 0.5 + fish.power * 0.7;
    nextSurge = range(rng, 1.6, 4) - fish.power;
    signal = 'surge';
  }
  const surgeMul = surge > 0 ? 2.4 : 1;
  surge = Math.max(0, surge - dt);
  if (held) {
    tension += tensionGain(fish.power, ctx.rodTier) * surgeMul * dt;
    distance -= reelSpeed(ctx.rodTier) * (surge > 0 ? 0.35 : 1) * dt;
    slack = 0;
  } else {
    tension -= (0.55 + 0.1 * ctx.rodTier) * dt;
    distance += fish.power * 0.07 * surgeMul * dt;
    if (tension <= 0.05) slack += dt;
  }
  tension = Math.max(0, tension);
  distance = Math.min(1.2, distance);
  if (tension >= 1) return { state: { phase: 'result', outcome: 'snapped', fishId: s.fishId, sizeCm: 0, t: 0 }, signal: 'snapped' };
  if (slack >= SLACK_LIMIT) return { state: { phase: 'result', outcome: 'escaped', fishId: s.fishId, sizeCm: 0, t: 0 }, signal: 'escaped' };
  if (distance <= 0) {
    const [lo, hi] = fish.sizeCm;
    const sizeCm = Math.round((lo + (hi - lo) * Math.pow(next(rng), 1.6)) * 10) / 10;
    return { state: { phase: 'result', outcome: 'caught', fishId: s.fishId, sizeCm, t: 0 }, signal: 'caught' };
  }
  return { state: { ...s, distance, tension, slack, surge, nextSurge, t: s.t + dt }, signal };
}
