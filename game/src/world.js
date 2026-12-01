// The world: one clearing, three nights, a dawn to reach. It owns the clock,
// the scattering of trees, rocks and berry bushes, and the win/lose rules,
// and it steps the player and the wolves once per tick. Everything here is
// deterministic for a given seed — the same seed replays the same game.
import {
  BUSH_COUNT,
  DAY_LENGTH,
  NIGHT_START,
  ROCK_COUNT,
  TREE_COUNT,
  WIN_DAY,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';
import { createPlayer, updatePlayer } from './player.js';
import { spawnNightWolves, updateWolves } from './wolves.js';

function scatter(random, count, margin, keepClear) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 30; tries += 1) {
      x = random.range(margin, WORLD_WIDTH - margin);
      y = random.range(margin, WORLD_HEIGHT - margin);
      if (Math.hypot(x - keepClear.x, y - keepClear.y) > 130) break;
    }
    out.push({ x, y, hits: 0, alive: true, berries: 2, sway: random.range(0, Math.PI * 2) });
  }
  return out;
}

export function createWorld(random) {
  const spawn = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 + 60 };
  const decor = [];
  for (let i = 0; i < 130; i += 1) {
    decor.push({
      x: random.range(20, WORLD_WIDTH - 20),
      y: random.range(20, WORLD_HEIGHT - 20),
      kind: random.pick(['tuft', 'tuft', 'flower', 'pebble']),
      size: random.range(2, 5),
    });
  }
  const state = {
    day: 1,
    timeOfDay: 0.08, // morning of day one
    elapsed: 0,
    over: false,
    won: false,
    cause: null,
    nightSpawned: false,
    player: createPlayer(spawn.x, spawn.y),
    trees: scatter(random, TREE_COUNT, 50, spawn),
    rocks: scatter(random, ROCK_COUNT, 50, spawn),
    bushes: scatter(random, BUSH_COUNT, 60, spawn),
    wolves: [],
    structures: [],
    decor,
    stats: { wood: 0, stone: 0, berries: 0, wolves: 0, fires: 0, walls: 0 },
    events: [],
  };
  const world = {
    state,
    random,
    step(input, dt) {
      stepWorld(world, input, dt);
    },
  };
  return world;
}

export function isNight(state) {
  return state.timeOfDay >= NIGHT_START;
}

// Advance the world by dt seconds of game time. `input` is the plain input
// object (or null for an idle tick); events raised this tick land in
// state.events for the browser to turn into sounds and toasts.
export function stepWorld(world, input, dt) {
  const state = world.state;
  if (state.over) return;
  const step = Math.min(dt, 0.05);
  state.events.length = 0;
  state.elapsed += step;
  state.timeOfDay += step / DAY_LENGTH;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    state.day += 1;
    for (const b of state.bushes) b.berries = 2;
    state.events.push({ type: 'dawn', day: state.day });
    if (state.day >= WIN_DAY) {
      state.over = true;
      state.won = true;
      state.cause = 'dawn';
      state.events.push({ type: 'win' });
      return;
    }
  }
  if (isNight(state)) {
    if (!state.nightSpawned) {
      state.nightSpawned = true;
      spawnNightWolves(state, world.random);
      state.events.push({ type: 'night' });
    }
  } else {
    state.nightSpawned = false;
  }
  updatePlayer(state, input ?? {}, step);
  updateWolves(state, step);
  const p = state.player;
  if (p.health <= 0) {
    p.health = 0;
    state.over = true;
    state.won = false;
    if (p.warmth <= 0) state.cause = 'froze';
    else if (p.hunger <= 0) state.cause = 'starved';
    else state.cause = 'slain';
    state.events.push({ type: 'lose', cause: state.cause });
  }
}
