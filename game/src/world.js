// Embervale's world: the valley itself, its clock, and the rules that wear the
// player down. Everything the game simulates lives in one state object, built
// from the seeded random source so the same seed always grows the same valley.
import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  DAY_SECONDS,
  DUSK_START,
  NIGHT_START,
  WIN_DAY,
  FIRE_RADIUS,
  HUNGER_DRAIN,
  WARMTH_NIGHT_DRAIN,
  WARMTH_FIRE_GAIN,
  WARMTH_DAY_GAIN,
  HEALTH_STARVE_DRAIN,
  HEALTH_FREEZE_DRAIN,
  HEALTH_REGEN,
  BERRIES_PER_BUSH,
} from './config.js';
import { updatePlayer } from './player.js';
import { updateWolves, spawnNightWolves } from './wolves.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function isNight(state) {
  return state.timeOfDay >= NIGHT_START;
}

export function isDusk(state) {
  return state.timeOfDay >= DUSK_START && state.timeOfDay < NIGHT_START;
}

// 1 at noon, 0 in the dead of night; the renderer and the HUD read this.
export function lightLevel(state) {
  const t = state.timeOfDay;
  if (t < DUSK_START) return 1;
  if (t < NIGHT_START) return 1 - ((t - DUSK_START) / (NIGHT_START - DUSK_START)) * 0.55;
  if (t < 0.92) return 0.45 - ((t - NIGHT_START) / (0.92 - NIGHT_START)) * 0.2;
  return 0.25 + ((t - 0.92) / 0.08) * 0.75;
}

export function nearestFire(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best ? { fire: best, d: bestD } : null;
}

function scatter(random, count, margin, minGap, avoidX, avoidY, avoidR) {
  const spots = [];
  let guard = 0;
  while (spots.length < count && guard < count * 60) {
    guard += 1;
    const x = random.range(margin, WORLD_WIDTH - margin);
    const y = random.range(margin, WORLD_HEIGHT - margin);
    if (Math.hypot(x - avoidX, y - avoidY) < avoidR) continue;
    let ok = true;
    for (const s of spots) {
      if (Math.hypot(x - s.x, y - s.y) < minGap) {
        ok = false;
        break;
      }
    }
    if (ok) spots.push({ x, y });
  }
  return spots;
}

export function createWorld(random) {
  const cx = WORLD_WIDTH / 2;
  const cy = WORLD_HEIGHT / 2;
  const trees = scatter(random, 16, 120, 110, cx, cy, 150).map((p, i) => ({
    x: p.x,
    y: p.y,
    alive: true,
    hits: 0,
    lean: random.range(-0.12, 0.12),
    size: random.range(0.85, 1.25),
    id: i,
  }));
  const rocks = scatter(random, 12, 120, 100, cx, cy, 130).map((p, i) => ({
    x: p.x,
    y: p.y,
    alive: true,
    hits: 0,
    size: random.range(0.8, 1.3),
    corners: [0, 1, 2, 3, 4].map(() => random.range(0.7, 1.3)),
    id: i,
  }));
  const bushes = scatter(random, 9, 120, 130, cx, cy, 120).map((p, i) => ({
    x: p.x,
    y: p.y,
    berries: BERRIES_PER_BUSH,
    size: random.range(0.9, 1.2),
    id: i,
  }));
  const tufts = scatter(random, 90, 40, 30, cx, cy, 0).map((p) => ({
    x: p.x,
    y: p.y,
    kind: random.pick(['grass', 'grass', 'grass', 'flower']),
  }));
  const state = {
    day: 1,
    timeOfDay: 0.08,
    over: false,
    won: false,
    cause: null,
    screen: 'title',
    animTime: 0,
    lastHarm: null,
    nightSpawnedDay: 0,
    message: '',
    messageTimer: 0,
    player: {
      x: cx,
      y: cy,
      health: 100,
      hunger: 100,
      warmth: 100,
      wood: 0,
      stone: 0,
      berries: 0,
      meat: 0,
      faceX: 0,
      faceY: -1,
      swingTimer: 0,
      swing: 0,
      hurtTimer: 0,
    },
    trees,
    rocks,
    bushes,
    tufts,
    wolves: [],
    structures: [],
    stats: { wood: 0, stone: 0, berries: 0, wolves: 0, fires: 0, walls: 0 },
  };
  return { random, state };
}

export function say(state, text, seconds) {
  state.message = text;
  state.messageTimer = seconds;
}

// One fixed step of the simulation. Input is a plain object:
// { mx, my, ax, ay, attack, eat, build, placeX, placeY }.
export function updateWorld(world, input, dt) {
  const s = world.state;
  if (s.over) return;
  s.animTime += dt;
  if (s.messageTimer > 0) s.messageTimer -= dt;

  // The clock: a day rolls over at timeOfDay 1, and dawn of day 4 is the win.
  s.timeOfDay += dt / DAY_SECONDS;
  if (s.timeOfDay >= 1) {
    s.timeOfDay -= 1;
    s.day += 1;
    for (const b of s.bushes) b.berries = BERRIES_PER_BUSH;
    if (s.day >= WIN_DAY) {
      s.won = true;
      s.over = true;
      s.cause = 'dawn';
      s.screen = 'won';
      return;
    }
  }

  // Wolves arrive once per night, more of them each night.
  if (isNight(s) && s.nightSpawnedDay !== s.day) {
    s.nightSpawnedDay = s.day;
    spawnNightWolves(world, s.day + 1);
    say(s, `Night ${s.day} — wolves are coming. Stay near the fire!`, 4);
  }

  updatePlayer(world, input, dt);
  updateWolves(world, dt);

  // Hunger always falls; an empty belly eats health instead.
  const p = s.player;
  p.hunger -= HUNGER_DRAIN * dt;
  if (p.hunger <= 0) {
    p.hunger = 0;
    p.health -= HEALTH_STARVE_DRAIN * dt;
    s.lastHarm = 'starved';
  }

  // Warmth falls at night unless a campfire is close; in daylight it recovers.
  const fire = nearestFire(s, p.x, p.y);
  if (isNight(s)) {
    if (fire && fire.d < FIRE_RADIUS) {
      p.warmth = Math.min(100, p.warmth + WARMTH_FIRE_GAIN * dt);
    } else {
      p.warmth -= WARMTH_NIGHT_DRAIN * dt;
    }
  } else {
    p.warmth = Math.min(100, p.warmth + WARMTH_DAY_GAIN * dt);
  }
  if (p.warmth <= 0) {
    p.warmth = 0;
    p.health -= HEALTH_FREEZE_DRAIN * dt;
    s.lastHarm = 'frozen';
  }

  // A fed, warm survivor slowly mends.
  if (p.hunger > 55 && p.warmth > 35 && p.health > 0 && p.health < 100) {
    p.health = Math.min(100, p.health + HEALTH_REGEN * dt);
  }

  if (p.health <= 0) {
    p.health = 0;
    s.over = true;
    s.won = false;
    s.cause = s.lastHarm || 'slain';
    s.screen = 'lost';
  }
}
