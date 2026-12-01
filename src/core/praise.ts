import { holdCapacity, nextUpgradePrice, UPGRADES } from './economy';
import { FISH, getFish, sellValue } from './fish';
import { hashString } from './rng';
import type { GameState } from './state';
import type { UpgradeKind } from './types';

/**
 * Mots de la prise et de l'échec : un titre qui change d'une prise à l'autre, une phrase qui nomme
 * la performance, puis ce qui attend le joueur (affiché en dernier). Aucune règle de jeu ici.
 */
export const CATCH_TITLES = [
  'Belle prise !',
  'Bien ferré !',
  'Quelle pêche !',
  'Le lagon te sourit',
  'Joli coup de ligne',
  'Prise du jour !',
  'Ça valait l’attente',
  'Pêcheur de talent',
] as const;

/** Taille lisible : « 38,5 cm » ou « 1,20 m ». */
export const fmtSize = (cm: number): string => (cm >= 100 ? `${(cm / 100).toFixed(2).replace('.', ',')} m` : `${cm.toFixed(1).replace('.', ',')} cm`);

/** Titre de la fenêtre de prise : il dépend du rang de la prise et de l'espèce, donc il varie. */
export function catchTitle(caughtSoFar: number, fishId: string): string {
  return CATCH_TITLES[(hashString(fishId) + caughtSoFar) % CATCH_TITLES.length] as string;
}

/** Une phrase qui nomme ce que le joueur vient de réussir (espèce neuve, record, taille). */
export function performanceLine(s: GameState, fishId: string, sizeCm: number, isNew: boolean, record: boolean): string {
  const f = getFish(fishId);
  const size = fmtSize(sizeCm);
  if (f.legendary) return 'La lueur du phare, enfin entre tes mains.';
  if (isNew) {
    const found = Object.keys(s.bestiary).length;
    return `Nouvelle espèce : ${found} sur ${FISH.length} au bestiaire.`;
  }
  if (record) return `Nouveau record pour l’espèce : ${size}.`;
  const [lo, hi] = f.sizeCm;
  const t = hi > lo ? (sizeCm - lo) / (hi - lo) : 0.5;
  if (t >= 0.75) return `${size} : parmi les plus grands de son espèce.`;
  if (t >= 0.35) return `${size} : une belle taille, ${sellValue(fishId, sizeCm)} pièces au port.`;
  return `${size} : un jeune, il grandira encore.`;
}

/** Ce qui attend le joueur, toujours montré en dernier : l'amélioration la plus proche, sinon le bestiaire. */
export function nextReward(s: GameState): string {
  const cap = holdCapacity(s.upgrades.cale);
  if (s.hold.length >= cap) return 'Cale pleine : rentre vendre ta pêche au port.';
  const value = s.coins + s.hold.reduce((a, c) => a + sellValue(c.fishId, c.sizeCm), 0);
  let best: { kind: UpgradeKind; price: number } | null = null;
  for (const kind of Object.keys(UPGRADES) as UpgradeKind[]) {
    const price = nextUpgradePrice(s.upgrades, kind);
    if (price !== null && (!best || price < best.price)) best = { kind, price };
  }
  if (best) {
    const name = UPGRADES[best.kind].tiers[s.upgrades[best.kind] + 1]?.name ?? UPGRADES[best.kind].label;
    if (value >= best.price) return `De quoi t’offrir : ${name}. Vends ta pêche au port !`;
    return `Encore ${best.price - value} pièces pour : ${name}.`;
  }
  const left = FISH.length - Object.keys(s.bestiary).length;
  return left > 0 ? `Encore ${left} espèce${left > 1 ? 's' : ''} à découvrir.` : 'Bestiaire complet : le lagon n’a plus de secret pour toi.';
}

export type LostReason = 'snapped' | 'escaped' | 'missed';

/** Échec court : ce qui s'est passé, la règle à retenir, et la relance en un toucher. */
export const LOST: Record<LostReason, string> = {
  snapped: 'Crac, la ligne a cassé : relâche quand la tension rougit. Touche « Relancer ».',
  escaped: 'Il s’est échappé : la ligne est restée molle trop longtemps. Touche « Relancer ».',
  missed: 'Trop tard, il a filé : ferre dès que le « ! » apparaît. Touche « Relancer ».',
};
