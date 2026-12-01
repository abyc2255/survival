// Screenshot staging: drive a fresh world with a simple autopilot until the
// scene the shot needs is true, then hand the screen name back. The same
// autopilot plays the game the way a careful player would — gather by day,
// build a fire before dark, stand by the fire at night and swing at wolves —
// so the 'end' scene is a real win, not a pose.
import { AXE_RANGE } from './config.js';
import { isNight } from './world.js';

const STEP = 1 / 30;

function nearest(list, x, y, aliveOnly) {
  let best = null;
  let bestD = Infinity;
  for (const item of list) {
    if (aliveOnly && item.alive === false) continue;
    if (item.berries !== undefined && item.berries <= 0) continue;
    const d = Math.hypot(item.x - x, item.y - y);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best ? { item: best, dist: bestD } : null;
}

function moveToward(input, fromX, fromY, toX, toY, stopAt) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const d = Math.hypot(dx, dy);
  if (d <= stopAt) {
    input.mx = 0;
    input.my = 0;
    return d;
  }
  input.mx = dx / d;
  input.my = dy / d;
  return d;
}

// One autopilot decision for this tick: eat when hurt or hungry, fight the
// nearest wolf, build a fire before dark, gather what the fire still needs.
function autoInput(world) {
  const s = world.state;
  const p = s.player;
  const input = { mx: 0, my: 0, ax: 0, ay: 0, attack: false, eat: null, build: null, placeX: 0, placeY: 0 };
  if (p.health < 55 && (p.meat > 0 || p.berries > 0)) {
    input.eat = p.meat > 0 && p.health < 80 ? 'meat' : 'berry';
    return input;
  }
  if (p.hunger < 45 && (p.meat > 0 || p.berries > 0)) {
    input.eat = p.meat > 0 ? 'meat' : 'berry';
    return input;
  }
  const wolf = nearest(s.wolves, p.x, p.y, false);
  if (wolf && wolf.dist < 110) {
    input.ax = wolf.item.x - p.x;
    input.ay = wolf.item.y - p.y;
    const d = moveToward(input, p.x, p.y, wolf.item.x, wolf.item.y, AXE_RANGE - 6);
    if (d < AXE_RANGE + 4) input.attack = true;
    return input;
  }
  const fire = nearest(s.structures.filter((x) => x.kind === 'campfire'), p.x, p.y, false);
  if (isNight(s)) {
    if (fire) {
      moveToward(input, p.x, p.y, fire.item.x, fire.item.y, 50);
      input.ax = Math.cos(p.face);
      input.ay = Math.sin(p.face);
    } else {
      moveToward(input, p.x, p.y, 800, 550, 40);
    }
    return input;
  }
  if (!fire && p.wood >= 5 && p.stone >= 2) {
    const spots = [[52, 0], [-52, 0], [0, 52], [0, -52], [70, 34], [-70, -34]];
    const spot = spots[s.elapsed % 6 | 0] ?? spots[0];
    input.build = 'campfire';
    input.placeX = p.x + spot[0];
    input.placeY = p.y + spot[1];
    return input;
  }
  if (p.wood < 9) {
    const tree = nearest(s.trees, p.x, p.y, true);
    if (tree) {
      input.ax = tree.item.x - p.x;
      input.ay = tree.item.y - p.y;
      const d = moveToward(input, p.x, p.y, tree.item.x, tree.item.y, AXE_RANGE - 8);
      if (d < AXE_RANGE + 2) input.attack = true;
      return input;
    }
  }
  if (p.stone < 4) {
    const rock = nearest(s.rocks, p.x, p.y, true);
    if (rock) {
      input.ax = rock.item.x - p.x;
      input.ay = rock.item.y - p.y;
      const d = moveToward(input, p.x, p.y, rock.item.x, rock.item.y, AXE_RANGE - 8);
      if (d < AXE_RANGE + 2) input.attack = true;
      return input;
    }
  }
  const bush = nearest(s.bushes, p.x, p.y, false);
  if (bush) {
    input.ax = bush.item.x - p.x;
    input.ay = bush.item.y - p.y;
    const d = moveToward(input, p.x, p.y, bush.item.x, bush.item.y, AXE_RANGE - 8);
    if (d < AXE_RANGE + 2) input.attack = true;
    return input;
  }
  if (fire) moveToward(input, p.x, p.y, fire.item.x, fire.item.y, 60);
  return input;
}

function drive(world, done, maxSteps) {
  for (let i = 0; i < maxSteps; i += 1) {
    if (world.state.over) return;
    if (done(world.state)) return;
    world.step(autoInput(world), STEP);
  }
}

// Stage one screenshot scene on a fresh world and name the screen it shows.
export function stageShot(name, world) {
  const s = world.state;
  if (name === 'start') {
    return { screen: 'title' };
  }
  if (name === 'play') {
    drive(world, (st) => st.structures.some((x) => x.kind === 'campfire') && st.timeOfDay >= 0.45, 9000);
    return { screen: 'play' };
  }
  if (name === 'night') {
    // Stop the moment the pack is closing in — night, fire lit, wolves on
    // screen — instead of waiting until the autopilot has already killed them.
    drive(world, (st) => {
      if (!isNight(st) || st.wolves.length < 2) return false;
      const p = st.player;
      return st.wolves.some((w) => Math.hypot(w.x - p.x, w.y - p.y) < 260);
    }, 12000);
    return { screen: 'play' };
  }
  // 'end': play it out to the dawn of day four.
  drive(world, (st) => st.won, 30000);
  return { screen: s.won ? 'win' : 'play' };
}
