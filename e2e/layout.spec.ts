import { devices, expect, type Locator, type Page, test } from '@playwright/test';

// Mise en page des fenêtres sur des écrans courants : les boutons qui ferment une fenêtre
// (Retour, Reprendre la mer…) doivent être visibles et cliquables sans chercher à faire défiler.

/** Vrai si l'élément est entièrement dans l'écran et que rien ne le recouvre (pied collant compris). */
const fullyInView = (loc: Locator): Promise<boolean> =>
  loc.evaluate((node) => {
    const r = node.getBoundingClientRect();
    if (r.width === 0 || r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) return false;
    // Points pris dans l'ellipse inscrite : les bouchons sont ronds, et le navigateur respecte l'arrondi au toucher.
    const points: [number, number][] = [[0.5, 0.5], [0.3, 0.35], [0.7, 0.65]];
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

test.describe('petits téléphones debout', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'tailles de téléphone'));

  for (const size of [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 412, height: 915 }]) {
    test(`${size.width}×${size.height} : les quatre boutons du haut à l’écran, au moins 44 px, sans chevauchement`, async ({ page }) => {
      await page.setViewportSize(size);
      await startGame(page);
      const tools = page.locator('.hud .icon-btn');
      await expect(tools).toHaveCount(4);
      const boxes = [];
      for (const b of await tools.all()) {
        const name = (await b.getAttribute('aria-label')) ?? '';
        expect(await fullyInView(b), name).toBe(true);
        const r = await b.boundingBox();
        expect(r && r.width >= 44 && r.height >= 44, name).toBe(true);
        if (r) boxes.push(r);
      }
      // Ni entre eux, ni avec les pastilles (pièces, heure, cale).
      for (const c of await page.locator('.hud .chip').all()) if (await c.isVisible()) boxes.push((await c.boundingBox())!);
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!;
          const b = boxes[j]!;
          const apart = a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart, `éléments ${i} et ${j}`).toBe(true);
        }
      }
      // La pause s'ouvre bien au doigt, et le bouton de fermeture du port fait 44 px.
      await page.getByRole('button', { name: 'Pause (Échap)' }).tap();
      await expect(page.getByRole('heading', { name: 'Pause' })).toBeVisible();
      await page.getByRole('button', { name: 'Reprendre' }).tap();
      await page.locator('.action').tap();
      const close = page.getByRole('button', { name: 'Fermer' });
      await expect(close).toBeVisible();
      await settled(page);
      const r = await close.boundingBox();
      expect(r && r.width >= 44 && r.height >= 44).toBe(true);
    });
  }
});
