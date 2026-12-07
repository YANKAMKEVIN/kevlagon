import { getFish, sellValue } from '../core/fish';
import { catchTitle, nextReward, performanceLine } from '../core/praise';
import type { GameState } from '../core/state';
import { ENDING, INTRO } from '../core/story';
import { fishSprite } from '../render/fishArt';
import { backdrop, banner, preloadArt } from './art';
import { colle, feuille, flotte, specimen } from './carnet';
import { button, el, esc, fmtSize } from './dom';
import type { Overlay } from './overlay';

const DPR = (): number => Math.min(2, window.devicePixelRatio || 1);

/** Espèce collée sur la page d'accueil : toujours la même (rien d'aléatoire dans l'habillage). */
const COVER_FISH = 'clown';

/**
 * Écran titre : le carnet de pêche ouvert devant la peinture. Un seul gros bouchon sous le pouce
 * (« Continuer » ou « Lever l’ancre »), le reste en petits bouchons en dessous.
 */
export function openTitle(ov: Overlay, canContinue: boolean, onContinue: () => void, onNew: () => void, onSettings?: () => void): void {
  const box = el('div', 'title home');
  backdrop(box, 'titre', 'titre_portrait');
  preloadArt();
  const inner = el('div', 'title-in');
  const head = el('div', 'title-head');
  const logo = el('h1', 'logo', '<span class="logo-la" aria-hidden="true">La</span><span aria-hidden="true">Veilleuse</span>');
  logo.setAttribute('aria-label', 'La Veilleuse');
  head.append(el('p', 'title-kicker', 'Carnet de pêche · Lagon-Clair'), logo, el('p', 'tagline', 'Pêche paisible, archipel mystérieux, phare éteint.'), specimen(getFish(COVER_FISH), 132));
  const play = el('div', 'menu title-play');
  play.append(canContinue
    ? button(flotte('Continuer'), 'btn primary big', () => { ov.close(true); onContinue(); })
    : button(flotte('Lever l’ancre'), 'btn primary big', () => { ov.close(true); onNew(); }));
  const more = el('div', 'title-more');
  const quiet = el('div', 'row');
  if (canContinue) quiet.append(button('Nouvelle partie', 'btn quiet', () => { ov.close(true); onNew(); }));
  if (onSettings) quiet.append(button('Réglages', 'btn quiet', () => { ov.close(true); onSettings(); }));
  more.append(quiet, el('p', 'credit', 'Clavier : flèches ou ZQSD, Espace · Tactile : glisse pour naviguer, gros bouchon pour agir'));
  inner.append(feuille(), head, play, more);
  box.append(inner);
  ov.show('title', box, undefined, false);
}

export function openStory(ov: Overlay, name: string, lines: readonly string[], cta: string, extra: HTMLElement | null, onDone: () => void): void {
  const box = el('div', `title recit ${name === 'ending' ? 'ending' : ''}`);
  backdrop(box, name === 'ending' ? 'fin' : 'phare');
  const inner = el('div', 'title-in');
  const story = el('div', 'story');
  lines.forEach((l, i) => {
    const p = el('p');
    p.textContent = l;
    p.style.animationDelay = `${i * 0.9}s`;
    story.append(p);
  });
  inner.append(feuille(), story);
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

/** Prise : titre qui varie, performance nommée, puis la prochaine récompense, en file toutes les 300 ms. */
export function openCatch(ov: Overlay, s: GameState, fishId: string, sizeCm: number, isNew: boolean, record: boolean, released: boolean, onClose: () => void): void {
  const f = getFish(fishId);
  const box = el('div', 'catch');
  const items: HTMLElement[] = [el('p', 'kicker', esc(catchTitle(s.stats.caught, fishId)))];
  if (isNew) items.push(el('span', 'badge', '★ Nouvelle espèce'));
  else if (record) items.push(el('span', 'badge', '▲ Nouveau record'));
  items.push(el('h2', '', esc(f.name)));
  items.push(colle(f.legendary ? banner('opaline', 'hero') : fishSprite(f, Math.round(260 * DPR()))));
  const stats = el('div', 'stats');
  stats.innerHTML = `<span><b>${fmtSize(sizeCm)}</b>taille</span>${f.legendary ? '' : `<span><b>${sellValue(fishId, sizeCm)}</b>pièces</span>`}`;
  items.push(stats, el('p', 'perf', esc(performanceLine(s, fishId, sizeCm, isNew, record))));
  items.push(el('p', 'sub', `<i>« ${esc(f.lore)} »</i>`));
  if (released) items.push(el('p', 'sub', 'Ta cale est pleine : tu le relâches. Il s’en souviendra.'));
  if (!f.legendary) items.push(el('p', 'reward', esc(nextReward(s))));
  items.forEach((n, i) => {
    n.classList.add('enter');
    n.style.setProperty('--i', String(i));
  });
  box.append(...items);
  const foot = el('div', 'row panel-foot center');
  foot.append(button('Coller au carnet', 'btn primary', () => ov.close()));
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
