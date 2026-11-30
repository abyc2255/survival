// The survivor: walking, swinging the axe, eating, and building. One update moves the
// player, resolves collisions with the solid things in the valley, and applies one action.

import { BUILD, GATHER, PLAYER, WORLD } from './config.js';
import { EVENT_BUILD, EVENT_EAT, EVENT_GATHER } from './world.js';

/** The solid circles the player cannot walk through: live trees, rocks and structures. */
function solids(state) {
  const out = [];
  for (const t of state.trees) if (t.alive) out.push({ x: t.x, y: t.y, r: 16 * t.size });
  for (const r of state.rocks) if (r.alive) out.push({ x: r.x, y: r.y, r: 17 * r.size });
  for (const s of state.structures) out.push({ x: s.x, y: s.y, r: s.kind === 'campfire' ? 20 : 24 });
  return out;
}

function pushOut(state, p) {
  for (const solid of solids(state)) {
    const dx = p.x - solid.x;
    const dy = p.y - solid.y;
    const d = Math.hypot(dx, dy);
    const min = solid.r + PLAYER.radius - 2;
    if (d < min && d > 0.001) {
      p.x = solid.x + (dx / d) * min;
      p.y = solid.y + (dy / d) * min;
    }
  }
  p.x = Math.max(PLAYER.radius, Math.min(WORLD.width - PLAYER.radius, p.x));
  p.y = Math.max(PLAYER.radius, Math.min(WORLD.height - PLAYER.radius, p.y));
}

/** The nearest thing the axe can reach, favouring what the aim points at. */
function swingTarget(state, p, ax, ay) {
  let best = null;
  let bestScore = Infinity;
  const consider = (x, y, range, score, item) => {
    const dx = x - p.x;
    const dy = y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > range) return;
    const aim = (dx * ax + dy * ay) / (d || 1);
    const value = d - Math.max(0, aim) * 40 + score;
    if (value < bestScore) {
      bestScore = value;
      best = item;
    }
  };
  for (const t of state.trees) if (t.alive) consider(t.x, t.y, PLAYER.swingRange + 14, 0, { kind: 'tree', ref: t });
  for (const r of state.rocks) if (r.alive) consider(r.x, r.y, PLAYER.swingRange + 14, 0, { kind: 'rock', ref: r });
  for (const b of state.bushes) if (b.berries > 0) consider(b.x, b.y, PLAYER.swingRange + 10, 6, { kind: 'bush', ref: b });
  for (const w of state.wolves) consider(w.x, w.y, PLAYER.swingRange + 10, -10, { kind: 'wolf', ref: w });
  return best;
}

function swing(world, state, p) {
  const target = swingTarget(state, p, p.faceX, p.faceY);
  if (!target) return 0;
  p.swingAnim = 0.28;
  const item = target.ref;
  if (target.kind === 'tree') {
    item.hits += 1;
    world.float(item.x, item.y - 24, 'chop');
    if (item.hits >= PLAYER.treeHits) {
      item.alive = false;
      p.wood += GATHER.woodPerTree;
      state.stats.wood += GATHER.woodPerTree;
      world.float(item.x, item.y - 30, `+${GATHER.woodPerTree} wood`);
      world.say('A pine comes down. Wood for the fire.');
      return EVENT_GATHER;
    }
    return 0;
  }
  if (target.kind === 'rock') {
    item.hits += 1;
    world.float(item.x, item.y - 24, 'crack');
    if (item.hits >= PLAYER.rockHits) {
      item.alive = false;
      p.stone += GATHER.stonePerRock;
      state.stats.stone += GATHER.stonePerRock;
      world.float(item.x, item.y - 30, `+${GATHER.stonePerRock} stone`);
      world.say('Stone, split clean. Good for a fire ring.');
      return EVENT_GATHER;
    }
    return 0;
  }
  if (target.kind === 'bush') {
    p.berries += item.berries;
    state.stats.berries += item.berries;
    world.float(item.x, item.y - 24, `+${item.berries} berries`);
    item.berries = 0;
    item.regrow = GATHER.bushRegrow;
    return EVENT_GATHER;
  }
  // Wolf.
  item.hp -= 1;
  item.flash = 0.2;
  world.float(item.x, item.y - 22, 'hit');
  if (item.hp <= 0) {
    item.dead = true;
    p.meat += GATHER.meatPerWolf;
    state.stats.wolves += 1;
    world.float(item.x, item.y - 28, `+${GATHER.meatPerWolf} meat`);
    world.say('The wolf falls. Meat for the hungry days.');
    return EVENT_GATHER;
  }
  return 0;
}

