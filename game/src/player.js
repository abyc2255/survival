// The survivor: movement, the axe, eating and building. Everything here is
// pure state work — no DOM, no canvas — so the same code runs the browser game
// and the headless autopilot that stages the screenshots.
import {
  AXE_ARC,
  AXE_COOLDOWN,
  AXE_DAMAGE,
  AXE_RANGE,
  BARRICADE_COST,
  BERRY_HEALTH,
  BERRY_HUNGER,
  CAMPFIRE_COST,
  CAMPFIRE_RADIUS,
  DAY_WARMTH_REGEN,
  FIRE_WARMTH_REGEN,
  HUNGER_DRAIN,
  MEAT_HEALTH,
  MEAT_HUNGER,
  NIGHT_START,
  NIGHT_WARMTH_DRAIN,
  PLAYER_MAX_HEALTH,
  PLAYER_MAX_HUNGER,
  PLAYER_MAX_WARMTH,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  ROCK_HITS,
  TREE_HITS,
  WOLF_MEAT_DROP,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    face: -Math.PI / 2,
    health: PLAYER_MAX_HEALTH,
    hunger: PLAYER_MAX_HUNGER,
    warmth: PLAYER_MAX_WARMTH,
    wood: 0,
    stone: 0,
    berries: 0,
    meat: 0,
    swingCooldown: 0,
    swingT: 0,
    eatCooldown: 0,
    moving: false,
  };
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Push a circle out of a solid obstacle so the player cannot walk through it.
function pushOutOf(p, x, y, radius) {
  const dx = p.x - x;
  const dy = p.y - y;
  const d = Math.hypot(dx, dy);
  const min = radius + PLAYER_RADIUS;
  if (d > 0.001 && d < min) {
    p.x = x + (dx / d) * min;
    p.y = y + (dy / d) * min;
  } else if (d <= 0.001) {
    p.x = x + min;
  }
}

function nearestInArc(state, from, range, arc) {
  const px = state.player.x;
  const py = state.player.y;
  const aim = Math.atan2(from.ay, from.ax);
  let best = null;
  let bestD = Infinity;
  const consider = (x, y, radius, item) => {
    const dx = x - px;
    const dy = y - py;
    const centre = Math.hypot(dx, dy);
    if (centre > range + radius) return;
    const d = Math.max(0, centre - radius);
    if (Math.abs(angleDiff(Math.atan2(dy, dx), aim)) > arc) return;
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  };
  for (const t of state.trees) if (t.alive) consider(t.x, t.y, 16, { type: 'tree', ref: t });
  for (const r of state.rocks) if (r.alive) consider(r.x, r.y, 18, { type: 'rock', ref: r });
  for (const b of state.bushes) if (b.berries > 0) consider(b.x, b.y, 14, { type: 'bush', ref: b });
  for (const w of state.wolves) consider(w.x, w.y, 13, { type: 'wolf', ref: w });
  return best;
}

function swingAxe(state) {
  const p = state.player;
  const target = nearestInArc(state, { ax: Math.cos(p.face), ay: Math.sin(p.face) }, AXE_RANGE, AXE_ARC);
  if (!target) return;
  if (target.type === 'tree') {
    const t = target.ref;
    t.hits += 1;
    p.wood += 1;
    state.stats.wood += 1;
    state.events.push({ type: 'chop' });
    if (t.hits >= TREE_HITS) {
      t.alive = false;
      p.wood += 2;
      state.stats.wood += 2;
      state.events.push({ type: 'fell' });
    }
  } else if (target.type === 'rock') {
    const r = target.ref;
    r.hits += 1;
    p.stone += 1;
    state.stats.stone += 1;
    state.events.push({ type: 'chop' });
    if (r.hits >= ROCK_HITS) {
      r.alive = false;
      p.stone += 1;
      state.stats.stone += 1;
    }
  } else if (target.type === 'bush') {
    const b = target.ref;
    p.berries += b.berries;
    state.stats.berries += b.berries;
    b.berries = 0;
    state.events.push({ type: 'pick' });
  } else if (target.type === 'wolf') {
    const w = target.ref;
    w.hp -= AXE_DAMAGE;
    state.events.push({ type: 'hit' });
    if (w.hp <= 0) {
      w.dead = true;
      p.meat += WOLF_MEAT_DROP;
      state.stats.wolves += 1;
      state.events.push({ type: 'kill' });
    }
  }
}

