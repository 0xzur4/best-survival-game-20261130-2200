// The survival rules: a castaway on a small island. Gather wood, stone and berries by
// day, build a campfire and a shelter, eat to stay fed, and keep the wild boars off at
// night. Survive until the dawn of day 4 to win; reach zero health and the island wins.
//
// Time is a day/night cycle: timeOfDay 0 is dawn, ~0.55 is dusk, 0.68-0.95 is night.
// Everything here runs on the fixed 1/60 s step, so a staged screenshot replays the
// same rules a real player meets.

import {
  BERRY_FOOD, BOAR, CAMPFIRE, COST, DAY_LENGTH, GATHER, ISLAND, PLAYER, STEP, WIN_DAY,
} from './config.js';

export const PHASE_PLAY = 'play';
export const PHASE_OVER = 'over';
export const PHASE_WIN = 'win';

const RESOURCE_RADIUS = { tree: 26, rock: 22, bush: 20, driftwood: 18, stump: 20, rubble: 16 };
const NIGHT_START = 0.68;
const NIGHT_END = 0.97;

function ellipseInside(x, y, margin) {
  const dx = (x - ISLAND.cx) / ISLAND.rx;
  const dy = (y - ISLAND.cy) / ISLAND.ry;
  return dx * dx + dy * dy <= margin * margin;
}

function clampToIsland(p) {
  const dx = (p.x - ISLAND.cx) / ISLAND.rx;
  const dy = (p.y - ISLAND.cy) / ISLAND.ry;
  const d2 = dx * dx + dy * dy;
  if (d2 <= 0.92 * 0.92) return;
  const s = 0.92 / Math.sqrt(d2);
  p.x = ISLAND.cx + dx * s * ISLAND.rx;
  p.y = ISLAND.cy + dy * s * ISLAND.ry;
}

function scatter(random, count, minR, avoid) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < 400) {
    guard += 1;
    const a = random.next() * Math.PI * 2;
    const r = Math.sqrt(random.next()) * 0.86;
    const x = ISLAND.cx + Math.cos(a) * r * ISLAND.rx;
    const y = ISLAND.cy + Math.sin(a) * r * ISLAND.ry;
    if (Math.hypot(x - avoid.x, y - avoid.y) < minR) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < 70)) continue;
    spots.push({ x, y });
  }
  return spots;
}

export function createWorld(random) {
  const world = {
    state: null,
    random,
    reset() {
      const spawn = { x: 640, y: 470 };
      const state = {
        time: DAY_LENGTH * 0.1,
        day: 1,
        player: {
          x: spawn.x, y: spawn.y, dir: -Math.PI / 2, hp: PLAYER.maxHealth,
          hunger: PLAYER.maxHunger, swing: 0, swingTarget: null, invuln: 0, moving: false,
        },
        inventory: { wood: 0, stone: 0, berry: 2, spear: false },
        resources: [],
        buildings: [],
        boars: [],
        particles: [],
        floats: [],
        phase: PHASE_PLAY,
        message: '',
        messageT: 0,
        stats: { gathered: 0, built: 0, boarsRepelled: 0 },
        spawnedNights: new Set(),
        gatherTarget: null,
        gatherProgress: 0,
        lastDay: 1,
      };
      for (const s of scatter(random, 8, 90, spawn)) {
        state.resources.push({ kind: 'tree', x: s.x, y: s.y, stock: GATHER.tree.stock, maxStock: GATHER.tree.stock, regrowT: 0 });
      }
      for (const s of scatter(random, 5, 90, spawn)) {
        state.resources.push({ kind: 'rock', x: s.x, y: s.y, stock: GATHER.rock.stock, maxStock: GATHER.rock.stock, regrowT: 0 });
      }
      for (const s of scatter(random, 6, 80, spawn)) {
        state.resources.push({ kind: 'bush', x: s.x, y: s.y, stock: GATHER.bush.stock, maxStock: GATHER.bush.stock, regrowT: 0 });
      }
      for (const s of scatter(random, 4, 80, spawn)) {
        state.resources.push({ kind: 'driftwood', x: s.x, y: s.y, stock: GATHER.driftwood.stock, maxStock: GATHER.driftwood.stock, regrowT: 0 });
      }
      world.state = state;
      return state;
    },
  };
  world.reset();
  return world;
}

export function timeOfDay(state) {
  return (state.time % DAY_LENGTH) / DAY_LENGTH;
}

