import { isNight } from '../core/clock';
import { holdCapacity, maxTier, nextUpgradePrice, UPGRADES } from '../core/economy';
import { FISH, type FishSpecies, getFish, sellValue } from '../core/fish';
import { legendReady, type PortCommand } from '../core/game';
import type { GameState } from '../core/state';
import { journalHint, KEEPER, LETTERS } from '../core/story';
import type { UpgradeKind } from '../core/types';
import { ZONE_LABEL, type World } from '../core/world';
import { fishSprite } from '../render/fishArt';
import { banner } from './art';
import { colle } from './carnet';
import { button, el, esc, fmtSize } from './dom';
import { ICON } from './icons';
import type { Overlay } from './overlay';

const DPR = (): number => Math.min(2, window.devicePixelRatio || 1);

export function openPort(ov: Overlay, s: GameState, run: (c: PortCommand) => void, onLeave: () => void): void {
  const render = (): HTMLElement[] => {
    const value = s.hold.reduce((a, c) => a + sellValue(c.fishId, c.sizeCm), 0);
    const head = el('div', '', `<h2>Port de Lagon-Clair</h2><p class="sub">${ICON.coin} <b>${s.coins}</b> pièces · cale ${s.hold.length}/${holdCapacity(s.upgrades.cale)}</p>`);
    const hold = el('div', 'hold-list');
    for (const c of s.hold) hold.append(el('span', '', `${esc(getFish(c.fishId).name)} · ${fmtSize(c.sizeCm)}`));
    if (!s.hold.length) hold.append(el('span', '', 'Cale vide : file pêcher !'));
    const sell = button(value ? `Vendre la pêche (+${value})` : 'Rien à vendre', 'btn primary', () => {
      run({ type: 'sell' });
      refresh();
    });
    sell.disabled = !value;
    sell.dataset.key = 'sell';
    const ups = el('div', 'upgrades');
    for (const k of Object.keys(UPGRADES) as UpgradeKind[]) ups.append(upgradeCard(s, k, () => {
      run({ type: 'buy', kind: k });
      refresh();
    }));
    const night = isNight(s.clock.hour);
    const actions = el('div', 'row panel-foot');
    const rest = button(night ? 'Dormir jusqu’au matin' : 'Attendre la nuit', 'btn', () => {
      run(night ? { type: 'sleep' } : { type: 'waitNight' });
      refresh();
    });
    rest.dataset.key = 'rest';
    actions.append(rest, button('Reprendre la mer', 'btn primary', () => ov.close()));
    const sellRow = el('div', 'row');
    sellRow.append(sell);
    return [colle(banner('port'), 'photo'), head, hold, sellRow, ups, actions];
  };
  const panel = ov.panel('port', [], onLeave);
  const refresh = (): void => {
    // Le contenu est refait après chaque achat : le focus clavier revient sur le même bouton
    // (ou sur la fenêtre s'il est devenu inactif), au lieu de tomber hors de la fenêtre.
    const active = document.activeElement;
    const key = active instanceof HTMLElement && panel.contains(active) ? active.dataset.key : undefined;
    panel.querySelectorAll(':scope > :not(.close)').forEach((n) => n.remove());
    panel.append(...render());
    if (key) refocus(panel, key);
  };
  refresh();
}

function upgradeCard(s: GameState, k: UpgradeKind, buy: () => void): HTMLElement {
  const info = UPGRADES[k];
  const tier = s.upgrades[k];
  const cur = info.tiers[tier];
  const next = info.tiers[tier + 1];
  const card = el('div', 'upg');
  const pips = Array.from({ length: maxTier(k) + 1 }, (_, i) => `<i class="${i <= tier ? 'on' : ''}"></i>`).join('');
  card.innerHTML = `<h3>${info.label} <span class="pips">${pips}</span></h3><p>${esc(cur?.name ?? '')} : ${esc(cur?.effect ?? '')}</p>`;
  if (next) {
    card.append(el('p', 'next', `Ensuite : <b>${esc(next.name)}</b>, ${esc(next.effect)}`));
    const price = nextUpgradePrice(s.upgrades, k) ?? 0;
    const b = button(`Acheter · ${price}`, 'btn', buy);
    b.dataset.key = `buy-${k}`;
    b.disabled = s.coins < price;
    card.append(b);
  } else {
    card.append(el('p', 'next', 'Au maximum.'));
  }
  return card;
}

