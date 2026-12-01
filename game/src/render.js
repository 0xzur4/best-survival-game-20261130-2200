// Everything on screen, drawn in code: the island, the sea, the sky through a full
// day/night cycle, the castaway, the boars, the campfire light, and the HUD (health and
// hunger bars, the small inventory, the build buttons). No images, no external assets.

import { BOAR, CAMPFIRE, FONT, ISLAND, PALETTE, PLAYER, WIN_DAY } from './config.js';
import { daylight, isNight, timeOfDay } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** On-screen build buttons, in logical 1280x720 coordinates (main.js uses these for clicks). */
export const BUILD_BUTTONS = [
  { key: 'buildCampfire', label: '1 Campfire', cost: '3 wood · 2 stone', x: 908, y: 656, w: 112, h: 52 },
  { key: 'buildShelter', label: '2 Shelter', cost: '5 wood · 4 stone', x: 1028, y: 656, w: 112, h: 52 },
  { key: 'buildSpear', label: '3 Spear', cost: '2 wood · 1 stone', x: 1148, y: 656, w: 112, h: 52 },
];

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}

/** Deterministic star field: same stars every run. */
const STARS = [];
for (let i = 0; i < 90; i += 1) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const r = s - Math.floor(s);
  const s2 = Math.sin(i * 269.5 + 183.3) * 28001.8384;
  const r2 = s2 - Math.floor(s2);
  STARS.push({ x: r * 1280, y: r2 * 330, size: 0.6 + r * 1.6, tw: r2 * Math.PI * 2 });
}

