import { expect, type Page, test } from '@playwright/test';

interface Snapshot {
  mode: string;
}

const snap = (page: Page): Promise<Snapshot> => page.evaluate(() => (window as unknown as { __kevlagon: Snapshot }).__kevlagon);

/** Glisser au doigt via le protocole Chromium (vrais événements tactiles, donc vrais pointerId). */
async function swipe(page: Page, from: { x: number; y: number }, dy: number, holdMs: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await touch('touchStart', from.x, from.y);
  for (let i = 1; i <= 5; i++) await touch('touchMove', from.x, from.y + (dy * i) / 5);
  await expect(page.locator('.stick')).toHaveClass(/on/);
  await page.waitForTimeout(holdMs);
  await touch('touchEnd', from.x, from.y + dy);
  await cdp.detach();
}

test.describe('mobile tactile', () => {
  test.skip(({ isMobile }) => !isMobile, 'parcours réservé au projet mobile');

  test('résolution plafonnée à 2× malgré un écran plus dense', async ({ page }) => {
    await page.goto('/?hour=9');
    // Le canevas garde sa taille par défaut (300 × 150) tant que le jeu n'a pas démarré : on attend la première image.
    await page.waitForFunction(() => ((window as unknown as { __kevlagon?: { frames: number } }).__kevlagon?.frames ?? 0) > 0);
    const r = await page.evaluate(() => {
      const c = document.getElementById('scene') as HTMLCanvasElement;
      return { dpr: window.devicePixelRatio, ratio: c.width / c.clientWidth };
    });
    expect(r.dpr).toBeGreaterThan(2);
    expect(r.ratio).toBeCloseTo(2, 1);
  });

  test('deux glissés au même endroit : le joystick invisible n’avale pas le second toucher', async ({ page }) => {
    await page.goto('/?hour=9');
    await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).tap();
    await page.getByRole('button', { name: 'Hisser la voile' }).tap();
    await expect(page.locator('.action')).toHaveText('Accoster');
    const vp = page.viewportSize() ?? { width: 400, height: 800 };
    const at = { x: vp.width / 2, y: vp.height / 2 };
    await swipe(page, at, 30, 150);
    // Au repos, le point touché doit retomber sur la mer (le canevas), pas sur le joystick caché.
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, at)).toBe('scene');
    await swipe(page, at, 30, 150);
    await swipe(page, at, -30, 150);
  });

  test('joystick au doigt puis pêche au gros bouton', async ({ page }) => {
    await page.goto('/?hour=9');
    await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).tap();
    await page.getByRole('button', { name: 'Hisser la voile' }).tap();
    const action = page.locator('.action');
    await expect(action).toHaveText('Accoster');
    const vp = page.viewportSize() ?? { width: 400, height: 800 };
    // On s'éloigne du quai vers le sud jusqu'à ce que le bouton propose de pêcher.
    for (let i = 0; i < 6 && (await action.textContent()) !== 'Pêcher'; i++) {
      await swipe(page, { x: vp.width / 2, y: vp.height / 2 }, 45, 700);
    }
    await expect(action).toHaveText('Pêcher');
    await action.tap();
    await expect.poll(async () => (await snap(page)).mode).toBe('fish');
    await expect(action).toHaveText(/Lancer|Ramener/);
  });

  test('tapotements brefs sur « Accoster » : le port reste ouvert à chaque fois', async ({ page }) => {
    await page.goto('/?hour=9');
    await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).tap();
    await page.getByRole('button', { name: 'Hisser la voile' }).tap();
    const action = page.locator('.action');
    for (let i = 0; i < 5; i++) {
      await expect(action).toHaveText('Accoster');
      await page.waitForTimeout(400 + 300 * i);
      await action.tap();
      await expect.poll(async () => (await snap(page)).mode).toBe('port');
      await page.waitForTimeout(300);
      expect((await snap(page)).mode, `essai ${i + 1}`).toBe('port');
      await page.getByRole('button', { name: 'Reprendre la mer' }).tap();
      await expect.poll(async () => (await snap(page)).mode).toBe('sail');
    }
  });
});
