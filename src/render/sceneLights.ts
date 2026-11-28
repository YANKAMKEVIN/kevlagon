import { lanternRadius } from '../core/economy';
import { bottleVisible, nextBottle } from '../core/game';
import type { GameState } from '../core/state';
import type { Vec2 } from '../core/types';
import { TILE, type World } from '../core/world';
import type { Light } from './lighting';
import type { Marker } from './markers';

export interface View {
  camX: number;
  camY: number;
  zoom: number;
  t: number;
}

const MARKER_RANGE = 48 * TILE;

/**
 * Sources de lumière et repères de bord d'écran, recalculés à chaque image
 * dans des tableaux et objets réutilisés (aucune allocation en régime établi).
 */
export class SceneLights {
  readonly lights: Light[] = [];
  readonly markers: Marker[] = [];
  private readonly lightPool: Light[] = [];
  private readonly markerPool: Marker[] = [];

  constructor(private readonly world: World) {}

  private light(v: View, wx: number, wy: number, r: number, color: string, strength: number, beam?: number): void {
    const i = this.lights.length;
    let l = this.lightPool[i];
    if (!l) {
      l = { x: 0, y: 0, r: 0, color: '', strength: 0 };
      this.lightPool.push(l);
    }
    l.x = (wx - v.camX) * v.zoom;
    l.y = (wy - v.camY) * v.zoom;
    l.r = r * v.zoom;
    l.color = color;
    l.strength = strength;
    l.beam = beam;
    this.lights.push(l);
  }

  private marker(v: View, tile: Vec2, label: string, color: string): void {
    const i = this.markers.length;
    let m = this.markerPool[i];
    if (!m) {
      m = { x: 0, y: 0, label: '', color: '' };
      this.markerPool.push(m);
    }
    m.x = ((tile.x + 0.5) * TILE - v.camX) * v.zoom;
    m.y = ((tile.y + 0.5) * TILE - v.camY) * v.zoom;
    m.label = label;
    m.color = color;
    this.markers.push(m);
  }

  /** Lumières nocturnes ; `bob` est la position du bouchon quand une ligne est à l'eau. */
  collectLights(s: GameState, v: View, night: number, bob: Vec2 | null): Light[] {
    this.lights.length = 0;
    if (night <= 0.02) return this.lights;
    const w = this.world;
    this.light(v, s.boat.x, s.boat.y, lanternRadius(s.upgrades.lanterne) * (1 + Math.sin(v.t * 5) * 0.02), '255,200,120', 1);
    this.light(v, (w.port.x + 0.5) * TILE, (w.port.y + 0.5) * TILE + 10, 120, '255,190,110', 0.9);
    const b = nextBottle(s);
    const bp = w.bottles[b];
    if (bp && bottleVisible(s, b)) this.light(v, (bp.x + 0.5) * TILE, (bp.y + 0.5) * TILE, 60, '140,255,200', 0.9);
    if (b === -1 && !s.ended) this.light(v, (w.legendSpot.x + 0.5) * TILE, (w.legendSpot.y + 0.5) * TILE, 150, '150,235,255', 0.8);
    if (s.ended) this.light(v, (w.lighthouse.x + 0.5) * TILE, (w.lighthouse.y + 0.5) * TILE - 54, 220, '255,236,170', 1, v.t * 0.8);
    if (bob) this.light(v, bob.x, bob.y, 26, '255,230,200', 0.5);
    return this.lights;
  }

  /** Flèches vers le quai et vers la prochaine bouteille si elle est assez proche. */
  collectMarkers(s: GameState, v: View): Marker[] {
    this.markers.length = 0;
    const w = this.world;
    this.marker(v, w.dock, '⚓', '#ffd479');
    const b = nextBottle(s);
    const bp = w.bottles[b];
    if (bp && bottleVisible(s, b) && Math.hypot((bp.x + 0.5) * TILE - s.boat.x, (bp.y + 0.5) * TILE - s.boat.y) < MARKER_RANGE) {
      this.marker(v, bp, '✉', '#9ff0c8');
    }
    return this.markers;
  }
}
