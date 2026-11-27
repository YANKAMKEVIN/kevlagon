import { describe, expect, it } from 'vitest';
import { boatSpeed, canBuy, holdCapacity, lanternRadius, maxTier, nextUpgradePrice, UPGRADES } from '../src/core/economy';

const base = { coque: 0, canne: 0, cale: 0, lanterne: 0 };

describe('économie', () => {
  it('les prix des paliers augmentent strictement', () => {
    for (const info of Object.values(UPGRADES)) {
      for (let i = 1; i < info.tiers.length; i++) expect(info.tiers[i]!.price).toBeGreaterThan(info.tiers[i - 1]!.price);
      expect(info.tiers[0]!.price).toBe(0);
    }
  });
  it('nextUpgradePrice renvoie null au palier maximal', () => {
    expect(nextUpgradePrice(base, 'canne')).toBe(UPGRADES.canne.tiers[1]!.price);
    expect(nextUpgradePrice({ ...base, canne: maxTier('canne') }, 'canne')).toBeNull();
  });
  it('canBuy vérifie le solde', () => {
    expect(canBuy(base, 0, 'cale')).toBe(false);
    expect(canBuy(base, 10000, 'cale')).toBe(true);
    expect(canBuy({ ...base, cale: 2 }, 10000, 'cale')).toBe(false);
  });
  it('les effets progressent avec les paliers', () => {
    expect(holdCapacity(0)).toBe(6);
    expect(holdCapacity(2)).toBe(20);
    expect(holdCapacity(9)).toBe(20);
    expect(boatSpeed(2)).toBeGreaterThan(boatSpeed(0));
    expect(lanternRadius(2)).toBeGreaterThan(lanternRadius(1));
  });
});
