import { getFish, sellValue } from '../core/fish';
import type { GameState } from '../core/state';
import { ENDING, INTRO } from '../core/story';
import { fishSprite } from '../render/fishArt';
import { backdrop, banner, preloadArt } from './art';
import { button, el, esc, fmtSize } from './dom';
import type { Overlay } from './overlay';

const DPR = (): number => Math.min(2, window.devicePixelRatio || 1);

export function openTitle(ov: Overlay, canContinue: boolean, onContinue: () => void, onNew: () => void, onSettings?: () => void): void {
  const box = el('div', 'title');
  backdrop(box, 'titre', 'titre_portrait');
  preloadArt();
  const inner = el('div');
  const logo = el('h1', 'logo', '<span class="logo-la" aria-hidden="true">La</span><span aria-hidden="true">Veilleuse</span>');
  logo.setAttribute('aria-label', 'La Veilleuse');
  inner.append(logo);
  inner.append(el('p', 'tagline', 'Pêche paisible, archipel mystérieux, phare éteint.'));
  const menu = el('div', 'menu');
  if (canContinue) menu.append(button('Continuer', 'btn primary', () => { ov.close(true); onContinue(); }));
  menu.append(button(canContinue ? 'Nouvelle partie' : 'Lever l’ancre', canContinue ? 'btn' : 'btn primary', () => { ov.close(true); onNew(); }));
  if (onSettings) menu.append(button('Réglages', 'btn', () => { ov.close(true); onSettings(); }));
  inner.append(menu);
  inner.append(el('p', 'credit', 'Clavier : flèches ou ZQSD, Espace · Tactile : glisse pour naviguer, gros bouton pour agir'));
  box.append(inner);
  ov.show('title', box, undefined, false);
}

export function openStory(ov: Overlay, name: string, lines: readonly string[], cta: string, extra: HTMLElement | null, onDone: () => void): void {
  const box = el('div', `title ${name === 'ending' ? 'ending' : ''}`);
  backdrop(box, name === 'ending' ? 'fin' : 'phare');
  const inner = el('div');
  const story = el('div', 'story');
  lines.forEach((l, i) => {
    const p = el('p');
    p.textContent = l;
    p.style.animationDelay = `${i * 0.9}s`;
    story.append(p);
  });
  inner.append(story);
  if (extra) inner.append(extra);
  const go = button(cta, 'btn primary', () => ov.close());
  const menu = el('div', 'menu');
  menu.append(go);
  inner.append(menu);
  box.append(inner);
  ov.show(name, box, onDone, false);
}

export const openIntro = (ov: Overlay, onDone: () => void): void => openStory(ov, 'intro', INTRO, 'Hisser la voile', null, onDone);

export function openEnding(ov: Overlay, s: GameState, onDone: () => void): void {
  const min = Math.round(s.stats.playSeconds / 60);
  const stats = el('p', 'tagline', `${s.stats.caught} prises · ${Object.keys(s.bestiary).length} espèces · ${s.clock.day} jours · ${min} min`);
  openStory(ov, 'ending', ENDING, 'Continuer à pêcher', stats, onDone);
}

export function openCatch(ov: Overlay, fishId: string, sizeCm: number, isNew: boolean, record: boolean, released: boolean, onClose: () => void): void {
  const f = getFish(fishId);
  const box = el('div', 'catch');
  if (isNew) box.append(el('span', 'badge', 'Nouvelle espèce !'));
  else if (record) box.append(el('span', 'badge', 'Nouveau record !'));
  box.append(el('h2', '', esc(f.name)));
  if (f.legendary) box.append(banner('opaline', 'hero'));
  else box.append(fishSprite(f, Math.round(300 * DPR())));
  const stats = el('div', 'stats');
  stats.innerHTML = `<span><b>${fmtSize(sizeCm)}</b>taille</span>${f.legendary ? '' : `<span><b>${sellValue(fishId, sizeCm)}</b>pièces</span>`}`;
  box.append(stats);
  box.append(el('p', 'sub', `<i>« ${esc(f.lore)} »</i>`));
  if (released) box.append(el('p', 'sub', 'Ta cale est pleine : tu le relâches. Il s’en souviendra.'));
  const foot = el('div', 'row panel-foot center');
  foot.append(button('Super !', 'btn primary', () => ov.close()));
  ov.panel('catch', [box, foot], onClose);
}

export function openPause(ov: Overlay, onResume: () => void, onTitle: () => void, onSettings?: () => void): void {
  const head = el('div', '', '<h2>Pause</h2><p class="sub">La partie est sauvegardée automatiquement.</p>');
  const help = el(
    'div',
    'hint',
    '<b>Pêcher :</b> lance, attends le « ! », ferre vite, puis maintiens pour mouliner et relâche quand la tension monte.<br><b>Nuit :</b> certains poissons et bouteilles n’apparaissent qu’à la lanterne.<br><b>Raccourcis :</b> B bestiaire · J journal · M son · Échap pause',
  );
  const row = el('div', 'row');
  row.style.marginTop = '16px';
  row.append(button('Reprendre', 'btn primary', () => ov.close()));
  if (onSettings) row.append(button('Réglages', 'btn', () => { ov.close(true); onSettings(); }));
  row.append(button('Écran titre', 'btn', () => { ov.close(true); onTitle(); }));
  ov.panel('pause', [head, help, row], onResume);
}
