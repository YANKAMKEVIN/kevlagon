import type { UpgradeKind, Upgrades } from './types';

export interface UpgradeInfo {
  readonly kind: UpgradeKind;
  readonly label: string;
  readonly tiers: readonly { readonly name: string; readonly price: number; readonly effect: string }[];
}

export const UPGRADES: Record<UpgradeKind, UpgradeInfo> = {
  coque: {
    kind: 'coque',
    label: 'Coque',
    tiers: [
      { name: 'Barque de pin', price: 0, effect: 'Lagon et récif' },
      { name: 'Coque renforcée', price: 450, effect: 'Ouvre le grand large, +25 % de vitesse' },
      { name: 'Coque de haute mer', price: 1600, effect: 'Ouvre la fosse des abysses, +50 % de vitesse' },
    ],
  },
  canne: {
    kind: 'canne',
    label: 'Canne',
    tiers: [
      { name: 'Canne de bambou', price: 0, effect: 'Poissons communs' },
      { name: 'Canne de carbone', price: 180, effect: 'Ligne plus solide, nouvelles espèces' },
      { name: 'Canne de corail', price: 750, effect: 'Ferre les géants du large' },
      { name: 'Canne de nacre', price: 2000, effect: 'Ferre les créatures des abysses' },
    ],
  },
  cale: {
    kind: 'cale',
    label: 'Cale',
    tiers: [
      { name: 'Seau', price: 0, effect: '6 prises' },
      { name: 'Vivier', price: 220, effect: '12 prises' },
      { name: 'Cale réfrigérée', price: 800, effect: '20 prises' },
    ],
  },
  lanterne: {
    kind: 'lanterne',
    label: 'Lanterne',
    tiers: [
      { name: 'Bougie', price: 0, effect: 'Éclaire à peine' },
      { name: 'Lanterne à huile', price: 280, effect: 'Révèle les bouteilles nocturnes' },
      { name: 'Lanterne de cristal', price: 1100, effect: 'Une lumière que même les abysses remarquent' },
    ],
  },
};

export const HOLD_CAPACITY = [6, 12, 20] as const;
export const holdCapacity = (tier: number): number => HOLD_CAPACITY[Math.min(tier, HOLD_CAPACITY.length - 1)] ?? 6;
export const boatSpeed = (hullTier: number): number => 120 * (1 + 0.25 * hullTier);
export const lanternRadius = (tier: number): number => 70 + tier * 75;

export const maxTier = (kind: UpgradeKind): number => UPGRADES[kind].tiers.length - 1;

export function nextUpgradePrice(up: Upgrades, kind: UpgradeKind): number | null {
  const tier = up[kind] + 1;
  const info = UPGRADES[kind].tiers[tier];
  return info ? info.price : null;
}

export function canBuy(up: Upgrades, coins: number, kind: UpgradeKind): boolean {
  const price = nextUpgradePrice(up, kind);
  return price !== null && coins >= price;
}
