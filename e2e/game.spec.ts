import { expect, type Page, test } from '@playwright/test';

interface Snapshot {
  ended: boolean;
  bottles: number;
  species: number;
  coins: number;
  upgrades: Record<string, number>;
  day: number;
  mode: string;
  overlay: string;
}

const snap = (page: Page): Promise<Snapshot> => page.evaluate(() => (window as unknown as { __kevlagon: Snapshot }).__kevlagon);

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('fonts.g')) errors.push(m.text());
  });
  return errors;
}

async function newGame(page: Page): Promise<void> {
  await page.goto('/?hour=9');
  await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).click();
  await page.getByRole('button', { name: 'Hisser la voile' }).click();
  await expect(page.locator('.hud')).toBeVisible();
}

test('écran titre puis nouvelle partie, sans erreur', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
  await expect(page).toHaveTitle('La Veilleuse');
  const manifest = await (await page.request.get('manifest.webmanifest')).json();
  expect(manifest.name).toBe('La Veilleuse');
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).status()).toBe(200);
  // Les illustrations peintes sont servies (aucune image cassée).
  for (const id of ['titre', 'titre_portrait', 'port', 'phare', 'fin', 'opaline']) {
    const res = await page.request.get(`art/${id}.webp`);
    expect(res.status(), id).toBe(200);
    expect(res.headers()['content-type']).toContain('image/webp');
  }
  await newGame(page);
  await expect(page.locator('.action')).toHaveText('Accoster');
  expect(errors).toEqual([]);
});

test('accoster ouvre le port, puis on reprend la mer', async ({ page }) => {
  await newGame(page);
  await page.locator('.action').click();
  await expect(page.getByRole('heading', { name: 'Port de Lagon-Clair' })).toBeVisible();
  await page.getByRole('button', { name: 'Reprendre la mer' }).click();
  await expect.poll(async () => (await snap(page)).mode).toBe('sail');
});

test('le bestiaire et le journal s’ouvrent', async ({ page }) => {
  await newGame(page);
  await page.getByRole('button', { name: 'Bestiaire (B)' }).click();
  await expect(page.getByText('0 / 24 espèces découvertes')).toBeVisible();
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: 'Journal (J)' }).click();
  await expect(page.getByText(/Piste :/)).toBeVisible();
});

test('la partie est sauvegardée et proposée au retour', async ({ page }) => {
  await newGame(page);
  await page.locator('.action').click();
  await page.getByRole('button', { name: 'Reprendre la mer' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeVisible();
});

test('parcours complet : le pilote automatique termine l’histoire dans le navigateur', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?bot&speed=120');
  await expect.poll(async () => (await snap(page))?.ended, { timeout: 100_000, intervals: [1000] }).toBe(true);
  const s = await snap(page);
  expect(s.bottles).toBe(6);
  expect(s.species).toBeGreaterThanOrEqual(10);
  expect(s.upgrades).toEqual({ coque: 2, canne: 3, cale: 2, lanterne: 2 });
  expect(errors).toEqual([]);
});
