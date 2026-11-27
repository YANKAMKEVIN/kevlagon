import type { Input } from '../core/types';

const KEYS_UP = ['ArrowUp', 'KeyW', 'KeyZ'];
const KEYS_DOWN = ['ArrowDown', 'KeyS'];
const KEYS_LEFT = ['ArrowLeft', 'KeyA', 'KeyQ'];
const KEYS_RIGHT = ['ArrowRight', 'KeyD'];
const KEYS_ACTION = ['Space', 'KeyE', 'Enter'];

/** Rassemble clavier, souris, joystick tactile et bouton d'action en une seule entrée abstraite. */
export class Controls {
  private keys = new Set<string>();
  private actionDown = false;
  private actionPressed = false;
  private stick: { id: number; ox: number; oy: number; x: number; y: number } | null = null;
  private stickEl: HTMLDivElement;
  private knob: HTMLElement;
  onHotkey: (code: string) => void = () => {};
  enabled = true;

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    this.stickEl = document.createElement('div');
    this.stickEl.className = 'stick';
    this.knob = document.createElement('i');
    this.stickEl.append(this.knob);
    root.append(this.stickEl);

    window.addEventListener('keydown', (e) => {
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
    if (!this.stick) return { x: 0, y: 0 };
    // Souris : on vise le pointeur depuis le centre de l'écran (le bateau).
    const fromCenter = this.mouseMode && !this.stickEl.classList.contains('on');
    const ox = fromCenter ? window.innerWidth / 2 : this.stick.ox;
    const oy = fromCenter ? window.innerHeight / 2 : this.stick.oy;
    const dx = this.stick.x - ox;
    const dy = this.stick.y - oy;
    const len = Math.hypot(dx, dy);
    const max = fromCenter ? 140 : 50;
    if (len < 6) return { x: 0, y: 0 };
    const m = Math.min(1, len / max);
    return { x: (dx / len) * m, y: (dy / len) * m };
  }

  press(): void {
    if (!this.enabled) return;
    this.actionPressed = true;
    this.actionDown = true;
  }

  release(): void {
    this.actionDown = false;
  }

  /** Lit l'entrée de la frame et consomme l'appui ponctuel. */
  read(): Input {
    const has = (codes: string[]): boolean => codes.some((c) => this.keys.has(c));
    let x = (has(KEYS_RIGHT) ? 1 : 0) - (has(KEYS_LEFT) ? 1 : 0);
    let y = (has(KEYS_DOWN) ? 1 : 0) - (has(KEYS_UP) ? 1 : 0);
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    } else {
      const v = this.stickVector();
      x = v.x;
      y = v.y;
    }
    const input: Input = { steer: { x, y }, held: this.actionDown, pressed: this.actionPressed };
    this.actionPressed = false;
    if (!this.enabled) return { steer: { x: 0, y: 0 }, held: false, pressed: false };
    return input;
  }
}
