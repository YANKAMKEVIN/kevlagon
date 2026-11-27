import { Sound } from './audio/audio';
import { Bot } from './core/bot';
import { daylight } from './core/clock';
import { portCommand, step, type PortCommand } from './core/game';
import { createRng } from './core/rng';
import { clearSave, hasSave, loadGame, saveGame, type StorageLike } from './core/save';
import { newGame, type GameState } from './core/state';
import type { GameEvent } from './core/types';
import { generateWorld, ZONE_LABEL } from './core/world';
import { Scene } from './render/scene';
import { el } from './ui/dom';
import { Hud } from './ui/hud';
import { Controls } from './ui/input';
import { Overlay } from './ui/overlay';
import { openBestiary, openJournal, openLetter, openPort } from './ui/panels';
import { openCatch, openEnding, openIntro, openPause, openTitle } from './ui/screens';

const params = new URLSearchParams(location.search);
const BOT = params.has('bot');
const SPEED = Math.max(1, Math.min(200, Number(params.get('speed')) || (BOT ? 20 : 1)));
const STEP = 1 / 30;

function storage(): StorageLike {
  try {
    const k = '__kevlagon_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return localStorage;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) };
  }
}

const LOST: Record<string, string> = {
  snapped: 'Crac ! La ligne a cassé. Relâche quand la tension rougit.',
  escaped: 'Il s’est échappé… Mouline plus souvent.',
  missed: 'Trop tard, il a filé. Ferre dès que le « ! » apparaît.',
};

async function boot(): Promise<void> {
  const ui = document.getElementById('ui') as HTMLElement;
  const canvas = document.getElementById('scene') as HTMLCanvasElement;
  const loading = el('div', 'loading', 'Le lagon se dessine…');
  ui.append(loading);
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

  const world = generateWorld();
  const scene = new Scene(canvas, world);
  loading.remove();
  const store = storage();
  let state: GameState = loadGame(store, world).state;
  let rng = createRng(state.rngState);
  const sound = new Sound();
  const ov = new Overlay(ui);
  const controls = new Controls(canvas, ui);
  const bot = BOT ? new Bot(world) : null;
  let playing = false;
  let pendingEnding = false;

  const save = (): void => {
    if (playing) saveGame(store, state);
  };
  const run = (c: PortCommand): void => handle(portCommand(state, c));

  const hud = new Hud(world, {
    bestiary: () => !ov.open && openBestiary(ov, state),
    journal: () => {
      if (ov.open) return;
      hud.setJournalDot(false);
      openJournal(ov, state, world);
    },
    sound: () => sound.toggle(),
    pause: () => !ov.open && openPause(ov, () => {}, toTitle),
    actionDown: () => {
      sound.unlock();
      controls.press();
    },
    actionUp: () => controls.release(),
  });
  ui.prepend(hud.root);
  hud.root.hidden = true;

  controls.onHotkey = (code) => {
    sound.unlock();
    if (!playing) return;
    if (code === 'KeyB' && !ov.open) openBestiary(ov, state);
    if (code === 'KeyJ' && !ov.open) openJournal(ov, state, world);
    if (code === 'KeyM') sound.toggle();
    if (code === 'Escape' && !ov.open) openPause(ov, () => {}, toTitle);
  };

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
          openCatch(ov, e.fishId, e.sizeCm, e.isNew, e.record, released, () => {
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
      state = newGame(world);
      rng = createRng(state.rngState);
      applyHour();
    }
    playing = true;
    hud.root.hidden = false;
    if (fresh) {
      openIntro(ov, () => {
        ov.toast('Une bouteille dérive près du port. Suis la flèche verte !');
        save();
      });
    } else if (state.mode === 'port') {
      openPort(ov, state, run, () => run({ type: 'leave' }));
    }
  }

  function toTitle(): void {
    save();
    playing = false;
    hud.root.hidden = true;
    openTitle(ov, hasSave(store), () => start(false), () => start(true));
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
  }

  setInterval(save, 15000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      save();
      sound.suspend();
    } else sound.resume();
  });
  window.addEventListener('pagehide', save);
  window.addEventListener('resize', () => scene.resize());
  window.addEventListener('pointerdown', () => sound.unlock(), { once: true });

  let last = performance.now();
  let acc = 0;
  const frame = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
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
    expose();
    requestAnimationFrame(frame);
  };
  const expose = (): void => {
    (window as unknown as { __kevlagon: unknown }).__kevlagon = {
      ended: state.ended,
      bottles: state.bottles.filter(Boolean).length,
      species: Object.keys(state.bestiary).length,
      coins: state.coins,
      upgrades: { ...state.upgrades },
      day: state.clock.day,
      mode: state.mode,
      overlay: ov.name,
    };
  };
  requestAnimationFrame(frame);
}

void boot();
