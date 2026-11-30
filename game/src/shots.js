// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the real rules
// forward from a fresh world for a fixed stretch, steered by a simple autopilot — walk to
// the nearest tree and chop it, crack a rock, pick berries, raise a fire before dark, and
// stand in its light swinging at wolves — so the frame is what a real game looks like, and
// the same seed always gives the same frame.

import { BUILD, DAY, GATHER, PLAYER, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 55;
const NIGHT_SECONDS = 240;
const END_SECONDS = 620;
const SAMPLE = STEP;

/** Steer toward a point, with a sideways nudge when the way is blocked. */
function steer(state, tx, ty, stuck) {
  const p = state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { mx: 0, my: 0 };
  let mx = dx / d;
  let my = dy / d;
  if (stuck) {
    mx += -dy / d * 0.9;
    my += dx / d * 0.9;
    const l = Math.hypot(mx, my);
    mx /= l;
    my /= l;
  }
  return { mx, my };
}

function nearest(state, list, alive) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    if (alive && item.alive === false) continue;
    if (item.berries !== undefined && item.berries <= 0) continue;
    const d = Math.hypot(item.x - p.x, item.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best ? { item: best, dist: bestD } : null;
}

function nearestWolf(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best ? { item: best, dist: bestD } : null;
}

function fireOf(state) {
  return state.structures.find((s) => s.kind === 'campfire') || null;
}

/**
 * One autopilot decision: the input the world steps with. It gathers by day, builds a fire
 * before dark, and at night stands in the firelight, eats when hungry, and swings at wolves.
 */
function autopilot(world, stuck) {
  const state = world.state;
  const p = state.player;
  const fire = fireOf(state);
  const night = world.isNight();
  const input = { mx: 0, my: 0, ax: 0, ay: 1, attack: false, eat: null, build: null };

  if (p.hunger < 45) {
    if (p.berries > 0) {
      input.eat = 'berry';
      return input;
    }
    if (p.meat > 0) {
      input.eat = 'meat';
      return input;
    }
  }

  // At dawn the pack flees: a straggler close by is meat for the hungry days. Keep moving
  // while swinging — a wolf outruns a survivor who stands still between swings.
  if (!night && state.timeOfDay >= DAY.dawnStart) {
    const wolf = nearestWolf(state);
    if (wolf && wolf.dist < 220) {
      const move = steer(state, wolf.item.x, wolf.item.y, stuck);
      input.mx = move.mx;
      input.my = move.my;
      if (wolf.dist < PLAYER.swingRange + 10) {
        input.ax = wolf.item.x - p.x;
        input.ay = wolf.item.y - p.y;
        input.attack = true;
      }
      return input;
    }
  }

  // At night the fire is home: stand in its light and swing at anything that comes close.
  if (night && fire) {
    const wolf = nearestWolf(state);
    if (wolf && wolf.dist < PLAYER.swingRange + 16) {
      input.ax = wolf.item.x - p.x;
      input.ay = wolf.item.y - p.y;
      input.attack = true;
      return input;
    }
    const d = Math.hypot(fire.x - p.x, fire.y - p.y);
    if (d > 46) {
      const move = steer(state, fire.x, fire.y, stuck);
      input.mx = move.mx;
      input.my = move.my;
      return input;
    }
    return input;
  }

  // By day: wood first, then stone, then berries, then build.
  if (p.wood < 9) {
    const found = nearest(state, state.trees, true);
    if (found) {
      if (found.dist < PLAYER.swingRange) {
        input.ax = found.item.x - p.x;
        input.ay = found.item.y - p.y;
        input.attack = true;
      } else {
        const move = steer(state, found.item.x, found.item.y, stuck);
        input.mx = move.mx;
        input.my = move.my;
      }
      return input;
    }
  }
  if (p.stone < 3) {
    const found = nearest(state, state.rocks, true);
    if (found) {
      if (found.dist < PLAYER.swingRange) {
        input.ax = found.item.x - p.x;
        input.ay = found.item.y - p.y;
        input.attack = true;
      } else {
        const move = steer(state, found.item.x, found.item.y, stuck);
        input.mx = move.mx;
        input.my = move.my;
      }
      return input;
    }
  }
  if (p.berries < 3) {
    const found = nearest(state, state.bushes, false);
    if (found) {
      if (found.dist < PLAYER.swingRange) {
        input.ax = found.item.x - p.x;
        input.ay = found.item.y - p.y;
        input.attack = true;
      } else {
        const move = steer(state, found.item.x, found.item.y, stuck);
        input.mx = move.mx;
        input.my = move.my;
      }
      return input;
    }
  }
  if (!fire && p.wood >= BUILD.campfire.wood && p.stone >= BUILD.campfire.stone) {
    input.build = 'campfire';
    input.placeX = p.x + 40;
    input.placeY = p.y + 30;
    return input;
  }
  if (fire && p.wood >= BUILD.barricade.wood && state.structures.filter((s) => s.kind === 'barricade').length < 2) {
    input.build = 'barricade';
    input.placeX = fire.x - 60;
    input.placeY = fire.y + 50;
    return input;
  }
  // Nothing left to do: chop one more tree for the road.
  const found = nearest(state, state.trees, true);
  if (found) {
    if (found.dist < PLAYER.swingRange) {
      input.ax = found.item.x - p.x;
      input.ay = found.item.y - p.y;
      input.attack = true;
    } else {
      const move = steer(state, found.item.x, found.item.y, stuck);
      input.mx = move.mx;
      input.my = move.my;
    }
  }
  return input;
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  const idle = { mx: 0, my: 0, ax: 0, ay: 1, attack: false, eat: null, build: null };
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, idle);
    return { screen: SCREEN_TITLE };
  }

  const limit = name === 'end' ? END_SECONDS : name === 'night' ? NIGHT_SECONDS : PLAY_SECONDS;
  let lastX = world.state.player.x;
  let lastY = world.state.player.y;
  let stuckTime = 0;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    const state = world.state;
    if (state.over) break;
    if (name === 'play' && state.structures.some((s) => s.kind === 'campfire') && state.player.wood >= 3) break;
    if (name === 'night' && world.isNight() && state.timeOfDay > 0.8 && state.wolves.length > 0) break;
    if (name === 'end' && state.won) break;
    const moved = Math.hypot(state.player.x - lastX, state.player.y - lastY);
    stuckTime = moved < 2 ? stuckTime + SAMPLE : 0;
    lastX = state.player.x;
    lastY = state.player.y;
    world.step(SAMPLE, autopilot(world, stuckTime > 1));
  }
  const state = world.state;
  if (state.won) return { screen: SCREEN_WIN };
  if (state.over) return { screen: SCREEN_OVER };
  return { screen: SCREEN_PLAY };
}
