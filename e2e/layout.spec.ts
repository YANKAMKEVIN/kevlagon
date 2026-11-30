import { devices, expect, type Locator, type Page, test } from '@playwright/test';

// Mise en page des fenêtres sur des écrans courants : les boutons qui ferment une fenêtre
// (Retour, Reprendre la mer…) doivent être visibles et cliquables sans chercher à faire défiler.

/** Vrai si l'élément est entièrement dans l'écran et que rien ne le recouvre (pied collant compris). */
const fullyInView = (loc: Locator): Promise<boolean> =>
  loc.evaluate((node) => {
    const r = node.getBoundingClientRect();
    if (r.width === 0 || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) return false;
    const points: [number, number][] = [[0.5, 0.5], [0.1, 0.15], [0.9, 0.85]];
    for (const [fx, fy] of points) {
      const hit = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
      if (!hit || !node.contains(hit)) return false;
    }
    return true;
  });

async function startGame(page: Page): Promise<void> {
  await page.goto('/?hour=9');
  await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).click();
  await page.getByRole('button', { name: 'Hisser la voile' }).click();
  await expect(page.locator('.hud')).toBeVisible();
}

/** Attend la fin de l'animation d'ouverture de la fenêtre. */
const settled = (page: Page): Promise<unknown> => page.waitForFunction(() => document.querySelector('.panel')?.getAnimations().length === 0);

test.describe('écrans de bureau', () => {
  test.skip(({ isMobile }) => isMobile, 'tailles d’écran de bureau');

  for (const size of [{ width: 1280, height: 720 }, { width: 1366, height: 768 }, { width: 1024, height: 600 }]) {
    test(`réglages en ${size.width}×${size.height} : tout tient, « Retour » visible sans défiler`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/');
      await page.getByRole('button', { name: 'Réglages' }).click();
      await settled(page);
      const fit = await page.locator('.panel').evaluate((p) => p.scrollHeight <= p.clientHeight);
      expect(fit).toBe(true);
      const back = page.getByRole('button', { name: 'Retour' });
      expect(await fullyInView(back)).toBe(true);
      // Les deux groupes de choix sont côte à côte.
      const tops = await page.locator('.choices').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
      expect(tops).toHaveLength(2);
      expect(Math.abs((tops[0] ?? 0) - (tops[1] ?? 1e9))).toBeLessThan(2);
      await back.click();
      await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
    });
  }

  test('port en 1280×720 : « Reprendre la mer » visible tout de suite, améliorations atteignables en défilant', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await startGame(page);
    await page.locator('.action').click();
    await expect(page.getByRole('heading', { name: 'Port de Lagon-Clair' })).toBeVisible();
    await settled(page);
    const leave = page.getByRole('button', { name: 'Reprendre la mer' });
    expect(await fullyInView(leave)).toBe(true);
    expect(await fullyInView(page.getByRole('button', { name: 'Attendre la nuit' }))).toBe(true);
    // Tout en bas, la dernière amélioration n'est pas cachée sous le pied collant.
    await page.locator('.panel').evaluate((p) => p.scrollTo(0, p.scrollHeight));
    expect(await fullyInView(page.locator('.upg').last().getByRole('button'))).toBe(true);
    expect(await fullyInView(leave)).toBe(true);
    await leave.click();
    await expect(page.getByRole('heading', { name: 'Port de Lagon-Clair' })).toBeHidden();
  });

  test('petite fenêtre couchée : au clavier, le choix actif n’est jamais caché sous « Retour »', async ({ page }) => {
    await page.setViewportSize({ width: 840, height: 412 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Réglages' }).click();
    await settled(page);
    expect(await fullyInView(page.getByRole('button', { name: 'Retour' }))).toBe(true);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const motion = page.getByRole('radio', { name: /Comme mon appareil/ });
    await expect(motion).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const full = page.getByRole('radio', { name: /Complets/ });
    await expect(full).toBeFocused();
    await expect(full).toBeChecked();
    expect(await fullyInView(page.locator('label.choice', { has: full }))).toBe(true);
    expect(await fullyInView(page.getByRole('button', { name: 'Retour' }))).toBe(true);
  });
});

test.describe('téléphone couché', () => {
  // L'appareil est fixé ici : on ne rejoue pas ces cas dans le projet mobile (portrait).
  const landscape = devices['Pixel 7 landscape'];
  test.use({ viewport: landscape.viewport, deviceScaleFactor: landscape.deviceScaleFactor, isMobile: true, hasTouch: true, userAgent: landscape.userAgent });
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'bureau', 'un seul passage suffit'));

  test('écran titre avec partie en cours : logo entier et trois boutons accessibles au doigt', async ({ page }) => {
    await startGame(page);
    await page.locator('.action').tap();
    await page.getByRole('button', { name: 'Reprendre la mer' }).tap();
    await page.reload();
    const logo = page.getByRole('heading', { name: 'La Veilleuse' });
    await expect(logo).toBeVisible();
    expect(await logo.evaluate((n) => n.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
    for (const name of ['Continuer', 'Nouvelle partie', 'Réglages']) {
      const b = page.getByRole('button', { name });
      await b.scrollIntoViewIfNeeded();
      expect(await fullyInView(b), name).toBe(true);
    }
    await page.getByRole('button', { name: 'Réglages' }).tap();
    await settled(page);
    expect(await fullyInView(page.getByRole('button', { name: 'Retour' }))).toBe(true);
  });

  test('introduction et port : le bouton principal reste à l’écran', async ({ page }) => {
    await page.goto('/?hour=9');
    await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).tap();
    const sail = page.getByRole('button', { name: 'Hisser la voile' });
    await expect(sail).toBeVisible();
    expect(await fullyInView(sail)).toBe(true);
    await sail.tap();
    await page.locator('.action').tap();
    await expect(page.getByRole('heading', { name: 'Port de Lagon-Clair' })).toBeVisible();
    await settled(page);
    expect(await fullyInView(page.getByRole('button', { name: 'Reprendre la mer' }))).toBe(true);
  });
});
