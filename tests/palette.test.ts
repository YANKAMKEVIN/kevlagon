import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '../src/render/palette';
import { type Deficiency, contrast, deltaE, hex, type Rgb, simulate } from './support/vision';

// L'habillage du carnet vit dans plusieurs feuilles (src/ui/styles/) : on les lit toutes.
const dir = new URL('../src/ui/styles/', import.meta.url);
const css = readdirSync(dir)
  .filter((f) => f.endsWith('.css'))
  .map((f) => readFileSync(new URL(f, dir), 'utf8'))
  .join('\n');
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
/** Couleur translucide posée sur un fond opaque. */
const over = (c: Rgb, alpha: number, bg: Rgb): Rgb => c.map((v, i) => v * alpha + bg[i]! * (1 - alpha)) as Rgb;
const DEFICIENCIES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette du carnet : lisibilité', () => {
  it('la planche fixe les quatre couleurs du carnet', () => {
    expect(token('lagoon')).toEqual(hex('#3BA7A0'));
    expect(token('coral')).toEqual(hex('#F27B5B'));
    expect(token('paper')).toEqual(hex('#F6F1E4'));
    expect(token('ink')).toEqual(hex('#1F4A5C'));
  });
  it('les textes du carnet tiennent 4,5:1 sur le papier et sur les choses collées', () => {
    for (const bg of ['paper', 'scrap'] as const) {
      for (const fg of ['ink', 'ink-soft', 'lagoon-deep', 'coral-deep'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
  it('les lavis sous le texte (titres, piste, cale) gardent l’encre lisible', () => {
    // Trois passes superposées au pire : ~0,5 d'opacité cumulée de lagon ou de corail sur le papier.
    for (const wash of ['lagoon', 'coral'] as const) {
      const bg = over(token(wash), 0.5, token('paper'));
      expect(contrast(token('ink'), bg), `encre sur lavis ${wash}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('les fenêtres qui défilent sur la mer ne peignent aucune image (lavis SVG réservés aux pages fixes)', () => {
    const panel = css.match(/\.panel\.page \{[^}]*\}/)?.[0] ?? '';
    expect(panel).toContain('var(--paper)');
    expect(panel).not.toMatch(/--wash|url\(/);
    for (const sel of ['.panel h2', '.hint', '.hold-list span', '.catch .reward', '.choice:has(input:checked)', '.card.legend']) {
      const rule = css.split('\n').find((l) => l.startsWith(`${sel} {`)) ?? '';
      expect(rule, sel).toMatch(/--marker-/);
    }
  });
  it('jamais de blanc sur le corail : brun sombre, 4,5:1 au moins', () => {
    expect(contrast(token('on-coral'), token('coral'))).toBeGreaterThanOrEqual(4.5);
    expect(css).not.toMatch(/\.action\.pulse[^}]*color:\s*#fff\b/);
    expect(css).not.toMatch(/\.badge[^}]*color:\s*#fff\b/);
  });
  it('la consigne au pinceau (papier sur encre) se lit', () => {
    expect(contrast(token('paper'), token('ink'))).toBeGreaterThanOrEqual(7);
  });
  it('les étiquettes du HUD sont opaques : aucun verre teinté au-dessus de la mer', () => {
    expect(css).toMatch(/\.chip \{[^}]*background: var\(--paper\);/);
    expect(css).not.toMatch(/backdrop-filter/);
    // L'encre reste lisible même si l'étiquette se posait sur le lagon clair (repère du rendu).
    expect(contrast(token('ink'), [...PALETTE.lagonLight])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('palette : daltonisme (ΔE ≥ 10 dans chaque simulation)', () => {
  const pairs: [string, Rgb, Rgb][] = [
    ['tension sûre / ligne qui casse', token('good'), token('danger')],
    ['tension sûre / tension moyenne', token('good'), token('mid')],
    ['tension moyenne / ligne qui casse', token('mid'), token('danger')],
    ['lagon / récif', [...PALETTE.lagon], [...PALETTE.recif]],
    ['récif / grand large', [...PALETTE.recif], [...PALETTE.large]],
    ['grand large / abysses', [...PALETTE.large], [...PALETTE.abysse]],
    ['étiquette jour / nuit', over(token('lagoon'), 0.22, token('scrap')), token('ink')],
    ['bouchon au repos / touche (« Ferrer ! »)', token('scrap'), token('coral')],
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
