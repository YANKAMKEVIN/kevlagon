import type { TimeOfDay } from './types';

/** Durée réelle d'une journée complète, en secondes. */
export const DAY_SECONDS = 360;
export const HOURS_PER_SECOND = 24 / DAY_SECONDS;
export const NIGHT_START = 20;
export const NIGHT_END = 5.5;
export const WAKE_HOUR = 6;

export interface Clock {
  day: number;
  hour: number;
}

export const isNight = (hour: number): boolean => hour >= NIGHT_START || hour < NIGHT_END;
export const timeOfDay = (hour: number): TimeOfDay => (isNight(hour) ? 'nuit' : 'jour');

/** Avance l'horloge ; renvoie la transition éventuelle. */
export function advance(clock: Clock, dt: number): 'nightfall' | 'dawn' | null {
  const before = isNight(clock.hour);
  clock.hour += dt * HOURS_PER_SECOND;
  while (clock.hour >= 24) {
    clock.hour -= 24;
    clock.day += 1;
  }
  const after = isNight(clock.hour);
  if (before === after) return null;
  return after ? 'nightfall' : 'dawn';
}

/** Dormir : passe au matin suivant (ou au matin même si l'on est avant l'aube). */
export function sleep(clock: Clock): void {
  if (clock.hour >= WAKE_HOUR) clock.day += 1;
  clock.hour = WAKE_HOUR;
}

/** Attendre au port jusqu'à la tombée de la nuit (même jour). */
export function waitForNight(clock: Clock): void {
  if (isNight(clock.hour)) return;
  clock.hour = NIGHT_START + 0.5;
}

/** Luminosité ambiante 0 (nuit noire) à 1 (plein jour), avec aube et crépuscule doux. */
export function daylight(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 7 && h < 18.5) return 1;
  if (h >= 21.5 || h < 4) return 0;
  if (h >= 18.5) return 1 - (h - 18.5) / 3;
  return (h - 4) / 3;
}

/** Intensité de teinte dorée (aube/crépuscule), 0..1. */
export function goldenHour(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const bump = (center: number, width: number): number => Math.max(0, 1 - Math.abs(h - center) / width);
  return Math.max(bump(19.5, 2), bump(5.5, 1.8));
}

export function formatClock(hour: number): string {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(Math.floor(m / 10) * 10).padStart(2, '0')}`;
}
