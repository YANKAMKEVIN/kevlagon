import { MOTIONS, QUALITIES, type Motion, type Quality, type Settings } from '../core/settings';
import { button, el } from './dom';
import type { Overlay } from './overlay';

const QUALITY_LABEL: Record<Quality, string> = {
  auto: 'Automatique',
  haute: 'Haute',
  economie: 'Économie',
};
const QUALITY_HELP: Record<Quality, string> = {
  auto: 'Choisie selon ton appareil.',
  haute: 'Image nette, reflets, bancs de poissons et sillage.',
  economie: 'Moins de pixels et d’effets : la batterie dure plus longtemps.',
};
const MOTION_LABEL: Record<Motion, string> = {
  auto: 'Comme mon appareil',
  reduits: 'Réduits',
  complets: 'Complets',
};
const MOTION_HELP: Record<Motion, string> = {
  auto: 'Suit le réglage « réduire les animations » du système.',
  reduits: 'L’eau, les palmiers et la barque cessent de tanguer ; pas de clignotements.',
  complets: 'Toutes les animations, même si le système en demande moins.',
};

function group<T extends string>(name: string, legend: string, values: readonly T[], labels: Record<T, string>, help: Record<T, string>, current: T, pick: (v: T) => void): HTMLFieldSetElement {
  const fs = el('fieldset', 'choices');
  fs.append(el('legend', '', legend));
  for (const v of values) {
    const label = el('label', 'choice');
    const input = el('input');
    input.type = 'radio';
    input.name = name;
    input.value = v;
    input.checked = v === current;
    input.addEventListener('change', () => input.checked && pick(v));
    const text = el('span', '', `<b>${labels[v]}</b><small>${help[v]}</small>`);
    label.append(input, text);
    fs.append(label);
  }
  return fs;
}

/** Fenêtre des réglages d'affichage ; chaque choix s'applique tout de suite. */
export function openSettings(ov: Overlay, current: Settings, onChange: (s: Settings) => void, onBack: () => void, status: () => string): void {
  const s: Settings = { ...current };
  const head = el('div', '', '<h2>Réglages</h2><p class="sub">Affichage et confort. Ta partie n’est pas touchée.</p>');
  const info = el('p', 'sub settings-status');
  info.setAttribute('aria-live', 'polite');
  const refresh = (): void => {
    info.textContent = status();
  };
  const apply = (): void => {
    onChange({ ...s });
    refresh();
  };
  const quality = group('quality', 'Qualité graphique', QUALITIES, QUALITY_LABEL, QUALITY_HELP, s.quality, (v) => {
    s.quality = v;
    apply();
  });
  const motion = group('motion', 'Mouvements', MOTIONS, MOTION_LABEL, MOTION_HELP, s.motion, (v) => {
    s.motion = v;
    apply();
  });
  const grid = el('div', 'settings-grid');
  grid.append(quality, motion);
  // Pied collant : « Retour » reste à l'écran même quand la fenêtre défile (petit écran, paysage).
  const foot = el('div', 'row panel-foot');
  foot.append(button('Retour', 'btn primary', () => ov.close()));
  refresh();
  ov.panel('settings', [head, grid, info, foot], onBack).classList.add('wide');
}
