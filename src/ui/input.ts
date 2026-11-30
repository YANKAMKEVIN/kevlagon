import type { Input } from '../core/types';

const KEYS_UP = ['ArrowUp', 'KeyW', 'KeyZ'];
const KEYS_DOWN = ['ArrowDown', 'KeyS'];
const KEYS_LEFT = ['ArrowLeft', 'KeyA', 'KeyQ'];
const KEYS_RIGHT = ['ArrowRight', 'KeyD'];
const KEYS_ACTION = ['Space', 'KeyE', 'Enter'];

const isFormControl = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && (t.tagName === 'BUTTON' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA');

/** Rassemble clavier, souris, joystick tactile et bouton d'action en une seule entrée abstraite. */
export class Controls {
  private keys = new Set<string>();
  private actionDown = false;
  private actionPressed = false;
  private stick: { id: number; ox: number; oy: number; x: number; y: number } | null = null;
  private stickEl: HTMLDivElement;
  private knob: HTMLElement;
  /** Entrée et vecteur réutilisés : lus 30 fois par seconde (×vitesse), sans allocation. */
  private readonly input: Input = { steer: { x: 0, y: 0 }, held: false, pressed: false };
  private readonly vec = { x: 0, y: 0 };
  /** Direction donnée par la manette (stick ou croix), mise à jour à chaque image. */
  private readonly pad = { x: 0, y: 0 };
  onHotkey: (code: string) => void = () => {};
  enabled = true;

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    this.stickEl = document.createElement('div');
    this.stickEl.className = 'stick';
    this.knob = document.createElement('i');
    this.stickEl.append(this.knob);
    root.append(this.stickEl);

    window.addEventListener('keydown', (e) => {
      // Menu ouvert : sur un bouton ou une case, Espace et Entrée gardent leur rôle normal (accessibilité clavier).
      if (!this.enabled && KEYS_ACTION.includes(e.code) && isFormControl(e.target)) return;
      if (e.repeat && KEYS_ACTION.includes(e.code)) return;
      if (KEYS_ACTION.includes(e.code)) {
        e.preventDefault();
        this.press();
      }
      this.keys.add(e.code);
      this.onHotkey(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (KEYS_ACTION.includes(e.code)) this.actionDown = false;
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.actionDown = false;
      this.endStick();
    });
    canvas.addEventListener('pointerdown', (e) => {
      if (this.stick || !this.enabled) return;
      canvas.setPointerCapture(e.pointerId);
      this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY };
      if (e.pointerType !== 'mouse') {
        this.stickEl.style.left = `${e.clientX}px`;
        this.stickEl.style.top = `${e.clientY}px`;
        this.stickEl.classList.add('on');
      }
      this.updateKnob();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.stick || e.pointerId !== this.stick.id) return;
      this.stick.x = e.clientX;
      this.stick.y = e.clientY;
      this.updateKnob();
    });
    const end = (e: PointerEvent): void => {
      if (this.stick && e.pointerId === this.stick.id) this.endStick();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    this.mouseMode = matchMedia('(pointer: fine)').matches;
  }

  private mouseMode: boolean;

  private endStick(): void {
    this.stick = null;
    this.stickEl.classList.remove('on');
  }

  private updateKnob(): void {
    if (!this.stick) return;
    const v = this.stickVector();
    this.knob.style.transform = `translate(${v.x * 40}px, ${v.y * 40}px)`;
  }

  private stickVector(): { x: number; y: number } {
    const v = this.vec;
    v.x = 0;
    v.y = 0;
    if (!this.stick) return v;
    // Souris : on vise le pointeur depuis le centre de l'écran (le bateau).
    const fromCenter = this.mouseMode && !this.stickEl.classList.contains('on');
    const ox = fromCenter ? window.innerWidth / 2 : this.stick.ox;
    const oy = fromCenter ? window.innerHeight / 2 : this.stick.oy;
    const dx = this.stick.x - ox;
    const dy = this.stick.y - oy;
    const len = Math.hypot(dx, dy);
    const max = fromCenter ? 140 : 50;
    if (len < 6) return v;
    const m = Math.min(1, len / max);
    v.x = (dx / len) * m;
    v.y = (dy / len) * m;
    return v;
  }

  press(): void {
    if (!this.enabled) return;
    this.actionPressed = true;
    this.actionDown = true;
  }

  release(): void {
    this.actionDown = false;
  }

  /** Direction de la manette ; le clavier garde la priorité, puis la manette, puis le doigt ou la souris. */
  steer(x: number, y: number): void {
    this.pad.x = x;
    this.pad.y = y;
  }

  private has(codes: readonly string[]): boolean {
    for (const c of codes) if (this.keys.has(c)) return true;
    return false;
  }

  /** Lit l'entrée de la frame et consomme l'appui ponctuel. L'objet renvoyé est réutilisé à l'appel suivant. */
  read(): Input {
    let x = (this.has(KEYS_RIGHT) ? 1 : 0) - (this.has(KEYS_LEFT) ? 1 : 0);
    let y = (this.has(KEYS_DOWN) ? 1 : 0) - (this.has(KEYS_UP) ? 1 : 0);
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    } else if (this.pad.x !== 0 || this.pad.y !== 0) {
      x = this.pad.x;
      y = this.pad.y;
    } else {
      const v = this.stickVector();
      x = v.x;
      y = v.y;
    }
    const input = this.input;
    const on = this.enabled;
    input.steer.x = on ? x : 0;
    input.steer.y = on ? y : 0;
    input.held = on && this.actionDown;
    input.pressed = on && this.actionPressed;
    this.actionPressed = false;
    return input;
  }
}
