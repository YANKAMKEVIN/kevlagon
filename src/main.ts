import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/800.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/800.css';
import { Sound } from './audio/audio';
import { Bot } from './core/bot';
import { daylight } from './core/clock';
import { guideStep } from './core/guide';
import { portCommand, step, type PortCommand } from './core/game';
import { LOST } from './core/praise';
import { createRng } from './core/rng';
import { clearSave, loadGame, pickStorage, saveGame } from './core/save';
import { newGame, type GameState } from './core/state';
import type { GameEvent } from './core/types';
import { generateWorld, ZONE_LABEL } from './core/world';
import { initNatif } from './native/natif';
import { Scene } from './render/scene';
import { Coach } from './ui/coach';
import { el } from './ui/dom';
import { Hud } from './ui/hud';
import { Display } from './ui/display';
import { Gamepads } from './ui/gamepad';
import { Controls } from './ui/input';
import { Overlay } from './ui/overlay';
import { openBestiary, openJournal, openLetter, openPort } from './ui/panels';
import { openCatch, openEnding, openIntro, openPause, openTitle } from './ui/screens';
import { openSettings } from './ui/settingsPanel';

const params = new URLSearchParams(location.search);
const BOT = params.has('bot');
const SPEED = Math.max(1, Math.min(200, Number(params.get('speed')) || (BOT ? 20 : 1)));
const STEP = 1 / 30;

const BOTTLE_HINT = 'Une bouteille dérive près du port. Suis la flèche verte\u00a0!';

