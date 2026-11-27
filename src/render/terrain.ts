import { fbm } from '../core/noise';
import { type World, WORLD_SEED } from '../core/world';
import { mix, PALETTE, waterColor } from './palette';

/** Pixels de texture par case : compromis netteté / mémoire mobile. */
export const TEX_PER_TILE = 8;

export interface Terrain {
  /** Couche d'eau (opaque). */
  water: HTMLCanvasElement;
  /** Couche des îles (transparente sur l'eau), dessinée par-dessus l'écume. */
  land: HTMLCanvasElement;
  /** Deux bandes d'écume (canaux R et G) animées en alternance. */
  foamA: HTMLCanvasElement;
  foamB: HTMLCanvasElement;
}

/** Adoucit la grille binaire terre/eau pour des côtes arrondies. */
function blurField(src: Uint8Array, size: number, passes: number): Float32Array {
  let a = Float32Array.from(src);
  for (let p = 0; p < passes; p++) {
    const b = new Float32Array(a.length);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let sum = 0;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            const yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue;
            sum += a[yy * size + xx] ?? 0;
            n++;
          }
        }
        b[y * size + x] = sum / n;
      }
    }
    a = b;
  }
  return a;
}

function sample(arr: Float32Array | Uint8Array, size: number, fx: number, fy: number): number {
  const x = Math.min(size - 1.001, Math.max(0, fx - 0.5));
  const y = Math.min(size - 1.001, Math.max(0, fy - 0.5));
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = x - x0;
  const ty = y - y0;
  const i = y0 * size + x0;
  const a = arr[i] ?? 0;
  const b = arr[i + 1] ?? 0;
  const c = arr[i + size] ?? 0;
  const d = arr[i + size + 1] ?? 0;
  return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
}

/** Pré-rend tout l'archipel une seule fois : aucun coût de terrain par image. */
export function buildTerrain(w: World): Terrain {
  const n = w.size * TEX_PER_TILE;
  const water = document.createElement('canvas');
  const landC = document.createElement('canvas');
  water.width = water.height = landC.width = landC.height = n;
  const ctx = water.getContext('2d');
  const lctx = landC.getContext('2d');
  if (!ctx || !lctx) throw new Error('Canvas 2D indisponible');
  const img = ctx.createImageData(n, n);
  const limg = lctx.createImageData(n, n);
  const px = img.data;
  const lp = limg.data;
  const inv = 1 / TEX_PER_TILE;
  const soft = blurField(w.land, w.size, 2);
  const fn = Math.round(n / 2);
  const fa = makeCanvas(fn);
  const fb = makeCanvas(fn);
  const faCtx = fa.getContext('2d');
  const fbCtx = fb.getContext('2d');
  if (!faCtx || !fbCtx) throw new Error('Canvas 2D indisponible');
  const fai = faCtx.createImageData(fn, fn);
  const fbi = fbCtx.createImageData(fn, fn);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const fx = x * inv;
      const fy = y * inv;
      const wob = (fbm(fx * 0.9, fy * 0.9, WORLD_SEED + 3, 3) - 0.5) * 0.3;
      const landV = sample(soft, w.size, fx, fy) * 1.25 - 0.08 + wob;
      const depth = sample(w.depth, w.size, fx, fy);
      const grain = fbm(fx * 3, fy * 3, WORLD_SEED + 11, 2);
      let r: number;
      let g: number;
      let b: number;
      const o = (y * n + x) * 4;
      if (landV > 0.47) {
        if (landV < 0.6) {
          [r, g, b] = mix(PALETTE.sandWet, PALETTE.sand, (landV - 0.47) / 0.13);
        } else if (landV < 0.66) {
          [r, g, b] = mix(PALETTE.sand, PALETTE.grass, (landV - 0.6) / 0.06);
        } else {
          const inner = Math.min(1, (landV - 0.66) / 0.5);
          [r, g, b] = mix(PALETTE.grass, PALETTE.grassDark, inner * 0.8 + (grain - 0.5) * 0.6);
        }
        // Éclairage venu du nord-ouest : relief doux des îles.
        const sx = sample(soft, w.size, fx + 0.5, fy + 0.5) - sample(soft, w.size, fx - 0.5, fy - 0.5);
        const rim = Math.max(0, 1 - Math.abs(landV - 0.68) / 0.05) * 0.18;
        const flower = grain > 0.68 && landV > 0.8 ? 0.12 : 0;
        const light = 1 - sx * 0.35 - rim + flower + (grain - 0.5) * 0.12;
        lp[o] = r * light;
        lp[o + 1] = g * light;
        lp[o + 2] = b * light;
        lp[o + 3] = Math.min(1, (landV - 0.47) / 0.04) * 255;
      }
      {
        [r, g, b] = waterColor(depth);
        // Hauts-fonds clairs autour des îles.
        const shallow = Math.max(0, (landV - 0.18) / 0.32);
        const s2 = shallow * shallow;
        r += (PALETTE.lagonLight[0] + 30 - r) * s2 * 0.75;
        g += (PALETTE.lagonLight[1] + 10 - g) * s2 * 0.75;
        b += (PALETTE.lagonLight[2] - b) * s2 * 0.6;
        const ripple = (grain - 0.5) * (18 - depth * 10);
        r += ripple;
        g += ripple;
        b += ripple * 0.8;
        if (landV > 0.44) {
          const f = Math.min(1, (landV - 0.44) / 0.06);
          r += (255 - r) * f * 0.55;
          g += (255 - g) * f * 0.55;
          b += (255 - b) * f * 0.55;
        }
      }
      px[o] = r;
      px[o + 1] = g;
      px[o + 2] = b;
      px[o + 3] = 255;
      if ((x & 1) === 0 && (y & 1) === 0) {
        const fo = ((y >> 1) * fn + (x >> 1)) * 4;
        const bandA = Math.max(0, 1 - Math.abs(landV - 0.44) / 0.035);
        const bandB = Math.max(0, 1 - Math.abs(landV - 0.36) / 0.03) * (0.6 + grain * 0.6);
        fai.data[fo] = fai.data[fo + 1] = fai.data[fo + 2] = 255;
        fai.data[fo + 3] = bandA * 230;
        fbi.data[fo] = fbi.data[fo + 1] = fbi.data[fo + 2] = 255;
        fbi.data[fo + 3] = Math.min(1, bandB) * 200;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  lctx.putImageData(limg, 0, 0);
  faCtx.putImageData(fai, 0, 0);
  fbCtx.putImageData(fbi, 0, 0);
  return { water, land: landC, foamA: fa, foamB: fb };
}

function makeCanvas(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

/** Motif de caustiques répétable, superposé en mode « lumière ». */
export function buildCaustics(size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Bruit périodique : on échantillonne sur un tore pour que le motif se répète sans couture.
      const a = (x / size) * Math.PI * 2;
      const b = (y / size) * Math.PI * 2;
      const v = fbm(Math.cos(a) * 2 + 10, Math.sin(a) * 2 + Math.cos(b) * 2 + 10, 77, 3) + fbm(Math.sin(b) * 2 + 20, Math.cos(a + b) * 1.5 + 20, 91, 3) * 0.6;
      const ridge = 1 - Math.abs(v / 1.6 - 0.5) * 2;
      const k = Math.pow(Math.max(0, ridge), 6);
      const o = (y * size + x) * 4;
      img.data[o] = 255;
      img.data[o + 1] = 255;
      img.data[o + 2] = 240;
      img.data[o + 3] = k * 120;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
