import type { Page } from '@playwright/test';

// Fausse manette standard pour les tests : navigator.getGamepads() renvoie un objet que le test modifie.
// Chaque appui est tenu jusqu'à ce que le jeu ait dessiné deux images (état observable), puis relâché.

export const BTN = { A: 0, B: 1, X: 2, Y: 3, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 } as const;

interface FakePad {
  axes: number[];
  buttons: { pressed: boolean; value: number }[];
}

export async function plugPad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad = {
      id: 'Manette de test (STANDARD GAMEPAD)',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    (window as unknown as { __pad: typeof pad }).__pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
  });
}

/** Annonce la manette au jeu (le navigateur le fait au premier appui sur une vraie manette). */
export const connectPad = (page: Page): Promise<void> => page.evaluate(() => {
  window.dispatchEvent(new Event('gamepadconnected'));
});

/** Attend que le jeu ait dessiné `n` images de plus : la manette est lue une fois par image. */
export async function frames(page: Page, n = 2): Promise<void> {
  const start = await page.evaluate(() => (window as unknown as { __kevlagon: { frames: number } }).__kevlagon.frames);
  await page.waitForFunction(
    ({ s, k }) => (window as unknown as { __kevlagon: { frames: number } }).__kevlagon.frames >= s + k,
    { s: start, k: n },
  );
}

export async function hold(page: Page, button: number, down: boolean): Promise<void> {
  await page.evaluate(({ b, d }) => {
    const p = (window as unknown as { __pad: FakePad }).__pad;
    const btn = p.buttons[b];
    if (btn) {
      btn.pressed = d;
      btn.value = d ? 1 : 0;
    }
  }, { b: button, d: down });
  await frames(page);
}

/** Appui bref : enfoncé pendant deux images, puis relâché pendant deux images. */
export async function tap(page: Page, button: number): Promise<void> {
  await hold(page, button, true);
  await hold(page, button, false);
}

export async function stick(page: Page, x: number, y: number): Promise<void> {
  await page.evaluate(({ x, y }) => {
    const p = (window as unknown as { __pad: FakePad }).__pad;
    p.axes[0] = x;
    p.axes[1] = y;
  }, { x, y });
  await frames(page);
}

/** Texte du bouton qui a le focus. */
export const focused = (page: Page): Promise<string> => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