async function boot(): Promise<void> {
  const ui = document.getElementById('ui') as HTMLElement;
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  const loading = el('div', 'loading', 'Le lagon se dessine…');
  ui.append(loading);
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

  const world = generateWorld();
  const scene = new Scene(canvas, world);
  loading.remove();
  const { storage: store, persistent } = pickStorage(() => window.localStorage);
  const display = new Display(store, (p) => scene.setProfile(p));
  const loaded = loadGame(store, world);
  let state: GameState = loaded.state;
  // « Continuer » n'est proposé que s'il y a vraiment une partie à reprendre.
  let canContinue = loaded.source === 'primary' || loaded.source === 'backup';
  let saveWarned = false;
  let rng = createRng(state.rngState);
  const sound = new Sound();
  const ov = new Overlay(ui);
  const controls = new Controls(canvas, ui);
  const bot = BOT ? new Bot(world) : null;
  let playing = false;
  let pendingEnding = false;

  const save = (): void => {
    if (!playing) return;
    if (saveGame(store, state) || saveWarned) return;
    saveWarned = true;
    ov.toast('Sauvegarde impossible : le stockage du navigateur est plein ou bloqué.');
  };
  const run = (c: PortCommand): void => handle(portCommand(state, c));

  const bestiary = (): void => {
    if (!ov.open) openBestiary(ov, state);
  };
  // Bouton, touche J ou manette : ouvrir le journal efface toujours la pastille « nouvelle lettre ».
  const journal = (): void => {
    if (ov.open) return;
    hud.setJournalDot(false);
    openJournal(ov, state, world);
  };
  const hud = new Hud(world, {
    bestiary,
    journal,
    sound: () => sound.toggle(),
    pause: () => !ov.open && pause(),
    actionDown: () => {
      sound.unlock();
      controls.press();
    },
    actionUp: () => controls.release(),
  });
  ui.prepend(hud.root);
  hud.root.hidden = true;
  // Main fantôme du premier geste, au-dessus du jeu mais sous les fenêtres.
  const coach = new Coach(hud.actionButton, (out) => {
    out.x = (state.boat.x - scene.camX) * scene.zoom;
    out.y = (state.boat.y - scene.camY) * scene.zoom;
  });
  ui.append(coach.root);
  // Une règle à la fois : l'indice de la bouteille attend la fin du premier geste guidé.
  let guidedSeen = state.guided;

  controls.onHotkey = (code) => {
    sound.unlock();
    if (!playing) return;
    if (code === 'KeyB') bestiary();
    if (code === 'KeyJ') journal();
    if (code === 'KeyM') sound.toggle();
    if (code === 'Escape' && !ov.open) pause();
  };

  const pads = new Gamepads({
    menuOpen: () => ov.open,
    menuNode: () => ov.node,
    focusables: () => ov.focusables(),
    back: () => ov.dismiss(),
    start: () => {
      sound.unlock();
      if (ov.name === 'pause') ov.close();
      else if (playing && !ov.open) pause();
    },
    bestiary,
    journal,
    steer: (x, y) => controls.steer(x, y),
    actionDown: () => {
      sound.unlock();
      controls.press();
    },
    actionUp: () => controls.release(),
  });

  // Réglages : depuis la pause ou l'écran titre, avec retour à l'écran d'origine.
  function settings(back: () => void): void {
    openSettings(ov, display.settings, (next) => {
      if (!display.update(next)) ov.toast('Réglages appliqués, mais le navigateur refuse de les mémoriser.');
    }, back, () => display.describe());
  }
  function pause(): void {
    openPause(ov, () => {}, toTitle, () => settings(pause));
  }

  function handle(events: GameEvent[]): void {
    for (let i = 0; i < events.length; i++) {
      const e = events[i] as GameEvent;
      sound.play(e);
      scene.onEvent(e, state);
      if (bot) continue;
      switch (e.type) {
        case 'catch': {
          const released = events[i + 1]?.type === 'holdFull';
          if (e.fishId === 'opaline') pendingEnding = true;
          openCatch(ov, state, e.fishId, e.sizeCm, e.isNew, e.record, released, () => {
            if (pendingEnding) {
              pendingEnding = false;
              openEnding(ov, state, save);
            }
          });
          save();
          break;
        }
        case 'lost':
          ov.toast(LOST[e.reason] ?? '');
          break;
        case 'bite':
          navigator.vibrate?.(80);
          break;
        case 'bottle':
          hud.setJournalDot(true);
          openLetter(ov, e.index, save);
          save();
          break;
        case 'blocked':
          ov.toast(`${ZONE_LABEL[e.zone]} : la mer est trop forte pour ta coque. Améliore-la au port.`);
          break;
        case 'enterPort':
          openPort(ov, state, run, () => {
            run({ type: 'leave' });
            save();
          });
          break;
        case 'nightfall':
          ov.toast('La nuit tombe. D’autres poissons s’éveillent…');
          break;
        case 'dawn':
          ov.toast('Le soleil se lève sur le lagon.');
          break;
        case 'sell':
          ov.toast(`+${e.coins} pièces pour ${e.count} prise${e.count > 1 ? 's' : ''}.`);
          break;
        default:
          break;
      }
    }
  }

  function start(fresh: boolean): void {
    if (fresh) {
      clearSave(store);
      // Sur cet appareil, un joueur qui a déjà pêché ne revoit pas la main fantôme.
      const knows = state.guided;
      state = newGame(world);
      state.guided = knows;
      guidedSeen = knows;
      rng = createRng(state.rngState);
      applyHour();
    }
    playing = true;
    canContinue = true;
    hud.root.hidden = false;
    if (!persistent && !saveWarned) {
      saveWarned = true;
      ov.toast('Stockage indisponible : la partie ne sera pas conservée après fermeture.');
    }
    if (fresh) {
      openIntro(ov, () => {
        if (state.guided) ov.toast(BOTTLE_HINT);
        save();
      });
    } else if (state.mode === 'port') {
      openPort(ov, state, run, () => {
        run({ type: 'leave' });
        save();
      });
    }
  }

  function toTitle(): void {
    save();
    playing = false;
    hud.root.hidden = true;
    openTitle(ov, canContinue, () => start(false), () => start(true), () => settings(toTitle));
  }

  const hourParam = params.get('hour');
  const applyHour = (): void => {
    if (hourParam !== null) state.clock.hour = Math.max(0, Math.min(23.9, Number(hourParam) || 0));
  };
  applyHour();
  if (bot) {
    state = newGame(world);
    applyHour();
    rng = createRng(state.rngState);
    playing = true;
    hud.root.hidden = false;
  } else {
    toTitle();
    if (loaded.source === 'backup') ov.toast('Sauvegarde principale abîmée : reprise sur la copie de secours.');
    if (loaded.source === 'unreadable') ov.toast('Sauvegarde illisible : une nouvelle partie commence.');
  }

  setInterval(save, 15000);
  window.addEventListener('pagehide', save);
  window.addEventListener('resize', () => scene.resize());
  window.addEventListener('pointerdown', () => sound.unlock(), { once: true });

  // Instantané lu par les tests e2e : un seul objet, mis à jour sur place (aucune allocation par image).
  const snapshot = { guide: '', quality: '', calm: false, dpr: 1, ended: false, bottles: 0, species: 0, coins: 0, upgrades: { ...state.upgrades }, day: 1, hour: 0, mode: '', overlay: '', playing: false, frames: 0, x: 0, y: 0 };
  (window as unknown as { __kevlagon: typeof snapshot }).__kevlagon = snapshot;
  const expose = (): void => {
    snapshot.ended = state.ended;
    let bottles = 0;
    for (const b of state.bottles) if (b) bottles++;
    snapshot.bottles = bottles;
    let species = 0;
    for (const id in state.bestiary) if (id) species++;
    snapshot.species = species;
    snapshot.coins = state.coins;
    Object.assign(snapshot.upgrades, state.upgrades);
    snapshot.day = state.clock.day;
    snapshot.hour = state.clock.hour;
    snapshot.frames++;
    snapshot.x = state.boat.x;
    snapshot.y = state.boat.y;
    snapshot.mode = state.mode;
    snapshot.overlay = ov.name;
    snapshot.playing = playing;
    snapshot.quality = display.profile.rich ? 'haute' : 'economie';
    snapshot.calm = display.profile.calm;
    snapshot.dpr = scene.pixelRatio;
    snapshot.guide = coach.current ?? '';
  };

  let last = performance.now();
  let acc = 0;
  let rafId = 0;
  const frame = (now: number): void => {
    rafId = 0;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    pads.poll(now / 1000);
    controls.enabled = playing && !ov.open;
    if (playing && !ov.open) {
      acc += dt * SPEED;
      let guard = 0;
      while (acc >= STEP && guard++ < 400) {
        acc -= STEP;
        if (bot) {
          const d = bot.decide(state);
          for (const c of d.commands) handle(portCommand(state, c));
          handle(step(state, world, d.input, STEP, rng));
        } else {
          handle(step(state, world, controls.read(), STEP, rng));
        }
      }
    } else {
      acc = 0;
      controls.read();
    }
    sound.night = 1 - daylight(state.clock.hour);
    sound.tick();
    scene.render(state, dt);
    if (playing) hud.update(state);
    coach.update(playing && !ov.open && !bot ? guideStep(state, world) : null);
    if (!guidedSeen && state.guided && !bot) {
      guidedSeen = true;
      save();
      if (!state.bottles[0]) ov.toast(BOTTLE_HINT);
    }
    expose();
    rafId = requestAnimationFrame(frame);
  };
  // Onglet caché : on sauvegarde, on coupe le son et on arrête complètement la boucle.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      save();
      sound.suspend();
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    } else {
      sound.resume();
      last = performance.now();
      if (!rafId) rafId = requestAnimationFrame(frame);
    }
  });
  rafId = requestAnimationFrame(frame);

  // Appli Android : bouton retour (fenêtre refermée, pause en mer, sortie depuis le titre) et arrière-plan.
  initNatif({
    etatRetour: () => ({ enJeu: playing, fenetre: ov.name }),
    retour: (a) => {
      if (a === 'fermer') ov.close();
      else if (playing && !ov.open) pause();
    },
    veille: (active) => {
      if (!active) return;
      save();
      if (playing && !ov.open && !bot) pause();
    },
  });
}

void boot();
