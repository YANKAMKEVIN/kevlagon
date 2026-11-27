import { isLandPx, type World } from '../core/world';

interface Swimmer {
  x: number;
  y: number;
  a: number;
  v: number;
  size: number;
  phase: number;
}

interface Puff {
  x: number;
  y: number;
  r: number;
  life: number;
  max: number;
  kind: 'wake' | 'splash' | 'ring';
}

interface Bird {
  x: number;
  y: number;
  a: number;
  phase: number;
}

/** Vie ambiante : bancs de poissons, sillage, éclaboussures, oiseaux, nuages. Taille fixe, aucune allocation par image. */
export class Ambient {
  readonly swimmers: Swimmer[] = [];
  readonly puffs: Puff[] = [];
  readonly birds: Bird[] = [];
  private seed = 1;

  constructor(private readonly world: World) {
    for (let i = 0; i < 14; i++) this.swimmers.push({ x: 0, y: 0, a: 0, v: 0, size: 1, phase: 0 });
    for (let i = 0; i < 5; i++) this.birds.push({ x: 0, y: 0, a: 0, phase: i });
    for (let i = 0; i < 90; i++) this.puffs.push({ x: 0, y: 0, r: 0, life: 0, max: 0, kind: 'wake' });
  }

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  emit(kind: Puff['kind'], x: number, y: number, r: number, max: number): void {
    const p = this.puffs.find((q) => q.life <= 0);
    if (!p) return;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.r = r;
    p.life = max;
    p.max = max;
  }

  update(dt: number, cx: number, cy: number, viewR: number): void {
    for (const s of this.swimmers) {
      const far = Math.hypot(s.x - cx, s.y - cy) > viewR * 1.3;
      if (far || s.v === 0) {
        const a = this.rand() * Math.PI * 2;
        const d = viewR * (0.4 + this.rand() * 0.8);
        s.x = cx + Math.cos(a) * d;
        s.y = cy + Math.sin(a) * d;
        s.a = this.rand() * Math.PI * 2;
        s.v = 18 + this.rand() * 26;
        s.size = 0.6 + this.rand() * 1.1;
        s.phase = this.rand() * 10;
        if (isLandPx(this.world, s.x, s.y)) s.v = 0;
        continue;
      }
      s.phase += dt;
      s.a += Math.sin(s.phase * 0.7) * dt * 0.6;
      const nx = s.x + Math.cos(s.a) * s.v * dt;
      const ny = s.y + Math.sin(s.a) * s.v * dt;
      if (isLandPx(this.world, nx + Math.cos(s.a) * 20, ny + Math.sin(s.a) * 20)) s.a += Math.PI * 0.7;
      else {
        s.x = nx;
        s.y = ny;
      }
    }
    for (const b of this.birds) {
      if (Math.hypot(b.x - cx, b.y - cy) > viewR * 1.6 || (b.x === 0 && b.y === 0)) {
        const a = this.rand() * Math.PI * 2;
        b.x = cx - Math.cos(a) * viewR * 1.4;
        b.y = cy - Math.sin(a) * viewR * 1.4;
        b.a = a + (this.rand() - 0.5) * 0.6;
      }
      b.phase += dt;
      b.x += Math.cos(b.a) * 46 * dt;
      b.y += Math.sin(b.a) * 46 * dt;
    }
    for (const p of this.puffs) if (p.life > 0) p.life -= dt;
  }
}
