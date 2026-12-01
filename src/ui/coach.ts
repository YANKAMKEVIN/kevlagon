import { GUIDE_TIP, HAND_PATH, type GuideStep } from '../core/guide';
import { el } from './dom';

/** Point d'écran réutilisé (aucune allocation par image). */
export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * Main fantôme du premier geste : elle montre le glisser sur la mer autour de la barque,
 * puis le bouton « Pêcher ». La cible reste éclairée, le reste est assombri par un voile.
 * Tout le calque laisse passer les touchers (`pointer-events: none`).
 */
export class Coach {
  readonly root = el('div', 'coach');
  private readonly tip = el('p', 'coach-tip');
  private readonly hand = el('div', 'coach-hand');
  private readonly at: ScreenPoint = { x: 0, y: 0 };
  private step: GuideStep = null;
  private x = -1e4;
  private y = -1e4;
  private readonly touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  constructor(
    private readonly action: HTMLElement,
    private readonly boatAt: (out: ScreenPoint) => void,
  ) {
    this.root.hidden = true;
    this.tip.setAttribute('role', 'status');
    this.hand.setAttribute('aria-hidden', 'true');
    this.hand.innerHTML = `<svg viewBox="0 0 64 64" width="64" height="64"><path d="${HAND_PATH}"/></svg>`;
    this.root.append(el('div', 'coach-veil'), this.hand, this.tip);
    window.addEventListener('resize', () => {
      this.x = -1e4;
    });
  }

  get current(): GuideStep {
    return this.step;
  }

  /** Appelé à chaque image : n'écrit dans le DOM que ce qui change. */
  update(step: GuideStep): void {
    if (step !== this.step) {
      this.step = step;
      this.root.hidden = step === null;
      if (step) {
        this.root.dataset.step = step;
        this.tip.textContent = GUIDE_TIP[step][this.touch ? 'doigt' : 'clavier'];
      }
      this.x = -1e4;
    }
    if (!step) return;
    if (step === 'naviguer') {
      this.boatAt(this.at);
    } else if (this.x < -1e3) {
      const r = this.action.getBoundingClientRect();
      this.at.x = r.left + r.width / 2;
      this.at.y = r.top + r.height / 2;
    } else {
      return;
    }
    if (Math.abs(this.at.x - this.x) < 2 && Math.abs(this.at.y - this.y) < 2) return;
    this.x = this.at.x;
    this.y = this.at.y;
    this.root.style.setProperty('--x', `${Math.round(this.x)}px`);
    this.root.style.setProperty('--y', `${Math.round(this.y)}px`);
  }
}
