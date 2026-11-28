import type { StorageLike } from './save';

/** Réglages d'affichage, rangés à part de la partie : ils ne touchent jamais au jeu lui-même. */
export const SETTINGS_KEY = 'kevlagon.settings';
export const SETTINGS_VERSION = 1;

export type Quality = 'auto' | 'haute' | 'economie';
export type Motion = 'auto' | 'reduits' | 'complets';

export interface Settings {
  quality: Quality;
  motion: Motion;
}

/** Ce que le rendu doit réellement faire, une fois les réglages et l'appareil pris en compte. */
export interface RenderProfile {
  /** Plafond de densité de pixels du canevas. */
  dprCap: number;
  /** Reflets scintillants, caustiques doubles, bancs de poissons, sillage. */
  rich: boolean;
  /** Mouvements réduits : rien ne dérive, ne clignote ni ne tangue sans raison de jeu. */
  calm: boolean;
}

export const QUALITIES: readonly Quality[] = ['auto', 'haute', 'economie'];
export const MOTIONS: readonly Motion[] = ['auto', 'reduits', 'complets'];

export const defaultSettings = (): Settings => ({ quality: 'auto', motion: 'auto' });

/** Lit les réglages : toute valeur inconnue, JSON abîmé ou stockage bloqué revient au défaut. */
export function loadSettings(store: StorageLike): Settings {
  const out = defaultSettings();
  let raw: string | null = null;
  try {
    raw = store.getItem(SETTINGS_KEY);
  } catch {
    return out;
  }
  if (!raw) return out;
  try {
    const d: unknown = JSON.parse(raw);
    if (typeof d !== 'object' || d === null) return out;
    const o = d as Record<string, unknown>;
    if (typeof o.v === 'number' && o.v > SETTINGS_VERSION) return out;
    if (QUALITIES.includes(o.quality as Quality)) out.quality = o.quality as Quality;
    if (MOTIONS.includes(o.motion as Motion)) out.motion = o.motion as Motion;
  } catch {
    return out;
  }
  return out;
}

/** Écrit les réglages ; renvoie false si le stockage refuse. */
export function saveSettings(store: StorageLike, s: Settings): boolean {
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify({ v: SETTINGS_VERSION, quality: s.quality, motion: s.motion }));
    return true;
  } catch {
    return false;
  }
}

export interface DeviceHints {
  /** Le système demande moins d'animations (prefers-reduced-motion). */
  prefersReducedMotion: boolean;
  /** Appareil modeste : peu de cœurs ou pointeur tactile grossier sur petit écran. */
  lowEnd: boolean;
}

/** Combine les réglages et l'appareil en un profil de rendu. Fonction pure, testée. */
export function resolveProfile(s: Settings, hints: DeviceHints): RenderProfile {
  const eco = s.quality === 'economie' || (s.quality === 'auto' && hints.lowEnd);
  const calm = s.motion === 'reduits' || (s.motion === 'auto' && hints.prefersReducedMotion);
  return { dprCap: eco ? 1 : 2, rich: !eco, calm };
}

/** Estimation prudente d'un appareil modeste à partir de ce que le navigateur expose. */
export function guessLowEnd(cores: number | undefined, memoryGb: number | undefined): boolean {
  if (typeof memoryGb === 'number' && memoryGb > 0 && memoryGb <= 2) return true;
  return typeof cores === 'number' && cores > 0 && cores <= 2;
}
