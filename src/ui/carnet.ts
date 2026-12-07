import type { FishSpecies } from '../core/fish';
import { fishSprite } from '../render/fishArt';
import { el, esc } from './dom';

/**
 * Pièces du carnet de pêche : la feuille à spirale, le ruban adhésif, les choses collées
 * et le flotteur des gros bouchons. Rien ici ne touche au jeu : ce n'est que de l'habillage.
 */

const DPR = (): number => Math.min(2, window.devicePixelRatio || 1);

/** Feuille de carnet décorative, glissée derrière un écran ; elle ne prend aucun toucher. */
export function feuille(): HTMLElement {
  const f = el('div', 'feuille page');
  f.setAttribute('aria-hidden', 'true');
  return f;
}

/** Colle un élément (photo, prise) sur la page avec deux bouts de ruban adhésif. */
export function colle(node: HTMLElement, cls = ''): HTMLElement {
  const box = el('div', cls ? `colle ${cls}` : 'colle');
  const a = el('i', 'ruban');
  const b = el('i', 'ruban b');
  a.setAttribute('aria-hidden', 'true');
  b.setAttribute('aria-hidden', 'true');
  box.append(a, node, b);
  return box;
}

/** Prise collée et annotée à la main : le dessin du poisson, son nom et sa taille. */
export function specimen(f: FishSpecies, cssWidth: number): HTMLElement {
  const fig = el('figure', 'specimen');
  fig.append(colle(fishSprite(f, Math.round(cssWidth * DPR()))));
  fig.append(el('figcaption', '', `${esc(f.name)}<small>${f.sizeCm[0]} à ${f.sizeCm[1]} cm</small>`));
  return fig;
}

/** Corps d'un gros bouchon : sur l'accueil c'est lui qui danse, le bouton autour reste immobile (cible tactile stable). */
export const flotte = (label: string): string => `<span class="flotte">${label}</span>`;
