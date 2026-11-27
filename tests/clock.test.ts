import { describe, expect, it } from 'vitest';
import { advance, daylight, DAY_SECONDS, formatClock, goldenHour, isNight, sleep, timeOfDay, WAKE_HOUR } from '../src/core/clock';

describe('horloge', () => {
  it('une journée complète dure DAY_SECONDS', () => {
    const c = { day: 1, hour: 7 };
    for (let i = 0; i < DAY_SECONDS * 10; i++) advance(c, 0.1);
    expect(c.day).toBe(2);
    expect(c.hour).toBeCloseTo(7, 3);
  });
  it('signale la tombée de la nuit puis l’aube', () => {
    const c = { day: 1, hour: 19.9 };
    const seen: string[] = [];
    for (let i = 0; i < DAY_SECONDS * 20; i++) {
      const t = advance(c, 0.05);
      if (t) seen.push(t);
    }
    expect(seen.slice(0, 2)).toEqual(['nightfall', 'dawn']);
  });
  it('isNight et timeOfDay', () => {
    expect(isNight(22)).toBe(true);
    expect(isNight(3)).toBe(true);
    expect(isNight(12)).toBe(false);
    expect(timeOfDay(12)).toBe('jour');
    expect(timeOfDay(23)).toBe('nuit');
  });
  it('dormir mène au matin suivant, ou au matin même avant l’aube', () => {
    const a = { day: 3, hour: 22 };
    sleep(a);
    expect(a).toEqual({ day: 4, hour: WAKE_HOUR });
    const b = { day: 3, hour: 2 };
    sleep(b);
    expect(b).toEqual({ day: 3, hour: WAKE_HOUR });
  });
  it('daylight va de 0 à 1 et reste continu', () => {
    expect(daylight(12)).toBe(1);
    expect(daylight(0)).toBe(0);
    let prev = daylight(0);
    for (let h = 0; h < 24; h += 0.01) {
      const v = daylight(h);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      expect(Math.abs(v - prev)).toBeLessThan(0.02);
      prev = v;
    }
  });
  it('goldenHour culmine au crépuscule', () => {
    expect(goldenHour(19.5)).toBe(1);
    expect(goldenHour(12)).toBe(0);
  });
  it('formatClock affiche des heures lisibles', () => {
    expect(formatClock(7)).toBe('07:00');
    expect(formatClock(13.75)).toBe('13:40');
    expect(formatClock(23.99)).toBe('23:50');
  });
});