/** Remet le focus sur le bouton marqué `key` s'il est utilisable, sinon sur la fenêtre elle-même. */
function refocus(panel: HTMLElement, key: string): void {
  const b = panel.querySelector<HTMLButtonElement>(`[data-key="${key}"]`);
  (b && !b.disabled ? b : panel).focus({ preventScroll: !b || b.disabled });
}

export function openBestiary(ov: Overlay, s: GameState, focusId?: string): void {
  const found = Object.keys(s.bestiary).length;
  const head = el('div', '', `<h2>Bestiaire</h2><p class="sub">${found} / ${FISH.length} espèces découvertes</p>`);
  const grid = el('div', 'grid');
  for (const f of FISH) {
    const entry = s.bestiary[f.id];
    const card = button('', `card ${entry ? '' : 'unknown'} ${f.legendary ? 'legend' : ''}`, () => {
      if (entry) openFishDetail(ov, s, f);
    });
    card.dataset.key = f.id;
    card.append(fishSprite(f, Math.round(120 * DPR()), !entry));
    card.append(el('b', '', entry ? esc(f.name) : '???'));
    card.append(el('small', '', `${ZONE_LABEL[f.zone]}${f.time !== 'toujours' ? ` · <span class="tag ${f.time}">${f.time}</span>` : ''}`));
    if (entry) card.append(el('small', '', `Record ${fmtSize(entry.bestCm)} · ×${entry.count}`));
    grid.append(card);
  }
  const panel = ov.panel('bestiary', [head, grid]);
  // Retour d'une fiche : le clavier reprend sur la carte du poisson qu'on regardait.
  if (focusId) refocus(panel, focusId);
}

function openFishDetail(ov: Overlay, s: GameState, f: FishSpecies): void {
  const e = s.bestiary[f.id];
  const box = el('div', 'detail');
  box.append(el('h2', '', esc(f.name)));
  box.append(colle(fishSprite(f, Math.round(300 * DPR()))));
  box.append(el('p', '', `<i>« ${esc(f.lore)} »</i>`));
  box.append(el('p', 'sub', `${ZONE_LABEL[f.zone]} · ${f.time === 'toujours' ? 'jour et nuit' : f.time} · ${fmtSize(f.sizeCm[0])} à ${fmtSize(f.sizeCm[1])}`));
  if (e) box.append(el('p', '', `Record : <b>${fmtSize(e.bestCm)}</b> · pêché ${e.count} fois`));
  const foot = el('div', 'row panel-foot center');
  foot.append(button('Retour au bestiaire', 'btn primary', () => openBestiary(ov, s, f.id)));
  ov.panel('fish', [box, foot]);
}

export function letterNode(index: number): HTMLElement {
  const l = LETTERS[index];
  const n = el('div', 'letter');
  if (!l) return n;
  n.innerHTML = `<h3>${esc(l.title)}</h3><div>${esc(l.body)}</div><div class="sign">${esc(KEEPER)}</div>`;
  return n;
}

export function openJournal(ov: Overlay, s: GameState, w: World): void {
  const head = el('div', '', `<h2>Journal de bord</h2><p class="sub">Les bouteilles d’${esc(KEEPER)} · ${s.bottles.filter(Boolean).length} / ${LETTERS.length}</p>`);
  const list = el('div', 'letters');
  s.bottles.forEach((f, i) => {
    if (f) list.prepend(letterNode(i));
  });
  const hint = el('div', 'hint', `<b>Piste :</b> ${esc(journalHint(s.bottles, legendReady(s, w), s.ended))}`);
  ov.panel('journal', [colle(banner('phare'), 'photo'), head, hint, list]);
}

export function openLetter(ov: Overlay, index: number, onClose: () => void): void {
  const head = el('div', '', `<h2>Une bouteille à la mer !</h2><p class="sub">Un message roulé à l’intérieur…</p>`);
  const l = LETTERS[index];
  const hint = el('div', 'hint', `<b>Piste :</b> ${esc(l?.hint ?? '')}`);
  const ok = button('Ranger dans le journal', 'btn primary', () => ov.close());
  const row = el('div', 'row panel-foot');
  row.append(ok);
  ov.panel('letter', [colle(banner('phare'), 'photo'), head, letterNode(index), hint, row], onClose);
}
