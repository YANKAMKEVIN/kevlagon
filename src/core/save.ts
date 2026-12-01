import { hasFish } from './fish';
import { maxTier } from './economy';
import { hashString } from './rng';
import { newGame, type GameState } from './state';
import type { BestiaryEntry, Catch, UpgradeKind } from './types';
import { isLandPx, WORLD_PX, ZONE_HULL, zoneAtPx, type World } from './world';

export const SAVE_VERSION = 3;
export const SAVE_KEY = 'kevlagon.save';
export const BACKUP_KEY = 'kevlagon.save.backup';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface Envelope {
  v: number;
  savedAt: number;
  sum: number;
  data: unknown;
}

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number, min = -Infinity, max = Infinity): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

/** Chaîne de migrations : chaque entrée transforme la version n en n+1. */
export const MIGRATIONS: Record<number, (d: Json) => Json> = {
  // v1 : pas de lanterne, bouteilles stockées en compteur.
  1: (d) => {
    const count = num(d.bottlesFound, 0, 0, 6);
    const up = isObj(d.upgrades) ? d.upgrades : {};
    return { ...d, bottles: Array.from({ length: 6 }, (_, i) => i < count), upgrades: { ...up, lanterne: 0 } };
  },
  // v2 : pas de premier geste guidé. Une partie déjà commencée sait naviguer et pêcher : pas de main fantôme.
  2: (d) => ({ ...d, guided: true }),
};

export function migrate(data: unknown, fromVersion: number): Json | null {
  if (!isObj(data)) return null;
  let d: Json = data;
  for (let v = fromVersion; v < SAVE_VERSION; v++) {
    const m = MIGRATIONS[v];
    if (!m) return null;
    d = m(d);
  }
  return d;
}

/** Ne garde que les champs valides, en complétant avec une partie neuve. */
export function sanitize(raw: Json, world: World): GameState {
  const s = newGame(world);
  const boat = isObj(raw.boat) ? raw.boat : {};
  s.boat.x = num(boat.x, s.boat.x, 0, WORLD_PX);
  s.boat.y = num(boat.y, s.boat.y, 0, WORLD_PX);
  s.boat.angle = num(boat.angle, s.boat.angle);
  const clock = isObj(raw.clock) ? raw.clock : {};
  s.clock.day = Math.floor(num(clock.day, 1, 1, 1e6));
  s.clock.hour = num(clock.hour, 7, 0, 23.999);
  s.coins = Math.floor(num(raw.coins, 0, 0, 1e9));
  const up = isObj(raw.upgrades) ? raw.upgrades : {};
  for (const k of Object.keys(s.upgrades) as UpgradeKind[]) s.upgrades[k] = Math.floor(num(up[k], 0, 0, maxTier(k)));
  if (Array.isArray(raw.hold)) {
    s.hold = raw.hold
      .filter((c): c is Json => isObj(c) && typeof c.fishId === 'string' && hasFish(c.fishId))
      .map((c): Catch => ({ fishId: c.fishId as string, sizeCm: num(c.sizeCm, 10, 0, 1000) }))
      .slice(0, 20);
  }
  if (isObj(raw.bestiary)) {
    for (const [id, e] of Object.entries(raw.bestiary)) {
      if (!hasFish(id) || !isObj(e)) continue;
      const entry: BestiaryEntry = { count: Math.floor(num(e.count, 1, 1, 1e6)), bestCm: num(e.bestCm, 0, 0, 1000) };
      s.bestiary[id] = entry;
    }
  }
  if (Array.isArray(raw.bottles)) s.bottles = s.bottles.map((_, i) => raw.bottles instanceof Array && raw.bottles[i] === true);
  s.ended = raw.ended === true;
  s.guided = raw.guided === true;
  const st = isObj(raw.stats) ? raw.stats : {};
  s.stats = {
    caught: Math.floor(num(st.caught, 0, 0)),
    lost: Math.floor(num(st.lost, 0, 0)),
    distance: num(st.distance, 0, 0),
    playSeconds: num(st.playSeconds, 0, 0),
    earned: Math.floor(num(st.earned, 0, 0)),
  };
  s.mode = raw.mode === 'port' ? 'port' : 'sail';
  s.rngState = Math.floor(num(raw.rngState, s.rngState, 0, 0xffffffff)) >>> 0;
  // Un bateau sur la terre ou dans une zone interdite à sa coque resterait bloqué à jamais :
  // on le ramène au quai (cas d'une migration ou d'une sauvegarde bricolée).
  if (isLandPx(world, s.boat.x, s.boat.y) || ZONE_HULL[zoneAtPx(world, s.boat.x, s.boat.y)] > s.upgrades.coque) {
    const start = newGame(world).boat;
    s.boat.x = start.x;
    s.boat.y = start.y;
    s.boat.angle = start.angle;
  }
  return s;
}

