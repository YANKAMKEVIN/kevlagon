import { type CDPSession, expect, type Page, test } from '@playwright/test';

// Grille tirée du top 10 mobile, mesurée sur un téléphone debout : un seul gros bouton sous le pouce,
// deux touchers au plus avant de jouer, premier geste guidé par une main fantôme (fait en moins de 10 s),
// textes lisibles et cibles d'au moins 44 px.

interface Snapshot {
  guide: string;
  mode: string;
  overlay: string;
  playing: boolean;
}
const snap = (page: Page): Promise<Snapshot> => page.evaluate(() => (window as unknown as { __kevlagon: Snapshot }).__kevlagon);

/** Attend que l'élément ait fini ses animations d'entrée (la CI est plus lente que nos machines). */
const settled = (page: Page, sel: string): Promise<unknown> =>
  page.waitForFunction((s) => {
    const n = document.querySelector(s);
    return !!n && n.getAnimations({ subtree: true }).every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity);
  }, sel);

const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number): Promise<unknown> =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });

/** Toucher bref au centre d'un élément, une fois ses animations finies. */
async function tapEl(page: Page, cdp: CDPSession, sel: string): Promise<void> {
  await settled(page, sel);
  const b = (await page.locator(sel).first().boundingBox())!;
  await touch(cdp, 'touchStart', b.x + b.width / 2, b.y + b.height / 2);
  await touch(cdp, 'touchEnd', b.x + b.width / 2, b.y + b.height / 2);
}

