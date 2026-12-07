import { formatClock, isNight } from '../core/clock';
import { holdCapacity } from '../core/economy';
import { contextAction, type ContextAction } from '../core/game';
import type { GameState } from '../core/state';
import { ZONE_LABEL, zoneAtPx, type World } from '../core/world';
import { button, el } from './dom';
import { ICON } from './icons';

const ACTION_LABEL: Record<ContextAction, string> = { port: 'Accoster', bottle: 'Ramasser', fish: 'Pêcher', none: '' };

export interface HudHandlers {
  bestiary(): void;
  journal(): void;
  sound(): boolean;
  pause(): void;
  actionDown(): void;
  actionUp(): void;
}

/** Interface en jeu : étiquettes (pièces, heure, cale), bouchons et bande du moulinet. */
export class Hud {
  readonly root = el('div');
  private coins = el('span', 'chip');
  private clock = el('span', 'chip');
  private hold = el('span', 'chip');
  private zone = el('span', 'chip zone');
  private action: HTMLButtonElement;
  /** Corps du bouchon : il porte le libellé ; immobile en mer (aucune animation d'habillage pendant la partie). */
  private float = el('span', 'flotte');
  private reel = el('div', 'reel hidden');
  private tension = el('b');
  private distance = el('b');
  private reelLabel = el('div', 'label');
  private journalDot = el('i', 'dot');
  private cache = '';

  constructor(
    private readonly world: World,
    h: HudHandlers,
  ) {
    const top = el('div', 'hud');
    const chips = el('div', 'chips');
    chips.append(this.coins, this.clock, this.hold, this.zone);
    const tools = el('div', 'tools');
    const best = button(ICON.book, 'icon-btn', h.bestiary);
    best.setAttribute('aria-label', 'Bestiaire (B)');
    const jour = button(ICON.bottle, 'icon-btn', h.journal);
    jour.setAttribute('aria-label', 'Journal (J)');
    jour.append(this.journalDot);
    this.journalDot.hidden = true;
    const snd = button(ICON.sound, 'icon-btn', () => {
      snd.innerHTML = h.sound() ? ICON.sound : ICON.mute;
    });
    snd.setAttribute('aria-label', 'Son (M)');
    const pause = button(ICON.pause, 'icon-btn', h.pause);
    pause.setAttribute('aria-label', 'Pause (Échap)');
    tools.append(best, jour, snd, pause);
    top.append(chips, tools);

    this.action = el('button', 'action');
    this.action.type = 'button';
    this.action.setAttribute('aria-label', 'Action (Espace)');
    this.action.append(this.float);
    const down = (e: Event): void => {
      e.preventDefault();
      this.action.classList.add('held');
      h.actionDown();
    };
    const up = (e: Event): void => {
      e.preventDefault();
      this.action.classList.remove('held');
      h.actionUp();
    };
    this.action.addEventListener('pointerdown', down);
    this.action.addEventListener('pointerup', up);
    this.action.addEventListener('pointercancel', up);
    this.action.addEventListener('pointerleave', up);
    this.action.addEventListener('contextmenu', (e) => e.preventDefault());

    const t = el('div', 'bar tension');
    t.append(this.tension);
    const d = el('div', 'bar distance');
    d.append(this.distance);
    this.reel.append(this.reelLabel, t, d);
    this.root.append(top, this.reel, this.action);
  }

  /** Gros bouton d'action (cible de la main fantôme). */
  get actionButton(): HTMLButtonElement {
    return this.action;
  }

  setJournalDot(on: boolean): void {
    this.journalDot.hidden = !on;
  }

  update(s: GameState): void {
    const night = isNight(s.clock.hour);
    const cap = holdCapacity(s.upgrades.cale);
    const zone = ZONE_LABEL[zoneAtPx(this.world, s.boat.x, s.boat.y)];
    const key = `${s.coins}|${formatClock(s.clock.hour)}|${s.clock.day}|${s.hold.length}|${zone}`;
    if (key !== this.cache) {
      this.cache = key;
      this.coins.innerHTML = `${ICON.coin}${s.coins}`;
      this.clock.innerHTML = `${night ? ICON.moon : ICON.sun}Jour ${s.clock.day} · ${formatClock(s.clock.hour)}`;
      // Cale pleine : la couleur ne suffit pas, le mot « pleine » l'accompagne.
      const full = s.hold.length >= cap;
      this.hold.innerHTML = `${ICON.fish}${s.hold.length}/${cap}${full ? ' · pleine' : ''}`;
      this.hold.classList.toggle('warn', full);
      this.zone.textContent = zone;
    }
    this.updateAction(s);
    this.updateReel(s);
  }

  private updateAction(s: GameState): void {
    const a = this.action;
    let label = '';
    let pulse = false;
    if (s.mode === 'fish') {
      const p = s.fishing.phase;
      label = p === 'idle' ? 'Lancer' : p === 'waiting' ? 'Ramener' : p === 'bite' ? 'Ferrer !' : p === 'reeling' ? 'Maintenir' : 'Relancer';
      pulse = p === 'bite';
    } else if (s.mode === 'sail') {
      label = ACTION_LABEL[contextAction(s, this.world)];
    }
    if (this.float.textContent !== label) this.float.textContent = label;
    a.classList.toggle('hidden', !label);
    a.classList.toggle('pulse', pulse);
  }

  private updateReel(s: GameState): void {
    const f = s.fishing;
    const show = s.mode === 'fish' && f.phase === 'reeling';
    this.reel.classList.toggle('hidden', !show);
    if (f.phase !== 'reeling') return;
    // Le cache glisse vers la droite et découvre le lavis : transform seul, pas de largeur animée.
    this.tension.style.transform = `translateX(${Math.min(100, f.tension * 100).toFixed(1)}%)`;
    this.distance.style.transform = `translateX(${Math.max(0, (1 - f.distance) * 100).toFixed(1)}%)`;
    this.reel.classList.toggle('danger', f.tension > 0.82);
    const txt = f.surge > 0 ? 'Il tire ! Relâche…' : f.tension > 0.82 ? 'La ligne va casser !' : 'Maintiens pour mouliner, relâche pour souffler';
    if (this.reelLabel.dataset.t !== txt) {
      this.reelLabel.dataset.t = txt;
      this.reelLabel.innerHTML = `<span>${txt}</span><span>Tension</span>`;
    }
  }
}
