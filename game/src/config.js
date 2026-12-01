// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// Driftwood: a castaway survives three days and nights on a small island.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day/night cycle, in real seconds. */
export const DAY_LENGTH = 90;

/** Win by reaching the dawn of this day. */
export const WIN_DAY = 4;

/** The island the castaway is stuck on: an ellipse the player cannot leave. */
export const ISLAND = { cx: 640, cy: 410, rx: 540, ry: 250 };

export const PLAYER = {
  radius: 16,
  speed: 235,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger lost per second while awake and moving about. */
  hungerDrain: 0.55,
  /** Health lost per second while starving. */
  starveDrain: 2.2,
  /** Health regained per second while fed and warm by a campfire. */
  warmRegen: 2.5,
  /** Seconds of mercy after taking a hit. */
  invulnerable: 1.0,
  /** Reach of the gather/attack swing, in pixels. */
  reach: 58,
};

export const COST = {
  campfire: { wood: 3, stone: 2 },
  shelter: { wood: 5, stone: 4 },
  spear: { wood: 2, stone: 1 },
};

/** What one gather action yields, and how long the swing takes. */
export const GATHER = {
  tree: { yield: 'wood', amount: 1, stock: 3, seconds: 0.9 },
  rock: { yield: 'stone', amount: 1, stock: 2, seconds: 1.0 },
  bush: { yield: 'berry', amount: 1, stock: 3, seconds: 0.6, regrow: 30 },
  driftwood: { yield: 'wood', amount: 2, stock: 1, seconds: 0.8 },
};

/** Hunger restored by eating one berry. */
export const BERRY_FOOD = 18;

export const BOAR = {
  radius: 20,
  speed: 165,
  damage: 12,
  /** Hits (with hands) to scare one off; a spear counts double. */
  health: 3,
  attackCooldown: 1.2,
  /** A boar will not step inside a campfire's light. */
  fireKeepOut: 175,
};

/** Warmth radius around a lit campfire: health regen and slower hunger drain. */
export const CAMPFIRE = { light: 175, warm: 130 };

export const PALETTE = {
  skyDayTop: '#7ec8ee',
  skyDayBottom: '#cfeefb',
  skyDuskTop: '#5a4a8a',
  skyDuskBottom: '#ff9a5c',
  skyNightTop: '#060a1e',
  skyNightBottom: '#16233f',
  seaDay: '#2f8fc4',
  seaDeep: '#1d6ea6',
  seaNight: '#0d2a44',
  sand: '#e8d29a',
  sandWet: '#cdb47e',
  grass: '#69a84f',
  grassDark: '#4e8a3a',
  panel: 'rgba(12, 18, 28, 0.72)',
  text: '#f4f1e6',
  muted: '#b9c2cc',
  health: '#e5534b',
  hunger: '#f2a33c',
  wood: '#8a5a2b',
  stone: '#8d99ae',
  berry: '#d64570',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'driftwood.bestDays';
