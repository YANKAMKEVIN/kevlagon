import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '../src/render/palette';
import { type Deficiency, contrast, deltaE, hex, type Rgb, simulate } from './support/vision';

const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8');
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
/** Couleur translucide posée sur un fond opaque. */
const over = (c: Rgb, alpha: number, bg: Rgb): Rgb => c.map((v, i) => v * alpha + bg[i]! * (1 - alpha)) as Rgb;
const DEFICIENCIES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

// Pastilles du HUD : verre sombre (rgba(9, 32, 56, 0.78)) au-dessus de l'eau la plus claire ou du sable.
const LIGHTEST: Rgb[] = [[...PALETTE.lagonLight], [...PALETTE.sand]];
const chip = (bg: Rgb): Rgb => over([9, 32, 56], 0.78, bg);

describe('palette : lisibilité', () => {
  it('les textes des pastilles tiennent 4,5:1 même au-dessus du lagon clair', () => {
    for (const bg of LIGHTEST) {
      const glass = chip(bg);
      expect(contrast(token('ink'), glass)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(over(token('ink'), 0.72, glass), glass), 'texte estompé').toBeGreaterThanOrEqual(4.5);
      expect(contrast(token('coral-text'), glass), 'cale pleine').toBeGreaterThanOrEqual(4.5);
    }
  });
  it('jamais de blanc sur l’or ou le corail : brun sombre, 4,5:1 au moins', () => {
    for (const bg of ['gold', 'coral'] as const) expect(contrast(token('on-warm'), token(bg)), bg).toBeGreaterThanOrEqual(4.5);
    expect(contrast([58, 36, 16], token('gold')), 'texte du bouton principal').toBeGreaterThanOrEqual(4.5);
    expect(css).not.toMatch(/\.action\.pulse[^}]*color:\s*#fff\b/);
    expect(css).not.toMatch(/\.badge[^}]*color:\s*#fff\b/);
  });
  it('textes des fenêtres et de la consigne sur le panneau sombre', () => {
    for (const fg of ['ink', 'gold', 'lagoon'] as const) expect(contrast(token(fg), token('panel-solid')), fg).toBeGreaterThanOrEqual(4.5);
    expect(contrast(over(token('ink'), 0.72, token('panel-solid')), token('panel-solid'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('palette : daltonisme (ΔE ≥ 10 dans chaque simulation)', () => {
  const pairs: [string, Rgb, Rgb][] = [
    ['tension sûre / ligne qui casse', token('good'), token('danger')],
    ['tension sûre / tension moyenne', token('good'), token('gold')],
    ['tension moyenne / ligne qui casse', token('gold'), token('danger')],
    ['lagon / récif', [...PALETTE.lagon], [...PALETTE.recif]],
    ['récif / grand large', [...PALETTE.recif], [...PALETTE.large]],
    ['grand large / abysses', [...PALETTE.large], [...PALETTE.abysse]],
    ['étiquette jour / nuit', hex('#aef3ee'), hex('#d6ccff')],
    ['action / alerte (« Ferrer ! »)', token('gold'), token('coral')],
  ];
  for (const [name, a, b] of pairs) {
    it(name, () => {
      for (const d of DEFICIENCIES) expect(deltaE(simulate(a, d), simulate(b, d)), d).toBeGreaterThanOrEqual(10);
    });
  }
  it('rien n’est porté par la couleur seule : paliers en forme, cale pleine en toutes lettres', () => {
    expect(css).toMatch(/\.pips i \{[^}]*inset 0 0 0 2px/);
    const hud = readFileSync(new URL('../src/ui/hud.ts', import.meta.url), 'utf8');
    expect(hud).toContain("' · pleine'");
  });
});