function eat(world, state, p, kind) {
  if (kind === 'berry' && p.berries > 0 && p.hunger < 100) {
    p.berries -= 1;
    p.hunger = Math.min(100, p.hunger + GATHER.berryFood);
    world.float(p.x, p.y - 28, `+${GATHER.berryFood} hunger`);
    return EVENT_EAT;
  }
  if (kind === 'meat' && p.meat > 0 && p.hunger < 100) {
    p.meat -= 1;
    p.hunger = Math.min(100, p.hunger + GATHER.meatFood);
    world.float(p.x, p.y - 28, `+${GATHER.meatFood} hunger`);
    return EVENT_EAT;
  }
  return 0;
}

function build(world, state, p, kind, x, y) {
  const cost = BUILD[kind];
  const wood = kind === 'campfire' ? cost.wood : cost.wood;
  const stone = cost.stone ?? 0;
  if (p.wood < wood || p.stone < stone) {
    world.say(kind === 'campfire' ? 'A campfire needs 5 wood and 3 stone.' : 'A barricade needs 4 wood.');
    return 0;
  }
  const d = Math.hypot(x - p.x, y - p.y);
  if (d > BUILD.placeRange) {
    world.say('Too far — build closer to where you stand.');
    return 0;
  }
  for (const s of state.structures) {
    if (Math.hypot(x - s.x, y - s.y) < 56) {
      world.say('No room to build there.');
      return 0;
    }
  }
  for (const t of state.trees) {
    if (t.alive && Math.hypot(x - t.x, y - t.y) < 34) {
      world.say('No room to build there.');
      return 0;
    }
  }
  p.wood -= wood;
  p.stone -= stone;
  state.structures.push({ kind, x, y, lit: kind === 'campfire', flame: 0 });
  if (kind === 'campfire') {
    state.stats.fires += 1;
    world.say('The campfire catches. Its light keeps the wolves back.');
  } else {
    state.stats.walls += 1;
    world.say('Barricade raised. The wolves will have to go around.');
  }
  return EVENT_BUILD;
}

export function updatePlayer(world, dt, input) {
  const state = world.state;
  const p = state.player;
  let events = 0;
  if (p.swing > 0) p.swing -= dt;

  // Walk: the input gives a direction; the valley's solid things push back.
  const mx = input.mx || 0;
  const my = input.my || 0;
  const len = Math.hypot(mx, my);
  p.moving = len > 0.01;
  if (p.moving) {
    p.x += (mx / len) * PLAYER.speed * dt;
    p.y += (my / len) * PLAYER.speed * dt;
    p.faceX = mx / len;
    p.faceY = my / len;
    pushOut(state, p);
  }
  // Aim: the mouse sets where the axe swings; keys alone swing where you walk.
  if (input.ax !== undefined && input.ay !== undefined && (input.ax !== 0 || input.ay !== 0)) {
    const al = Math.hypot(input.ax, input.ay);
    p.faceX = input.ax / al;
    p.faceY = input.ay / al;
  }

  if (input.attack && p.swing <= 0) {
    p.swing = PLAYER.swingCooldown;
    events |= swing(world, state, p);
  }
  if (input.eat) events |= eat(world, state, p, input.eat);
  if (input.build && input.placeX !== undefined) {
    events |= build(world, state, p, input.build, input.placeX, input.placeY);
  }
  return events;
}
