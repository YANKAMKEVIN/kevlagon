import type { FishingState } from '../core/fishing';
import type { Boat } from '../core/state';
import type { Vec2 } from '../core/types';
import { isLandPx, type World } from '../core/world';

export const CAST_DISTANCE = 70;
const SIDES = [Math.PI / 2, -Math.PI / 2, 0] as const;

/** Angle de lancer : tribord s'il y a de l'eau, sinon bâbord, sinon devant. */
export function castAngle(world: World, boat: Boat): number {
  for (const a of SIDES) {
    const ang = boat.angle + a;
    if (!isLandPx(world, boat.x + Math.cos(ang) * CAST_DISTANCE, boat.y + Math.sin(ang) * CAST_DISTANCE)) return ang;
  }
  return boat.angle + Math.PI / 2;
}

/**
 * Position du bouchon, qui revient vers le bateau pendant le moulinet.
 * Écrit dans `out` (aucune allocation) et le renvoie.
 */
export function bobberPosition(world: World, boat: Boat, f: FishingState, t: number, out: Vec2): Vec2 {
  const reeling = f.phase === 'reeling';
  const d = reeling ? 18 + (CAST_DISTANCE - 18) * Math.min(1, Math.max(0, f.distance)) : CAST_DISTANCE;
  const jitter = reeling ? Math.sin(t * 30) * f.tension * 3 : 0;
  const side = castAngle(world, boat);
  out.x = boat.x + Math.cos(side) * d + Math.cos(boat.angle) * jitter;
  out.y = boat.y + Math.sin(side) * d + Math.sin(boat.angle) * jitter;
  return out;
}
