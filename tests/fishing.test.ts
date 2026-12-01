import { describe, expect, it } from 'vitest';
import { BITE_WINDOW, type FishingContext, type FishingState, reelSpeed, rollFish, SLACK_LIMIT, stepFishing, tensionGain } from '../src/core/fishing';
import { getFish, LEGEND_ID } from '../src/core/fish';
import { createRng } from '../src/core/rng';

const ctx: FishingContext = { zone: 'lagon', time: 'jour', rodTier: 0, legendReady: false };

function run(s: FishingState, seconds: number, held: boolean, c = ctx, seed = 1): FishingState {
  const rng = createRng(seed);
  let st = s;
  for (let t = 0; t < seconds && st.phase !== 'result'; t += 0.05) st = stepFishing(st, 0.05, false, held, rng, c).state;
  return st;
}

const hooked = (fishId: string): Extract<FishingState, { phase: 'reeling' }> => ({ phase: 'reeling', fishId, distance: 1, tension: 0.15, slack: 0, surge: 0, nextSurge: 99, t: 0 });

describe('pêche', () => {
  it('lancer passe en attente, rien ne se passe sans appui au repos', () => {
    const rng = createRng(1);
    expect(stepFishing({ phase: 'idle' }, 0.1, false, false, rng, ctx).state.phase).toBe('idle');
    const r = stepFishing({ phase: 'idle' }, 0.1, true, false, rng, ctx);
    expect(r.state.phase).toBe('waiting');
    expect(r.signal).toBe('cast');
  });
  it('un appui pendant l’attente ramène la ligne', () => {
    const r = stepFishing({ phase: 'waiting', t: 0, biteAt: 3 }, 0.1, true, false, createRng(1), ctx);
    expect(r.state.phase).toBe('idle');
    expect(r.signal).toBe('cancel');
  });
  it('une touche arrive après le délai prévu', () => {
    const s = run({ phase: 'waiting', t: 0, biteAt: 1 }, 1.2, false);
    expect(s.phase).toBe('bite');
  });
  it('sans ferrage, la touche est manquée', () => {
    const s = run({ phase: 'bite', t: 0, window: BITE_WINDOW, fishId: 'sardine' }, BITE_WINDOW + 0.2, false);
    expect(s.phase).toBe('result');
    if (s.phase === 'result') expect(s.outcome).toBe('missed');
  });
  it('ferrer à temps lance le moulinet', () => {
    const r = stepFishing({ phase: 'bite', t: 0.2, window: BITE_WINDOW, fishId: 'sardine' }, 0.05, true, false, createRng(1), ctx);
    expect(r.state.phase).toBe('reeling');
    expect(r.signal).toBe('hook');
  });
  it('mouliner sans relâche casse la ligne sur un gros poisson', () => {
    const s = run(hooked('espadon'), 20, true, { ...ctx, rodTier: 2 });
    expect(s.phase).toBe('result');
    if (s.phase === 'result') expect(s.outcome).toBe('snapped');
  });
  it('ne jamais mouliner laisse filer le poisson', () => {
    const s = run(hooked('sardine'), SLACK_LIMIT + 3, false);
    expect(s.phase).toBe('result');
    if (s.phase === 'result') expect(s.outcome).toBe('escaped');
  });
  it('un rythme maîtrisé ramène le poisson à une taille valide', () => {
    const rng = createRng(5);
    let s: FishingState = hooked('mulet');
    for (let i = 0; i < 2000 && s.phase === 'reeling'; i++) {
      const held: boolean = s.tension < (s.surge > 0 ? 0.45 : 0.72);
      s = stepFishing(s, 0.05, false, held, rng, ctx).state;
    }
    expect(s.phase).toBe('result');
    if (s.phase === 'result') {
      expect(s.outcome).toBe('caught');
      const [lo, hi] = getFish('mulet').sizeCm;
      expect(s.sizeCm).toBeGreaterThanOrEqual(lo);
      expect(s.sizeCm).toBeLessThanOrEqual(hi);
    }
  });
  it('le résultat s’efface tout seul puis revient au repos', () => {
    const rng = createRng(1);
    let s: FishingState = { phase: 'result', outcome: 'caught', fishId: 'sardine', sizeCm: 12, t: 0 };
    for (let i = 0; i < 60; i++) s = stepFishing(s, 0.05, false, false, rng, ctx).state;
    expect(s.phase).toBe('idle');
  });
  it('un appui après un échec relance la ligne en un toucher', () => {
    const r = stepFishing({ phase: 'result', outcome: 'missed', fishId: null, sizeCm: 0, t: 0.5 }, 0.05, true, false, createRng(1), ctx);
    expect(r.state.phase).toBe('waiting');
    expect(r.signal).toBe('cast');
  });
  it('un appui trop tôt sur le résultat ne relance pas (pas de double toucher accidentel)', () => {
    const r = stepFishing({ phase: 'result', outcome: 'snapped', fishId: 'sardine', sizeCm: 0, t: 0.1 }, 0.05, true, false, createRng(1), ctx);
    expect(r.state.phase).toBe('result');
  });
  it('la Veilleuse mord dès que ses conditions sont réunies', () => {
    expect(rollFish(createRng(1), { ...ctx, zone: 'abysse', legendReady: true })).toBe(LEGEND_ID);
  });
  it('les tirages respectent la zone, l’heure et la canne', () => {
    const rng = createRng(9);
    for (let i = 0; i < 300; i++) {
      const f = getFish(rollFish(rng, { zone: 'recif', time: 'nuit', rodTier: 1, legendReady: false }));
      expect(f.zone).toBe('recif');
      expect(f.time === 'nuit' || f.time === 'toujours').toBe(true);
      expect(f.minRod).toBeLessThanOrEqual(1);
    }
  });
  it('repli sur la sardine quand aucune espèce n’est disponible', () => {
    expect(rollFish(createRng(1), { zone: 'abysse', time: 'jour', rodTier: 0, legendReady: false })).toBe('sardine');
  });
  it('une meilleure canne mouline plus vite et tend moins la ligne', () => {
    expect(reelSpeed(3)).toBeGreaterThan(reelSpeed(0));
    expect(tensionGain(0.8, 3)).toBeLessThan(tensionGain(0.8, 0));
  });
  it('des sursauts surviennent pendant le combat', () => {
    const rng = createRng(2);
    let s: FishingState = { ...hooked('thon'), nextSurge: 0.1 };
    let surges = 0;
    for (let i = 0; i < 100 && s.phase === 'reeling'; i++) {
      const r = stepFishing(s, 0.05, false, s.tension < 0.5, rng, { ...ctx, rodTier: 2 });
      if (r.signal === 'surge') surges++;
      s = r.state;
    }
    expect(surges).toBeGreaterThan(0);
  });
});
