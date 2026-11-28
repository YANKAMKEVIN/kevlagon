import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEY, deserialize, isIntact, loadGame, MemoryStorage, pickStorage, sanitize, SAVE_KEY, SAVE_VERSION, saveGame, serialize, type StorageLike,
} from '../src/core/save';
import { newGame } from '../src/core/state';
import { generateWorld, isLandPx, TILE, tileCenter, ZONE_HULL, zoneAtPx } from '../src/core/world';

const w = generateWorld();

function game(coins: number) {
  const s = newGame(w);
  s.coins = coins;
  return s;
}

/** Stockage à quota : refuse toute écriture qui ferait dépasser `limit` caractères au total. */
class QuotaStorage extends MemoryStorage {
  constructor(private readonly limit: number) {
    super();
  }
  private used(except: string): number {
    let n = 0;
    for (const k of [SAVE_KEY, BACKUP_KEY]) if (k !== except) n += this.getItem(k)?.length ?? 0;
    return n;
  }
  override setItem(k: string, v: string): void {
    if (this.used(k) + v.length > this.limit) throw new DOMException('plein', 'QuotaExceededError');
    super.setItem(k, v);
  }
}

describe('sauvegarde : robustesse', () => {
  it('isIntact reconnaît une enveloppe valide et rejette le reste', () => {
    expect(isIntact(serialize(game(5)))).toBe(true);
    expect(isIntact(null)).toBe(false);
    expect(isIntact('{tronqué')).toBe(false);
    expect(isIntact(JSON.stringify({ v: SAVE_VERSION + 1, sum: 0, data: {} }))).toBe(false);
    const env = JSON.parse(serialize(game(5)));
    env.data.coins = 6;
    expect(isIntact(JSON.stringify(env))).toBe(false);
    expect(isIntact(JSON.stringify({ v: 1, data: { coins: 1 } }))).toBe(true);
  });

  it('une principale corrompue n’écrase jamais une copie de secours valide', () => {
    const st = new MemoryStorage();
    saveGame(st, game(100));
    saveGame(st, game(200));
    st.setItem(SAVE_KEY, '{"v":2,"sum":1,"data":{"co'); // écriture interrompue
    // Le joueur reprend sur le secours (100), puis la sauvegarde suivante ne doit pas copier la corruption.
    expect(loadGame(st, w).state.coins).toBe(100);
    saveGame(st, game(300));
    expect(isIntact(st.getItem(BACKUP_KEY))).toBe(true);
    expect(deserialize(st.getItem(BACKUP_KEY), w)?.coins).toBe(100);
    expect(loadGame(st, w).state.coins).toBe(300);
  });

  it('stockage plein : sacrifie la copie de secours pour écrire la principale', () => {
    const one = serialize(game(1)).length;
    const st = new QuotaStorage(one + one / 2); // de quoi tenir une seule sauvegarde
    expect(saveGame(st, game(1))).toBe(true);
    expect(saveGame(st, game(2))).toBe(true);
    expect(st.getItem(BACKUP_KEY)).toBeNull();
    expect(loadGame(st, w).state.coins).toBe(2);
  });

  it('stockage totalement plein : échoue proprement et garde l’ancienne principale', () => {
    const st = new QuotaStorage(serialize(game(1)).length);
    expect(saveGame(st, game(1))).toBe(true);
    const big = game(123456789);
    big.stats.distance = 123456.789;
    expect(saveGame(st, big)).toBe(false);
    expect(loadGame(st, w).state.coins).toBe(1);
  });

  it('distingue « aucune sauvegarde » de « sauvegarde illisible »', () => {
    expect(loadGame(new MemoryStorage(), w).source).toBe('new');
    const st = new MemoryStorage();
    st.setItem(SAVE_KEY, JSON.stringify({ v: SAVE_VERSION + 5, data: {} }));
    expect(loadGame(st, w).source).toBe('unreadable');
  });

  it('pickStorage garde localStorage s’il accepte une écriture', () => {
    const mem = new MemoryStorage();
    const r = pickStorage(() => mem);
    expect(r.storage).toBe(mem);
    expect(r.persistent).toBe(true);
    expect(mem.getItem('__kevlagon_test__')).toBeNull();
  });

  it('pickStorage se replie en mémoire si localStorage est absent, interdit ou plein', () => {
    const throwing: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('plein', 'QuotaExceededError');
      },
      removeItem: () => {},
    };
    for (const get of [() => null, () => undefined, () => throwing, (): StorageLike => { throw new Error('SecurityError'); }]) {
      const r = pickStorage(get);
      expect(r.persistent).toBe(false);
      r.storage.setItem('a', 'b');
      expect(r.storage.getItem('a')).toBe('b');
    }
  });

  it('ramène au quai un bateau sauvegardé dans une zone interdite à sa coque', () => {
    // On cherche une case d'abysse navigable.
    let spot: { x: number; y: number } | null = null;
    for (let ty = 0; ty < w.size && !spot; ty++) {
      for (let tx = 0; tx < w.size && !spot; tx++) {
        const c = tileCenter({ x: tx, y: ty });
        if (!isLandPx(w, c.x, c.y) && zoneAtPx(w, c.x, c.y) === 'abysse') spot = c;
      }
    }
    expect(spot).not.toBeNull();
    const s = sanitize({ boat: { ...spot, angle: 1 }, upgrades: { coque: 0 } }, w);
    expect(ZONE_HULL[zoneAtPx(w, s.boat.x, s.boat.y)]).toBeLessThanOrEqual(0);
    expect(s.boat.x).toBe(newGame(w).boat.x);
    // Avec la bonne coque, la position est conservée.
    const ok = sanitize({ boat: { ...spot, angle: 1 }, upgrades: { coque: 2 } }, w);
    expect(ok.boat.x).toBe(spot!.x);
  });

  it('ramène au quai un bateau sauvegardé sur une île', () => {
    const port = tileCenter(w.port);
    expect(isLandPx(w, port.x, port.y)).toBe(true);
    const s = sanitize({ boat: { x: port.x, y: port.y, angle: 0 } }, w);
    expect(isLandPx(w, s.boat.x, s.boat.y)).toBe(false);
    expect(s.boat.y).toBeGreaterThan(port.y + TILE);
  });
});
