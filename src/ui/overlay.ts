import { button, el } from './dom';

/** Une seule fenêtre à la fois ; le jeu se met en pause tant qu'elle est ouverte. */
export class Overlay {
  private current: HTMLElement | null = null;
  private onClose: (() => void) | null = null;
  private toasts = el('div', 'toasts');
  /** Instant du dernier appui (doigt, souris, stylet) et de la dernière ouverture de fenêtre. */
  private lastPointerDown = -Infinity;
  private openedAt = 0;

  constructor(private readonly root: HTMLElement) {
    root.append(this.toasts);
    window.addEventListener('pointerdown', (e) => {
      this.lastPointerDown = e.timeStamp;
    }, true);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.current?.dataset.closable === '1') {
        e.stopImmediatePropagation();
        this.dismiss();
      }
    });
    // Tab reste dans la fenêtre ouverte : sinon le focus filait vers les boutons du jeu, derrière.
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !this.current) return;
      const items = this.focusables();
      if (!items.length) return;
      const first = items[0] as HTMLElement;
      const last = items[items.length - 1] as HTMLElement;
      const active = document.activeElement;
      const inside = active instanceof Node && this.current.contains(active);
      if (!inside || (e.shiftKey ? active === first || !items.includes(active as HTMLElement) : active === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    });
  }

  /** Éléments atteignables au clavier dans la fenêtre ouverte (un seul bouton radio par groupe compte peu : seuls les bords servent). */
  focusables(): HTMLElement[] {
    if (!this.current) return [];
    const all = this.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
    const out: HTMLElement[] = [];
    for (const n of all) if (n.offsetParent !== null || n === document.activeElement) out.push(n);
    return out;
  }

  get open(): boolean {
    return this.current !== null;
  }

  get name(): string {
    return this.current?.dataset.name ?? '';
  }

  /** Fenêtre ouverte (pour reconnaître un changement d'écran). */
  get node(): HTMLElement | null {
    return this.current;
  }

  /** Comme Échap : referme la fenêtre si elle se referme d'habitude (pas l'écran titre ni l'histoire). */
  dismiss(): void {
    if (this.current?.dataset.closable === '1') this.close();
  }

  /** Fenêtre de panneau classique avec bouton de fermeture. */
  panel(name: string, content: HTMLElement[], onClose?: () => void, closable = true): HTMLElement {
    const panel = el('div', 'panel page');
    if (closable) {
      const x = button('×', 'close', () => this.close());
      x.setAttribute('aria-label', 'Fermer');
      panel.append(x);
    }
    panel.append(...content);
    const veil = el('div', 'veil');
    veil.append(panel);
    if (closable) {
      veil.addEventListener('click', (e) => {
        if (e.target === veil) this.close();
      });
    }
    this.show(name, veil, onClose, closable);
    return panel;
  }

  show(name: string, node: HTMLElement, onClose?: () => void, closable = true): void {
    this.close(true);
    node.dataset.name = name;
    node.dataset.closable = closable ? '1' : '0';
    // Clic fantôme : un tapotement bref sur « Accoster » ouvre le port avant que le navigateur
    // n'envoie le clic du même doigt, qui tombait alors sur la fenêtre neuve (« Reprendre la mer »,
    // fond qui ferme…). Un clic dont l'appui a commencé avant l'ouverture est ignoré ;
    // le clavier (detail = 0) n'est pas concerné.
    this.openedAt = performance.now();
    node.addEventListener('click', (e) => {
      if (e.detail > 0 && this.lastPointerDown < this.openedAt) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, true);
    this.current = node;
    this.onClose = onClose ?? null;
    this.root.append(node);
    // On focalise la fenêtre elle-même : relâcher Espace ne doit pas cliquer un bouton par accident.
    const target = node.querySelector<HTMLElement>('.panel') ?? node;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }

  close(silent = false): void {
    if (!this.current) return;
    this.current.remove();
    this.current = null;
    const cb = this.onClose;
    this.onClose = null;
    if (!silent && cb) cb();
  }

  toast(text: string): void {
    const t = el('div', 'toast');
    t.textContent = text;
    this.toasts.append(t);
    while (this.toasts.children.length > 3) this.toasts.firstElementChild?.remove();
    setTimeout(() => t.remove(), 3300);
  }
}
