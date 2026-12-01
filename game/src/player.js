// The survivor: walking, swinging the axe, eating, and building.
// Every action here spends the same resources the HUD shows, so a screenshot
// of the inventory always tells the truth about the game.
import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  PLAYER_SPEED,
  PLAYER_RADIUS,
  AXE_RANGE,
  AXE_COOLDOWN,
  TREE_HITS,
  ROCK_HITS,
  WOOD_PER_TREE,
  STONE_PER_ROCK,
  BERRIES_PER_BUSH,
  CAMPFIRE_WOOD,
  CAMPFIRE_STONE,
  BARRICADE_WOOD,
  BUILD_REACH,
  BERRY_FOOD,
  BERRY_HEAL,
  MEAT_FOOD,
  MEAT_HEAL,
} from './config.js';
import { dist, say } from './world.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function nearestChoppable(s, x, y) {
  let best = null;
  let bestD = Infinity;
  const consider = (obj, kind) => {
    const d = dist(x, y, obj.x, obj.y);
    if (d < bestD) {
      bestD = d;
      best = { obj, kind };
    }
  };
  for (const t of s.trees) if (t.alive) consider(t, 'tree');
  for (const r of s.rocks) if (r.alive) consider(r, 'rock');
  for (const b of s.bushes) if (b.berries > 0) consider(b, 'bush');
  for (const w of s.wolves) consider(w, 'wolf');
  return best && bestD <= AXE_RANGE ? best : null;
}

function swingAt(world, target) {
  const s = world.state;
  const p = s.player;
  if (target.kind === 'tree') {
    target.obj.hits += 1;
    if (target.obj.hits >= TREE_HITS) {
      target.obj.alive = false;
      p.wood += WOOD_PER_TREE;
      s.stats.wood += WOOD_PER_TREE;
      say(s, `Chopped a pine — +${WOOD_PER_TREE} wood`, 2);
    }
  } else if (target.kind === 'rock') {
    target.obj.hits += 1;
    if (target.obj.hits >= ROCK_HITS) {
      target.obj.alive = false;
      p.stone += STONE_PER_ROCK;
      s.stats.stone += STONE_PER_ROCK;
      say(s, `Broke a boulder — +${STONE_PER_ROCK} stone`, 2);
    }
  } else if (target.kind === 'bush') {
    p.berries += BERRIES_PER_BUSH;
    s.stats.berries += BERRIES_PER_BUSH;
    target.obj.berries = 0;
    say(s, `Picked berries — +${BERRIES_PER_BUSH}`, 2);
  } else if (target.kind === 'wolf') {
    target.obj.health -= 1;
    target.obj.flash = 0.25;
    const dx = target.obj.x - p.x;
    const dy = target.obj.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    target.obj.x += (dx / d) * 26;
    target.obj.y += (dy / d) * 26;
    if (target.obj.health <= 0) {
      target.obj.dead = true;
      p.meat += 1;
      s.stats.wolves += 1;
      say(s, 'Wolf down — +1 meat', 2);
    }
  }
}

function tryBuild(world, input) {
  const s = world.state;
  const p = s.player;
  const kind = input.build;
  if (kind !== 'campfire' && kind !== 'barricade') return;
  const costWood = kind === 'campfire' ? CAMPFIRE_WOOD : BARRICADE_WOOD;
  const costStone = kind === 'campfire' ? CAMPFIRE_STONE : 0;
  if (p.wood < costWood || p.stone < costStone) {
    say(s, kind === 'campfire' ? 'Need 5 wood and 2 stone for a fire' : 'Need 4 wood for a barricade', 2);
    return;
  }
  // The click lands where the player can reach: clamp it to a ring around them.
  const dx = (input.placeX ?? p.x) - p.x;
  const dy = (input.placeY ?? p.y) - p.y;
  const d = Math.hypot(dx, dy) || 1;
  const reach = Math.min(d, BUILD_REACH);
  const x = clamp(p.x + (dx / d) * reach, 60, WORLD_WIDTH - 60);
  const y = clamp(p.y + (dy / d) * reach, 60, WORLD_HEIGHT - 60);
  for (const st of s.structures) {
    if (dist(x, y, st.x, st.y) < 70) {
      say(s, 'Too close to another structure', 2);
      return;
    }
  }
  p.wood -= costWood;
  p.stone -= costStone;
  s.structures.push({ kind, x, y, built: s.day });
  if (kind === 'campfire') {
    s.stats.fires += 1;
    say(s, 'Campfire lit — warmth and light through the night', 3);
  } else {
    s.stats.walls += 1;
    say(s, 'Barricade raised — wolves must go around', 3);
  }
}

export function updatePlayer(world, input, dt) {
  const s = world.state;
  const p = s.player;
  if (p.swingTimer > 0) p.swingTimer -= dt;
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 3);
  if (p.hurtTimer > 0) p.hurtTimer -= dt;

  // Face the aim: the mouse in the browser, the autopilot's target in Node.
  const ax = input.ax ?? 0;
  const ay = input.ay ?? -1;
  if (Math.hypot(ax, ay) > 0.01) {
    const d = Math.hypot(ax, ay);
    p.faceX = ax / d;
    p.faceY = ay / d;
  }

  // Walk, clamped to the valley.
  const mx = input.mx ?? 0;
  const my = input.my ?? 0;
  const m = Math.hypot(mx, my);
  if (m > 0.01) {
    p.x = clamp(p.x + (mx / m) * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_WIDTH - PLAYER_RADIUS);
    p.y = clamp(p.y + (my / m) * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_HEIGHT - PLAYER_RADIUS);
  }

  // Swing the axe at whatever is closest inside its reach.
  if (input.attack && p.swingTimer <= 0) {
    p.swingTimer = AXE_COOLDOWN;
    p.swing = 1;
    const target = nearestChoppable(s, p.x, p.y);
    if (target) swingAt(world, target);
  }

  // Eat from the pack.
  if (input.eat === 'berry' && p.berries > 0) {
    p.berries -= 1;
    p.hunger = Math.min(100, p.hunger + BERRY_FOOD);
    p.health = Math.min(100, p.health + BERRY_HEAL);
    say(s, 'Ate berries', 1.5);
  } else if (input.eat === 'meat' && p.meat > 0) {
    p.meat -= 1;
    p.hunger = Math.min(100, p.hunger + MEAT_FOOD);
    p.health = Math.min(100, p.health + MEAT_HEAL);
    say(s, 'Ate cooked meat', 1.5);
  }

  if (input.build) tryBuild(world, input);
}
