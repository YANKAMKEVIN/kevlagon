import { fbm } from './noise';
import { createRng, hashString, int } from './rng';
import type { Vec2, ZoneId } from './types';

export const WORLD_TILES = 160;
export const TILE = 32;
export const WORLD_PX = WORLD_TILES * TILE;
export const WORLD_SEED = hashString('KEVLAGON-ARCHIPEL');

export const ZONES: readonly ZoneId[] = ['lagon', 'recif', 'large', 'abysse'];

export const ZONE_LABEL: Record<ZoneId, string> = {
  lagon: 'Lagon turquoise',
  recif: 'Récif corallien',
  large: 'Grand large',
  abysse: 'Fosse des abysses',
};

/** Niveau de coque requis pour naviguer dans chaque zone. */
export const ZONE_HULL: Record<ZoneId, number> = { lagon: 0, recif: 0, large: 1, abysse: 2 };

export interface World {
  readonly size: number;
  /** Profondeur 0 (bord) à 1 (abysse) par case. */
  readonly depth: Float32Array;
  /** 1 = terre, 0 = eau. */
  readonly land: Uint8Array;
  readonly port: Vec2;
  readonly dock: Vec2;
  readonly lighthouse: Vec2;
  readonly bottles: readonly Vec2[];
  readonly legendSpot: Vec2;
  readonly palms: readonly Vec2[];
}

const idx = (x: number, y: number): number => y * WORLD_TILES + x;
export const inBounds = (tx: number, ty: number): boolean => tx >= 0 && ty >= 0 && tx < WORLD_TILES && ty < WORLD_TILES;

export function zoneOfDepth(d: number): ZoneId {
  if (d < 0.3) return 'lagon';
  if (d < 0.5) return 'recif';
  if (d < 0.72) return 'large';
  return 'abysse';
}

function rawDepth(tx: number, ty: number, cx: number, cy: number): number {
  const dx = tx - cx;
  const dy = ty - cy;
  const dist = Math.sqrt(dx * dx + dy * dy) / (WORLD_TILES * 0.5);
  const n = fbm(tx / 22, ty / 22, WORLD_SEED + 7, 4);
  // L'est est plus profond : la fosse se trouve au nord-est.
  const trench = Math.max(0, 1 - Math.hypot(tx - WORLD_TILES * 0.84, ty - WORLD_TILES * 0.16) / 28) * 0.45;
  return Math.min(1, Math.max(0, 0.0 + dist * 0.7 + (n - 0.5) * 0.5 + trench));
}

function isIsland(tx: number, ty: number, depth: number): boolean {
  const n = fbm(tx / 7, ty / 7, WORLD_SEED + 101, 4);
  const limit = 0.6 + depth * 0.12;
  return n > limit;
}

export function generateWorld(): World {
  const size = WORLD_TILES;
  const depth = new Float32Array(size * size);
  const land = new Uint8Array(size * size);
  const c = size / 2;
  for (let ty = 0; ty < size; ty++) {
    for (let tx = 0; tx < size; tx++) {
      const d = rawDepth(tx, ty, c, c);
      depth[idx(tx, ty)] = d;
      const border = tx < 2 || ty < 2 || tx >= size - 2 || ty >= size - 2;
      land[idx(tx, ty)] = !border && isIsland(tx, ty, d) ? 1 : 0;
    }
  }
  // Île du port : un disque de terre au centre, entouré d'un chenal libre.
  for (let ty = c - 9; ty <= c + 9; ty++) {
    for (let tx = c - 9; tx <= c + 9; tx++) {
      const r = Math.hypot(tx - c, ty - c);
      if (r <= 3.6) land[idx(tx, ty)] = 1;
      else land[idx(tx, ty)] = 0;
      if (r <= 9) depth[idx(tx, ty)] = Math.min(depth[idx(tx, ty)] ?? 0, 0.06 + r * 0.02);
    }
  }
  const port = { x: c, y: c };
  const dock = { x: c, y: c + 5 };
  // Île du phare à l'ouest, au large.
  const lh = { x: Math.round(size * 0.16), y: Math.round(size * 0.72) };
  for (let ty = lh.y - 7; ty <= lh.y + 7; ty++) {
    for (let tx = lh.x - 7; tx <= lh.x + 7; tx++) {
      const r = Math.hypot(tx - lh.x, ty - lh.y);
      land[idx(tx, ty)] = r <= 2.6 ? 1 : 0;
    }
  }
  const legendSpot = { x: Math.round(size * 0.84), y: Math.round(size * 0.16) };
  for (let ty = legendSpot.y - 6; ty <= legendSpot.y + 6; ty++) {
    for (let tx = legendSpot.x - 6; tx <= legendSpot.x + 6; tx++) land[idx(tx, ty)] = 0;
  }
  const partial = { size, depth, land, port, dock, lighthouse: lh, legendSpot };
  const reach = reachableWater(partial, dock);
  // Toute eau isolée devient terre : chaque case d'eau est accessible depuis le quai.
  for (let i = 0; i < land.length; i++) if (land[i] === 0 && reach[i] === 0) land[i] = 1;
  const bottles = placeBottles(partial);
  const palms = placePalms(partial);
  return { ...partial, bottles, palms };
}

