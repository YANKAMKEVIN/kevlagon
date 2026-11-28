import { expect, type Page, test } from '@playwright/test';

interface Snapshot {
  mode: string;
  overlay: string;
  frames: number;
  hour: number;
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

async function startFresh(page: Page): Promise<void> {
  await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).click();
  await page.getByRole('button', { name: 'Hisser la voile' }).click();
  await expect(page.locator('.hud')).toBeVisible();
}

test('sauvegarde corrompue : pas de « Continuer » trompeur, nouvelle partie jouable', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('kevlagon.save', '{"v":2,"sum":1,"data":{"co');
    }
  });
  await page.goto('/?hour=9');
  await expect(page.getByText('Sauvegarde illisible : une nouvelle partie commence.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuer' })).toHaveCount(0);
  await startFresh(page);
  await expect(page.locator('.action')).toHaveText('Accoster');
  expect(errors).toEqual([]);
});

test('principale abîmée : reprise sur la copie de secours', async ({ page }) => {
  // La corruption est appliquée au chargement suivant, avant le jeu (la page sauvegarde en se fermant).
  await page.addInitScript(() => {
    if (sessionStorage.getItem('corrupt') === '1') {
      sessionStorage.removeItem('corrupt');
      localStorage.setItem('kevlagon.save', 'tronqué');
    }
  });
  await page.goto('/?hour=9');
  await startFresh(page);
  // Deux sauvegardes (fin d'intro puis sortie du port) : la copie de secours existe.
  await page.locator('.action').click();
  await page.getByRole('button', { name: 'Reprendre la mer' }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('kevlagon.save.backup') !== null)).toBe(true);
  await page.evaluate(() => sessionStorage.setItem('corrupt', '1'));
  await page.reload();
  await expect(page.getByText(/reprise sur la copie de secours/)).toBeVisible();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect.poll(async () => (await snap(page)).mode).toBe('sail');
});

test('localStorage interdit : le jeu démarre quand même et prévient le joueur', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Accès refusé', 'SecurityError');
      },
    });
  });
  await page.goto('/?hour=9');
  await startFresh(page);
  await expect(page.getByText(/Stockage indisponible/)).toBeVisible();
  await page.locator('.action').click();
  await expect(page.getByRole('heading', { name: 'Port de Lagon-Clair' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('onglet caché : la boucle de jeu s’arrête puis reprend', async ({ page }) => {
  await page.goto('/?hour=9');
  await startFresh(page);
  const setHidden = (hidden: boolean): Promise<void> =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await setHidden(true);
  const a = await snap(page);
  await page.waitForTimeout(600);
  const b = await snap(page);
  expect(b.frames - a.frames).toBeLessThanOrEqual(1);
  expect(b.hour).toBe(a.hour);
  await setHidden(false);
  await expect.poll(async () => (await snap(page)).frames, { timeout: 5000 }).toBeGreaterThan(b.frames + 5);
});
