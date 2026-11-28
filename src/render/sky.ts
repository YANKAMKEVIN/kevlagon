import { hash2 } from '../core/rng';
import type { Ambient } from './ambient';

const CLOUD_R = 220;
const CLOUD_CELL = 600;

/** Ombre de nuage pré-rendue une seule fois (au lieu d'un dégradé recréé à chaque image). */
export function makeCloudSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const size = 128;
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0,30,60,0.1)');
  g.addColorStop(1, 'rgba(0,30,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function wing(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, flap: number): void {
  const px = Math.cos(a + Math.PI / 2);
  const py = Math.sin(a + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(x - px * 9 - Math.cos(a) * 3, y - py * 9 - Math.sin(a) * 3 + flap * 0.3);
  ctx.quadraticCurveTo(x - px * 4, y - py * 4 - flap, x, y);
  ctx.quadraticCurveTo(x + px * 4, y + py * 4 - flap, x + px * 9 - Math.cos(a) * 3, y + py * 9 - Math.sin(a) * 3 + flap * 0.3);
  ctx.stroke();
}

/** Oiseaux et ombres de nuages, visibles le jour seulement (pas d'oiseaux en mouvements réduits). */
export function drawSky(
  ctx: CanvasRenderingContext2D,
  ambient: Ambient,
  cloud: HTMLCanvasElement,
  camX: number,
  camY: number,
  t: number,
  night: number,
  birds = true,
): void {
  if (night >= 0.7) return;
  const day = 1 - night;
  ctx.lineWidth = 2;
  if (birds) for (const b of ambient.birds) {
    const flap = Math.sin(b.phase * 9) * 5;
    ctx.strokeStyle = `rgba(0,30,50,${0.15 * day})`;
    wing(ctx, b.x + 30, b.y + 40, b.a, flap);
    ctx.strokeStyle = `rgba(255,255,255,${0.95 * day})`;
    wing(ctx, b.x, b.y, b.a, flap);
  }
  // Ombres de nuages : grandes taches douces qui dérivent.
  const cx = Math.floor(camX / CLOUD_CELL);
  const cy = Math.floor(camY / CLOUD_CELL);
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * day;
  for (let gy = cy - 1; gy <= cy + 2; gy++) {
    for (let gx = cx - 1; gx <= cx + 3; gx++) {
      if (hash2(gx, gy, 31) > 0.45) continue;
      const x = gx * CLOUD_CELL + hash2(gx, gy, 32) * 300 + ((t * 8) % CLOUD_CELL);
      const y = gy * CLOUD_CELL + hash2(gx, gy, 33) * 300;
      ctx.drawImage(cloud, x - CLOUD_R, y - CLOUD_R, CLOUD_R * 2, CLOUD_R * 2);
    }
  }
  ctx.globalAlpha = prev;
}
