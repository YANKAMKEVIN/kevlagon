import { expect, type Page, test } from '@playwright/test';

// Habillage « carnet de pêche à l'aquarelle » : le verbe du jeu, le lettrage embarqué, les bouchons
// comme boutons (cibles de 48 px), une page qui ne défile pas pour rien et le repos respecté.

const A17 = { width: 360, height: 800 };

/** Boutons visibles plus petits que 48 px (largeur ou hauteur). */
const small = (page: Page, sel: string): Promise<string[]> =>
  page.locator(sel).evaluateAll((els) =>
    els
      .filter((e) => (e as HTMLElement).offsetParent !== null && getComputedStyle(e).opacity !== '0')
      .map((e) => ({ t: e.getAttribute('aria-label') ?? e.textContent?.trim() ?? '', r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 48 || r.height < 48)
      .map(({ t, r }) => `${t} (${Math.round(r.width)}×${Math.round(r.height)})`),
  );

test.describe('carnet de pêche', () => {
  test.use({ viewport: A17 });

  test('accueil : le verbe « Lever l’ancre », le lettrage Patrick Hand embarqué, aucun appel réseau de police', async ({ page }) => {
    const external: string[] = [];
    page.on('request', (r) => {
      if (!r.url().startsWith('http://localhost')) external.push(r.url());
    });
    await page.goto('/?hour=9');
    const logo = page.getByRole('heading', { name: 'La Veilleuse' });
    await expect(logo).toBeVisible();
    await expect(page.getByRole('button', { name: 'Lever l’ancre' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Jouer$/ })).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    expect(await logo.evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Patrick Hand');
    expect(await page.evaluate(() => [...document.fonts].some((f) => f.family.replace(/"/g, '') === 'Patrick Hand' && f.status === 'loaded'))).toBe(true);
    expect(external).toEqual([]);
  });

  test('accueil : bouchons de 48 px au moins, page décorative intouchable, rien ne défile ni ne déborde', async ({ page }) => {
    await page.goto('/?hour=9');
    await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
    expect(await small(page, '.title button')).toEqual([]);
    expect(await page.locator('.title .feuille').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
    const box = await page.locator('.title').evaluate((e) => ({ sh: e.scrollHeight, ch: e.clientHeight, sw: e.scrollWidth, cw: e.clientWidth }));
    expect(box.sh, 'pas de défilement vertical').toBeLessThanOrEqual(box.ch);
    expect(box.sw, 'pas de débordement horizontal').toBeLessThanOrEqual(box.cw);
    // Le gros bouchon n'est pas un bouton doré : corps de papier, calotte corail.
    const body = await page.locator('.title .btn.big .flotte').evaluate((e) => getComputedStyle(e).backgroundColor);
    expect(body).toBe('rgb(255, 253, 246)');
    // Il reste à droite de la reliure (la spirale fait 44 px depuis le bord).
    const go = (await page.locator('.title .btn.big').boundingBox())!;
    expect(go.x).toBeGreaterThanOrEqual(48);
    expect(go.x + go.width).toBeLessThanOrEqual(A17.width - 14);
  });

  test('en mer : étiquettes de papier, bouchons de 48 px, habillage immobile et sans ombre floue', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/?hour=9');
    // Sur l'accueil, avec un pointeur qui survole, le flotteur du gros bouchon danse ; le bouton autour,
    // la cible, ne bouge pas. Sur un téléphone, rien ne tourne en boucle.
    const title = await page.locator('.title .btn.big').evaluate((e) => ({
      button: getComputedStyle(e).animationName,
      float: getComputedStyle(e.querySelector('.flotte')!).animationName,
      hover: matchMedia('(hover: hover)').matches,
    }));
    expect(title).toEqual({ button: 'none', float: title.hover ? 'danse' : 'none', hover: title.hover });
    await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).click();
    await page.getByRole('button', { name: 'Hisser la voile' }).click();
    await expect(page.locator('.action')).toHaveText('Accoster');
    expect(await small(page, '.hud button, .action')).toEqual([]);
    expect(await page.locator('.hud .chip').first().evaluate((e) => getComputedStyle(e).fontFamily)).toContain('Patrick Hand');
    // En partie, l'habillage ne coûte rien à chaque image (émulateur Android sans carte graphique) :
    // aucune animation sur le HUD ni sur le gros bouchon, et aucune ombre floue au-dessus de la mer.
    const cost = await page.evaluate(() => {
      const hud = [...document.querySelectorAll('.hud, .action')];
      const anims = hud.flatMap((e) => e.getAnimations({ subtree: true }).map((a) => (a as CSSAnimation).animationName ?? 'transition'));
      const blur = [...document.querySelectorAll('.hud *, .action, .action *')]
        .flatMap((e) => [getComputedStyle(e).boxShadow, getComputedStyle(e, '::before').boxShadow, getComputedStyle(e, '::after').boxShadow])
        .filter((v) => v !== 'none')
        .flatMap((v) => v.split(/,(?![^(]*\))/))
        .filter((one) => (one.replace(/rgba?\([^)]*\)/, '').match(/-?[\d.]+px/g) ?? [])[2] !== '0px' && (one.match(/-?[\d.]+px/g) ?? []).length >= 3);
      return { anims, blur };
    });
    expect(cost).toEqual({ anims: [], blur: [] });
  });

  test('mouvements réduits : le bouchon ne danse plus', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?hour=9');
    await expect(page.locator('html')).toHaveClass(/calm/);
    const it = await page.locator('.title .btn.big .flotte').evaluate((e) => {
      const a = e.getAnimations();
      return a.every((x) => (x.effect?.getComputedTiming().iterations ?? 0) <= 1);
    });
    expect(it).toBe(true);
  });

  test('clavier : Tab puis Entrée lèvent l’ancre ; l’histoire est une page du carnet', async ({ page }) => {
    await page.goto('/?hour=9');
    await expect(page.getByRole('button', { name: 'Lever l’ancre' })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Lever l’ancre' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Hisser la voile' })).toBeVisible();
    await expect(page.locator('.title.recit .feuille')).toHaveCount(1);
  });
});
