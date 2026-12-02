import { daylight, goldenHour } from '../core/clock';
import { bottleVisible, nextBottle } from '../core/game';
import { hash2 } from '../core/rng';
import type { RenderProfile } from '../core/settings';
import type { GameState } from '../core/state';
import type { GameEvent, Vec2 } from '../core/types';
import { isLandTile, TILE, tileCenter, type World } from '../core/world';
import { Ambient } from './ambient';
import { bobberPosition } from './bobber';
import { drawFishingLine } from './fishingLine';
import { Lighting } from './lighting';
import { drawMarkers } from './markers';
import { SceneLights } from './sceneLights';
import { drawSky, makeCloudSprite } from './sky';
import { drawBoat, drawBottle, drawLighthouse, drawPalm, drawPort } from './sprites';
import { buildCaustics, buildTerrain, TEX_PER_TILE, type Terrain } from './terrain';

export { CAST_DISTANCE } from './bobber';

/** Vitesse et décalage des deux couches de caustiques (aplaties pour ne rien allouer). */
const CAUSTIC_LAYERS = [9, 0, -6, 97] as const;

/** Rendu Canvas 2D de la scène. Tout ce qui est statique est pré-rendu une seule fois. */
export class Scene {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly terrain: Terrain;
  private readonly caustics: CanvasPattern | null;
  private readonly ambient: Ambient;
  private readonly lighting = new Lighting();
  private readonly overlays: SceneLights;
  private readonly cloud = makeCloudSprite();
  private readonly causticMatrix = new DOMMatrix();
  private readonly bob: Vec2 = { x: 0, y: 0 };
  private vignette: HTMLCanvasElement | null = null;
  private w = 0;
  private h = 0;
  private dpr = 1;
  zoom = 1;
  camX = 0;
  camY = 0;
  /** Horloge d'animation (secondes). */
  t = 0;
  /** Horloge du décor : figée quand les mouvements sont réduits (reflets, écume, tangage, palmiers). */
  deco = 0;
  /** Profil de rendu courant (qualité et mouvements). */
  profile: RenderProfile = { dprCap: 2, rich: true, calm: false };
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
    this.overlays = new SceneLights(world);
    this.resize();
  }

  /** Applique un nouveau profil ; la densité de pixels change, donc on redimensionne. */
  setProfile(p: RenderProfile): void {
    this.profile = p;
    this.resize();
  }

  get pixelRatio(): number {
    return this.dpr;
  }

  resize(): void {
    this.dpr = Math.min(this.profile.dprCap, window.devicePixelRatio || 1);
    this.w = this.canvas.clientWidth || window.innerWidth;
    this.h = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    // Environ 8 cases sur le petit côté : la barque fait près de 50 px sur un téléphone.
    this.zoom = Math.max(0.8, Math.min(2.2, Math.min(this.w, this.h) / (8 * TILE)));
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

  /** Position du bouchon (objet réutilisé, valable jusqu'au prochain appel). */
  bobber(s: GameState): Vec2 {
    return bobberPosition(this.world, s.boat, s.fishing, this.t, this.bob);
  }

  render(s: GameState, dt: number): void {
    this.t += dt;
    if (!this.profile.calm) this.deco += dt;
    const { rich } = this.profile;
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
    if (rich && s.mode === 'sail' && Math.abs(s.boat.speed) > 30 && Math.random() < dt * 24) {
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
    if (rich) {
      if (!this.profile.calm) this.drawSwimmers(night);
      this.drawGlints(vw, vh, night);
    }
    this.drawShore();
    this.drawPuffs();
    this.layer(this.terrain.land);
    this.drawProps(s, vw, vh, night);
    this.drawBoatAndLine(s, night);
    drawSky(ctx, this.ambient, this.cloud, this.camX, this.camY, this.deco, night, !this.profile.calm);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const lineOut = s.mode === 'fish' && s.fishing.phase !== 'idle';
    const lights = this.overlays.collectLights(s, this, night, lineOut ? this.bobber(s) : null);
    const g = goldenHour(s.clock.hour);
    if (g > 0) {
      ctx.fillStyle = `rgba(255,128,64,${g * 0.16})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }
    this.lighting.draw(ctx, night, lights, this.deco);
    if (this.vignette) ctx.drawImage(this.vignette, 0, 0, this.w, this.h);
    drawMarkers(ctx, this.overlays.collectMarkers(s, this), this.w, this.h, this.deco);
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
    const layers = this.profile.rich ? CAUSTIC_LAYERS.length : 2;
    for (let i = 0; i < layers; i += 2) {
      const sp = CAUSTIC_LAYERS[i] as number;
      const off = CAUSTIC_LAYERS[i + 1] as number;
      // Matrice réutilisée : translation puis échelle 1,6 (équivaut à translateSelf().scaleSelf()).
      const m = this.causticMatrix;
      m.a = 1.6;
      m.b = 0;
      m.c = 0;
      m.d = 1.6;
      m.e = this.deco * sp + off;
      m.f = this.deco * sp * 0.6 + off;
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
        if (h > 0.16 || isLandTile(this.world, tx, ty)) continue;
        const ph = Math.sin(this.deco * (1 + h * 4) + h * 50);
        if (ph < 0.2) continue;
        const x = (tx + hash2(tx, ty, 9)) * TILE;
        const y = (ty + hash2(tx, ty, 13)) * TILE + Math.sin(this.deco + h * 9) * 3;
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
    ctx.globalAlpha = 0.55 + Math.sin(this.deco * 1.4) * 0.35;
    this.layer(this.terrain.foamA);
    ctx.globalAlpha = 0.5 + Math.sin(this.deco * 1.4 + 2.2) * 0.4;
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
      drawPalm(ctx, x, y, 1 + hash2(p.x, p.y, 3) * 0.4, Math.sin(this.deco * 1.2 + p.x) * 2);
    }
    const port = tileCenter(world.port);
    if (inView(port.x, port.y)) drawPort(ctx, port.x, port.y, tileCenter(world.dock).y, this.deco, night);
    const lh = tileCenter(world.lighthouse);
    if (inView(lh.x, lh.y)) drawLighthouse(ctx, lh.x, lh.y, s.ended, this.deco);
    const b = nextBottle(s);
    const bp = world.bottles[b];
    if (bp && bottleVisible(s, b)) {
      const c = tileCenter(bp);
      if (inView(c.x, c.y)) drawBottle(ctx, c.x, c.y, this.deco);
    }
    if (b === -1 && !s.ended) {
      const c = tileCenter(world.legendSpot);
      if (inView(c.x, c.y)) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 18; i++) {
          const a = this.deco * 0.4 + i * 0.35;
          const r = 30 + ((i * 23) % 70) + Math.sin(this.deco + i) * 8;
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
    ctx.rotate(s.boat.angle + Math.sin(this.deco * 2) * 0.03);
    drawBoat(ctx, s.upgrades.coque, s.upgrades.lanterne, night, this.deco);
    ctx.restore();
    if (s.mode === 'fish' && s.fishing.phase !== 'idle') drawFishingLine(ctx, s, this.bobber(s), this.t, this.bitePulse);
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
