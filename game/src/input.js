// Keyboard and mouse input. Movement keys are held state; action keys report a fresh
// press once (edge), so a single E never gathers twice and a single Space never skips
// two screens. Clicking also starts the game and can press the on-screen build buttons.

export const ACTION_START = 'start';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';
export const ACTION_INTERACT = 'interact';
export const ACTION_EAT = 'eat';
export const ACTION_BUILD_CAMPFIRE = 'buildCampfire';
export const ACTION_BUILD_SHELTER = 'buildShelter';
export const ACTION_BUILD_SPEAR = 'buildSpear';

const KEY_ACTIONS = {
  Space: ACTION_START,
  Enter: ACTION_START,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
  KeyE: ACTION_INTERACT,
  KeyQ: ACTION_EAT,
  Digit1: ACTION_BUILD_CAMPFIRE,
  Digit2: ACTION_BUILD_SHELTER,
  Digit3: ACTION_BUILD_SPEAR,
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, down: false };

  function keyPos(code) {
    return held.has(code) || held.has(code.replace('Key', 'Arrow'));
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) {
      pressed.add(action);
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    mouse.down = false;
  });

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }
  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPos(event);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = canvasPos(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.down = true;
    mouse.clicked = true;
  });
  window.addEventListener('pointerup', () => {
    mouse.down = false;
  });

  return {
    mouse,
    /** Held movement, normalised: {x, y} in -1..1. */
    move() {
      let x = 0;
      let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    interactHeld() {
      return held.has('KeyE');
    },
    /** Inject a fresh press of the action (used for on-screen button clicks). */
    press(action) {
      pressed.add(action);
    },
    /** True once for each fresh press of the action; consumed by the caller. */
    take(action) {
      if (!pressed.has(action)) return false;
      pressed.delete(action);
      return true;
    },
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.x, y: mouse.y };
    },
    /** Drop any queued presses (used when changing screens). */
    clear() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
