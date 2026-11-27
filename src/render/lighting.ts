import { PALETTE } from './palette';

export interface Light {
  x: number;
  y: number;
  r: number;
  /** Couleur chaude « r,g,b » ajoutée en lueur. */
  color: string;
  strength: number;
  /** Angle d'un faisceau tournant (phare), optionnel. */
  beam?: number;
}

const SCALE = 0.25;

/** Obscurité nocturne en basse résolution, percée par les sources de lumière. */
export class Lighting {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d');
  private w = 0;
  private h = 0;

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.canvas.width = Math.max(1, Math.round(w * SCALE));
    this.canvas.height = Math.max(1, Math.round(h * SCALE));
  }

  draw(main: CanvasRenderingContext2D, night: number, lights: readonly Light[], t: number): void {
    const ctx = this.ctx;
    if (!ctx || night <= 0.02) return;
    const [r, g, b] = PALETTE.night;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = `rgba(${r},${g},${b},${night * 0.78})`;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const x = l.x * SCALE;
      const y = l.y * SCALE;
      const rad = l.r * SCALE;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, `rgba(0,0,0,${l.strength})`);
      grad.addColorStop(0.55, `rgba(0,0,0,${l.strength * 0.6})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      if (l.beam !== undefined) {
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, rad * 6, l.beam - 0.12, l.beam + 0.12);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    main.drawImage(this.canvas, 0, 0, this.w, this.h);
    // Halo coloré additif autour des sources.
    main.save();
    main.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const grad = main.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * 0.7);
      const a = night * 0.22 * l.strength * (0.92 + Math.sin(t * 4 + l.x) * 0.08);
      grad.addColorStop(0, `rgba(${l.color},${a})`);
      grad.addColorStop(1, `rgba(${l.color},0)`);
      main.fillStyle = grad;
      main.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    main.restore();
  }
}