export function serialize(s: GameState, now = Date.now()): string {
  const data = {
    boat: { x: s.boat.x, y: s.boat.y, angle: s.boat.angle },
    clock: { ...s.clock },
    coins: s.coins,
    upgrades: { ...s.upgrades },
    hold: s.hold.map((c) => ({ ...c })),
    bestiary: s.bestiary,
    bottles: [...s.bottles],
    ended: s.ended,
    stats: { ...s.stats },
    mode: s.mode === 'port' ? 'port' : 'sail',
    rngState: s.rngState,
    guided: s.guided,
  };
  const body = JSON.stringify(data);
  const env: Envelope = { v: SAVE_VERSION, savedAt: now, sum: hashString(body), data };
  return JSON.stringify(env);
}

/**
 * - `primary` / `backup` : sauvegarde relue depuis cet emplacement ;
 * - `new` : aucune sauvegarde ;
 * - `unreadable` : quelque chose était stocké mais rien n'a pu être relu (corrompu ou version future).
 */
export type LoadSource = 'primary' | 'backup' | 'new' | 'unreadable';

/** Vérifie l'enveloppe (JSON, version connue, somme de contrôle) sans reconstruire la partie. */
export function isIntact(text: string | null): boolean {
  if (!text) return false;
  try {
    const env: unknown = JSON.parse(text);
    if (!isObj(env) || typeof env.v !== 'number' || env.v < 1 || env.v > SAVE_VERSION || !isObj(env.data)) return false;
    return env.v < SAVE_VERSION || env.sum === hashString(JSON.stringify(env.data));
  } catch {
    return false;
  }
}

export function deserialize(text: string | null, world: World): GameState | null {
  if (!text) return null;
  let env: unknown;
  try {
    env = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(env) || typeof env.v !== 'number' || env.v < 1 || env.v > SAVE_VERSION) return null;
  if (env.v === SAVE_VERSION && env.sum !== hashString(JSON.stringify(env.data))) return null;
  const migrated = migrate(env.data, env.v);
  return migrated ? sanitize(migrated, world) : null;
}

/**
 * Écrit la partie. L'ancienne sauvegarde ne devient la copie de secours que si elle est intacte
 * (sinon une principale corrompue écraserait un secours valide). Si le stockage est plein,
 * on sacrifie la copie de secours pour garantir l'écriture de la principale.
 */
export function saveGame(storage: StorageLike, s: GameState, now = Date.now()): boolean {
  let text: string;
  try {
    text = serialize(s, now);
  } catch {
    return false;
  }
  try {
    const previous = storage.getItem(SAVE_KEY);
    if (previous && previous !== text && isIntact(previous)) storage.setItem(BACKUP_KEY, previous);
    storage.setItem(SAVE_KEY, text);
    return true;
  } catch {
    try {
      storage.removeItem(BACKUP_KEY);
      storage.setItem(SAVE_KEY, text);
      return true;
    } catch {
      return false;
    }
  }
}

export function loadGame(storage: StorageLike, world: World): { state: GameState; source: LoadSource } {
  const read = (k: string): string | null => {
    try {
      return storage.getItem(k);
    } catch {
      return null;
    }
  };
  const primary = deserialize(read(SAVE_KEY), world);
  if (primary) return { state: primary, source: 'primary' };
  const backupText = read(BACKUP_KEY);
  const backup = deserialize(backupText, world);
  if (backup) return { state: backup, source: 'backup' };
  const anything = read(SAVE_KEY) !== null || backupText !== null;
  return { state: newGame(world), source: anything ? 'unreadable' : 'new' };
}

export function hasSave(storage: StorageLike): boolean {
  try {
    return storage.getItem(SAVE_KEY) !== null || storage.getItem(BACKUP_KEY) !== null;
  } catch {
    return false;
  }
}

export function clearSave(storage: StorageLike): void {
  try {
    storage.removeItem(SAVE_KEY);
    storage.removeItem(BACKUP_KEY);
  } catch {
    /* stockage indisponible : rien à effacer */
  }
}

export class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(k: string): string | null {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.map.set(k, v);
  }
  removeItem(k: string): void {
    this.map.delete(k);
  }
}

/**
 * Choisit le stockage : `localStorage` s'il accepte une écriture d'essai, sinon une mémoire volatile
 * (navigation privée, cookies bloqués, quota nul). `persistent` dit si la partie survivra au rechargement.
 */
export function pickStorage(get: () => StorageLike | null | undefined): { storage: StorageLike; persistent: boolean } {
  try {
    const st = get();
    if (st) {
      const k = '__kevlagon_test__';
      st.setItem(k, '1');
      st.removeItem(k);
      return { storage: st, persistent: true };
    }
  } catch {
    /* accès refusé : repli en mémoire */
  }
  return { storage: new MemoryStorage(), persistent: false };
}
