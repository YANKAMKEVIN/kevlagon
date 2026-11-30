// Logique pure de la manette (disposition « standard » du navigateur), sans DOM : testée sous Node.

/** Numéros des boutons d'une manette standard (A/Croix en bas, B/Rond à droite…). */
export const BTN = { A: 0, B: 1, X: 2, Y: 3, SELECT: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;
export const BUTTONS = 17;
/** En deçà, le stick est considéré au repos (les sticks usés ne reviennent jamais pile à zéro). */
export const DEAD_ZONE = 0.25;

/** Ce qu'on lit d'une manette : assez proche de `Gamepad` pour que les tests en fabriquent une. */
export interface PadLike {
  readonly axes: ArrayLike<number>;
  readonly buttons: ArrayLike<{ readonly pressed: boolean; readonly value?: number }>;
}

/** État d'une image : direction et boutons, avec fronts d'appui et appuis « absorbés ». */
export class PadState {
  x = 0;
  y = 0;
  private now: boolean[] = new Array<boolean>(BUTTONS).fill(false);
  private before: boolean[] = new Array<boolean>(BUTTONS).fill(false);
  /** Bouton encore enfoncé lors d'un changement d'écran : ignoré jusqu'à son relâchement. */
  private absorbed: boolean[] = new Array<boolean>(BUTTONS).fill(false);

  /** Recopie une manette (ou aucune) dans l'état, sans allocation. */
  read(pad: PadLike | null): void {
    const swap = this.before;
    this.before = this.now;
    this.now = swap;
    for (let i = 0; i < BUTTONS; i++) {
      const b = pad?.buttons[i];
      const down = !!b && (b.pressed || (b.value ?? 0) > 0.5);
      this.now[i] = down;
      if (!down) this.absorbed[i] = false;
    }
    let x = 0;
    let y = 0;
    if (pad) {
      x = pad.axes[0] ?? 0;
      y = pad.axes[1] ?? 0;
    }
    const len = Math.hypot(x, y);
    if (len < DEAD_ZONE) {
      x = 0;
      y = 0;
    } else {
      // On ramène [zone morte, 1] sur [0, 1] : la barque démarre doucement au bord de la zone morte.
      const m = Math.min(1, (len - DEAD_ZONE) / (1 - DEAD_ZONE));
      x = (x / len) * m;
      y = (y / len) * m;
    }
    const dx = (this.now[BTN.RIGHT] ? 1 : 0) - (this.now[BTN.LEFT] ? 1 : 0);
    const dy = (this.now[BTN.DOWN] ? 1 : 0) - (this.now[BTN.UP] ? 1 : 0);
    if (dx || dy) {
      const l = Math.hypot(dx, dy);
      x = dx / l;
      y = dy / l;
    }
    this.x = x;
    this.y = y;
  }

  /** Bouton enfoncé (et pas absorbé). */
  held(i: number): boolean {
    return !!this.now[i] && !this.absorbed[i];
  }

  /** Bouton enfoncé à cette image-ci, pas à la précédente. */
  pressed(i: number): boolean {
    return !!this.now[i] && !this.before[i] && !this.absorbed[i];
  }

  /** Bouton relâché à cette image-ci. */
  released(i: number): boolean {
    return !this.now[i] && !!this.before[i];
  }

  /** Vrai si un bouton ou le stick est actif. */
  get active(): boolean {
    if (this.x !== 0 || this.y !== 0) return true;
    for (let i = 0; i < BUTTONS; i++) if (this.now[i]) return true;
    return false;
  }

  /** Changement d'écran : ce qui est encore enfoncé n'agira pas sur le nouvel écran avant d'être relâché. */
  absorb(): void {
    for (let i = 0; i < BUTTONS; i++) if (this.now[i]) this.absorbed[i] = true;
  }
}

/** Sens de déplacement du focus dans un menu (-1 : précédent, 1 : suivant) d'après la direction. */
export function menuDirection(x: number, y: number): -1 | 0 | 1 {
  const ax = Math.abs(x);
  const ay = Math.abs(y);
  if (Math.max(ax, ay) < 0.5) return 0;
  return (ay >= ax ? y : x) > 0 ? 1 : -1;
}

/** Répétition d'une direction tenue : un pas tout de suite, puis après `delay` s, un pas toutes les `every` s. */
export class Repeat {
  private dir: -1 | 0 | 1 = 0;
  private next = 0;

  constructor(
    private readonly delay = 0.4,
    private readonly every = 0.15,
  ) {}

  /** Nouvel écran : une direction déjà tenue attend le délai avant de déplacer le focus. */
  hold(dir: -1 | 0 | 1, t: number): void {
    this.dir = dir;
    this.next = t + this.delay;
  }

  /** Renvoie le pas à faire maintenant (0 si aucun). `t` en secondes. */
  update(dir: -1 | 0 | 1, t: number): -1 | 0 | 1 {
    if (dir !== this.dir) {
      this.dir = dir;
      this.next = t + this.delay;
      return dir;
    }
    if (dir === 0 || t < this.next) return 0;
    this.next = t + this.every;
    return dir;
  }
}
