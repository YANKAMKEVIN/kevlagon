import { expect, type Page, test } from '@playwright/test';
import { BTN, connectPad, focused, frames, hold, plugPad, stick, tap } from './pad-kit';

// Manette (disposition standard) : la barque au stick, A pour agir, Start pour la pause, Y bestiaire,
// X journal ; dans les fenêtres, la croix passe d'un bouton à l'autre, A valide, B revient.

interface Snap {
  mode: string;
  overlay: string;
  playing: boolean;
  x: number;
  y: number;
  calm: boolean;
}
const snap = (page: Page): Promise<Snap> => page.evaluate(() => (window as unknown as { __kevlagon: Snap }).__kevlagon);

/** Sauvegarde v1 (sans somme de contrôle, migrée au chargement) : barque à l'endroit voulu. */
async function withSave(page: Page, data: Record<string, unknown>): Promise<void> {
  await page.goto('/?hour=9');
  await page.evaluate((d) => localStorage.setItem('kevlagon.save', JSON.stringify({ v: 1, savedAt: Date.now(), sum: 0, data: d })), data);
}

async function startWithPad(page: Page): Promise<void> {
  await plugPad(page);
  await page.goto('/?hour=9');
  await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
  await connectPad(page);
  // Premier appui : le bouton principal prend le focus ; second appui : il est validé.
  await tap(page, BTN.A);
  expect(await focused(page)).toBe('Lever l’ancre');
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).overlay).toBe('intro');
  // Fenêtre ouverte à la manette : son bouton principal a déjà le focus.
  expect(await focused(page)).toBe('Hisser la voile');
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).overlay).toBe('');
  expect((await snap(page)).playing).toBe(true);
}

test('écran titre, introduction et partie entièrement à la manette', async ({ page }) => {
  await startWithPad(page);
  const x0 = (await snap(page)).x;
  await stick(page, 1, 0);
  await expect.poll(async () => (await snap(page)).x, { timeout: 10_000 }).toBeGreaterThan(x0 + 20);
  await stick(page, 0, 0);
});

test('A accoste, la croix parcourt le port, B le referme', async ({ page }) => {
  await startWithPad(page);
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).overlay).toBe('port');
  // Rien à vendre ni à acheter : le bouton principal utilisable est « Reprendre la mer ».
  expect(await focused(page)).toBe('Reprendre la mer');
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
  expect(outline).toBe('solid');
  await tap(page, BTN.UP);
  expect(await focused(page)).toBe('Attendre la nuit');
  await tap(page, BTN.DOWN);
  await tap(page, BTN.DOWN);
  expect(await focused(page)).toBe('×');
  await tap(page, BTN.B);
  await expect.poll(async () => (await snap(page)).mode).toBe('sail');
  expect((await snap(page)).overlay).toBe('');
});

test('A tenu sur « Reprendre la mer » : le port ne se rouvre pas tant que A n’est pas relâché', async ({ page }) => {
  await startWithPad(page);
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).overlay).toBe('port');
  await hold(page, BTN.A, true);
  await expect.poll(async () => (await snap(page)).mode).toBe('sail');
  await frames(page, 20);
  expect((await snap(page)).overlay).toBe('');
  await hold(page, BTN.A, false);
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).overlay).toBe('port');
});

test('Start met en pause ; réglages à la croix, choix au bouton A, B revient, Start reprend', async ({ page }) => {
  await startWithPad(page);
  await tap(page, BTN.START);
  await expect.poll(async () => (await snap(page)).overlay).toBe('pause');
  expect(await focused(page)).toBe('Reprendre');
  await tap(page, BTN.DOWN);
  expect(await focused(page)).toBe('Réglages');
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).overlay).toBe('settings');
  expect(await focused(page)).toBe('Retour');
  // Juste avant « Retour » : le dernier choix des mouvements, « Réduits » puis « Complets ».
  await tap(page, BTN.UP);
  await tap(page, BTN.UP);
  expect(await page.evaluate(() => (document.activeElement as HTMLInputElement).value)).toBe('reduits');
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).calm).toBe(true);
  await expect(page.locator('input[value="reduits"]')).toBeChecked();
  await tap(page, BTN.B);
  await expect.poll(async () => (await snap(page)).overlay).toBe('pause');
  await tap(page, BTN.START);
  await expect.poll(async () => (await snap(page)).overlay).toBe('');
  expect((await snap(page)).playing).toBe(true);
});

test('bouteille ramassée à la manette ; X ouvre le journal et efface la pastille, Y le bestiaire', async ({ page }) => {
  // Barque posée sur la première bouteille (case 65, 59).
  await withSave(page, { boat: { x: 65.5 * 32, y: 59.5 * 32, angle: 0 } });
  await plugPad(page);
  await page.reload();
  // Attendre que le jeu ait démarré après le rechargement (sinon l'état de test n'existe pas encore).
  await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
  await page.waitForFunction(() => ((window as unknown as { __kevlagon?: { frames: number } }).__kevlagon?.frames ?? 0) > 0);
  await connectPad(page);
  await tap(page, BTN.A);
  expect(await focused(page)).toBe('Continuer');
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).playing).toBe(true);
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).overlay).toBe('letter');
  expect(await focused(page)).toBe('Ranger dans le journal');
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).overlay).toBe('');
  const dot = page.locator('.icon-btn .dot');
  await expect(dot).toBeVisible();
  await tap(page, BTN.X);
  await expect.poll(async () => (await snap(page)).overlay).toBe('journal');
  await expect(page.getByText('1 / 6')).toBeVisible();
  await tap(page, BTN.B);
  await expect.poll(async () => (await snap(page)).overlay).toBe('');
  await expect(dot).toBeHidden();
  await tap(page, BTN.Y);
  await expect.poll(async () => (await snap(page)).overlay).toBe('bestiary');
  await tap(page, BTN.B);
  await expect.poll(async () => (await snap(page)).overlay).toBe('');
});

test('B ne referme ni l’écran titre ni l’introduction', async ({ page }) => {
  await plugPad(page);
  await page.goto('/?hour=9');
  await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
  await connectPad(page);
  await tap(page, BTN.A);
  expect(await focused(page)).toBe('Lever l’ancre');
  await tap(page, BTN.B);
  expect((await snap(page)).overlay).toBe('title');
  await tap(page, BTN.A);
  await expect.poll(async () => (await snap(page)).overlay).toBe('intro');
  await tap(page, BTN.B);
  expect((await snap(page)).overlay).toBe('intro');
});
