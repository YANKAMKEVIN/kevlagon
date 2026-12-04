/**
 * Parcours complet de l'appli Android de La Veilleuse (KEVLAGON) sur un vrai Android (émulateur de
 * la CI ou téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif,
 * menus au doigt, vraie sortie en mer au doigt (joystick tactile, port, ligne lancée au gros
 * bouchon), bouton retour (réglages, histoire, port, bestiaire, pause, titre), arrière-plan (partie
 * en pause et sauvegardée), paysage, cadence d'images, puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const etat = (page) => page.evaluate(() => { const s = window.__kevlagon; return { fenetre: s.overlay, mode: s.mode, enJeu: s.playing, heure: s.hour, action: document.querySelector('.action')?.textContent ?? '' }; });

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) check(true, libelle);
  else await diag(libelle);
}

/** Vrai glissement du doigt depuis le centre de l'écran (joystick invisible). */
async function glisser(page, dx, dy, ms) {
  const v = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
  const a = await screenPoint(page, v.w / 2, v.h / 2);
  const b = await screenPoint(page, v.w / 2 + dx, v.h / 2 + dy);
  await sh(`input swipe ${a.x} ${a.y} ${b.x} ${b.y} ${ms}`);
  await sleep(300);
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => window.__kevlagon?.overlay === 'title' && !!document.querySelector('.title .menu button'), 60000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['400 20px "Patrick Hand"', '600 20px Nunito'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Patrick Hand', 'Nunito'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVLAGON natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Réglages au doigt ; le bouton retour fait comme leur bouton « Retour ».
  await tapOn(page, 'text=Réglages');
  await until(page, 'réglages au toucher', () => window.__kevlagon.overlay === 'settings');
  await retourVers(page, 'retour depuis les réglages : titre', () => window.__kevlagon.overlay === 'title');

  // Nouvelle partie : l'histoire se referme au retour (comme « Hisser la voile »), on est en mer.
  await tapOn(page, 'text=Lever l’ancre');
  await until(page, "histoire d'Élio au toucher", () => window.__kevlagon.overlay === 'intro');
  await shot('2-histoire');
  await retourVers(page, "retour sur l'histoire : en mer", () => window.__kevlagon.playing && window.__kevlagon.overlay === '');

  // Port au gros bouton « Accoster » ; le retour fait comme « Reprendre la mer ».
  await until(page, 'bouton « Accoster » près du quai', () => document.querySelector('.action')?.textContent === 'Accoster', 10000);
  await tapOn(page, '.action');
  await until(page, 'port ouvert au doigt', () => window.__kevlagon.mode === 'port' && window.__kevlagon.overlay === 'port');
  await shot('3-port');
  await retourVers(page, 'retour au port : on reprend la mer', () => window.__kevlagon.mode === 'sail' && window.__kevlagon.overlay === '');

  // Joystick tactile : on s'éloigne du quai vers le sud jusqu'à pouvoir pêcher, puis on pêche.
  for (let k = 0; k < 10 && (await etat(page)).action !== 'Pêcher'; k++) await glisser(page, 0, 70, 1500);
  check((await etat(page)).action === 'Pêcher', 'joystick tactile : la barque quitte le quai au doigt (« Pêcher » proposé)');
  await tapOn(page, '.action');
  if (await until(page, 'ligne prête au gros bouton', () => window.__kevlagon.mode === 'fish', 8000)) check(true, 'pêche commencée au toucher du gros bouton');
  await shot('4-peche');

  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en mer : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);

  // Bestiaire depuis le bandeau, refermé par le retour.
  await tapOn(page, '[aria-label^="Bestiaire"]');
  await until(page, 'bestiaire au toucher', () => window.__kevlagon.overlay === 'bestiary');
  await retourVers(page, 'retour sur le bestiaire : il se referme', () => window.__kevlagon.overlay === '');

  // Bouton retour en mer : pause (temps figé), puis reprise.
  await retourVers(page, "retour en mer : pause (l'appli ne se ferme pas)", () => window.__kevlagon.overlay === 'pause');
  const h = (await etat(page)).heure;
  await sleep(1500);
  check((await etat(page)).heure === h, "l'horloge du lagon est figée en pause");
  await shot('5-pause');
  await retourVers(page, 'retour en pause : la partie reprend', () => window.__kevlagon.overlay === '' && window.__kevlagon.playing);

  // Arrière-plan (bouton accueil) : partie en pause et sauvegardée.
  await page.evaluate(() => localStorage.removeItem('kevlagon.save'));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => (localStorage.getItem('kevlagon.save') || '').length > 20);
  const pause = (await etat(page)).fenetre === 'pause';
  if (!check(sauve && pause, `après un passage en arrière-plan : partie en pause et sauvegardée (sauvegarde : ${sauve}, fenêtre : ${(await etat(page)).fenetre || 'aucune'})`)) await diag('après accueil');

  // Paysage (téléphone tenu à l'horizontale), en pause.
  if (!pause) await back();
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const bouton = (t) => [...document.querySelectorAll('button')].find((e) => e.offsetParent && e.textContent.trim() === t);
    const inside = (el) => { const b = el?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const c = document.getElementById('scene').getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, canvas: c.width >= innerWidth - 1 && c.height >= innerHeight - 1, reprendre: inside(bouton('Reprendre')), titre: inside(bouton('Écran titre')) };
  });
  check(land.landscape && !land.overflow && land.canvas && land.reprendre && land.titre, `paysage : lagon plein écran et menu de pause entier (${JSON.stringify(land)})`);
  await shot('6-paysage');
  await rotate(page, 0);

  // Écran titre au doigt (« Continuer » proposé), puis sortie par le bouton retour.
  await tapOn(page, 'text=Écran titre');
  await until(page, 'écran titre depuis la pause', () => window.__kevlagon.overlay === 'title' && !window.__kevlagon.playing, 10000);
  check(await page.evaluate(() => [...document.querySelectorAll('.title button')].some((b) => b.textContent.trim() === 'Continuer')), 'la partie est proposée à la reprise (« Continuer »)');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (e) {
  error = e;
}
await finish(error);
