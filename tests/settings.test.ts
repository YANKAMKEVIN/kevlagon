import { describe, expect, it } from 'vitest';
import { loadGame, MemoryStorage, SAVE_KEY, saveGame, type StorageLike } from '../src/core/save';
import {
  defaultSettings, guessLowEnd, loadSettings, MOTIONS, QUALITIES, resolveProfile, saveSettings, SETTINGS_KEY, SETTINGS_VERSION,
} from '../src/core/settings';
import { newGame } from '../src/core/state';
import { generateWorld } from '../src/core/world';

const calmOs = { prefersReducedMotion: true, lowEnd: false };
const plain = { prefersReducedMotion: false, lowEnd: false };
const weak = { prefersReducedMotion: false, lowEnd: true };

describe('réglages : lecture et écriture', () => {
  it('défaut : tout en automatique', () => {
    expect(defaultSettings()).toEqual({ quality: 'auto', motion: 'auto' });
    expect(loadSettings(new MemoryStorage())).toEqual(defaultSettings());
  });

  it('aller-retour pour chaque combinaison', () => {
    for (const quality of QUALITIES) {
      for (const motion of MOTIONS) {
        const st = new MemoryStorage();
        expect(saveSettings(st, { quality, motion })).toBe(true);
        expect(loadSettings(st)).toEqual({ quality, motion });
        expect(JSON.parse(st.getItem(SETTINGS_KEY) ?? '{}').v).toBe(SETTINGS_VERSION);
      }
    }
  });

  it('JSON abîmé, type inattendu ou valeur inconnue : retour au défaut champ par champ', () => {
    const st = new MemoryStorage();
    for (const raw of ['{tronqué', 'null', '42', '"texte"', '[]']) {
      st.setItem(SETTINGS_KEY, raw);
      expect(loadSettings(st), raw).toEqual(defaultSettings());
    }
    st.setItem(SETTINGS_KEY, JSON.stringify({ v: 1, quality: 'ultra', motion: 'reduits' }));
    expect(loadSettings(st)).toEqual({ quality: 'auto', motion: 'reduits' });
    st.setItem(SETTINGS_KEY, JSON.stringify({ quality: 'economie', motion: 7 }));
    expect(loadSettings(st)).toEqual({ quality: 'economie', motion: 'auto' });
  });

  it('réglages d’une version plus récente : ignorés (jamais mal interprétés)', () => {
    const st = new MemoryStorage();
    st.setItem(SETTINGS_KEY, JSON.stringify({ v: SETTINGS_VERSION + 1, quality: 'haute', motion: 'complets' }));
    expect(loadSettings(st)).toEqual(defaultSettings());
  });

  it('stockage qui refuse lecture ou écriture : aucun plantage', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new DOMException('bloqué', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('plein', 'QuotaExceededError');
      },
      removeItem: () => {},
    };
    expect(loadSettings(broken)).toEqual(defaultSettings());
    expect(saveSettings(broken, { quality: 'haute', motion: 'reduits' })).toBe(false);
  });

  it('les réglages n’abîment pas la sauvegarde de la partie (clés distinctes)', () => {
    const w = generateWorld();
    const st = new MemoryStorage();
    const s = newGame(w);
    s.coins = 321;
    saveGame(st, s);
    const before = st.getItem(SAVE_KEY);
    saveSettings(st, { quality: 'economie', motion: 'reduits' });
    expect(SETTINGS_KEY).not.toBe(SAVE_KEY);
    expect(st.getItem(SAVE_KEY)).toBe(before);
    expect(loadGame(st, w).state.coins).toBe(321);
  });
});

describe('réglages : profil de rendu', () => {
  it('automatique : suit l’appareil', () => {
    expect(resolveProfile(defaultSettings(), plain)).toEqual({ dprCap: 2, rich: true, calm: false });
    expect(resolveProfile(defaultSettings(), calmOs)).toEqual({ dprCap: 2, rich: true, calm: true });
    expect(resolveProfile(defaultSettings(), weak)).toEqual({ dprCap: 1, rich: false, calm: false });
  });

  it('un choix explicite l’emporte sur l’appareil', () => {
    expect(resolveProfile({ quality: 'haute', motion: 'auto' }, weak).rich).toBe(true);
    expect(resolveProfile({ quality: 'economie', motion: 'auto' }, plain)).toMatchObject({ dprCap: 1, rich: false });
    expect(resolveProfile({ quality: 'auto', motion: 'complets' }, calmOs).calm).toBe(false);
    expect(resolveProfile({ quality: 'auto', motion: 'reduits' }, plain).calm).toBe(true);
  });

  it('qualité et mouvements sont indépendants', () => {
    for (const quality of QUALITIES) {
      const a = resolveProfile({ quality, motion: 'reduits' }, plain);
      const b = resolveProfile({ quality, motion: 'complets' }, plain);
      expect(a.dprCap).toBe(b.dprCap);
      expect(a.rich).toBe(b.rich);
      expect(a.calm).not.toBe(b.calm);
    }
  });

  it('densité de pixels toujours plafonnée à 2', () => {
    for (const quality of QUALITIES) for (const motion of MOTIONS) {
      for (const h of [plain, calmOs, weak]) expect(resolveProfile({ quality, motion }, h).dprCap).toBeLessThanOrEqual(2);
    }
  });

  it('appareil modeste : prudent quand l’information manque', () => {
    expect(guessLowEnd(undefined, undefined)).toBe(false);
    expect(guessLowEnd(8, undefined)).toBe(false);
    expect(guessLowEnd(2, undefined)).toBe(true);
    expect(guessLowEnd(8, 2)).toBe(true);
    expect(guessLowEnd(8, 8)).toBe(false);
    expect(guessLowEnd(0, 0)).toBe(false);
  });
});
