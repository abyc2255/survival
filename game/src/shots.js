// Staging for screenshots: a steady-handed autopilot that plays Embervale the
// way a careful survivor would, so each screenshot shows a real moment of the
// game — a morning, a working camp, a night under attack, a dawn survived.
// The browser uses the same staging for ?shot=, so a screenshot is always a
// render of the game's own code, never a mock-up.
import {
  AXE_RANGE,
  CAMPFIRE_WOOD,
  CAMPFIRE_STONE,
} from './config.js';
import { dist, isNight, nearestFire, updateWorld } from './world.js';

const DT = 1 / 30;

function moveToward(input, px, py, tx, ty, stopAt) {
  const dx = tx - px;
  const dy = ty - py;
  const d = Math.hypot(dx, dy);
  if (d <= stopAt) {
    input.mx = 0;
    input.my = 0;
    return true;
  }
  input.mx = dx / d;
  input.my = dy / d;
  return false;
}

function nearestOf(list, x, y, alive) {
  let best = null;
  let bestD = Infinity;
  for (const o of list) {
    if (alive && o.alive === false) continue;
    if (alive === 'berries' && o.berries <= 0) continue;
    const d = dist(x, y, o.x, o.y);
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return best ? { obj: best, d: bestD } : null;
}

// One autopilot decision: gather by day, hold the fire by night, swing at
// anything with teeth that comes close.
function autoInput(world) {
  const s = world.state;
  const p = s.player;
  const input = {
    mx: 0,
    my: 0,
    ax: p.faceX,
    ay: p.faceY,
    attack: false,
    eat: null,
    build: null,
    placeX: p.x,
    placeY: p.y,
  };

  let nearWolf = null;
  let nearD = Infinity;
  for (const w of s.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < nearD) {
      nearD = d;
      nearWolf = w;
    }
  }
  if (nearWolf && nearD < 130) {
    input.ax = nearWolf.x - p.x;
    input.ay = nearWolf.y - p.y;
    if (nearD > 62) moveToward(input, p.x, p.y, nearWolf.x, nearWolf.y, 62);
    input.attack = nearD <= AXE_RANGE + 6;
    return input;
  }

  if (p.hunger < 42 && p.berries > 0) {
    input.eat = 'berry';
    return input;
  }
  if (p.health < 55 && p.meat > 0) {
    input.eat = 'meat';
    return input;
  }

  const fire = nearestFire(s, p.x, p.y);
  const night = isNight(s);
  if (night && fire && fire.d > 80) {
    moveToward(input, p.x, p.y, fire.fire.x, fire.fire.y, 80);
    return input;
  }
  if ((!fire || (night && !fire)) && p.wood >= CAMPFIRE_WOOD && p.stone >= CAMPFIRE_STONE) {
    input.build = 'campfire';
    input.placeX = p.x;
    input.placeY = p.y;
    return input;
  }

  let target = null;
  if (p.wood < 8) target = nearestOf(s.trees, p.x, p.y, true);
  if (!target && p.stone < 4) target = nearestOf(s.rocks, p.x, p.y, true);
  if (!target && p.berries < 4) target = nearestOf(s.bushes, p.x, p.y, 'berries');
  if (!target) target = nearestOf(s.trees, p.x, p.y, true);
  if (target) {
    input.ax = target.obj.x - p.x;
    input.ay = target.obj.y - p.y;
    const arrived = moveToward(input, p.x, p.y, target.obj.x, target.obj.y, AXE_RANGE - 8);
    if (arrived) input.attack = true;
    return input;
  }

  if (fire) {
    moveToward(input, p.x, p.y, fire.fire.x, fire.fire.y, 70);
    return input;
  }
  moveToward(input, p.x, p.y, 1100, 750, 40);
  return input;
}

function runTicks(world, maxTicks, stopWhen) {
  for (let i = 0; i < maxTicks; i += 1) {
    if (world.state.over) break;
    updateWorld(world, autoInput(world), DT);
    if (stopWhen(world.state)) break;
  }
}

export function stageShot(name, world) {
  const s = world.state;
  if (name === 'start') {
    s.screen = 'title';
    return { screen: 'title' };
  }
  if (name === 'play') {
    s.screen = 'playing';
    runTicks(world, 3600, (st) =>
      (st.stats.fires >= 1 && st.player.wood >= 2 && st.timeOfDay < 0.5) ||
      st.timeOfDay > 0.5);
    // Pose the shot: stand just below the new campfire, facing it, so the
    // frame shows the survivor, the fire, and the work already done.
    const fire = nearestFire(s, s.player.x, s.player.y);
    if (fire) {
      s.player.x = fire.fire.x;
      s.player.y = fire.fire.y + 72;
      s.player.faceX = 0;
      s.player.faceY = -1;
    }
    return { screen: s.screen };
  }
  if (name === 'night') {
    s.screen = 'playing';
    runTicks(world, 12000, (st) => {
      if (st.timeOfDay < 0.78 || st.wolves.length < 2) return false;
      let near = Infinity;
      for (const w of st.wolves) {
        near = Math.min(near, dist(st.player.x, st.player.y, w.x, w.y));
      }
      return near < 320;
    });
    return { screen: s.screen };
  }
  // 'end': play all the way to the dawn of day 4.
  s.screen = 'playing';
  runTicks(world, 24000, (st) => st.won);
  return { screen: s.screen };
}
