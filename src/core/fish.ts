import type { TimeOfDay, ZoneId } from './types';

export type FishShape = 'fuseau' | 'rond' | 'plat' | 'anguille' | 'lune' | 'raie';
export type FishPattern = 'uni' | 'rayures' | 'taches' | 'lueur' | 'degrade';

export interface FishSpecies {
  readonly id: string;
  readonly name: string;
  readonly zone: ZoneId;
  readonly time: TimeOfDay | 'toujours';
  /** 1 commun … 4 très rare. */
  readonly rarity: 1 | 2 | 3 | 4;
  /** Niveau de canne minimal pour le ferrer. */
  readonly minRod: number;
  /** Force du poisson pendant le moulinet, 0..1. */
  readonly power: number;
  readonly price: number;
  readonly sizeCm: readonly [number, number];
  readonly shape: FishShape;
  readonly pattern: FishPattern;
  /** Corps, ventre, nageoires. */
  readonly colors: readonly [string, string, string];
  readonly lore: string;
  readonly legendary?: boolean;
}

export const LEGEND_ID = 'opaline';

export const FISH: readonly FishSpecies[] = [
  // Lagon
  { id: 'sardine', name: 'Sardine perlée', zone: 'lagon', time: 'toujours', rarity: 1, minRod: 0, power: 0.15, price: 8, sizeCm: [12, 20], shape: 'fuseau', pattern: 'degrade', colors: ['#5f8fb0', '#e8f1f4', '#9dbcd0'], lore: 'Elle voyage en bancs si serrés qu’on les prend pour un nuage sous l’eau.' },
  { id: 'gobie', name: 'Gobie des sables', zone: 'lagon', time: 'jour', rarity: 1, minRod: 0, power: 0.18, price: 10, sizeCm: [6, 14], shape: 'rond', pattern: 'taches', colors: ['#d8b98a', '#f4e6cc', '#b08a5a'], lore: 'Il creuse un terrier et le partage volontiers avec une crevette.' },
  { id: 'demoiselle', name: 'Demoiselle azur', zone: 'lagon', time: 'jour', rarity: 2, minRod: 0, power: 0.22, price: 18, sizeCm: [7, 12], shape: 'rond', pattern: 'uni', colors: ['#2f7de0', '#7fc4ff', '#ffd23f'], lore: 'Minuscule et têtue, elle défend son corail contre des poissons dix fois plus gros.' },
  { id: 'mulet', name: 'Mulet doré', zone: 'lagon', time: 'toujours', rarity: 2, minRod: 0, power: 0.3, price: 24, sizeCm: [25, 45], shape: 'fuseau', pattern: 'rayures', colors: ['#a3a27a', '#efe9c9', '#c9a54a'], lore: 'On dit qu’il saute hors de l’eau pour regarder les bateaux passer.' },
  { id: 'luciole', name: 'Lucibulle', zone: 'lagon', time: 'nuit', rarity: 2, minRod: 0, power: 0.2, price: 30, sizeCm: [5, 9], shape: 'rond', pattern: 'lueur', colors: ['#3b5a7a', '#bff7ff', '#7ef2e0'], lore: 'La nuit, le lagon scintille : ce sont des milliers de lucibulles qui se parlent.' },
  { id: 'hippocampe', name: 'Hippocampe velours', zone: 'lagon', time: 'nuit', rarity: 3, minRod: 1, power: 0.25, price: 60, sizeCm: [8, 16], shape: 'anguille', pattern: 'taches', colors: ['#e07a5f', '#f6c7a8', '#c4553a'], lore: 'C’est le papa qui porte les œufs. Il ne s’en plaint jamais.' },
  // Récif
  { id: 'perroquet', name: 'Poisson-perroquet', zone: 'recif', time: 'jour', rarity: 1, minRod: 0, power: 0.32, price: 28, sizeCm: [30, 60], shape: 'fuseau', pattern: 'degrade', colors: ['#3fbfa0', '#a7f0c9', '#e86fa6'], lore: 'Il croque le corail et le transforme en sable blanc. Les plages lui doivent tout.' },
  { id: 'clown', name: 'Poisson-clown', zone: 'recif', time: 'toujours', rarity: 1, minRod: 0, power: 0.25, price: 22, sizeCm: [8, 12], shape: 'rond', pattern: 'rayures', colors: ['#ff7b1c', '#ffd2a6', '#1d1d1d'], lore: 'Son anémone le pique, mais pas lui : il s’est fait une armure de mucus.' },
  { id: 'chirurgien', name: 'Chirurgien royal', zone: 'recif', time: 'jour', rarity: 2, minRod: 1, power: 0.4, price: 55, sizeCm: [20, 35], shape: 'plat', pattern: 'uni', colors: ['#2546d6', '#5f8cff', '#ffe14d'], lore: 'Une lame cachée près de sa queue lui vaut son nom. Manipuler avec respect.' },
  { id: 'murene', name: 'Murène marbrée', zone: 'recif', time: 'nuit', rarity: 2, minRod: 0, power: 0.55, price: 70, sizeCm: [60, 140], shape: 'anguille', pattern: 'taches', colors: ['#6b6b2f', '#d9d48a', '#4a4a1f'], lore: 'Elle ouvre et ferme la bouche pour respirer, pas pour menacer. Enfin, pas toujours.' },
  { id: 'baliste', name: 'Baliste picasso', zone: 'recif', time: 'jour', rarity: 3, minRod: 1, power: 0.45, price: 90, sizeCm: [18, 30], shape: 'plat', pattern: 'rayures', colors: ['#f2e8d0', '#ffffff', '#3a7bd5'], lore: 'Ses motifs semblent peints à la main. Aucun ne ressemble à un autre.' },
  { id: 'poulpe', name: 'Poulpe saphir', zone: 'recif', time: 'nuit', rarity: 3, minRod: 2, power: 0.6, price: 140, sizeCm: [40, 90], shape: 'lune', pattern: 'lueur', colors: ['#5a3fbf', '#c7b6ff', '#8f6bff'], lore: 'Trois cœurs, du sang bleu et une curiosité sans fond. Il a déjà ouvert un bocal.' },
  // Grand large
  { id: 'thon', name: 'Thon argenté', zone: 'large', time: 'jour', rarity: 1, minRod: 1, power: 0.6, price: 85, sizeCm: [60, 180], shape: 'fuseau', pattern: 'degrade', colors: ['#2b4a6f', '#dfe8ef', '#e8c547'], lore: 'Il ne s’arrête jamais de nager. Même pour dormir.' },
  { id: 'dorade', name: 'Coryphène solaire', zone: 'large', time: 'jour', rarity: 2, minRod: 1, power: 0.55, price: 95, sizeCm: [50, 120], shape: 'fuseau', pattern: 'taches', colors: ['#2fbf71', '#f6e05e', '#3aa0d8'], lore: 'Ses couleurs flamboient au soleil et s’éteignent dès qu’elle quitte l’eau.' },
  { id: 'poisson_lune', name: 'Môle lunaire', zone: 'large', time: 'toujours', rarity: 3, minRod: 1, power: 0.5, price: 160, sizeCm: [100, 250], shape: 'lune', pattern: 'uni', colors: ['#9aa7b5', '#e5ebf0', '#7d8a99'], lore: 'Le plus lourd des poissons osseux se laisse dorer à la surface, sans aucun souci.' },
  { id: 'espadon', name: 'Espadon tempête', zone: 'large', time: 'jour', rarity: 3, minRod: 2, power: 0.8, price: 260, sizeCm: [150, 300], shape: 'fuseau', pattern: 'degrade', colors: ['#1f3550', '#c8d6e3', '#2d4f75'], lore: 'Son rostre fend les vagues comme une épée. Les vieux marins le saluent.' },
  { id: 'calmar', name: 'Calmar de minuit', zone: 'large', time: 'nuit', rarity: 2, minRod: 1, power: 0.5, price: 110, sizeCm: [40, 100], shape: 'lune', pattern: 'lueur', colors: ['#b0305a', '#ff9ec0', '#ff4f8b'], lore: 'Il monte des profondeurs chaque nuit pour chasser à la lumière des étoiles.' },
  { id: 'raie', name: 'Raie manta', zone: 'large', time: 'nuit', rarity: 3, minRod: 2, power: 0.7, price: 230, sizeCm: [200, 500], shape: 'raie', pattern: 'taches', colors: ['#283845', '#f2f2f2', '#1a252e'], lore: 'Elle danse sous la lune en grands cercles. On la relâche toujours avec un merci.' },
  // Abysses
  { id: 'baudroie', name: 'Baudroie lanterne', zone: 'abysse', time: 'toujours', rarity: 2, minRod: 2, power: 0.65, price: 240, sizeCm: [20, 60], shape: 'rond', pattern: 'lueur', colors: ['#3a2b2b', '#6e5050', '#ffe48a'], lore: 'Sa petite lampe attire les curieux. Elle sourit, mais ce n’est pas de la gentillesse.' },
  { id: 'hache', name: 'Poisson-hachette', zone: 'abysse', time: 'toujours', rarity: 1, minRod: 2, power: 0.45, price: 150, sizeCm: [4, 10], shape: 'plat', pattern: 'lueur', colors: ['#8e9aa8', '#e4ecf5', '#9ff3ff'], lore: 'Il illumine son ventre pour effacer son ombre. Invisible par le dessous.' },
  { id: 'dragon', name: 'Dragon des abysses', zone: 'abysse', time: 'nuit', rarity: 3, minRod: 3, power: 0.85, price: 420, sizeCm: [30, 50], shape: 'anguille', pattern: 'lueur', colors: ['#14141f', '#3b3b5a', '#ff5e5e'], lore: 'Il voit une lumière rouge que personne d’autre ne voit. Il s’en sert pour chasser.' },
  { id: 'nautile', name: 'Nautile ancien', zone: 'abysse', time: 'jour', rarity: 3, minRod: 2, power: 0.55, price: 380, sizeCm: [15, 25], shape: 'rond', pattern: 'rayures', colors: ['#f2e3c9', '#fff8ec', '#b5562e'], lore: 'Sa coquille n’a presque pas changé depuis 500 millions d’années. Il a vu passer les dinosaures.' },
  { id: 'coelacanthe', name: 'Cœlacanthe bleu', zone: 'abysse', time: 'nuit', rarity: 4, minRod: 3, power: 0.9, price: 700, sizeCm: [120, 200], shape: 'fuseau', pattern: 'taches', colors: ['#2a3f73', '#8fa3d9', '#1b2a52'], lore: 'On le croyait disparu depuis des millions d’années. Il attendait juste le bon pêcheur.' },
  { id: LEGEND_ID, name: 'Opaline, la Veilleuse', zone: 'abysse', time: 'nuit', rarity: 4, minRod: 3, power: 1, price: 0, sizeCm: [600, 800], shape: 'raie', pattern: 'lueur', colors: ['#d9f4ff', '#ffffff', '#9ae6ff'], lore: 'Elle se nourrit de lumière. Quand le phare s’est éteint, elle est partie le chercher.', legendary: true },
];

const BY_ID = new Map(FISH.map((f) => [f.id, f]));

export function getFish(id: string): FishSpecies {
  const f = BY_ID.get(id);
  if (!f) throw new Error(`Poisson inconnu : ${id}`);
  return f;
}

export const hasFish = (id: string): boolean => BY_ID.has(id);

/** Poids d'apparition selon la rareté. */
export const RARITY_WEIGHT: Record<FishSpecies['rarity'], number> = { 1: 10, 2: 5, 3: 2, 4: 0.7 };

export function eligibleFish(zone: ZoneId, time: TimeOfDay, rodTier: number): FishSpecies[] {
  return FISH.filter((f) => !f.legendary && f.zone === zone && (f.time === 'toujours' || f.time === time) && f.minRod <= rodTier);
}

/** Valeur de revente : le prix de base croît avec la taille. */
export function sellValue(fishId: string, sizeCm: number): number {
  const f = getFish(fishId);
  const [lo, hi] = f.sizeCm;
  const t = hi > lo ? (sizeCm - lo) / (hi - lo) : 0.5;
  return Math.round(f.price * (0.8 + 0.5 * Math.min(1, Math.max(0, t))));
}
