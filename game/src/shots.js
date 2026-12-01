// The screenshot scenes behind ?shot=start|gather|build|night. Each one plays the real
// rules forward from a fresh world for a fixed time, steered by a simple autopilot that
// walks to the nearest resource and gathers it, then builds, so the frame is what a real
// run looks like and the same seed always stages the same frame. The night scene then
// fast-forwards the clock to nightfall, when the boar arrives.

import { DAY_LENGTH, STEP } from './config.js';
import { isNight, nearestBoar, nearestCampfire, nearestResource, stepWorld, timeOfDay, tryBuild } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const GATHER_SECONDS = 40;
const BUILD_SECONDS = 110;
const NIGHT_SECONDS = 120;

function stagedInput() {
  return {
    _move: { x: 0, y: 0 },
    _holdE: false,
    _pressed: new Set(),
    move() {
      return this._move;
    },
    interactHeld() {
      return this._holdE;
    },
    take(action) {
      if (!this._pressed.has(action)) return false;
      this._pressed.delete(action);
      return true;
    },
    press(action) {
      this._pressed.add(action);
    },
    takeClick() {
      return null;
    },
    clear() {
      this._pressed.clear();
    },
  };
}

const silentAudio = {
  unlock() {},
  toggleMute() { return true; },
  isMuted() { return true; },
  chop() {}, pickup() {}, build() {}, eat() {}, hurt() {}, boar() {},
  repel() {}, dawn() {}, win() {}, lose() {},
};

/** Step the world forward `seconds` with the autopilot gathering and building. */
function simulate(world, seconds, build) {
  const input = stagedInput();
  const state = world.state;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (state.phase !== 'play') break;
    const p = state.player;
    const target = nearestResource(state, p.x, p.y);
    input._move = { x: 0, y: 0 };
    input._holdE = false;
    // A boar nearby comes first: swing at it when close, otherwise fall back to
    // the campfire — its light is the one place a boar will not follow.
    const boar = nearestBoar(state, p.x, p.y, 230);
    if (boar) {
      const reach = (state.inventory.spear ? 95 : 62) + 20;
      const bd = Math.hypot(boar.x - p.x, boar.y - p.y);
      if (bd < reach) {
        input.press('interact');
      } else {
        const { fire } = nearestCampfire(state, p.x, p.y);
        if (fire) {
          const fd = Math.hypot(fire.x - p.x, fire.y - p.y);
          if (fd > 90) {
            input._move = { x: (fire.x - p.x) / fd, y: (fire.y - p.y) / fd };
          }
        } else {
          input._move = { x: (p.x - boar.x) / bd, y: (p.y - boar.y) / bd };
        }
      }
    } else if (p.hunger < 45 && state.inventory.berry > 0) {
      input.press('eat');
    } else if (build && state.inventory.wood >= 3 && state.inventory.stone >= 2
      && !state.buildings.some((b) => b.kind === 'campfire')) {
      input.press('buildCampfire');
    } else if (build && state.inventory.wood >= 5 && state.inventory.stone >= 4
      && !state.buildings.some((b) => b.kind === 'shelter')) {
      input.press('buildShelter');
    } else if (build && state.inventory.wood >= 2 && state.inventory.stone >= 1 && !state.inventory.spear) {
      input.press('buildSpear');
    } else if (target) {
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 62) {
        input._move = { x: dx / d, y: dy / d };
      } else {
        input._holdE = true;
      }
    } else {
      // Nothing in reach: wander toward the island centre, where resources cluster.
      const dx = 640 - p.x;
      const dy = 410 - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 60) input._move = { x: dx / d, y: dy / d };
    }
    stepWorld(world, STEP, input, silentAudio);
  }
}

/** Move the clock to a time of day, playing with the autopilot so the castaway survives it. */
function fastForward(world, targetT) {
  const state = world.state;
  let guard = 0;
  while (timeOfDay(state) < targetT && guard < 40) {
    guard += 1;
    simulate(world, 5, false);
    if (state.phase !== 'play') break;
  }
}

/**
 * Set `world` to the named scene (start, gather, build or night; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'gather') {
    // Start in the morning so 40 s of gathering still ends in daylight.
    state.time = DAY_LENGTH * 0.08;
    simulate(world, GATHER_SECONDS, false);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    state.time = DAY_LENGTH * 0.08;
    simulate(world, BUILD_SECONDS, true);
    // Late afternoon light shows the campfire and shelter at their best.
    if (timeOfDay(state) < 0.5) fastForward(world, 0.5);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    state.time = DAY_LENGTH * 0.08;
    simulate(world, NIGHT_SECONDS, true);
    fastForward(world, 0.74);
    // The boar is already hunting (it spawns at nightfall); pull one close to the
    // campfire's edge so the threat is on screen, still outside the firelight.
    const fire = state.buildings.find((b) => b.kind === 'campfire');
    if (fire && state.boars.length > 0) {
      const boar = state.boars[0];
      const a = Math.atan2(boar.y - fire.y, boar.x - fire.x);
      boar.x = fire.x + Math.cos(a) * 205;
      boar.y = fire.y + Math.sin(a) * 205;
      state.player.x = fire.x - 40;
      state.player.y = fire.y + 60;
      state.player.dir = Math.atan2(boar.y - state.player.y, boar.x - state.player.x);
    }
    return { screen: SCREEN_PLAY };
  }
  // start: title over a fresh morning island.
  state.time = DAY_LENGTH * 0.12;
  return { screen: SCREEN_TITLE };
}

export { SCREEN_OVER, SCREEN_WIN, isNight };
