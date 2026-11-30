import { BTN, menuDirection, PadState, Repeat, type PadLike } from './pad';

/** Ce que la manette peut faire dans le jeu (branché par main.ts). */
export interface GamepadHooks {
  /** Une fenêtre (titre, port, pause…) est ouverte : la manette pilote le menu. */
  menuOpen(): boolean;
  /** Fenêtre ouverte, pour reconnaître un changement d'écran. */
  menuNode(): HTMLElement | null;
  /** Éléments atteignables dans la fenêtre ouverte, dans l'ordre de Tab. */
  focusables(): HTMLElement[];
  /** B : referme la fenêtre si elle se referme d'habitude (Échap, ×). */
  back(): void;
  /** Start : pause en mer, reprise depuis la pause. */
  start(): void;
  bestiary(): void;
  journal(): void;
  /** Direction de la barque (x, y dans [-1, 1]). */
  steer(x: number, y: number): void;
  actionDown(): void;
  actionUp(): void;
}

const first = (list: readonly HTMLElement[], sel: string): HTMLElement | undefined => {
  for (const n of list) if (n.matches(sel)) return n;
  return undefined;
};

/**
 * Manette : la barque au stick ou à la croix, A pour agir (maintenir pour mouliner), Start pour la pause,
 * Y bestiaire, X journal. Dans les fenêtres : croix ou stick pour passer d'un bouton à l'autre, A pour
 * valider, B pour revenir. Lue à chaque image seulement si une manette a été branchée.
 */
export class Gamepads {
  readonly state = new PadState();
  private readonly repeat = new Repeat();
  private connected = false;
  private lastMenu: HTMLElement | null = null;
  private inMenu = false;
  private actionHeld = false;
  /** La manette est le dernier moyen utilisé : la fenêtre qui s'ouvre met son bouton principal en avant. */
  private padLast = false;

  constructor(private readonly hooks: GamepadHooks) {
    window.addEventListener('gamepadconnected', () => {
      this.connected = true;
    });
    const other = (): void => {
      this.padLast = false;
      document.documentElement.classList.remove('pad');
    };
    window.addEventListener('keydown', other, true);
    window.addEventListener('pointerdown', other, true);
  }

  private pad(): PadLike | null {
    const list = navigator.getGamepads?.() ?? [];
    for (const p of list) if (p && p.connected !== false) return p;
    return null;
  }

  /** À appeler une fois par image, avant de lire les commandes. `t` en secondes. */
  poll(t: number): void {
    if (!this.connected) return;
    const pad = this.pad();
    if (!pad) {
      this.connected = false;
      this.state.read(null);
      this.releaseAction();
      this.hooks.steer(0, 0);
      return;
    }
    const s = this.state;
    s.read(pad);
    if (s.active && !this.padLast) {
      this.padLast = true;
      document.documentElement.classList.add('pad');
    }
    const menu = this.hooks.menuOpen();
    const node = menu ? this.hooks.menuNode() : null;
    // Changement d'écran : un bouton encore tenu (A qui vient de valider…) n'agit pas sur le suivant.
    if (menu !== this.inMenu || node !== this.lastMenu) {
      s.absorb();
      this.releaseAction();
      this.inMenu = menu;
      this.lastMenu = node;
      this.repeat.hold(menuDirection(s.x, s.y), t);
      if (node && this.padLast) this.focusPrimary(this.hooks.focusables());
    }
    if (menu) {
      this.hooks.steer(0, 0);
      this.menu(t);
    } else {
      this.game();
    }
  }

  private releaseAction(): void {
    if (!this.actionHeld) return;
    this.actionHeld = false;
    this.hooks.actionUp();
  }

  private game(): void {
    const s = this.state;
    this.hooks.steer(s.x, s.y);
    if (s.pressed(BTN.A)) {
      this.actionHeld = true;
      this.hooks.actionDown();
    } else if (this.actionHeld && !s.held(BTN.A)) {
      this.releaseAction();
    }
    if (s.pressed(BTN.START)) this.hooks.start();
    else if (s.pressed(BTN.Y)) this.hooks.bestiary();
    else if (s.pressed(BTN.X)) this.hooks.journal();
  }

  private focusPrimary(list: readonly HTMLElement[]): void {
    const target = first(list, '.btn.primary') ?? list[0];
    target?.focus();
  }

  private menu(t: number): void {
    const s = this.state;
    const list = this.hooks.focusables();
    const active = document.activeElement;
    const index = list.indexOf(active as HTMLElement);
    const step = this.repeat.update(menuDirection(s.x, s.y), t);
    if (step && list.length) {
      if (index < 0) this.focusPrimary(list);
      else list[(index + step + list.length) % list.length]?.focus();
    }
    if (s.pressed(BTN.A)) {
      if (index < 0) this.focusPrimary(list);
      else (active as HTMLElement).click();
    } else if (s.pressed(BTN.B)) {
      this.hooks.back();
    } else if (s.pressed(BTN.START)) {
      this.hooks.start();
    }
  }
}