/** Contraste du texte contre son fond réel : on compose les fonds translucides jusqu'au premier opaque, sinon sur `base`. */
const contrastOf = (page: Page, sel: string, base: number[]): Promise<number[]> =>
  page.locator(sel).evaluateAll((els, base) => {
    const rgba = (css: string): number[] => {
      const v = (css.match(/[\d.]+/g) ?? []).map(Number);
      return [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v.length > 3 ? (v[3] as number) : 1];
    };
    const lum = (c: number[]): number => {
      const f = (x: number): number => (x / 255 <= 0.04045 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
    };
    const mix = (top: number[], under: number[]): number[] => [0, 1, 2].map((i) => top[i]! * top[3]! + under[i]! * (1 - top[3]!));
    return els.filter((e) => (e as HTMLElement).offsetParent !== null && e.textContent?.trim()).map((e) => {
      const layers: number[][] = [];
      // On s'arrête à la couche d'interface : en dessous, c'est la mer peinte (ou une illustration), d'où `base`.
      for (let n: Element | null = e; n && n.id !== 'ui'; n = n.parentElement) {
        const cs = getComputedStyle(n);
        const bg = rgba(cs.backgroundColor);
        if (bg[3]! > 0) layers.push(bg);
        if (bg[3] === 1 || cs.backgroundImage !== 'none') break;
      }
      let bg = layers.length && layers[layers.length - 1]![3] === 1 ? layers.pop()!.slice(0, 3) : base;
      for (let i = layers.length - 1; i >= 0; i--) bg = mix(layers[i]!, bg);
      const fg = rgba(getComputedStyle(e).color);
      const text = mix(fg, bg);
      const [hi, lo] = [lum(text), lum(bg)].sort((a, b) => b - a) as [number, number];
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
    });
  }, base);

/** Cibles visibles de moins de 44 px. */
const smallTargets = (page: Page, sel: string): Promise<string[]> =>
  page.locator(sel).evaluateAll((els) =>
    els
      .filter((e) => (e as HTMLElement).offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0')
      .map((e) => ({ t: e.getAttribute('aria-label') ?? e.textContent?.trim() ?? '', r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ t, r }) => `${t} (${Math.round(r.width)}×${Math.round(r.height)})`),
  );

const WHITE = [255, 255, 255];
const LAGON_CLAIR = [150, 238, 222];
const OR = [255, 212, 121];

test.describe('grille top 10', () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== 'mobile', 'téléphone debout'));
  test.use({ reducedMotion: 'no-preference' });

  test('accueil sous le pouce, deux touchers, premier geste guidé en moins de 10 s', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const cdp = await page.context().newCDPSession(page);
    const t0 = Date.now();
    await page.goto('/?hour=9');
    await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
    const h = page.viewportSize()!.height;

    // Accueil : un seul gros bouton d'action, au moins 240 × 52, centré entre 72 et 79 % de la hauteur.
    await expect(page.locator('.title .btn.primary')).toHaveCount(1);
    await settled(page, '.title');
    const go = (await page.locator('.title .btn.primary').boundingBox())!;
    const centre = (go.y + go.height / 2) / h;
    expect(go.width, 'largeur du bouton principal').toBeGreaterThanOrEqual(240);
    expect(go.height, 'hauteur du bouton principal').toBeGreaterThanOrEqual(52);
    expect(centre, 'position du bouton principal').toBeGreaterThanOrEqual(0.72);
    expect(centre, 'position du bouton principal').toBeLessThanOrEqual(0.79);
    test.info().annotations.push({ type: 'accueil', description: `${Math.round(go.width)} × ${Math.round(go.height)} px, centre à ${(centre * 100).toFixed(1)} %` });
    // Le reste est discret (une seule couleur d'action) et lisible même sur la partie la plus claire de l'illustration.
    expect(await page.locator('.title button:not(.primary):not(.quiet)').count()).toBe(0);
    for (const c of await contrastOf(page, '.title button', WHITE)) expect(c, 'texte des boutons de l’accueil').toBeGreaterThanOrEqual(4.5);
    expect(await smallTargets(page, '.title button')).toEqual([]);

    // Deux touchers jusqu'à la mer : « Lever l'ancre », puis « Hisser la voile ».
    let taps = 0;
    await tapEl(page, cdp, '.title .btn.primary');
    taps++;
    await expect.poll(async () => (await snap(page)).overlay).toBe('intro');
    await tapEl(page, cdp, '.title .btn.primary');
    taps++;
    await expect.poll(async () => (await snap(page)).playing).toBe(true);
    await expect.poll(async () => (await snap(page)).overlay).toBe('');
    expect(taps).toBeLessThanOrEqual(2);

    // La main fantôme montre le glisser autour de la barque ; elle ne prend aucun toucher.
    const coach = page.locator('.coach');
    await expect(coach).toBeVisible();
    expect((await snap(page)).guide).toBe('naviguer');
    expect(await coach.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
    const hand = (await page.locator('.coach-hand').boundingBox())!;
    const start = { x: hand.x + 29, y: hand.y + 30 };
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, start), 'le doigt passe à travers la main').toBe('scene');
    for (const c of await contrastOf(page, '.coach-tip', LAGON_CLAIR)) expect(c, 'consigne').toBeGreaterThanOrEqual(4.5);

    // Premier geste, là où la main le montre : glisser vers le large et tenir jusqu'à pouvoir pêcher.
    await touch(cdp, 'touchStart', start.x, start.y);
    const first = Date.now() - t0;
    expect(first, `premier geste à ${(first / 1000).toFixed(1)} s`).toBeLessThan(10_000);
    test.info().annotations.push({ type: 'premier geste', description: `${(first / 1000).toFixed(1)} s après le chargement, ${taps} touchers avant de jouer` });
    for (let i = 1; i <= 5; i++) await touch(cdp, 'touchMove', start.x, start.y + i * 12);
    await expect.poll(async () => (await snap(page)).guide, { timeout: 15_000 }).toBe('pecher');
    await touch(cdp, 'touchEnd', start.x, start.y + 60);

    // La main passe sur « Pêcher », éclairé ; le toucher traverse le voile.
    const action = page.locator('.action');
    await expect(action).toHaveText('Pêcher');
    await settled(page, '.coach');
    const a = (await action.boundingBox())!;
    const tip = (await page.locator('.coach-hand').boundingBox())!;
    expect(Math.abs(tip.x + 29 - (a.x + a.width / 2)), 'la main désigne le bouton').toBeLessThan(a.width);
    expect(Math.abs(tip.y + 7 - (a.y + a.height / 2)), 'la main désigne le bouton').toBeLessThan(a.height);
    await tapEl(page, cdp, '.action');
    await expect.poll(async () => (await snap(page)).mode).toBe('fish');
    await expect(coach).toBeHidden();
    expect((await snap(page)).guide).toBe('');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kevlagon.save') ?? '{}').data?.guided);
    expect(saved, 'premier geste retenu dans la sauvegarde').toBe(true);

    // En jeu : textes du HUD lisibles même au-dessus du lagon clair, et cibles d'au moins 44 px.
    for (const c of await contrastOf(page, '.hud .chip', LAGON_CLAIR)) expect(c, 'pastilles du HUD').toBeGreaterThanOrEqual(4.5);
    for (const c of await contrastOf(page, '.action', OR)) expect(c, 'gros bouton (dégradé or)').toBeGreaterThanOrEqual(4.5);
    expect(await smallTargets(page, '.hud button, .action')).toEqual([]);

    // Au retour, plus de main : ni en reprenant, ni en recommençant sur le même appareil.
    await page.reload();
    await tapEl(page, cdp, '.title .btn.primary');
    await expect.poll(async () => (await snap(page)).playing).toBe(true);
    await page.waitForTimeout(300);
    await expect(coach).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('petit téléphone (360 × 640) : le bouton principal reste sous le pouce', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/?hour=9');
    await expect(page.getByRole('heading', { name: 'La Veilleuse' })).toBeVisible();
    await settled(page, '.title');
    const go = (await page.locator('.title .btn.primary').boundingBox())!;
    const centre = (go.y + go.height / 2) / 640;
    expect(go.width).toBeGreaterThanOrEqual(240);
    expect(go.height).toBeGreaterThanOrEqual(52);
    expect(centre).toBeGreaterThanOrEqual(0.72);
    expect(centre).toBeLessThanOrEqual(0.79);
    // Le logo et les boutons discrets ne chevauchent pas le bouton principal, et tout reste à l'écran.
    const logo = (await page.getByRole('heading', { name: 'La Veilleuse' }).boundingBox())!;
    expect(logo.y).toBeGreaterThanOrEqual(0);
    expect(logo.y + logo.height).toBeLessThan(go.y);
    const quiet = (await page.getByRole('button', { name: 'Réglages' }).boundingBox())!;
    expect(quiet.y).toBeGreaterThan(go.y + go.height);
    expect(quiet.y + quiet.height).toBeLessThanOrEqual(640);
  });
});
