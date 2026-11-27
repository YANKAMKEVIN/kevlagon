export type ZoneId = 'lagon' | 'recif' | 'large' | 'abysse';
export type TimeOfDay = 'jour' | 'nuit';
export type UpgradeKind = 'coque' | 'canne' | 'cale' | 'lanterne';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Catch {
  fishId: string;
  sizeCm: number;
}

export interface BestiaryEntry {
  count: number;
  bestCm: number;
}

export interface Upgrades {
  coque: number;
  canne: number;
  cale: number;
  lanterne: number;
}

/** Entrées abstraites, identiques au clavier, au tactile et pour le bot. */
export interface Input {
  /** Direction souhaitée (longueur 0..1), en coordonnées monde. */
  steer: Vec2;
  /** Bouton d'action maintenu. */
  held: boolean;
  /** Bouton d'action pressé pendant cette frame. */
  pressed: boolean;
}

export const NO_INPUT: Input = Object.freeze({ steer: Object.freeze({ x: 0, y: 0 }), held: false, pressed: false });

export type GameEvent =
  | { type: 'cast' }
  | { type: 'bite'; fishId: string }
  | { type: 'hook' }
  | { type: 'surge' }
  | { type: 'catch'; fishId: string; sizeCm: number; isNew: boolean; record: boolean }
  | { type: 'lost'; reason: 'snapped' | 'escaped' | 'missed' }
  | { type: 'holdFull' }
  | { type: 'bottle'; index: number }
  | { type: 'blocked'; zone: ZoneId }
  | { type: 'enterPort' }
  | { type: 'sell'; coins: number; count: number }
  | { type: 'buy'; kind: UpgradeKind; tier: number }
  | { type: 'sleep' }
  | { type: 'nightfall' }
  | { type: 'dawn' }
  | { type: 'legendHint' }
  | { type: 'ending' };
