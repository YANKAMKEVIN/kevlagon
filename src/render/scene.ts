import { daylight, goldenHour } from '../core/clock';
import { lanternRadius } from '../core/economy';
import { bottleVisible, nextBottle } from '../core/game';
import { hash2 } from '../core/rng';
import type { GameState } from '../core/state';
import type { GameEvent } from '../core/types';
import { isLandPx, TILE, tileCenter, type World } from '../core/world';
import { Ambient } from './ambient';
import { Lighting, type Light } from './lighting';
import { drawMarkers, type Marker } from './markers';
import { drawBoat, drawBottle, drawLighthouse, drawPalm, drawPort } from './sprites';
import { buildCaustics, buildTerrain, TEX_PER_TILE, type Terrain } from './terrain';

export const CAST_DISTANCE = 70;

/** Rendu Canvas 2D de la scène. Tout ce qui est statique est pré-rendu une seule fois. */
export class Scene {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly terrain: Terrain;
  private readonly caustics: CanvasPattern | null;
  private readonly ambient: Ambient;
  private readonly lighting = new Lighting();
  private vignette: HTMLCanvasElement | null = null;
  private w = 0;
  private h = 0;
  private dpr = 1;
  zoom = 1;
  camX = 0;
  camY = 0;
  private t = 0;
  private bitePulse = 0;
  private camReady = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly world: World,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D indisponible');
    this.ctx = ctx;
    this.terrain = buildTerrain(world);
    this.caustics = ctx.createPattern(buildCaustics(), 'repeat');
    this.ambient = new Ambient(world);
    this.resize();
  }

  resize(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = this.canvas.clientWidth || window.innerWidth;
    this.h = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.zoom = Math.max(0.8, Math.min(1.7, Math.min(this.w, this.h) / (14 * TILE)));
    this.lighting.resize(this.w, this.h);
    this.vignette = makeVignette(this.w, this.h);
  }

  onEvent(e: GameEvent, s: GameState): void {
    const bob = this.bobber(s);
    if (e.type === 'cast') this.ambient.emit('splash', bob.x, bob.y, 4, 0.7);
    if (e.type === 'bite') this.bitePulse = 1;
    if (e.type === 'catch' || e.type === 'hook') for (let i = 0; i < 4; i++) this.ambient.emit('splash', bob.x + (i - 1.5) * 6, bob.y, 3 + i, 0.8);
    if (e.type === 'bottle') this.ambient.emit('ring', s.boat.x, s.boat.y, 10, 1.2);
  }

  /** Position du bouchon, qui revient vers le bateau pendant le moulinet. */
  bobber(s: GameState): { x: number; y: number } {
    const f = s.fishing;
    const d = f.phase === 'reeling' ? 18 + (CAST_DISTANCE - 18) * Math.min(1, f.distance) : CAST_DISTANCE;
    const jitter = f.phase === 'reeling' ? Math.sin(this.t * 30) * f.tension * 3 : 0;
    // On lance du côté où il y a de l'eau (tribord, sinon bâbord, sinon devant).
    let side = s.boat.angle + Math.PI / 2;
    for (const a of [Math.PI / 2, -Math.PI / 2, 0]) {
      const ang = s.boat.angle + a;
      if (!isLandPx(this.world, s.boat.x + Math.cos(ang) * CAST_DISTANCE, s.boat.y + Math.sin(ang) * CAST_DISTANCE)) {
        side = ang;
        break;
      }
    }
    return {
      x: s.boat.x + Math.cos(side) * d + Math.cos(s.boat.angle) * jitter,
      y: s.boat.y + Math.sin(side) * d + Math.sin(s.boat.angle) * jitter,
    };
  }

  render(s: GameState, dt: number): void {
    this.t += dt;
    this.bitePulse = Math.max(0, this.bitePulse - dt * 1.5);
    const { ctx, zoom, dpr } = this;
    const vw = this.w / zoom;
    const vh = this.h / zoom;
    // Caméra douce, légèrement en avance sur la direction du bateau.
    const lead = Math.min(60, Math.abs(s.boat.speed) * 0.4);
    const tx = s.boat.x + Math.cos(s.boat.angle) * lead - vw / 2;
    const ty = s.boat.y + Math.sin(s.boat.angle) * lead - vh / 2;
    const k = Math.min(1, dt * 4);
    if (!this.camReady) {
      this.camX = tx;
      this.camY = ty;
      this.camReady = true;
    }
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    const night = 1 - daylight(s.clock.hour);
    this.ambient.update(dt, s.boat.x, s.boat.y, Math.max(vw, vh) * 0.6);
    if (s.mode === 'sail' && Math.abs(s.boat.speed) > 30 && Math.random() < dt * 24) {
      const side = (Math.random() - 0.5) * 14;
      const back = 16 + Math.random() * 4;
      const c = Math.cos(s.boat.angle);
      const sn = Math.sin(s.boat.angle);
      this.ambient.emit('wake', s.boat.x - c * back - sn * side, s.boat.y - sn * back + c * side, 2 + Math.random() * 2, 1.2);
    }

    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, -this.camX * dpr * zoom, -this.camY * dpr * zoom);
    ctx.imageSmoothingEnabled = true;
    this.layer(this.terrain.water);
    this.drawCaustics(vw, vh, 1 - night * 0.8);
    this.drawSwimmers(night);
    this.drawGlints(vw, vh, night);
    this.drawShore();
    this.drawPuffs();
    this.layer(this.terrain.land);
    this.drawProps(s, vw, vh, night);
    this.drawBoatAndLine(s, night);
    this.drawSky(night);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lights = this.collectLights(s, night);
    const g = goldenHour(s.clock.hour);
    if (g > 0) {
      ctx.fillStyle = `rgba(255,128,64,${g * 0.16})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    this.lighting.draw(ctx, night, lights, this.t);
    if (this.vignette) ctx.drawImage(this.vignette, 0, 0, this.w, this.h);
    drawMarkers(ctx, this.markers(s), this.w, this.h, this.t);
  }

  private markers(s: GameState): Marker[] {
    const out: Marker[] = [];
    const scr = (p: { x: number; y: number }): { x: number; y: number } => {
      const c = tileCenter(p);
      return { x: (c.x - this.camX) * this.zoom, y: (c.y - this.camY) * this.zoom };
    };
    out.push({ ...scr(this.world.dock), label: '⚓', color: '#ffd479' });
    const b = nextBottle(s);
    const bp = this.world.bottles[b];
    if (bp && bottleVisible(s, b) && Math.hypot(tileCenter(bp).x - s.boat.x, tileCenter(bp).y - s.boat.y) < 48 * TILE) {
      out.push({ ...scr(bp), label: '✉', color: '#9ff0c8' });
    }
    return out;
  }

  private layer(img: HTMLCanvasElement): void {
    const s = (TEX_PER_TILE / TILE) * (img.width / this.terrain.water.width);
    const x0 = Math.max(0, Math.floor(this.camX * s) - 2);
    const y0 = Math.max(0, Math.floor(this.camY * s) - 2);
    const sw = Math.min(img.width - x0, Math.ceil((this.w / this.zoom) * s) + 4);
    const sh = Math.min(img.height - y0, Math.ceil((this.h / this.zoom) * s) + 4);
    if (sw <= 0 || sh <= 0) return;
    this.ctx.drawImage(img, x0, y0, sw, sh, x0 / s, y0 / s, sw / s, sh / s);
  }

  private drawCaustics(vw: number, vh: number, alpha: number): void {
    if (!this.caustics) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = 0.5 * alpha;
    for (const [sp, off] of [[9, 0], [-6, 97]] as const) {
      const m = new DOMMatrix().translateSelf(this.t * sp + off, this.t * sp * 0.6 + off).scaleSelf(1.6);
      this.caustics.setTransform(m);
      ctx.fillStyle = this.caustics;
      ctx.fillRect(this.camX, this.camY, vw, vh);
    }
    ctx.restore();
  }

  private drawSwimmers(night: number): void {
    const { ctx } = this;
    for (const f of this.ambient.swimmers) {
      if (f.v === 0) continue;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.a + Math.sin(f.phase * 8) * 0.12);
      ctx.fillStyle = night > 0.5 ? `rgba(140,255,230,${0.12 + night * 0.15})` : 'rgba(5,40,60,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9 * f.size, 3.4 * f.size, 0, 0, Math.PI * 2);
      ctx.moveTo(-8 * f.size, 0);
      ctx.lineTo(-14 * f.size, -4 * f.size);
      ctx.lineTo(-14 * f.size, 4 * f.size);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawGlints(vw: number, vh: number, night: number): void {
    const { ctx } = this;
    const x0 = Math.floor(this.camX / TILE);
    const y0 = Math.floor(this.camY / TILE);
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let ty = y0 - 1; ty <= y0 + vh / TILE + 1; ty++) {
      for (let tx = x0 - 1; tx <= x0 + vw / TILE + 1; tx++) {
        const h = hash2(tx, ty, 5);
        if (h > 0.16 || this.world.land[ty * this.world.size + tx]) continue;
        const ph = Math.sin(this.t * (1 + h * 4) + h * 50);
        if (ph < 0.2) continue;
        const x = (tx + hash2(tx, ty, 9)) * TILE;
        const y = (ty + hash2(tx, ty, 13)) * TILE + Math.sin(this.t + h * 9) * 3;
        ctx.strokeStyle = night > 0.6 ? `rgba(150,240,255,${(ph - 0.2) * 0.35})` : `rgba(255,255,255,${(ph - 0.2) * 0.55})`;
        ctx.beginPath();
        ctx.arc(x, y, 5 + h * 20, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    }
  }

  private drawShore(): void {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.sin(this.t * 1.4) * 0.35;
    this.layer(this.terrain.foamA);
    ctx.globalAlpha = 0.5 + Math.sin(this.t * 1.4 + 2.2) * 0.4;
    this.layer(this.terrain.foamB);
    ctx.restore();
  }

  private drawPuffs(): void {
    const { ctx } = this;
    for (const p of this.ambient.puffs) {
      if (p.life <= 0) continue;
      const u = 1 - p.life / p.max;
      if (p.kind === 'wake') {
        ctx.fillStyle = `rgba(255,255,255,${(1 - u) * 0.35})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + u * 6, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.strokeStyle = `rgba(255,255,255,${(1 - u) * 0.8})`;
      ctx.lineWidth = p.kind === 'ring' ? 3 : 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r + u * (p.kind === 'ring' ? 60 : 18), (p.r + u * 18) * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawProps(s: GameState, vw: number, vh: number, night: number): void {
    const { ctx, world } = this;
    const pad = 60;
    const inView = (x: number, y: number): boolean =>
      x > this.camX - pad && y > this.camY - pad && x < this.camX + vw + pad && y < this.camY + vh + pad;
    for (const p of world.palms) {
      const x = (p.x + 0.5) * TILE;
      const y = (p.y + 0.5) * TILE;
      if (!inView(x, y)) continue;
      drawPalm(ctx, x, y, 1 + hash2(p.x, p.y, 3) * 0.4, Math.sin(this.t * 1.2 + p.x) * 2);
    }
    const port = tileCenter(world.port);
    if (inView(port.x, port.y)) drawPort(ctx, port.x, port.y, tileCenter(world.dock).y, this.t, night);
    const lh = tileCenter(world.lighthouse);
    if (inView(lh.x, lh.y)) drawLighthouse(ctx, lh.x, lh.y, s.ended, this.t);
    const b = nextBottle(s);
    const bp = world.bottles[b];
    if (bp && bottleVisible(s, b)) {
      const c = tileCenter(bp);
      if (inView(c.x, c.y)) drawBottle(ctx, c.x, c.y, this.t);
    }
    if (b === -1 && !s.ended) {
      const c = tileCenter(world.legendSpot);
      if (inView(c.x, c.y)) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 18; i++) {
          const a = this.t * 0.4 + i * 0.35;
          const r = 30 + ((i * 23) % 70) + Math.sin(this.t + i) * 8;
          ctx.fillStyle = `rgba(160,240,255,${0.08 + night * 0.3})`;
          ctx.beginPath();
          ctx.arc(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  private drawBoatAndLine(s: GameState, night: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(s.boat.x, s.boat.y);
    ctx.rotate(s.boat.angle + Math.sin(this.t * 2) * 0.03);
    drawBoat(ctx, s.upgrades.coque, s.upgrades.lanterne, night, this.t);
    ctx.restore();
    const f = s.fishing;
    if (s.mode !== 'fish' || f.phase === 'idle') return;
    const bob = this.bobber(s);
    const dip = f.phase === 'bite' ? 3 + Math.sin(this.t * 25) * 3 : Math.sin(this.t * 3) * 1.2;
    const ra = Math.atan2(bob.y - s.boat.y, bob.x - s.boat.x);
    const rod = { x: s.boat.x + Math.cos(ra) * 9, y: s.boat.y + Math.sin(ra) * 9 };
    ctx.strokeStyle = f.phase === 'reeling' && f.tension > 0.75 ? 'rgba(255,120,90,0.95)' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(rod.x, rod.y);
    const sag = f.phase === 'reeling' ? (1 - f.tension) * 14 : 12;
    ctx.quadraticCurveTo((rod.x + bob.x) / 2, (rod.y + bob.y) / 2 + sag, bob.x, bob.y + dip);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bob.x, bob.y + dip, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a4a';
    ctx.beginPath();
    ctx.arc(bob.x, bob.y + dip, 4, Math.PI, Math.PI * 2);
    ctx.fill();
    if (f.phase === 'reeling') {
      ctx.fillStyle = 'rgba(5,30,50,0.35)';
      ctx.beginPath();
      ctx.ellipse(bob.x + Math.sin(this.t * 7) * 6, bob.y + 8, 14, 5, Math.sin(this.t * 3), 0, Math.PI * 2);
      ctx.fill();
    }
    if (f.phase === 'bite' || this.bitePulse > 0) {
      const sc = 1 + this.bitePulse * 0.5;
      ctx.save();
      ctx.translate(bob.x, bob.y - 26);
      ctx.scale(sc, sc);
      ctx.fillStyle = '#ffd479';
      ctx.strokeStyle = '#3a2410';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3a2410';
      ctx.font = 'bold 16px Nunito, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);
      ctx.restore();
    }
  }

  private drawSky(night: number): void {
    const { ctx } = this;
    if (night < 0.7) {
      for (const b of this.ambient.birds) {
        const flap = Math.sin(b.phase * 9) * 5;
        ctx.strokeStyle = `rgba(0,30,50,${0.15 * (1 - night)})`;
        ctx.lineWidth = 2;
        this.wing(b.x + 30, b.y + 40, b.a, flap);
        ctx.strokeStyle = `rgba(255,255,255,${0.95 * (1 - night)})`;
        this.wing(b.x, b.y, b.a, flap);
      }
      // Ombres de nuages : grandes taches douces qui dérivent.
      const cx = Math.floor(this.camX / 600);
      const cy = Math.floor(this.camY / 600);
      for (let gy = cy - 1; gy <= cy + 2; gy++) {
        for (let gx = cx - 1; gx <= cx + 3; gx++) {
          if (hash2(gx, gy, 31) > 0.45) continue;
          const x = gx * 600 + hash2(gx, gy, 32) * 300 + ((this.t * 8) % 600);
          const y = gy * 600 + hash2(gx, gy, 33) * 300;
          const g = ctx.createRadialGradient(x, y, 0, x, y, 220);
          g.addColorStop(0, `rgba(0,30,60,${0.1 * (1 - night)})`);
          g.addColorStop(1, 'rgba(0,30,60,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - 220, y - 220, 440, 440);
        }
      }
    }
  }

  private wing(x: number, y: number, a: number, flap: number): void {
    const { ctx } = this;
    const px = Math.cos(a + Math.PI / 2);
    const py = Math.sin(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(x - px * 9 - Math.cos(a) * 3, y - py * 9 - Math.sin(a) * 3 + flap * 0.3);
    ctx.quadraticCurveTo(x - px * 4, y - py * 4 - flap, x, y);
    ctx.quadraticCurveTo(x + px * 4, y + py * 4 - flap, x + px * 9 - Math.cos(a) * 3, y + py * 9 - Math.sin(a) * 3 + flap * 0.3);
    ctx.stroke();
  }

  private collectLights(s: GameState, night: number): Light[] {
    if (night <= 0.02) return [];
    const toScreen = (x: number, y: number): { x: number; y: number } => ({ x: (x - this.camX) * this.zoom, y: (y - this.camY) * this.zoom });
    const lights: Light[] = [];
    const boat = toScreen(s.boat.x, s.boat.y);
    lights.push({ ...boat, r: lanternRadius(s.upgrades.lanterne) * this.zoom * (1 + Math.sin(this.t * 5) * 0.02), color: '255,200,120', strength: 1 });
    const port = toScreen(tileCenter(this.world.port).x, tileCenter(this.world.port).y + 10);
    lights.push({ ...port, r: 120 * this.zoom, color: '255,190,110', strength: 0.9 });
    const b = nextBottle(s);
    const bp = this.world.bottles[b];
    if (bp && bottleVisible(s, b)) {
      const c = tileCenter(bp);
      lights.push({ ...toScreen(c.x, c.y), r: 60 * this.zoom, color: '140,255,200', strength: 0.9 });
    }
    if (b === -1 && !s.ended) {
      const c = tileCenter(this.world.legendSpot);
      lights.push({ ...toScreen(c.x, c.y), r: 150 * this.zoom, color: '150,235,255', strength: 0.8 });
    }
    if (s.ended) {
      const lh = tileCenter(this.world.lighthouse);
      lights.push({ ...toScreen(lh.x, lh.y - 54), r: 220 * this.zoom, color: '255,236,170', strength: 1, beam: this.t * 0.8 });
    }
    if (s.mode === 'fish' && s.fishing.phase !== 'idle') {
      const bob = this.bobber(s);
      lights.push({ ...toScreen(bob.x, bob.y), r: 26 * this.zoom, color: '255,230,200', strength: 0.5 });
    }
    return lights;
  }
}

function makeVignette(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w / 2));
  c.height = Math.max(1, Math.round(h / 2));
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const g = ctx.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.35, c.width / 2, c.height / 2, Math.hypot(c.width, c.height) * 0.6);
  g.addColorStop(0, 'rgba(0,10,30,0)');
  g.addColorStop(1, 'rgba(0,10,30,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}
