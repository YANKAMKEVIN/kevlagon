import { expect, type Page, test } from '@playwright/test';

interface Snapshot {
  quality: string;
  calm: boolean;
  dpr: number;
  overlay: string;
}

const snap = (page: Page): Promise<Snapshot> => page.evaluate(() => (window as unknown as { __kevlagon: Snapshot }).__kevlagon);
const htmlCalm = (page: Page): Promise<boolean> => page.evaluate(() => document.documentElement.classList.contains('calm'));

async function newGame(page: Page, query = '?hour=9'): Promise<void> {
  await page.goto(`/${query}`);
  await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
  await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).click();
  await page.getByRole('button', { name: 'Hisser la voile' }).click();
  await expect(page.locator('.hud')).toBeVisible();
}

async function openSettingsFromPause(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Pause (Échap)' }).click();
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
}

/** Deux images du canevas à une demi-seconde d'écart (la partie est en pause derrière la fenêtre). */
async function canvasMoves(page: Page): Promise<boolean> {
  const grab = (): Promise<string> => page.evaluate(() => (document.getElementById('scene') as HTMLCanvasElement).toDataURL());
  await page.waitForTimeout(1200); // la caméra a fini de se poser
  const a = await grab();
  await page.waitForTimeout(500);
  return a !== (await grab());
}

test('qualité économie : moins de pixels, appliquée tout de suite et mémorisée', async ({ page }) => {
  await newGame(page);
  const native = await page.evaluate(() => window.devicePixelRatio);
  expect((await snap(page)).dpr).toBe(Math.min(2, native));
  await openSettingsFromPause(page);
  await page.getByRole('radio', { name: /Économie/ }).check();
  await expect.poll(async () => (await snap(page)).quality).toBe('economie');
  expect((await snap(page)).dpr).toBe(Math.min(1, native));
  const size = await page.evaluate(() => {
    const c = document.getElementById('scene') as HTMLCanvasElement;
    return { w: c.width, css: c.clientWidth };
  });
  expect(size.w).toBe(Math.round(size.css * Math.min(1, native)));
  await expect(page.locator('.settings-status')).toContainText('qualité économie');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
  await expect.poll(async () => (await snap(page)).quality).toBe('economie');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await expect(page.getByRole('radio', { name: /Économie/ })).toBeChecked();
  await page.getByRole('radio', { name: /Haute/ }).check();
  await expect.poll(async () => (await snap(page)).dpr).toBe(Math.min(2, native));
});

test('système en « réduire les animations » : le décor s’immobilise, « Complets » le relance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await newGame(page);
  expect((await snap(page)).calm).toBe(true);
  expect(await htmlCalm(page)).toBe(true);
  await openSettingsFromPause(page);
  await expect(page.getByRole('radio', { name: /Comme mon appareil/ })).toBeChecked();
  expect(await canvasMoves(page)).toBe(false);
  await page.getByRole('radio', { name: /Complets/ }).check();
  await expect.poll(async () => (await snap(page)).calm).toBe(false);
  expect(await htmlCalm(page)).toBe(false);
  expect(await canvasMoves(page)).toBe(true);
});

test('le réglage automatique suit un changement du système en cours de partie', async ({ page }) => {
  await newGame(page);
  expect((await snap(page)).calm).toBe(false);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await snap(page)).calm).toBe(true);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(async () => (await snap(page)).calm).toBe(false);
});

test('mouvements réduits choisis à la main, depuis l’écran titre', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('radio', { name: /Réduits/ }).check();
  await expect.poll(async () => (await snap(page)).calm).toBe(true);
  // Les textes de l'introduction s'affichent d'un coup, sans fondu échelonné.
  await page.getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
  await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).click();
  const last = page.locator('.story p').last();
  await expect(last).toHaveCSS('opacity', '1', { timeout: 1500 });
  await page.getByRole('button', { name: 'Hisser la voile' }).click();
  await expect(page.locator('.hud')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Réglages' }).click();
  expect(await canvasMoves(page)).toBe(false);
});

test('réglages entièrement au clavier : Tab, Entrée, flèches, Échap', async ({ page, isMobile }) => {
  test.skip(isMobile, 'parcours clavier : bureau seulement');
  await newGame(page);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await snap(page)).overlay).toBe('pause');
  const settings = page.getByRole('button', { name: 'Réglages' });
  for (let i = 0; i < 6 && !(await settings.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(settings).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
  const auto = page.getByRole('radio', { name: /Automatique/ });
  await auto.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: /Haute/ })).toBeChecked();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: /Économie/ })).toBeChecked();
  await expect.poll(async () => (await snap(page)).quality).toBe('economie');
  const reduits = page.getByRole('radio', { name: /Réduits/ });
  await reduits.focus();
  await page.keyboard.press('Space');
  await expect(reduits).toBeChecked();
  await expect.poll(async () => (await snap(page)).calm).toBe(true);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await snap(page)).overlay).toBe('pause');
  // Entrée sur « Reprendre » relance bien la partie.
  await page.getByRole('button', { name: 'Reprendre' }).focus();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await snap(page)).overlay).toBe('');
});

test('stockage bloqué : les réglages s’appliquent quand même, sans erreur', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('bloqué', 'SecurityError'); } });
  });
  await newGame(page);
  await openSettingsFromPause(page);
  await page.getByRole('radio', { name: /Économie/ }).check();
  await expect.poll(async () => (await snap(page)).quality).toBe('economie');
  expect(errors).toEqual([]);
});