type PartialWorld = Pick<World, 'size' | 'depth' | 'land' | 'port' | 'dock' | 'lighthouse' | 'legendSpot'>;

function reachableWater(w: PartialWorld, from: Vec2): Uint8Array {
  const seen = new Uint8Array(w.size * w.size);
  const stack: number[] = [idx(from.x, from.y)];
  seen[idx(from.x, from.y)] = 1;
  while (stack.length) {
    const i = stack.pop() as number;
    const x = i % w.size;
    const y = (i - x) / w.size;
    const nb = [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ] as const;
    for (const [nx, ny] of nb) {
      if (!inBounds(nx, ny)) continue;
      const j = idx(nx, ny);
      if (seen[j] || w.land[j]) continue;
      seen[j] = 1;
      stack.push(j);
    }
  }
  return seen;
}

/** Lieux des six bouteilles : demandes de zone fixes pour une progression lisible. */
export const BOTTLE_ZONES: readonly ZoneId[] = ['lagon', 'recif', 'recif', 'large', 'large', 'abysse'];

function placeBottles(w: PartialWorld): Vec2[] {
  const rng = createRng(WORLD_SEED ^ 0xb077);
  const out: Vec2[] = [];
  // La sixième bouteille échoue près du phare : ancrage narratif.
  const anchors: (Vec2 | null)[] = [null, null, null, null, { x: w.lighthouse.x + 4, y: w.lighthouse.y - 3 }, null];
  BOTTLE_ZONES.forEach((zone, i) => {
    const anchor = anchors[i];
    if (anchor && !w.land[idx(anchor.x, anchor.y)]) {
      out.push(anchor);
      return;
    }
    for (let tries = 0; tries < 20000; tries++) {
      const x = int(rng, 4, w.size - 5);
      const y = int(rng, 4, w.size - 5);
      if (w.land[idx(x, y)]) continue;
      if (zoneOfDepth(w.depth[idx(x, y)] ?? 0) !== zone) continue;
      if (Math.hypot(x - w.port.x, y - w.port.y) < 12) continue;
      if (out.some((b) => Math.hypot(b.x - x, b.y - y) < 18)) continue;
      out.push({ x, y });
      return;
    }
    throw new Error(`Impossible de placer la bouteille ${i}`);
  });
  return out;
}

function placePalms(w: PartialWorld): Vec2[] {
  const out: Vec2[] = [];
  for (let y = 1; y < w.size - 1; y++) {
    for (let x = 1; x < w.size - 1; x++) {
      if (!w.land[idx(x, y)]) continue;
      const inner = w.land[idx(x + 1, y)] && w.land[idx(x - 1, y)] && w.land[idx(x, y + 1)] && w.land[idx(x, y - 1)];
      if (inner && (x * 7 + y * 13) % 5 === 0) out.push({ x, y });
    }
  }
  return out;
}

export function isLandTile(w: World, tx: number, ty: number): boolean {
  if (!inBounds(tx, ty)) return true;
  return w.land[idx(tx, ty)] === 1;
}

export function depthAtTile(w: World, tx: number, ty: number): number {
  if (!inBounds(tx, ty)) return 1;
  return w.depth[idx(tx, ty)] ?? 1;
}

export function zoneAtPx(w: World, px: number, py: number): ZoneId {
  return zoneOfDepth(depthAtTile(w, Math.floor(px / TILE), Math.floor(py / TILE)));
}

export function isLandPx(w: World, px: number, py: number): boolean {
  return isLandTile(w, Math.floor(px / TILE), Math.floor(py / TILE));
}

export const tileCenter = (t: Vec2): Vec2 => ({ x: (t.x + 0.5) * TILE, y: (t.y + 0.5) * TILE });