function skyColors(state) {
  const t = timeOfDay(state);
  const dl = daylight(state);
  if (t < 0.5) return { top: mix(PALETTE.skyNightTop, PALETTE.skyDayTop, dl), bottom: mix(PALETTE.skyNightBottom, PALETTE.skyDayBottom, dl) };
  if (t < NIGHT_START_MIX) return { top: mix(PALETTE.skyDayTop, PALETTE.skyDuskTop, (t - 0.5) / 0.18), bottom: mix(PALETTE.skyDayBottom, PALETTE.skyDuskBottom, (t - 0.5) / 0.18) };
  return { top: PALETTE.skyNightTop, bottom: PALETTE.skyNightBottom };
}
const NIGHT_START_MIX = 0.68;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = 1280;
  const H = 720;

  function ellipse(x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }

  function drawSky(state) {
    const { top, bottom } = skyColors(state);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, top);
    g.addColorStop(1, bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    const t = timeOfDay(state);
    const dl = daylight(state);
    if (t < 0.68) {
      // Sun arcs east to west across the day.
      const f = Math.min(1, t / 0.68);
      const sx = 90 + f * 1100;
      const sy = 150 - Math.sin(f * Math.PI) * 105;
      const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
      glow.addColorStop(0, 'rgba(255, 236, 160, 0.9)');
      glow.addColorStop(1, 'rgba(255, 236, 160, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - 90, sy - 90, 180, 180);
      ctx.fillStyle = '#ffdf6b';
      ctx.beginPath();
      ctx.arc(sx, sy, 30, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Moon and stars at night.
      const f = (t - 0.68) / 0.29;
      const mx = 90 + f * 1100;
      const my = 130 - Math.sin(f * Math.PI) * 80;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (const s of STARS) {
        ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(state.time * 0.7 + s.tw)) * (1 - dl * 2);
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }
      ctx.globalAlpha = 1;
      const glow = ctx.createRadialGradient(mx, my, 4, mx, my, 70);
      glow.addColorStop(0, 'rgba(220, 230, 255, 0.7)');
      glow.addColorStop(1, 'rgba(220, 230, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(mx - 70, my - 70, 140, 140);
      ctx.fillStyle = '#e8ecf5';
      ctx.beginPath();
      ctx.arc(mx, my, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c3cad9';
      ctx.beginPath();
      ctx.arc(mx - 8, my - 5, 5, 0, Math.PI * 2);
      ctx.arc(mx + 9, my + 7, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawSea(state) {
    const dl = daylight(state);
    const sea = mix(PALETTE.seaNight, PALETTE.seaDay, dl);
    const deep = mix('#081826', PALETTE.seaDeep, dl);
    const g = ctx.createLinearGradient(0, 330, 0, H);
    g.addColorStop(0, sea);
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.fillRect(0, 330, W, H - 330);
    // Slow wave lines.
    ctx.strokeStyle = `rgba(255,255,255,${0.10 + dl * 0.12})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const y = 380 + i * 62;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 16) {
        const yy = y + Math.sin(x * 0.02 + state.time * (0.7 + i * 0.12) + i * 2) * 5;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  }

  function drawIsland(state) {
    const dl = daylight(state);
    // Wet sand ring, then dry sand, then grass.
    ctx.fillStyle = mix('#8a7a55', PALETTE.sandWet, dl);
    ellipse(ISLAND.cx, ISLAND.cy, ISLAND.rx + 14, ISLAND.ry + 10);
    ctx.fill();
    ctx.fillStyle = mix('#6e5f43', PALETTE.sand, dl);
    ellipse(ISLAND.cx, ISLAND.cy, ISLAND.rx, ISLAND.ry);
    ctx.fill();
    ctx.fillStyle = mix('#2c4a22', PALETTE.grass, dl);
    ellipse(ISLAND.cx, ISLAND.cy - 18, ISLAND.rx - 62, ISLAND.ry - 52);
    ctx.fill();
    ctx.fillStyle = mix('#243d1d', PALETTE.grassDark, dl);
    ellipse(ISLAND.cx - 120, ISLAND.cy - 40, 190, 82);
    ctx.fill();
    ellipse(ISLAND.cx + 180, ISLAND.cy + 10, 150, 66);
    ctx.fill();
    // Foam where the sea meets the sand.
    ctx.strokeStyle = `rgba(255,255,255,${0.25 + dl * 0.25})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 26]);
    ctx.lineDashOffset = -state.time * 12;
    ellipse(ISLAND.cx, ISLAND.cy, ISLAND.rx + 6, ISLAND.ry + 5);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawTree(r, state) {
    const dl = daylight(state);
    const sway = Math.sin(state.time * 0.8 + r.x * 0.05) * 3;
    ctx.strokeStyle = mix('#4a2f18', '#7a4a22', dl);
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.quadraticCurveTo(r.x + 6 + sway, r.y - 34, r.x + 12 + sway, r.y - 58);
    ctx.stroke();
    const topX = r.x + 12 + sway;
    const topY = r.y - 58;
    ctx.strokeStyle = mix('#1e3d16', '#3f7d2c', dl);
    ctx.lineWidth = 7;
    for (let i = 0; i < 6; i += 1) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.5;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(
        topX + Math.cos(a) * 26, topY + Math.sin(a) * 22 + 8,
        topX + Math.cos(a) * 42, topY + Math.sin(a) * 34 + 14,
      );
      ctx.stroke();
    }
    ctx.fillStyle = mix('#4a2f18', '#8a5a2b', dl);
    ctx.beginPath();
    ctx.arc(topX - 6, topY + 6, 4, 0, Math.PI * 2);
    ctx.arc(topX + 8, topY + 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRock(r, state) {
    const dl = daylight(state);
    ctx.fillStyle = mix('#3a4048', '#9aa5b1', dl);
    ctx.beginPath();
    ctx.moveTo(r.x - 22, r.y + 8);
    ctx.lineTo(r.x - 14, r.y - 16);
    ctx.lineTo(r.x + 6, r.y - 20);
    ctx.lineTo(r.x + 22, r.y - 2);
    ctx.lineTo(r.x + 16, r.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = `rgba(255,255,255,${0.18 * dl + 0.05})`;
    ctx.beginPath();
    ctx.moveTo(r.x - 12, r.y - 14);
    ctx.lineTo(r.x + 4, r.y - 18);
    ctx.lineTo(r.x + 10, r.y - 6);
    ctx.lineTo(r.x - 6, r.y - 4);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(r, state) {
    const dl = daylight(state);
    ctx.fillStyle = mix('#1e3d16', '#4e8a3a', dl);
    for (const [ox, oy, rad] of [[-12, 2, 13], [0, -6, 15], [12, 3, 12]]) {
      ctx.beginPath();
      ctx.arc(r.x + ox, r.y + oy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    if (r.stock > 0) {
      ctx.fillStyle = mix('#7a1f38', PALETTE.berry, dl);
      for (let i = 0; i < r.stock; i += 1) {
        ctx.beginPath();
        ctx.arc(r.x - 10 + i * 10, r.y - 8 + (i % 2) * 8, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawDriftwood(r, state) {
    const dl = daylight(state);
    ctx.strokeStyle = mix('#4a2f18', '#8a5a2b', dl);
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r.x - 22, r.y + 6);
    ctx.lineTo(r.x + 20, r.y - 4);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(r.x + 4, r.y + 1);
    ctx.lineTo(r.x + 14, r.y - 14);
    ctx.stroke();
  }

  function drawStump(r, state) {
    const dl = daylight(state);
    ctx.fillStyle = mix('#4a2f18', '#a9743f', dl);
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mix('#2c1c0e', '#6e4520', dl);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 8, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawRubble(r, state) {
    const dl = daylight(state);
    ctx.fillStyle = mix('#3a4048', '#7d8894', dl);
    for (const [ox, oy, rad] of [[-8, 4, 7], [4, 2, 9], [10, 6, 5]]) {
      ctx.beginPath();
      ctx.arc(r.x + ox, r.y + oy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCampfire(b, state) {
    const flick = Math.sin(state.time * 11 + b.x) * 0.5 + Math.sin(state.time * 17) * 0.5;
    const glow = ctx.createRadialGradient(b.x, b.y - 8, 6, b.x, b.y - 8, CAMPFIRE.light);
    glow.addColorStop(0, 'rgba(255, 170, 60, 0.55)');
    glow.addColorStop(0.6, 'rgba(255, 120, 40, 0.18)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(b.x - CAMPFIRE.light, b.y - CAMPFIRE.light - 8, CAMPFIRE.light * 2, CAMPFIRE.light * 2);
    ctx.fillStyle = '#6e6e6e';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 20, b.y + Math.sin(a) * 10, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6e4520';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x - 13, b.y + 4);
    ctx.lineTo(b.x + 13, b.y - 6);
    ctx.moveTo(b.x + 13, b.y + 4);
    ctx.lineTo(b.x - 13, b.y - 6);
    ctx.stroke();
    const fh = 26 + flick * 5;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(b.x - 11, b.y - 2);
    ctx.quadraticCurveTo(b.x - 6, b.y - fh, b.x, b.y - fh - 6);
    ctx.quadraticCurveTo(b.x + 6, b.y - fh, b.x + 11, b.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.moveTo(b.x - 6, b.y - 2);
    ctx.quadraticCurveTo(b.x - 3, b.y - fh * 0.55, b.x, b.y - fh * 0.6);
    ctx.quadraticCurveTo(b.x + 3, b.y - fh * 0.55, b.x + 6, b.y - 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawShelter(b, state) {
    const dl = daylight(state);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 12, 42, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#4a2f18', '#8a5a2b', dl);
    ctx.beginPath();
    ctx.moveTo(b.x - 38, b.y + 10);
    ctx.lineTo(b.x, b.y - 34);
    ctx.lineTo(b.x + 38, b.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = mix('#2c4a22', '#69a84f', dl);
    ctx.beginPath();
    ctx.moveTo(b.x - 30, b.y + 10);
    ctx.lineTo(b.x, b.y - 26);
    ctx.lineTo(b.x + 30, b.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1c1410';
    ctx.beginPath();
    ctx.moveTo(b.x - 12, b.y + 10);
    ctx.lineTo(b.x, b.y - 12);
    ctx.lineTo(b.x + 12, b.y + 10);
    ctx.closePath();
    ctx.fill();
  }

  function drawBoar(boar, state) {
    const dl = daylight(state);
    const run = Math.sin(state.time * 14 + boar.x * 0.1) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(boar.x, boar.y + 12, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(boar.x, boar.y);
    ctx.rotate(Math.sin(boar.angle) * 0.08);
    ctx.fillStyle = mix('#241812', '#5b3a26', Math.max(dl, 0.25));
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    const hx = Math.cos(boar.angle) * 24;
    const hy = Math.sin(boar.angle) * 12;
    ctx.beginPath();
    ctx.arc(hx, hy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mix('#1a100a', '#7a4a30', Math.max(dl, 0.25));
    ctx.beginPath();
    ctx.ellipse(hx + Math.cos(boar.angle) * 8, hy + Math.sin(boar.angle) * 5, 6, 4.5, boar.angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f4f1e6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx + Math.cos(boar.angle) * 12, hy + Math.sin(boar.angle) * 7, 4, boar.angle - 0.6, boar.angle + 0.9);
    ctx.stroke();
    ctx.strokeStyle = mix('#241812', '#4a2f1c', Math.max(dl, 0.25));
    ctx.lineWidth = 4;
    for (const [lx, ly] of [[-14, 10], [-4, 12], [8, 12], [16, 10]]) {
      ctx.beginPath();
      ctx.moveTo(lx, 8);
      ctx.lineTo(lx + run * 0.4, 16);
      ctx.stroke();
    }
    ctx.fillStyle = isNight(state) ? '#ff3b30' : '#1a0f08';
    ctx.beginPath();
    ctx.arc(hx - 2, hy - 4, 2.4, 0, Math.PI * 2);
    ctx.fill();
    if (boar.hp < BOAR.health) {
      ctx.fillStyle = '#e5534b';
      ctx.fillRect(boar.x - 18, boar.y - 30, 36 * (boar.hp / BOAR.health), 4);
    }
    ctx.restore();
  }

  function drawPlayer(p, state) {
    const bob = p.moving ? Math.sin(state.time * 12) * 2 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 14, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (p.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
    const legSwing = p.moving ? Math.sin(state.time * 12) * 6 : 0;
    ctx.strokeStyle = '#3a2a1a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 4, p.y + 2);
    ctx.lineTo(p.x - 4 + legSwing, p.y + 14);
    ctx.moveTo(p.x + 4, p.y + 2);
    ctx.lineTo(p.x + 4 - legSwing, p.y + 14);
    ctx.stroke();
    // Body: a torn teal shirt, the castaway's only clothing besides shorts.
    ctx.fillStyle = '#2e8b8b';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 2 + bob * 0.4, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head and hair.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 18 + bob * 0.4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c1c0e';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 21 + bob * 0.4, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(p.x - 9, p.y - 22 + bob * 0.4, 18, 3);
    // Eyes look where the castaway faces.
    ctx.fillStyle = '#1a0f08';
    const ex = Math.cos(p.dir) * 3;
    const ey = Math.sin(p.dir) * 2;
    ctx.beginPath();
    ctx.arc(p.x - 3 + ex, p.y - 18 + bob * 0.4 + ey, 1.6, 0, Math.PI * 2);
    ctx.arc(p.x + 3 + ex, p.y - 18 + bob * 0.4 + ey, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Swing: a stone axe arc while gathering or fighting.
    if (p.swing > 0) {
      const a = p.dir - 0.9 + (0.3 - p.swing) * 6;
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(p.dir) * 8, p.y + Math.sin(p.dir) * 8);
      ctx.lineTo(p.x + Math.cos(a) * 30, p.y - 6 + Math.sin(a) * 30);
      ctx.stroke();
      ctx.fillStyle = '#9aa5b1';
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * 32, p.y - 6 + Math.sin(a) * 32, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      if (pt.kind === 'ember') {
        ctx.fillStyle = `rgba(255, ${140 + Math.floor(60 * a)}, 40, ${a})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'smoke') {
        ctx.fillStyle = `rgba(200, 200, 200, ${a * 0.25})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (2 - a), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(120, 200, 90, ${a})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = '#fff7d6';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  function bar(x, y, w, h, frac, color, label, value) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#20242c';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 6);
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w, y - 6);
    ctx.textAlign = 'left';
  }

  function drawHud(state, screen) {
    ctx.textAlign = 'left';
    const p = state.player;
    const inv = state.inventory;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, W, 64);
    // Day and clock.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(`Day ${state.day} of 3`, 18, 30);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    const t = timeOfDay(state);
    const clockLabel = t < 0.05 ? 'Dawn' : t < 0.5 ? 'Daytime' : t < 0.68 ? 'Dusk — night soon' : t < 0.97 ? 'Night — boars hunt' : 'Almost dawn';
    ctx.fillText(clockLabel, 18, 52);
    // Clock dial: a sun/moon dot travels the arc.
    ctx.strokeStyle = PALETTE.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(268, 32, 20, Math.PI, 0);
    ctx.stroke();
    const ca = Math.PI + Math.min(1, t) * Math.PI;
    const cx = 268 + Math.cos(ca) * 20;
    const cy = 32 - Math.sin(ca - Math.PI) * 20;
    ctx.fillStyle = isNight(state) ? '#e8ecf5' : '#ffdf6b';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
    // Objective.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Survive until the dawn of Day 4', 640, 28);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Gather · Build a campfire and shelter · Eat berries · Keep the boars off', 640, 50);
    ctx.textAlign = 'left';
    // Health and hunger.
    bar(1050, 22, 210, 12, p.hp / PLAYER.maxHealth, PALETTE.health, 'Health', `${Math.ceil(p.hp)}`);
    bar(1050, 48, 210, 12, p.hunger / PLAYER.maxHunger, PALETTE.hunger, 'Hunger', `${Math.ceil(p.hunger)}`);
    // Inventory bar, bottom left.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(12, 656, 330, 52);
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const slots = [
      ['🪵', 'Wood', inv.wood],
      ['🪨', 'Stone', inv.stone],
      ['🫐', 'Berries', inv.berry],
      ['🔱', 'Spear', inv.spear ? '✓' : '—'],
    ];
    let sx = 26;
    for (const [icon, label, count] of slots) {
      ctx.font = '17px serif';
      ctx.fillText(icon, sx, 678);
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillText(String(count), sx + 24, 678);
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(label, sx, 700);
      ctx.fillStyle = PALETTE.text;
      sx += 82;
    }
    // Build buttons, bottom right (clickable; keys 1/2/3 work too).
    for (const b of BUILD_BUTTONS) {
      const owned = b.key === 'buildSpear' && inv.spear;
      const built = (b.key === 'buildCampfire' && state.buildings.some((x) => x.kind === 'campfire'))
        || (b.key === 'buildShelter' && state.buildings.some((x) => x.kind === 'shelter'));
      const afford = b.key === 'buildCampfire'
        ? inv.wood >= 3 && inv.stone >= 2
        : b.key === 'buildShelter' ? inv.wood >= 5 && inv.stone >= 4 : inv.wood >= 2 && inv.stone >= 1;
      ctx.fillStyle = owned || built ? 'rgba(46, 139, 139, 0.85)' : afford ? 'rgba(30, 42, 58, 0.9)' : 'rgba(30, 42, 58, 0.55)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = afford || owned || built ? '#5a7a9a' : '#3a4450';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      ctx.fillStyle = owned || built ? '#d8f3dc' : PALETTE.text;
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(owned ? 'Spear ✓' : built ? `${b.label.slice(2)} ✓` : b.label, b.x + b.w / 2, b.y + 21);
      ctx.font = `11px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(b.cost, b.x + b.w / 2, b.y + 40);
      ctx.textAlign = 'left';
    }
    // Controls hint.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('WASD move · E gather / fight · Q eat berry · 1/2/3 build · P pause · M sound', 12, 640);
    // Toast message.
    if (state.messageT > 0 && state.message) {
      ctx.font = `bold 16px ${FONT}`;
      const mw = ctx.measureText(state.message).width + 28;
      ctx.fillStyle = 'rgba(12, 18, 28, 0.8)';
      ctx.fillRect((W - mw) / 2, 596, mw, 34);
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, W / 2, 619);
      ctx.textAlign = 'left';
    }
  }

  function drawNight(state, screen) {
    // Night darkness over the world; the HUD is drawn after it and stays readable.
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      const dl = daylight(state);
      if (dl < 0.55) {
        const dark = (0.55 - dl) * 0.85;
        ctx.fillStyle = `rgba(4, 8, 26, ${dark})`;
        ctx.fillRect(0, 64, W, H - 64);
        // Firelight and a small halo around the castaway cut through the dark.
        for (const b of state.buildings) {
          if (b.kind !== 'campfire') continue;
          const g = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, CAMPFIRE.light + 40);
          g.addColorStop(0, 'rgba(255, 170, 60, 0.28)');
          g.addColorStop(1, 'rgba(255, 170, 60, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(b.x - CAMPFIRE.light - 40, b.y - CAMPFIRE.light - 40, (CAMPFIRE.light + 40) * 2, (CAMPFIRE.light + 40) * 2);
        }
      }
    }
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6, 10, 20, 0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(title, W / 2, 250);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    let y = 300;
    for (const line of lines) {
      ctx.fillText(line, W / 2, y);
      y += 32;
    }
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, W, H);
    drawSky(state);
    drawSea(state);
    drawIsland(state);
    // World objects, back to front by y.
    const drawables = [];
    for (const r of state.resources) drawables.push({ y: r.y, fn: () => {
      if (r.kind === 'tree') drawTree(r, state);
      else if (r.kind === 'rock') drawRock(r, state);
      else if (r.kind === 'bush') drawBush(r, state);
      else if (r.kind === 'driftwood') drawDriftwood(r, state);
      else if (r.kind === 'stump') drawStump(r, state);
      else if (r.kind === 'rubble') drawRubble(r, state);
    } });
    for (const b of state.buildings) drawables.push({ y: b.y + 12, fn: () => {
      if (b.kind === 'campfire') drawCampfire(b, state);
      else drawShelter(b, state);
    } });
    for (const boar of state.boars) drawables.push({ y: boar.y, fn: () => drawBoar(boar, state) });
    drawables.push({ y: state.player.y, fn: () => drawPlayer(state.player, state) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.fn();
    drawParticles(state);
    drawNight(state, screen);
    drawHud(state, screen);
    if (screen === SCREEN_TITLE) {
      overlay('DRIFTWOOD', [
        'Washed ashore with nothing but the clothes on your back.',
        'Gather wood, stone and berries. Build a campfire and a shelter.',
        'Eat to stay fed. When night falls, the boars come out.',
        'Survive until the dawn of Day 4.',
        '',
        'WASD move · E gather / fight · Q eat · 1 / 2 / 3 build · P pause',
        'Press SPACE or click to begin',
      ], '#ffd23c');
      if (best > 0) {
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `15px ${FONT}`;
        ctx.fillText(`Best run so far: survived ${best} day${best === 1 ? '' : 's'}`, W / 2, 560);
        ctx.textAlign = 'left';
      }
    } else if (screen === SCREEN_PAUSED) {
      overlay('Paused', ['Press P to keep surviving.'], '#e8ecf5');
    } else if (screen === SCREEN_OVER) {
      overlay('The island wins', [
        `You lasted ${state.day} day${state.day === 1 ? '' : 's'} — the boars and the hunger were too much.`,
        `Gathered ${state.stats.gathered} · built ${state.stats.built} · boars driven off ${state.stats.boarsRepelled}.`,
        'Press R to wash ashore again.',
      ], '#e5534b');
    } else if (screen === SCREEN_WIN) {
      overlay('You survived!', [
        'Dawn of Day 4 breaks over a campfire you built with your own hands.',
        `Gathered ${state.stats.gathered} · built ${state.stats.built} · boars driven off ${state.stats.boarsRepelled}.`,
        'Press R to survive it all over again.',
      ], '#7ddb8a');
    }
  }

  return { draw };
}
