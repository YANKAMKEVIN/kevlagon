import type { Vec2 } from './types';
import { depthAtTile, inBounds, isLandTile, type World, ZONE_HULL, zoneOfDepth } from './world';

export function passable(w: World, tx: number, ty: number, hull: number): boolean {
  return inBounds(tx, ty) && !isLandTile(w, tx, ty) && ZONE_HULL[zoneOfDepth(depthAtTile(w, tx, ty))] <= hull;
}

/** A* sur la grille (8 voisins, sans couper les coins). Renvoie les cases de `from` (exclu) à `to`. */
export function findPath(w: World, from: Vec2, to: Vec2, hull: number): Vec2[] | null {
  const n = w.size;
  if (!passable(w, to.x, to.y, hull)) return null;
  const start = from.y * n + from.x;
  const goal = to.y * n + to.x;
  const g = new Float32Array(n * n).fill(Infinity);
  const came = new Int32Array(n * n).fill(-1);
  const closed = new Uint8Array(n * n);
  const heap: [number, number][] = [];
  const h = (i: number): number => {
    const x = i % n;
    const y = (i - x) / n;
    const dx = Math.abs(x - to.x);
    const dy = Math.abs(y - to.y);
    return Math.max(dx, dy) + 0.41 * Math.min(dx, dy);
  };
  const push = (f: number, i: number): void => {
    heap.push([f, i]);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if ((heap[p] as [number, number])[0] <= f) break;
      [heap[p], heap[c]] = [heap[c] as [number, number], heap[p] as [number, number]];
      c = p;
    }
  };
  const pop = (): number => {
    const top = heap[0] as [number, number];
    const last = heap.pop() as [number, number];
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = c * 2 + 1;
        const r = l + 1;
        let m = c;
        if (l < heap.length && (heap[l] as [number, number])[0] < (heap[m] as [number, number])[0]) m = l;
        if (r < heap.length && (heap[r] as [number, number])[0] < (heap[m] as [number, number])[0]) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c] as [number, number], heap[m] as [number, number]];
        c = m;
      }
    }
    return top[1];
  };
  g[start] = 0;
  push(h(start), start);
  while (heap.length) {
    const cur = pop();
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % n;
    const cy = (cur - cx) / n;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (!passable(w, nx, ny, hull)) continue;
        if (dx && dy && (!passable(w, cx + dx, cy, hull) || !passable(w, cx, cy + dy, hull))) continue;
        const j = ny * n + nx;
        const cost = (g[cur] as number) + (dx && dy ? 1.414 : 1);
        if (cost < (g[j] as number)) {
          g[j] = cost;
          came[j] = cur;
          push(cost + h(j), j);
        }
      }
    }
  }
  if (came[goal] === -1 && goal !== start) return null;
  const out: Vec2[] = [];
  for (let c = goal; c !== start && c !== -1; c = came[c] as number) out.push({ x: c % n, y: Math.floor(c / n) });
  return out.reverse();
}

/** Case d'eau praticable la plus proche d'une position (recherche en anneaux). */
export function nearestPassable(w: World, t: Vec2, hull: number, maxR = 12): Vec2 | null {
  for (let r = 0; r <= maxR; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (passable(w, t.x + dx, t.y + dy, hull)) return { x: t.x + dx, y: t.y + dy };
      }
    }
  }
  return null;
}
