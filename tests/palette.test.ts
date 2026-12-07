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
  it('les fenêtres qui défilent sur la mer : papier et tuile de spirale, sans lavis (réservés aux pages fixes)', () => {
    const panel = css.match(/\.panel\.page \{[^}]*\}/)?.[0] ?? '';
    expect(panel).toContain('var(--paper)');
    expect(panel).toContain('var(--spirale)');
    expect(panel).not.toMatch(/--wash|gradient/);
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

/** Arguments de premier niveau d'une fonction CSS (les virgules dans calc() ou rgba() ne coupent pas). */
const splitArgs = (body: string): string[] => {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of body) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
};
/** Tous les dégradés des feuilles du carnet, avec leur liste d'arrêts. */
const gradients = (): { kind: string; args: string[] }[] => {
  const found: { kind: string; args: string[] }[] = [];
  const re = /((?:repeating-)?(?:linear|radial|conic)-gradient)\(/g;
  for (let m = re.exec(css); m; m = re.exec(css)) {
    let depth = 1;
    let i = re.lastIndex;
    for (; i < css.length && depth > 0; i++) depth += css[i] === '(' ? 1 : css[i] === ')' ? -1 : 0;
    found.push({ kind: m[1]!, args: splitArgs(css.slice(re.lastIndex, i - 1)) });
  }
  return found;
};
/** Positions d'un arrêt : ce qui suit la couleur (« 0 40% », « calc(50% - 1px) »…). */
const positions = (stop: string): string[] => {
  const s = stop.replace(/^(?:rgba?|hsla?|var)\([^)]*\)\)?|^#[0-9a-fA-F]+|^[a-z]+/, '').trim();
  return s ? (s.match(/calc\([^)]*\)|[^\s]+/g) ?? []) : [];
};

describe('motifs du carnet : rien que l’émulateur Android ne sache peindre', () => {
  it('aucun dégradé répété : les motifs (spirale, ruban) sont de petites images SVG statiques', () => {
    expect(gradients().filter((g) => g.kind.startsWith('repeating'))).toEqual([]);
  });
  it('aucun dégradé à arrêt franc (deux couleurs à la même position) : bandes, perles et anneaux sont en SVG', () => {
    const francs: string[] = [];
    for (const g of gradients()) {
      // Le premier argument d'un dégradé peut être sa direction ou sa forme, pas un arrêt.
      const stops = g.args.filter((a) => !/^(?:to |circle|ellipse|closest|farthest|at |-?[\d.]+deg)/.test(a));
      let previous: string | undefined;
      for (const stop of stops) {
        const pos = positions(stop);
        const first = pos[0];
        if (first !== undefined && first === previous) francs.push(`${g.kind}(${g.args.join(', ')})`);
        previous = pos[pos.length - 1];
      }
    }
    expect(francs).toEqual([]);
  });
  it('les motifs SVG sont autonomes (aucune référence interne « url(#… ) », refusée par le contrôle de l’appli)', () => {
    expect(css).not.toMatch(/url\(#|%23[a-z]+\)/i);
    expect(css).toMatch(/--spirale: url\("data:image\/svg\+xml,/);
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