export function isNight(state) {
  const t = timeOfDay(state);
  return t >= NIGHT_START && t < NIGHT_END;
}

/** 1 at noon, 0 in the dead of night: drives sky, sea and light. */
export function daylight(state) {
  const t = timeOfDay(state);
  if (t < 0.05) return 0.25 + (t / 0.05) * 0.55;
  if (t < 0.5) return 0.8 + Math.sin(((t - 0.05) / 0.45) * Math.PI) * 0.2;
  if (t < NIGHT_START) return 0.8 - ((t - 0.5) / (NIGHT_START - 0.5)) * 0.7;
  if (t < NIGHT_END) return 0.1;
  return 0.1 + ((t - NIGHT_END) / (1 - NIGHT_END)) * 0.15;
}

export function nearestCampfire(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.buildings) {
    if (b.kind !== 'campfire') continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return { fire: best, dist: bestD };
}

export function nearestResource(state, x, y, withinReach = false) {
  let best = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (r.stock <= 0) continue;
    const d = Math.hypot(r.x - x, r.y - y);
    if (withinReach) {
      const reach = PLAYER.reach + (RESOURCE_RADIUS[r.kind] ?? 18);
      if (d >= reach) continue;
    }
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

export function nearestBoar(state, x, y, reach) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.boars) {
    if (b.state === 'flee') continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < reach && d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function addFloat(state, x, y, text) {
  state.floats.push({ x, y, text, life: 1.4 });
}

function burst(state, x, y, kind, n, random) {
  for (let i = 0; i < n; i += 1) {
    state.particles.push({
      x, y,
      vx: random.range(-40, 40),
      vy: random.range(-70, -10),
      life: random.range(0.4, 0.9),
      maxLife: 0.9,
      kind,
      size: random.range(2, 5),
    });
  }
}

function setMessage(state, text) {
  state.message = text;
  state.messageT = 3.5;
}

function canAfford(state, cost) {
  return state.inventory.wood >= (cost.wood ?? 0) && state.inventory.stone >= (cost.stone ?? 0);
}

function pay(state, cost) {
  state.inventory.wood -= cost.wood ?? 0;
  state.inventory.stone -= cost.stone ?? 0;
}

export function tryBuild(state, kind, random, audio) {
  const inv = state.inventory;
  if (kind === 'spear') {
    if (inv.spear) {
      setMessage(state, 'You already carry a spear.');
      return false;
    }
    if (!canAfford(state, COST.spear)) {
      setMessage(state, 'Need 2 wood and 1 stone for a spear.');
      return false;
    }
    pay(state, COST.spear);
    inv.spear = true;
    state.stats.built += 1;
    setMessage(state, 'Spear crafted — your swings hit harder and further.');
    audio.build();
    return true;
  }
  if (state.buildings.some((b) => b.kind === kind)) {
    setMessage(state, kind === 'campfire' ? 'The campfire is already burning.' : 'The shelter already stands.');
    return false;
  }
  const cost = COST[kind];
  if (!canAfford(state, cost)) {
    setMessage(state, kind === 'campfire'
      ? 'Campfire needs 3 wood and 2 stone.'
      : 'Shelter needs 5 wood and 4 stone.');
    return false;
  }
  pay(state, cost);
  const p = state.player;
  const bx = p.x + Math.cos(p.dir) * 56;
  const by = p.y + Math.sin(p.dir) * 56;
  const spot = { x: bx, y: by };
  clampToIsland(spot);
  state.buildings.push({ kind, x: spot.x, y: spot.y });
  state.stats.built += 1;
  setMessage(state, kind === 'campfire'
    ? 'Campfire lit — its light keeps the boars back.'
    : 'Shelter raised — press E beside it at night to rest until dawn.');
  audio.build();
  burst(state, spot.x, spot.y, 'leaf', 10, random);
  return true;
}

function stepBoars(world, dt, audio) {
  const { state, random } = world;
  const p = state.player;
  const night = isNight(state);
  if (night && !state.spawnedNights.has(state.day)) {
    state.spawnedNights.add(state.day);
    const count = state.day >= 2 ? 2 : 1;
    for (let i = 0; i < count; i += 1) {
      const a = random.next() * Math.PI * 2;
      const bx = ISLAND.cx + Math.cos(a) * 0.95 * ISLAND.rx;
      const by = ISLAND.cy + Math.sin(a) * 0.95 * ISLAND.ry;
      state.boars.push({ x: bx, y: by, hp: BOAR.health, state: 'charge', cooldown: 0, angle: 0 });
    }
    setMessage(state, state.day >= 2 ? 'Boars in the dark — two of them tonight!' : 'Something grunts in the dark — a wild boar!');
    audio.boar();
  }
  for (const boar of state.boars) {
    if (boar.cooldown > 0) boar.cooldown -= dt;
    const dx = p.x - boar.x;
    const dy = p.y - boar.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (boar.state === 'flee') {
      boar.x += (dx / dist) * -BOAR.speed * 1.2 * dt;
      boar.y += (dy / dist) * -BOAR.speed * 1.2 * dt;
      if (!ellipseInside(boar.x, boar.y, 1.15)) boar.gone = true;
      continue;
    }
    const { dist: fireDist } = nearestCampfire(state, boar.x, boar.y);
    if (fireDist < BOAR.fireKeepOut) {
      // Circle the firelight, looking for a gap — it will not step into the glow.
      const fire = nearestCampfire(state, boar.x, boar.y).fire;
      const fa = Math.atan2(boar.y - fire.y, boar.x - fire.x) + dt * 0.9;
      boar.x = fire.x + Math.cos(fa) * (BOAR.fireKeepOut + 6);
      boar.y = fire.y + Math.sin(fa) * (BOAR.fireKeepOut + 6);
      boar.angle = fa + Math.PI / 2;
    } else {
      boar.x += (dx / dist) * BOAR.speed * dt;
      boar.y += (dy / dist) * BOAR.speed * dt;
      boar.angle = Math.atan2(dy, dx);
    }
    clampToIsland(boar);
    if (dist < BOAR.radius + PLAYER.radius + 4 && boar.cooldown <= 0 && p.invuln <= 0) {
      p.hp -= BOAR.damage;
      p.invuln = PLAYER.invulnerable;
      boar.cooldown = BOAR.attackCooldown;
      const kb = 46;
      p.x += (dx / dist) * kb;
      p.y += (dy / dist) * kb;
      clampToIsland(p);
      setMessage(state, 'The boar gores you! Get to the firelight or fight back with E.');
      audio.hurt();
      burst(state, p.x, p.y, 'hurt', 8, random);
    }
  }
  state.boars = state.boars.filter((b) => !b.gone);
  if (!night && state.boars.length > 0 && timeOfDay(state) < 0.05) {
    // Dawn sends whatever is left back into the trees.
    state.boars = [];
  }
}

/** Advance the world one fixed step. `input` is the live input (or a staged one). */
export function stepWorld(world, dt, input, audio) {
  const { state, random } = world;
  if (state.phase !== PHASE_PLAY) return;
  state.time += dt;
  const day = Math.floor(state.time / DAY_LENGTH) + 1;
  if (day !== state.lastDay) {
    state.lastDay = day;
    state.day = day;
    if (day >= WIN_DAY) {
      state.phase = PHASE_WIN;
      audio.win();
      return;
    }
    setMessage(state, `Day ${day} — the sun is up. Gather, build, stay fed.`);
    audio.dawn();
  }
  state.day = day;

  const p = state.player;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.swing > 0) p.swing -= dt;
  if (state.messageT > 0) state.messageT -= dt;

  // Hunger and health.
  const { dist: fireDist } = nearestCampfire(state, p.x, p.y);
  const warm = fireDist < CAMPFIRE.warm;
  const drain = warm ? PLAYER.hungerDrain * 0.5 : PLAYER.hungerDrain;
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) {
    p.hp -= PLAYER.starveDrain * dt;
    if (state.messageT <= 0) setMessage(state, 'Starving! Eat berries with Q.');
  } else if (p.hunger > 60 && warm && p.hp < PLAYER.maxHealth) {
    p.hp = Math.min(PLAYER.maxHealth, p.hp + PLAYER.warmRegen * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    state.phase = PHASE_OVER;
    audio.lose();
    return;
  }

  // Movement.
  const mv = input.move();
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) {
    p.dir = Math.atan2(mv.y, mv.x);
    p.x += mv.x * PLAYER.speed * dt;
    p.y += mv.y * PLAYER.speed * dt;
    clampToIsland(p);
  }

  // Eat a berry.
  if (input.take('eat')) {
    if (state.inventory.berry <= 0) setMessage(state, 'No berries — gather them from the bushes.');
    else if (p.hunger >= PLAYER.maxHunger) setMessage(state, 'Already full.');
    else {
      state.inventory.berry -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + BERRY_FOOD);
      addFloat(state, p.x, p.y - 30, `+${BERRY_FOOD} food`);
      audio.eat();
    }
  }

  // Build.
  if (input.take('buildCampfire')) tryBuild(state, 'campfire', random, audio);
  if (input.take('buildShelter')) tryBuild(state, 'shelter', random, audio);
  if (input.take('buildSpear')) tryBuild(state, 'spear', random, audio);

  // Rest at the shelter through the night.
  const shelter = state.buildings.find((b) => b.kind === 'shelter');
  if (shelter && input.take('interact') && isNight(state)
    && Math.hypot(shelter.x - p.x, shelter.y - p.y) < 90) {
    state.time = state.day * DAY_LENGTH + DAY_LENGTH * 0.02;
    p.hunger = Math.max(0, p.hunger - 12);
    state.boars = [];
    setMessage(state, 'You sleep in the shelter and wake at dawn, rested.');
    audio.dawn();
    return;
  }

  // Fight back: E near a boar swings at it.
  if (input.take('interact')) {
    const reach = (state.inventory.spear ? 95 : 62) + BOAR.radius;
    const boar = nearestBoar(state, p.x, p.y, reach);
    if (boar) {
      p.swing = 0.3;
      boar.hp -= state.inventory.spear ? 2 : 1;
      const dx = boar.x - p.x;
      const dy = boar.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      boar.x += (dx / d) * 34;
      boar.y += (dy / d) * 34;
      audio.chop();
      burst(state, boar.x, boar.y, 'hurt', 6, random);
      if (boar.hp <= 0) {
        boar.state = 'flee';
        state.stats.boarsRepelled += 1;
        setMessage(state, 'The boar flees into the dark!');
        audio.repel();
      }
      state.gatherTarget = null;
      state.gatherProgress = 0;
    }
  }

  // Gather: hold E beside a tree, rock, bush or driftwood.
  const target = nearestResource(state, p.x, p.y, true);
  if (input.interactHeld() && target) {
    if (state.gatherTarget !== target) {
      state.gatherTarget = target;
      state.gatherProgress = 0;
    }
    p.swing = 0.25;
    p.dir = Math.atan2(target.y - p.y, target.x - p.x);
    state.gatherProgress += dt;
    if (state.gatherProgress >= GATHER[target.kind].seconds) {
      state.gatherProgress = 0;
      const g = GATHER[target.kind];
      target.stock -= 1;
      state.inventory[g.yield] += g.amount;
      state.stats.gathered += g.amount;
      addFloat(state, target.x, target.y - 34, `+${g.amount} ${g.yield}`);
      burst(state, target.x, target.y, 'leaf', 7, random);
      audio.chop();
      if (target.stock <= 0) {
        if (target.kind === 'tree') target.kind = 'stump';
        else if (target.kind === 'rock') target.kind = 'rubble';
        else if (target.kind === 'bush') target.regrowT = GATHER.bush.regrow;
        else if (target.kind === 'driftwood') target.gone = true;
        state.gatherTarget = null;
      }
    }
  } else {
    state.gatherTarget = null;
    state.gatherProgress = 0;
  }
  state.resources = state.resources.filter((r) => !r.gone);

  // Bushes regrow.
  for (const r of state.resources) {
    if (r.kind === 'bush' && r.stock <= 0 && r.regrowT > 0) {
      r.regrowT -= dt;
      if (r.regrowT <= 0) r.stock = r.maxStock;
    }
  }

  // Campfire embers and smoke.
  for (const b of state.buildings) {
    if (b.kind !== 'campfire') continue;
    if (random.next() < dt * 14) {
      state.particles.push({
        x: b.x + random.range(-8, 8), y: b.y - 6,
        vx: random.range(-6, 6), vy: random.range(-55, -30),
        life: random.range(0.5, 1.1), maxLife: 1.1, kind: 'ember', size: random.range(1.5, 3.5),
      });
    }
    if (random.next() < dt * 3) {
      state.particles.push({
        x: b.x + random.range(-4, 4), y: b.y - 14,
        vx: random.range(-4, 8), vy: random.range(-30, -18),
        life: random.range(1.2, 2), maxLife: 2, kind: 'smoke', size: random.range(4, 7),
      });
    }
  }

  stepBoars(world, dt, audio);

  // Particles and floating text.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floats) {
    f.y -= 26 * dt;
    f.life -= dt;
  }
  state.floats = state.floats.filter((f) => f.life > 0);
}

export { STEP };
