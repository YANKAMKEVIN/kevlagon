// Captures de référence des écrans principaux (docs/captures/), pour juger le visuel d'un coup d'œil
// et comparer avant/après une modification. Lancement : npm run build && npm run captures
// Variables : PW_PORT (port du serveur), PW_CHROMIUM (navigateur à utiliser), CAPTURES_DIR (dossier de sortie).
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, devices } from '@playwright/test';

const PORT = Number(process.env.PW_PORT) || 5000 + Math.floor(Math.random() * 900);
const OUT = process.env.CAPTURES_DIR || 'docs/captures';
const BASE = `http://localhost:${PORT}/`;
mkdirSync(OUT, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const stop = () => server.kill();
process.on('exit', stop);

async function waitServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const html = await (await fetch(BASE)).text();
      if (html.includes('<title>La Veilleuse</title>')) return;
      throw new Error(`Un autre site répond sur le port ${PORT}`);
    } catch (e) {
      if (String(e).includes('Un autre site')) throw e;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error('Serveur injoignable');
}

const snap = (page) => page.evaluate(() => window.__kevlagon);
async function until(page, pred, ms = 30000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // L'instantané n'existe qu'une fois le jeu démarré (polices et monde prêts).
    const s = await snap(page);
    if (s && pred(s)) return;
    await page.waitForTimeout(200);
  }
  throw new Error('Délai dépassé');
}

async function newGame(page, hour) {
  await page.goto(`${BASE}?hour=${hour}`);
  await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).click();
  await page.getByRole('button', { name: 'Hisser la voile' }).click();
  await page.locator('.hud').waitFor();
  await page.waitForTimeout(1200);
}

async function shoot(page, name) {
  await page.screenshot({ path: join(OUT, `${name}.jpg`), type: 'jpeg', quality: 80 });
  console.log(`  ${name}.jpg`);
}

async function run(label, device, steps) {
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const ctx = await browser.newContext({ ...device, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  console.log(label);
  await steps(page);
  await browser.close();
}

await waitServer();
const desktop = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 };

await run('Bureau', desktop, async (page) => {
  await page.goto(BASE);
  await page.getByRole('heading', { name: 'La Veilleuse' }).waitFor();
  await page.waitForTimeout(800);
  await shoot(page, '01-titre');
  await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).click();
  await page.waitForTimeout(400);
  await shoot(page, '02-introduction');
  await page.getByRole('button', { name: 'Hisser la voile' }).click();
  await page.waitForTimeout(1500);
  await shoot(page, '03-mer-de-jour');
  await page.locator('.action').click();
  await page.getByRole('heading', { name: 'Port de Lagon-Clair' }).waitFor();
  await page.waitForTimeout(400);
  await shoot(page, '04-port');
  await page.getByRole('button', { name: 'Reprendre la mer' }).click();
  await page.getByRole('button', { name: 'Bestiaire (B)' }).click();
  await page.waitForTimeout(300);
  await shoot(page, '05-bestiaire');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Journal (J)' }).click();
  await page.waitForTimeout(300);
  await shoot(page, '06-journal');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.waitForTimeout(300);
  await shoot(page, '07-reglages');
});

await run('Nuit', desktop, async (page) => {
  await newGame(page, 22);
  await shoot(page, '08-mer-de-nuit');
});

await run('Pêche (pilote automatique)', desktop, async (page) => {
  await page.goto(`${BASE}?bot&speed=8&hour=10`);
  await until(page, (s) => s.mode === 'fish');
  await page.waitForTimeout(1500);
  await shoot(page, '09-peche');
});

await run('Mobile', devices['Pixel 7'], async (page) => {
  await page.goto(BASE);
  await page.getByRole('heading', { name: 'La Veilleuse' }).waitFor();
  await page.waitForTimeout(800);
  await shoot(page, '10-mobile-titre');
  await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).click();
  await page.getByRole('button', { name: 'Hisser la voile' }).click();
  await page.waitForTimeout(1500);
  await shoot(page, '11-mobile-mer');
});

const { defaultBrowserType: _b, ...landscape } = devices['Pixel 7 landscape'];
await run('Mobile couché', landscape, async (page) => {
  await page.goto(BASE);
  await page.getByRole('heading', { name: 'La Veilleuse' }).waitFor();
  await page.waitForTimeout(800);
  await shoot(page, '12-mobile-couche-titre');
  await page.getByRole('button', { name: /Lever l’ancre|Nouvelle partie/ }).click();
  await page.getByRole('button', { name: 'Hisser la voile' }).click();
  await page.waitForTimeout(1200);
  await page.locator('.action').click();
  await page.getByRole('heading', { name: 'Port de Lagon-Clair' }).waitFor();
  await page.waitForTimeout(400);
  await shoot(page, '13-mobile-couche-port');
});

stop();
console.log(`Captures écrites dans ${OUT}/`);
