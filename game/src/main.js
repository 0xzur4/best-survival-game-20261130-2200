// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and win.
//
// ?seed=N fixes the island's random layout. ?shot=start|gather|build|night (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PHASE_OVER, PHASE_PLAY, PHASE_WIN, stepWorld } from './world.js';
import {
  ACTION_BUILD_CAMPFIRE, ACTION_BUILD_SHELTER, ACTION_BUILD_SPEAR, ACTION_EAT,
  ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_START, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { BUILD_BUTTONS, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
// Exposed for the live-play smoke test (and the shot prober): never used by the game.
window.__world = world;
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__world = world;
  window.__scene = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, 3);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function setStatus(text) {
    status.textContent = text;
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (input.take(ACTION_MUTE)) {
      const muted = audio.toggleMute();
      setStatus(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE) {
      if (input.take(ACTION_START) || input.takeClick()) {
        audio.unlock();
        screen = SCREEN_PLAY;
        input.clear();
        setStatus('Day 1. Gather wood, stone and berries.');
      }
    } else if (screen === SCREEN_PLAY) {
      if (input.take(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        input.clear();
      } else {
        const click = input.takeClick();
        if (click) {
          // A click on a build button acts like its key (1/2/3).
          for (const b of BUILD_BUTTONS) {
            if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
              input.press(b.key === 'buildCampfire' ? ACTION_BUILD_CAMPFIRE
                : b.key === 'buildShelter' ? ACTION_BUILD_SHELTER : ACTION_BUILD_SPEAR);
              break;
            }
          }
        }
        accumulator += elapsed;
        while (accumulator >= STEP) {
          stepWorld(world, STEP, input, audio);
          accumulator -= STEP;
          if (world.state.phase !== PHASE_PLAY) break;
        }
        if (world.state.phase === PHASE_OVER) {
          screen = SCREEN_OVER;
          best = Math.max(best, world.state.day);
          saveBest(best);
          setStatus(`The island wins. You lasted ${world.state.day} day${world.state.day === 1 ? '' : 's'}. Press R to try again.`);
        } else if (world.state.phase === PHASE_WIN) {
          screen = SCREEN_WIN;
          best = Math.max(best, 3);
          saveBest(best);
          setStatus('You survived! Dawn of Day 4. Press R to play again.');
        } else {
          const s = world.state;
          setStatus(`Day ${s.day}. Health ${Math.ceil(s.player.hp)}, hunger ${Math.ceil(s.player.hunger)}. Wood ${s.inventory.wood}, stone ${s.inventory.stone}, berries ${s.inventory.berry}.`);
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.take(ACTION_PAUSE) || input.take(ACTION_START)) {
        screen = SCREEN_PLAY;
        input.clear();
      }
    } else if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (input.take(ACTION_RESTART) || input.take(ACTION_START)) {
        world.reset();
        screen = SCREEN_PLAY;
        accumulator = 0;
        input.clear();
        setStatus('Day 1. Gather wood, stone and berries.');
      }
    }
    renderer.draw(world.state, screen, best);
    requestAnimationFrame(frame);
  }

  setStatus('Driftwood. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
