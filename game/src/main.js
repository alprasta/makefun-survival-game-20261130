// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. Screens: title, help,
// play, paused, game over, victory.
//
// ?seed=N fixes the map. ?shot=day|build|night|dawn (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createState, update, handleClick, interact, eatSlot, tryCraft } from './world.js';
import { createAudio } from './audio.js';
import {
  ACTION_CONFIRM, ACTION_PAUSE, ACTION_CRAFT, ACTION_INTERACT, ACTION_MUTE,
  ACTION_RESTART, createInput,
} from './input.js';
import { createRenderer, recipeHitRegions, hotbarHitRegions, CRAFT_PANEL } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const renderer = createRenderer(canvas);
let state = createState(seed);
let bestDays = readBest();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

function restart() {
  const newSeed = Math.floor(Math.random() * 4294967296);
  state = createState(newSeed);
  state.phase = 'help';
  announce('Thornvale. A new valley, a new forager.');
}

function runShot(name) {
  const silent = {
    chop() {}, mine() {}, pickup() {}, eat() {}, craft() {}, swing() {}, hurt() {},
    growl() {}, wolfDie() {}, chime() {}, nightChime() {}, win() {}, lose() {},
  };
  stageShot(name, state, silent);
  window.__thornvale = { state, audio, restart: () => { state = createState(seed); } };
  window.__debugState = state;
  let painted = 0;
  function paint() {
    renderer.draw(state, state.elapsed + painted * 0.016);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function inRect(x, y, r) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  function handleClicks() {
    const clicks = input.takeClicks();
    for (const c of clicks) {
      if (state.phase === 'title') { state.phase = 'help'; announce('How to survive.'); continue; }
      if (state.phase === 'help') { state.phase = 'play'; announce('Playing. Gather before nightfall.'); continue; }
      if (state.phase === 'paused') { state.phase = 'play'; announce('Playing.'); continue; }
      if (state.phase === 'over' || state.phase === 'won') { restart(); continue; }
      if (state.phase !== 'play') continue;
      audio.unlock();
      // Crafting panel eats its clicks first.
      if (state.craftOpen && inRect(c.x, c.y, CRAFT_PANEL)) {
        const regions = recipeHitRegions();
        const hit = regions.find((r) => inRect(c.x, c.y, r));
        if (hit) tryCraft(state, hit.id, audio);
        continue;
      }
      const hot = hotbarHitRegions().find((r) => inRect(c.x, c.y, r));
      if (hot) { eatSlot(state, hot.index, audio); continue; }
      handleClick(state, c.x + state.cam.x, c.y + state.cam.y, audio);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const on = audio.toggle();
      announce(on ? 'Sound on.' : 'Sound off.');
    }
    if (actions & ACTION_RESTART && (state.phase === 'over' || state.phase === 'won')) restart();
    if (state.phase === 'title' && (actions & ACTION_CONFIRM)) {
      state.phase = 'help';
      audio.unlock();
      announce('How to survive.');
    } else if (state.phase === 'help' && (actions & ACTION_CONFIRM)) {
      state.phase = 'play';
      announce('Playing. Gather before nightfall.');
    } else if (state.phase === 'paused' && (actions & (ACTION_PAUSE | ACTION_CONFIRM))) {
      state.phase = 'play';
      announce('Playing.');
    } else if (state.phase === 'play' && (actions & ACTION_PAUSE)) {
      if (state.craftOpen) state.craftOpen = false;
      else { state.phase = 'paused'; announce('Paused.'); }
    } else if (state.phase === 'play' && (actions & ACTION_CRAFT)) {
      state.craftOpen = !state.craftOpen;
      audio.unlock();
    } else if (state.phase === 'play' && (actions & ACTION_INTERACT)) {
      interact(state, audio);
    }
    // Hotbar keys: 1-2 select, 3-5 eat.
    for (const k of input.takeHotbarKeys()) {
      if (state.phase !== 'play') continue;
      if (k <= 2) state.selectedSlot = k - 1;
      else eatSlot(state, k - 1, audio);
    }
    // A click that changed screens must not also gather: flush the queue.
    if (state.phase !== 'play') input.takeClicks();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    if (state.phase === 'play') {
      accumulator += dt;
      while (accumulator >= STEP) {
        update(state, STEP, input.moveVector(), audio);
        accumulator -= STEP;
        if (state.phase !== 'play') { accumulator = 0; break; }
      }
      if (state.phase === 'over' || state.phase === 'won') {
        if (state.day > bestDays) {
          bestDays = state.day;
          saveBest(bestDays);
        }
        announce(state.phase === 'won'
          ? 'You survived Thornvale! Five days and five nights.'
          : `You did not survive. ${state.day} day${state.day === 1 ? '' : 's'} survived.`);
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting hunger drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.phase === 'play') {
      state.phase = 'paused';
      announce('Paused.');
    }
  });

  window.__thornvale = {
    get state() { return state; },
    audio,
    restart,
    start() { state.phase = 'play'; },
  };
  window.__debugState = state;

  announce('Thornvale. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