function eatFood(state, kind) {
  const p = state.player;
  if (p.eatCooldown > 0) return;
  if (kind === 'berry' && p.berries > 0) {
    p.berries -= 1;
    p.hunger = clamp(p.hunger + BERRY_HUNGER, 0, PLAYER_MAX_HUNGER);
    p.health = clamp(p.health + BERRY_HEALTH, 0, PLAYER_MAX_HEALTH);
    p.eatCooldown = 0.4;
    state.events.push({ type: 'eat' });
  } else if (kind === 'meat' && p.meat > 0) {
    p.meat -= 1;
    p.hunger = clamp(p.hunger + MEAT_HUNGER, 0, PLAYER_MAX_HUNGER);
    p.health = clamp(p.health + MEAT_HEALTH, 0, PLAYER_MAX_HEALTH);
    p.eatCooldown = 0.4;
    state.events.push({ type: 'eat' });
  }
}

function tryBuild(state, kind, x, y) {
  const p = state.player;
  const cost = kind === 'campfire' ? CAMPFIRE_COST : BARRICADE_COST;
  if (p.wood < cost.wood || p.stone < cost.stone) return;
  if (x < 30 || y < 30 || x > WORLD_WIDTH - 30 || y > WORLD_HEIGHT - 30) return;
  for (const s of state.structures) {
    if (Math.hypot(s.x - x, s.y - y) < 56) return;
  }
  for (const t of state.trees) {
    if (t.alive && Math.hypot(t.x - x, t.y - y) < 44) return;
  }
  for (const r of state.rocks) {
    if (r.alive && Math.hypot(r.x - x, r.y - y) < 44) return;
  }
  p.wood -= cost.wood;
  p.stone -= cost.stone;
  state.structures.push({ kind, x, y });
  if (kind === 'campfire') state.stats.fires += 1;
  else state.stats.walls += 1;
  state.events.push({ type: 'build' });
}

function nearFire(state) {
  const p = state.player;
  for (const s of state.structures) {
    if (s.kind === 'campfire' && Math.hypot(s.x - p.x, s.y - p.y) < CAMPFIRE_RADIUS) return true;
  }
  return false;
}

// One simulation step for the player. `input` is the plain object the browser
// input module builds ({mx, my, ax, ay, attack, eat, build, placeX, placeY});
// missing fields are treated as no input.
export function updatePlayer(state, input, dt) {
  const p = state.player;
  const ix = input ?? {};
  const mx = ix.mx ?? 0;
  const my = ix.my ?? 0;
  const len = Math.hypot(mx, my);
  p.moving = len > 0.01;
  if (p.moving) {
    const nx = mx / Math.max(1, len);
    const ny = my / Math.max(1, len);
    p.x = clamp(p.x + nx * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_WIDTH - PLAYER_RADIUS);
    p.y = clamp(p.y + ny * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_HEIGHT - PLAYER_RADIUS);
    if (!ix.ax && !ix.ay) p.face = Math.atan2(ny, nx);
  }
  if ((ix.ax || ix.ay) && Math.hypot(ix.ax, ix.ay) > 4) {
    p.face = Math.atan2(ix.ay, ix.ax);
  }
  for (const t of state.trees) if (t.alive) pushOutOf(p, t.x, t.y, 16);
  for (const r of state.rocks) if (r.alive) pushOutOf(p, r.x, r.y, 18);
  for (const s of state.structures) if (s.kind === 'barricade') pushOutOf(p, s.x, s.y, 20);

  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  p.eatCooldown = Math.max(0, p.eatCooldown - dt);
  if (ix.attack && p.swingCooldown <= 0) {
    p.swingCooldown = AXE_COOLDOWN;
    p.swingT = 0.25;
    swingAxe(state);
  }
  if (ix.eat) eatFood(state, ix.eat);
  if (ix.build && ix.placeX !== undefined && ix.placeY !== undefined) {
    tryBuild(state, ix.build, ix.placeX, ix.placeY);
  }

  // Hunger always falls; warmth falls at night unless a fire is close.
  const night = state.timeOfDay >= NIGHT_START;
  p.hunger = clamp(p.hunger - HUNGER_DRAIN * dt, 0, PLAYER_MAX_HUNGER);
  if (night) {
    p.warmth = clamp(p.warmth + (nearFire(state) ? FIRE_WARMTH_REGEN : -NIGHT_WARMTH_DRAIN) * dt, 0, PLAYER_MAX_WARMTH);
  } else {
    p.warmth = clamp(p.warmth + DAY_WARMTH_REGEN * dt, 0, PLAYER_MAX_WARMTH);
  }
  if (p.hunger <= 0) p.health -= 1.5 * dt;
  if (p.warmth <= 0) p.health -= 2.0 * dt;
  if (p.hunger > 60 && p.warmth > 60 && p.health > 0) {
    p.health = clamp(p.health + 0.6 * dt, 0, PLAYER_MAX_HEALTH);
  }
}
