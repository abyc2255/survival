// The wolves: what comes out of the dark. They spawn at dusk, run the player
// down, and slow inside a campfire's light — which is why the fire matters.
// Pure state work, no DOM, so the headless autopilot fights the same wolves.
import {
  CAMPFIRE_RADIUS,
  CAMPFIRE_WOLF_SLOW,
  WOLF_ATTACK_COOLDOWN,
  WOLF_DAMAGE,
  WOLF_HP,
  WOLF_RADIUS,
  WOLF_SPEED,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

// One more wolf each night: night 1 brings two, night 2 three, night 3 four.
// They come in from the treeline, never on top of the player.
export function spawnNightWolves(state, random) {
  const count = state.day + 1;
  for (let i = 0; i < count; i += 1) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 20; tries += 1) {
      const edge = random.int(0, 3);
      if (edge === 0) { x = random.range(40, WORLD_WIDTH - 40); y = 40; }
      else if (edge === 1) { x = random.range(40, WORLD_WIDTH - 40); y = WORLD_HEIGHT - 40; }
      else if (edge === 2) { x = 40; y = random.range(40, WORLD_HEIGHT - 40); }
      else { x = WORLD_WIDTH - 40; y = random.range(40, WORLD_HEIGHT - 40); }
      if (Math.hypot(x - state.player.x, y - state.player.y) > 320) break;
    }
    state.wolves.push({ x, y, hp: WOLF_HP, cooldown: 0, angle: 0 });
  }
  state.events.push({ type: 'howl' });
}

function nearFire(state, x, y) {
  for (const s of state.structures) {
    if (s.kind === 'campfire' && Math.hypot(s.x - x, s.y - y) < CAMPFIRE_RADIUS) return true;
  }
  return false;
}

function pushOutOfWolf(w, x, y, radius) {
  const dx = w.x - x;
  const dy = w.y - y;
  const d = Math.hypot(dx, dy);
  const min = radius + WOLF_RADIUS;
  if (d > 0.001 && d < min) {
    w.x = x + (dx / d) * min;
    w.y = y + (dy / d) * min;
  } else if (d <= 0.001) {
    w.x = x + min;
  }
}

export function updateWolves(state, dt) {
  const p = state.player;
  state.wolves = state.wolves.filter((w) => !w.dead);
  for (const w of state.wolves) {
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    w.angle = Math.atan2(dy, dx);
    let speed = WOLF_SPEED;
    if (nearFire(state, w.x, w.y)) speed *= CAMPFIRE_WOLF_SLOW;
    w.x = clamp(w.x + (dx / d) * speed * dt, WOLF_RADIUS, WORLD_WIDTH - WOLF_RADIUS);
    w.y = clamp(w.y + (dy / d) * speed * dt, WOLF_RADIUS, WORLD_HEIGHT - WOLF_RADIUS);
    for (const s of state.structures) {
      if (s.kind === 'barricade') pushOutOfWolf(w, s.x, s.y, 20);
    }
    for (const t of state.trees) if (t.alive) pushOutOfWolf(w, t.x, t.y, 16);
    w.cooldown = Math.max(0, w.cooldown - dt);
    if (d < 26 && w.cooldown <= 0) {
      w.cooldown = WOLF_ATTACK_COOLDOWN;
      p.health -= WOLF_DAMAGE;
      p.x = clamp(p.x + (dx / d) * 8, 14, WORLD_WIDTH - 14);
      p.y = clamp(p.y + (dy / d) * 8, 14, WORLD_HEIGHT - 14);
      state.events.push({ type: 'hurt' });
    }
  }
  // Keep the pack from stacking on one spot.
  for (let i = 0; i < state.wolves.length; i += 1) {
    for (let j = i + 1; j < state.wolves.length; j += 1) {
      const a = state.wolves[i];
      const b = state.wolves[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < WOLF_RADIUS * 2) {
        const push = (WOLF_RADIUS * 2 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
