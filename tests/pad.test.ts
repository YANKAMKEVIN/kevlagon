import { describe, expect, it } from 'vitest';
import { BTN, BUTTONS, DEAD_ZONE, menuDirection, PadState, Repeat, type PadLike } from '../src/ui/pad';

/** Fausse manette standard : axes du stick gauche et boutons enfoncés. */
function pad(x = 0, y = 0, down: number[] = []): PadLike {
  const buttons = Array.from({ length: BUTTONS }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }));
  return { axes: [x, y, 0, 0], buttons };
}

describe('manette : direction', () => {
  it('stick au repos ou dans la zone morte : aucune direction', () => {
    const s = new PadState();
    s.read(pad(0.1, -0.15));
    expect([s.x, s.y]).toEqual([0, 0]);
    s.read(pad(DEAD_ZONE * 0.99, 0));
    expect(s.x).toBe(0);
    expect(s.active).toBe(false);
  });

  it('stick poussé à fond : vecteur unitaire, progressif juste après la zone morte', () => {
    const s = new PadState();
    s.read(pad(1, 0));
    expect(s.x).toBeCloseTo(1);
    s.read(pad(0.71, 0.71));
    expect(Math.hypot(s.x, s.y)).toBeCloseTo(1);
    s.read(pad(DEAD_ZONE + 0.05, 0));
    expect(s.x).toBeGreaterThan(0);
    expect(s.x).toBeLessThan(0.1);
    expect(s.active).toBe(true);
  });

  it('la croix l’emporte sur le stick et donne une diagonale normalisée', () => {
    const s = new PadState();
    s.read(pad(-1, 0, [BTN.RIGHT, BTN.DOWN]));
    expect(s.x).toBeCloseTo(Math.SQRT1_2);
    expect(s.y).toBeCloseTo(Math.SQRT1_2);
    s.read(pad(0, 0, [BTN.UP]));
    expect([s.x, s.y]).toEqual([0, -1]);
  });

  it('pas de manette : tout au repos', () => {
    const s = new PadState();
    s.read(pad(1, 1, [BTN.A]));
    s.read(null);
    expect([s.x, s.y, s.held(BTN.A), s.active]).toEqual([0, 0, false, false]);
    expect(s.released(BTN.A)).toBe(true);
  });

  it('gâchette analogique à mi-course comptée comme appui', () => {
    const s = new PadState();
    const p = pad();
    (p.buttons as { pressed: boolean; value: number }[])[BTN.A] = { pressed: false, value: 0.8 };
    s.read(p);
    expect(s.pressed(BTN.A)).toBe(true);
  });
});

describe('manette : appuis', () => {
  it('front d’appui une seule fois, puis tenu, puis relâché', () => {
    const s = new PadState();
    s.read(pad(0, 0, [BTN.A]));
    expect(s.pressed(BTN.A)).toBe(true);
    s.read(pad(0, 0, [BTN.A]));
    expect(s.pressed(BTN.A)).toBe(false);
    expect(s.held(BTN.A)).toBe(true);
    s.read(pad());
    expect(s.released(BTN.A)).toBe(true);
    expect(s.held(BTN.A)).toBe(false);
  });

  it('un bouton tenu pendant un changement d’écran est ignoré jusqu’à son relâchement', () => {
    const s = new PadState();
    s.read(pad(0, 0, [BTN.A]));
    s.absorb();
    expect(s.held(BTN.A)).toBe(false);
    expect(s.pressed(BTN.A)).toBe(false);
    s.read(pad(0, 0, [BTN.A]));
    expect(s.held(BTN.A)).toBe(false);
    s.read(pad());
    s.read(pad(0, 0, [BTN.A]));
    expect(s.pressed(BTN.A)).toBe(true);
  });

  it('absorber ne touche pas aux boutons relâchés', () => {
    const s = new PadState();
    s.read(pad(0, 0, [BTN.B]));
    s.absorb();
    s.read(pad(0, 0, [BTN.B, BTN.START]));
    expect(s.pressed(BTN.START)).toBe(true);
    expect(s.held(BTN.B)).toBe(false);
  });
});

describe('manette : menus', () => {
  it('sens du déplacement selon l’axe dominant', () => {
    expect(menuDirection(0, 0)).toBe(0);
    expect(menuDirection(0.3, -0.4)).toBe(0);
    expect(menuDirection(0, 1)).toBe(1);
    expect(menuDirection(0, -1)).toBe(-1);
    expect(menuDirection(1, 0.2)).toBe(1);
    expect(menuDirection(-0.9, 0.6)).toBe(-1);
  });

  it('direction tenue : un pas tout de suite, rien pendant le délai, puis des pas réguliers', () => {
    const r = new Repeat(0.4, 0.15);
    expect(r.update(1, 0)).toBe(1);
    expect(r.update(1, 0.2)).toBe(0);
    expect(r.update(1, 0.39)).toBe(0);
    expect(r.update(1, 0.41)).toBe(1);
    expect(r.update(1, 0.5)).toBe(0);
    expect(r.update(1, 0.57)).toBe(1);
    expect(r.update(0, 0.6)).toBe(0);
    expect(r.update(-1, 0.61)).toBe(-1);
  });

  it('nouvel écran avec la direction déjà tenue : on attend le délai', () => {
    const r = new Repeat(0.4, 0.15);
    r.update(1, 0);
    r.hold(1, 1);
    expect(r.update(1, 1.1)).toBe(0);
    expect(r.update(1, 1.45)).toBe(1);
  });
});
