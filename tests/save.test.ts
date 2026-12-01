import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEY, clearSave, deserialize, hasSave, loadGame, MemoryStorage, migrate, sanitize, SAVE_KEY, SAVE_VERSION, saveGame, serialize, type StorageLike,
} from '../src/core/save';
import { newGame } from '../src/core/state';
import { generateWorld } from '../src/core/world';

const w = generateWorld();

function played() {
  const s = newGame(w);
  s.coins = 1234;
  s.upgrades = { coque: 1, canne: 2, cale: 1, lanterne: 1 };
  s.hold = [{ fishId: 'thon', sizeCm: 120 }];
  s.bestiary = { thon: { count: 3, bestCm: 150 } };
  s.bottles = [true, true, true, false, false, false];
  s.clock = { day: 4, hour: 21.5 };
  s.stats.caught = 12;
  return s;
}

describe('sauvegarde', () => {
  it('aller-retour sans perte', () => {
    const s = played();
    const back = deserialize(serialize(s), w)!;
    expect(back.coins).toBe(1234);
    expect(back.upgrades).toEqual(s.upgrades);
    expect(back.hold).toEqual(s.hold);
    expect(back.bestiary).toEqual(s.bestiary);
    expect(back.bottles).toEqual(s.bottles);
    expect(back.clock).toEqual(s.clock);
    expect(back.stats.caught).toBe(12);
  });
  it('porte la version courante et une somme de contrôle', () => {
    const env = JSON.parse(serialize(played()));
    expect(env.v).toBe(SAVE_VERSION);
    expect(typeof env.sum).toBe('number');
  });
  it('refuse une sauvegarde altérée', () => {
    const env = JSON.parse(serialize(played()));
    env.data.coins = 999999;
    expect(deserialize(JSON.stringify(env), w)).toBeNull();
  });
  it('refuse le JSON invalide, une version future ou absente', () => {
    expect(deserialize('{pas du json', w)).toBeNull();
    expect(deserialize(null, w)).toBeNull();
    expect(deserialize(JSON.stringify({ v: SAVE_VERSION + 1, data: {} }), w)).toBeNull();
    expect(deserialize(JSON.stringify({ data: {} }), w)).toBeNull();
    expect(deserialize('[]', w)).toBeNull();
  });
  it('migre une sauvegarde v1', () => {
    const v1 = { v: 1, savedAt: 0, sum: 0, data: { coins: 50, bottlesFound: 2, upgrades: { coque: 1, canne: 1, cale: 0 } } };
    const s = deserialize(JSON.stringify(v1), w)!;
    expect(s.coins).toBe(50);
    expect(s.bottles).toEqual([true, true, false, false, false, false]);
    expect(s.upgrades).toEqual({ coque: 1, canne: 1, cale: 0, lanterne: 0 });
  });
  it('migre une sauvegarde v2 : partie déjà commencée, donc sans main fantôme', () => {
    const data = { coins: 80, bottles: [true, false, false, false, false, false] };
    const s = deserialize(JSON.stringify({ v: 2, savedAt: 0, sum: 0, data }), w)!;
    expect(s.coins).toBe(80);
    expect(s.guided).toBe(true);
    expect(deserialize(JSON.stringify({ v: 1, savedAt: 0, sum: 0, data: { coins: 5 } }), w)!.guided).toBe(true);
  });
  it('garde le premier geste guidé (v3) et une partie neuve le montre', () => {
    expect(newGame(w).guided).toBe(false);
    expect(deserialize(serialize(newGame(w)), w)!.guided).toBe(false);
    const s = played();
    s.guided = true;
    expect(deserialize(serialize(s), w)!.guided).toBe(true);
    expect(sanitize({ guided: 'oui' }, w).guided).toBe(false);
  });
  it('migrate échoue proprement sur des données non objet', () => {
    expect(migrate('texte', 1)).toBeNull();
    expect(migrate({}, 0)).toBeNull();
  });
  it('nettoie les valeurs absurdes', () => {
    const s = sanitize(
      {
        coins: -50,
        upgrades: { coque: 99, canne: -1, cale: 'x', lanterne: 1.7 },
        hold: [{ fishId: 'licorne', sizeCm: 3 }, { fishId: 'thon', sizeCm: 1e9 }, 'bof'],
        bestiary: { licorne: { count: 1, bestCm: 1 }, thon: { count: 0, bestCm: -2 }, sardine: 4 },
        boat: { x: -100, y: 1e12, angle: Number.NaN },
        clock: { day: 0, hour: 30 },
        mode: 'fish',
        bottles: [true, 'oui', true],
      },
      w,
    );
    expect(s.coins).toBe(0);
    expect(s.upgrades).toEqual({ coque: 2, canne: 0, cale: 0, lanterne: 1 });
    expect(s.hold).toEqual([{ fishId: 'thon', sizeCm: 1000 }]);
    expect(Object.keys(s.bestiary)).toEqual(['thon']);
    expect(s.bestiary.thon).toEqual({ count: 1, bestCm: 0 });
    // Coordonnées hors carte (donc sur la terre) : le bateau est ramené au quai au lieu d'y rester coincé.
    expect(s.boat).toMatchObject({ x: newGame(w).boat.x, y: newGame(w).boat.y });
    expect(s.clock.day).toBe(1);
    expect(s.clock.hour).toBeLessThan(24);
    expect(s.mode).toBe('sail');
    expect(s.bottles).toEqual([true, false, true, false, false, false]);
  });
  it('enregistre et recharge via le stockage', () => {
    const st = new MemoryStorage();
    expect(hasSave(st)).toBe(false);
    expect(saveGame(st, played())).toBe(true);
    expect(hasSave(st)).toBe(true);
    const r = loadGame(st, w);
    expect(r.source).toBe('primary');
    expect(r.state.coins).toBe(1234);
  });
  it('garde la sauvegarde précédente en secours et l’utilise si la principale est corrompue', () => {
    const st = new MemoryStorage();
    const a = played();
    saveGame(st, a);
    a.coins = 2000;
    saveGame(st, a);
    st.setItem(SAVE_KEY, '{corrompu');
    const r = loadGame(st, w);
    expect(r.source).toBe('backup');
    expect(r.state.coins).toBe(1234);
  });
  it('démarre une partie neuve si tout est illisible', () => {
    const st = new MemoryStorage();
    st.setItem(SAVE_KEY, 'x');
    st.setItem(BACKUP_KEY, 'y');
    const r = loadGame(st, w);
    expect(r.source).toBe('unreadable');
    expect(r.state.coins).toBe(0);
  });
  it('survit à un stockage qui lève des erreurs', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('bloqué');
      },
      setItem: () => {
        throw new Error('plein');
      },
      removeItem: () => {
        throw new Error('bloqué');
      },
    };
    expect(saveGame(broken, played())).toBe(false);
    expect(loadGame(broken, w).source).toBe('new');
    expect(hasSave(broken)).toBe(false);
    expect(() => clearSave(broken)).not.toThrow();
  });
  it('clearSave efface les deux emplacements', () => {
    const st = new MemoryStorage();
    saveGame(st, played());
    saveGame(st, played());
    clearSave(st);
    expect(hasSave(st)).toBe(false);
  });
  it('ne sauvegarde jamais l’état transitoire de pêche', () => {
    const s = played();
    s.mode = 'fish';
    s.fishing = { phase: 'waiting', t: 1, biteAt: 2 };
    const back = deserialize(serialize(s), w)!;
    expect(back.mode).toBe('sail');
    expect(back.fishing.phase).toBe('idle');
  });
});
