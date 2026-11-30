import { expect, type Page, test } from '@playwright/test';

// Au clavier : le focus ne se perd pas quand une fenêtre se redessine (port, bestiaire),
// et la touche J fait la même chose que le bouton du journal.

test.skip(({ isMobile }) => isMobile, 'parcours clavier : bureau seulement');

interface Snap {
  overlay: string;
  coins: number;
  upgrades: Record<string, number>;
}
const snap = (page: Page): Promise<Snap> => page.evaluate(() => (window as unknown as { __kevlagon: Snap }).__kevlagon);
const inside = (page: Page, name: string): Promise<boolean> => page.evaluate((n) => !!document.activeElement?.closest(`[data-name="${n}"]`), name);
const focusedText = (page: Page): Promise<string> => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');

/** Reprend une sauvegarde v1 (migrée au chargement) préparée pour le test. */
async function resume(page: Page, data: Record<string, unknown>): Promise<void> {
  await page.goto('/?hour=9');
  await page.evaluate((d) => localStorage.setItem('kevlagon.save', JSON.stringify({ v: 1, savedAt: Date.now(), sum: 0, data: d })), data);
  await page.reload();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('.hud')).toBeVisible();
}

/** Tab jusqu'au bouton dont le texte commence par `label`. */
async function tabTo(page: Page, label: string): Promise<void> {
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    if ((await focusedText(page)).startsWith(label)) return;
  }
  throw new Error(`« ${label} » introuvable au clavier`);
}

test('port : après vendre, acheter ou attendre, le focus reste sur le même bouton', async ({ page }) => {
  await resume(page, { coins: 3000, hold: [{ fishId: 'sardine', sizeCm: 12 }] });
  await page.keyboard.press('Space');
  await expect.poll(async () => (await snap(page)).overlay).toBe('port');
  await tabTo(page, 'Acheter');
  const before = await snap(page);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await snap(page)).coins).toBeLessThan(before.coins);
  // Toujours dans le port, sur le bouton d'achat de la même amélioration (palier suivant).
  expect(await inside(page, 'port')).toBe(true);
  expect(await focusedText(page)).toMatch(/^Acheter · \d+$/);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await snap(page)).upgrades.coque).toBe(2);
  // Vendre : le bouton devient « Rien à vendre » (inactif), le focus reste dans la fenêtre.
  await tabTo(page, 'Vendre la pêche');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Rien à vendre' })).toBeDisabled();
  expect(await inside(page, 'port')).toBe(true);
  await page.keyboard.press('Tab');
  expect(await inside(page, 'port')).toBe(true);
  // Attendre la nuit : le même bouton devient « Dormir jusqu’au matin » et garde le focus.
  await tabTo(page, 'Attendre la nuit');
  await page.keyboard.press('Enter');
  expect(await focusedText(page)).toBe('Dormir jusqu’au matin');
});

test('bestiaire : en revenant d’une fiche, le focus reprend sur la carte du poisson', async ({ page }) => {
  await resume(page, { bestiary: { sardine: { count: 2, bestCm: 12 } } });
  await page.keyboard.press('KeyB');
  await expect.poll(async () => (await snap(page)).overlay).toBe('bestiary');
  await tabTo(page, 'Sardine perlée');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await snap(page)).overlay).toBe('fish');
  await tabTo(page, 'Retour au bestiaire');
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await snap(page)).overlay).toBe('bestiary');
  expect(await focusedText(page)).toMatch(/^Sardine perlée/);
});

test('la touche J efface la pastille « nouvelle lettre » comme le bouton du journal', async ({ page }) => {
  // Barque posée sur la première bouteille (case 65, 59).
  await resume(page, { boat: { x: 65.5 * 32, y: 59.5 * 32, angle: 0 } });
  await page.keyboard.press('Space');
  await expect.poll(async () => (await snap(page)).overlay).toBe('letter');
  await page.getByRole('button', { name: 'Ranger dans le journal' }).click();
  const dot = page.locator('.icon-btn .dot');
  await expect(dot).toBeVisible();
  await page.keyboard.press('KeyJ');
  await expect.poll(async () => (await snap(page)).overlay).toBe('journal');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await snap(page)).overlay).toBe('');
  await expect(dot).toBeHidden();
});
