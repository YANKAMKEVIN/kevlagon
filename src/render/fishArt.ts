import type { FishSpecies } from '../core/fish';

/**
 * Dessine un poisson procédural, tourné vers la droite, centré dans (w, h).
 * `silhouette` : ombre unie pour les espèces pas encore découvertes.
 */
export function drawFish(ctx: CanvasRenderingContext2D, f: FishSpecies, w: number, h: number, silhouette = false): void {
  const [body, belly, fin] = f.colors;
  const cx = w / 2;
  const cy = h / 2;
  const L = w * 0.78;
  ctx.save();
  ctx.translate(cx, cy);
  const ink = silhouette ? 'rgba(10,30,50,0.55)' : 'rgba(15,25,40,0.55)';
  const fill = (c: string): string => (silhouette ? 'rgba(20,45,70,0.85)' : c);
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1, w / 90);
  ctx.strokeStyle = ink;
  const H = shapeHeight(f.shape) * L;

  // Nageoire caudale
  ctx.fillStyle = fill(fin);
  ctx.beginPath();
  if (f.shape === 'anguille') {
    ctx.moveTo(-L * 0.45, 0);
    ctx.quadraticCurveTo(-L * 0.55, -H * 0.4, -L * 0.52, 0);
    ctx.quadraticCurveTo(-L * 0.55, H * 0.4, -L * 0.45, 0);
  } else if (f.shape === 'raie') {
    ctx.moveTo(-L * 0.2, 0);
    ctx.lineTo(-L * 0.55, -H * 0.04);
    ctx.lineTo(-L * 0.55, H * 0.04);
  } else {
    ctx.moveTo(-L * 0.36, 0);
    ctx.quadraticCurveTo(-L * 0.48, -H * 0.2, -L * 0.52, -H * 0.55);
    ctx.quadraticCurveTo(-L * 0.44, 0, -L * 0.52, H * 0.55);
    ctx.quadraticCurveTo(-L * 0.48, H * 0.2, -L * 0.36, 0);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Nageoire dorsale
  if (f.shape !== 'raie') {
    ctx.beginPath();
    ctx.moveTo(-L * 0.18, -H * 0.42);
    ctx.quadraticCurveTo(L * 0.0, -H * (f.shape === 'plat' ? 1.05 : 0.85), L * 0.14, -H * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Corps
  const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, fill(body));
  grad.addColorStop(0.62, fill(body));
  grad.addColorStop(1, fill(belly));
  ctx.fillStyle = grad;
  bodyPath(ctx, f.shape, L, H);
  ctx.fill();

  if (!silhouette) {
    ctx.save();
    bodyPath(ctx, f.shape, L, H);
    ctx.clip();
    pattern(ctx, f, L, H);
    // Reflet
    const shine = ctx.createLinearGradient(0, -H / 2, 0, 0);
    shine.addColorStop(0, 'rgba(255,255,255,0.35)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine;
    ctx.fillRect(-L / 2, -H / 2, L, H / 2);
    ctx.restore();
  }
  bodyPath(ctx, f.shape, L, H);
  ctx.stroke();

  // Nageoire pectorale
  if (f.shape !== 'raie' && f.shape !== 'anguille') {
    ctx.fillStyle = fill(fin);
    ctx.globalAlpha = silhouette ? 1 : 0.85;
    ctx.beginPath();
    ctx.ellipse(L * 0.08, H * 0.12, L * 0.09, H * 0.12, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Œil
  if (!silhouette) {
    const ex = f.shape === 'raie' ? L * 0.24 : L * 0.3;
    const ey = f.shape === 'raie' ? -H * 0.05 : -H * 0.08;
    const er = Math.max(1.5, Math.min(L, H) * 0.08);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141820';
    ctx.beginPath();
    ctx.arc(ex + er * 0.2, ey, er * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + er * 0.4, ey - er * 0.3, er * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!silhouette && f.pattern === 'lueur') {
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(L * 0.35, -H * 0.5, 0, L * 0.35, -H * 0.5, L * 0.3);
    g.addColorStop(0, fin);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-L / 2, -H, L, H * 2);
  }
  ctx.restore();
}

function shapeHeight(shape: FishSpecies['shape']): number {
  switch (shape) {
    case 'fuseau':
      return 0.32;
    case 'rond':
      return 0.55;
    case 'plat':
      return 0.62;
    case 'anguille':
      return 0.16;
    case 'lune':
      return 0.7;
    case 'raie':
      return 0.9;
  }
}

function bodyPath(ctx: CanvasRenderingContext2D, shape: FishSpecies['shape'], L: number, H: number): void {
  ctx.beginPath();
  if (shape === 'raie') {
    ctx.moveTo(L * 0.36, 0);
    ctx.quadraticCurveTo(L * 0.2, -H * 0.2, -L * 0.05, -H * 0.5);
    ctx.quadraticCurveTo(-L * 0.12, -H * 0.15, -L * 0.24, 0);
    ctx.quadraticCurveTo(-L * 0.12, H * 0.15, -L * 0.05, H * 0.5);
    ctx.quadraticCurveTo(L * 0.2, H * 0.2, L * 0.36, 0);
  } else if (shape === 'anguille') {
    ctx.moveTo(L * 0.42, 0);
    ctx.bezierCurveTo(L * 0.3, -H * 0.7, -L * 0.2, -H * 0.4, -L * 0.46, 0);
    ctx.bezierCurveTo(-L * 0.2, H * 0.5, L * 0.3, H * 0.7, L * 0.42, 0);
  } else {
    const nose = shape === 'fuseau' ? 0.46 : 0.4;
    ctx.moveTo(L * nose, 0);
    ctx.bezierCurveTo(L * 0.3, -H * 0.62, -L * 0.2, -H * 0.62, -L * 0.38, 0);
    ctx.bezierCurveTo(-L * 0.2, H * 0.62, L * 0.3, H * 0.62, L * nose, 0);
  }
  ctx.closePath();
}

function pattern(ctx: CanvasRenderingContext2D, f: FishSpecies, L: number, H: number): void {
  const [, belly, fin] = f.colors;
  switch (f.pattern) {
    case 'rayures':
      ctx.fillStyle = f.id === 'clown' ? '#ffffff' : fin;
      ctx.globalAlpha = 0.8;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(i * L * 0.2, 0, L * 0.035, H * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    case 'taches': {
      ctx.fillStyle = fin;
      ctx.globalAlpha = 0.6;
      for (let i = 0; i < 14; i++) {
        const x = (((i * 37) % 100) / 100 - 0.5) * L * 0.75;
        const y = (((i * 61) % 100) / 100 - 0.5) * H * 0.8;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, L * 0.022), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'degrade': {
      const g = ctx.createLinearGradient(-L / 2, 0, L / 2, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, belly);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = g;
      ctx.fillRect(-L / 2, -H, L, H * 2);
      ctx.globalAlpha = 1;
      break;
    }
    case 'lueur':
      ctx.fillStyle = fin;
      for (let i = 0; i < 6; i++) {
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(-L * 0.25 + i * L * 0.1, H * 0.22, Math.max(1, L * 0.018), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    case 'uni':
      break;
  }
}

const cache = new Map<string, HTMLCanvasElement>();

/** Vignette mise en cache (ratio 2:1), en pixels physiques. */
export function fishSprite(f: FishSpecies, width: number, silhouette = false): HTMLCanvasElement {
  const key = `${f.id}:${width}:${silhouette}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = Math.round(width * (f.shape === 'raie' || f.shape === 'lune' ? 0.8 : 0.55));
  const ctx = c.getContext('2d');
  if (ctx) drawFish(ctx, f, c.width, c.height, silhouette);
  cache.set(key, c);
  return c;
}
