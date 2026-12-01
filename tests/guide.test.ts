import { describe, expect, it } from 'vitest';
import { step } from '../src/core/game';
import { GUIDE_TIP, guideStep, HAND_PATH } from '../src/core/guide';
import { createRng } from '../src/core/rng';
import { newGame, type GameState } from '../src/core/state';
import type { Input } from '../src/core/types';
import { generateWorld, tileCenter } from '../src/core/world';

const w = generateWorld();
const idle: Input = { steer: { x: 0, y: 0 }, held: false, pressed: false };

/** Barque posée en pleine eau, loin du quai et de toute bouteille visible. */
function offshore(): GameState {
  const s = newGame(w);
  s.bottles = s.bottles.map(() => true);
  const dock = tileCenter(w.dock);
  s.boat.x = dock.x;
  s.boat.y = dock.y + 6 * 32;
  return s;
}

describe('premier geste guidé', () => {
  it('au quai, la main montre le glisser sur la mer', () => {
    expect(guideStep(newGame(w), w)).toBe('naviguer');
  });
  it('au large, elle désigne « Pêcher »', () => {
    expect(guideStep(offshore(), w)).toBe('pecher');
  });
  it('jeter la ligne termine le guidage pour de bon', () => {
    const s = offshore();
    step(s, w, { ...idle, pressed: true }, 0.05, createRng(1));
    expect(s.mode).toBe('fish');
    expect(s.guided).toBe(true);
    s.mode = 'sail';
    expect(guideStep(s, w)).toBeNull();
    const back = newGame(w);
    back.guided = true;
    expect(guideStep(back, w)).toBeNull();
  });
  it('se tait au port, en pêche, sur une bouteille et après la fin', () => {
    const port = newGame(w);
    port.mode = 'port';
    expect(guideStep(port, w)).toBeNull();
    const fish = offshore();
    fish.mode = 'fish';
    expect(guideStep(fish, w)).toBeNull();
    const bottle = newGame(w);
    const pos = tileCenter(w.bottles[0]!);
    bottle.boat.x = pos.x;
    bottle.boat.y = pos.y;
    expect(guideStep(bottle, w)).toBeNull();
    const ended = offshore();
    ended.ended = true;
    expect(guideStep(ended, w)).toBeNull();
  });
  it('naviguer au quai ne termine pas le guidage', () => {
    const s = newGame(w);
    const rng = createRng(2);
    for (let i = 0; i < 60; i++) step(s, w, { ...idle, steer: { x: 0, y: 1 } }, 0.05, rng);
    expect(s.guided).toBe(false);
    expect(guideStep(s, w)).toBe('pecher');
  });
  it('consignes courtes, au doigt et au clavier, et main dessinée', () => {
    for (const tip of Object.values(GUIDE_TIP)) {
      expect(tip.doigt.length).toBeLessThanOrEqual(60);
      expect(tip.clavier.length).toBeLessThanOrEqual(60);
    }
    expect(HAND_PATH.startsWith('M')).toBe(true);
  });
});
