// The valley's wolves: they come out at night, circle a campfire's light, and hunt the
// survivor. One update moves each wolf, and a bite is the only event it reports.

import { BUILD, PLAYER, WOLF, WORLD } from './config.js';
import { EVENT_HIT } from './world.js';

/** The night's pack arrives at the world's edges, downwind of the survivor. */
export function spawnPack(world, day) {
  const state = world.state;
  const count = Math.min(WOLF.basePack + day - 1, WOLF.maxPack);
  for (let i = 0; i < count; i += 1) {
    const side = world.rng.int(0, 3);
    let x;
    let y;
    if (side === 0) {
      x = world.rng.range(60, WORLD.width - 60);
      y = 60;
    } else if (side === 1) {
      x = world.rng.range(60, WORLD.width - 60);
      y = WORLD.height - 60;
    } else if (side === 2) {
      x = 60;
      y = world.rng.range(60, WORLD.height - 60);
    } else {
      x = WORLD.width - 60;
      y = world.rng.range(60, WORLD.height - 60);
    }
    state.wolves.push({
      x,
      y,
      hp: PLAYER.wolfHits,
      mode: 'stalk',
      biteCd: 0,
      wanderX: x,
      wanderY: y,
      wanderT: 0,
      flash: 0,
      dead: false,
      stepPhase: world.rng.range(0, Math.PI * 2),
    });
  }
}

function blockedByBarricade(state, x, y) {
  for (const s of state.structures) {
    if (s.kind !== 'barricade') continue;
    if (Math.hypot(x - s.x, y - s.y) < 26 + WOLF.radius) return true;
  }
  return false;
}

export function updateWolves(world, dt) {
  const state = world.state;
  const p = state.player;
  let events = 0;
  const night = world.isNight();

  for (const wolf of state.wolves) {
    if (wolf.dead) continue;
    if (wolf.flash > 0) wolf.flash -= dt;
    if (wolf.biteCd > 0) wolf.biteCd -= dt;

    // Dawn sends the pack back to the trees.
    if (!night) {
      const dx = wolf.x - WORLD.width / 2;
      const dy = wolf.y - WORLD.height / 2;
      const d = Math.hypot(dx, dy) || 1;
      wolf.x += (dx / d) * WOLF.speed * 1.2 * dt;
      wolf.y += (dy / d) * WOLF.speed * 1.2 * dt;
      if (wolf.x < 40 || wolf.x > WORLD.width - 40 || wolf.y < 40 || wolf.y > WORLD.height - 40) wolf.dead = true;
      continue;
    }

    const dx = p.x - wolf.x;
    const dy = p.y - wolf.y;
    const dist = Math.hypot(dx, dy);
    const fireNear = world.nearFire(wolf.x, wolf.y, BUILD.campfire.glow);

    // Hunger beats the fear of fire: a wolf close to its prey charges, fire or not.
    if (dist < WOLF.chaseRange && (!fireNear || dist < 170)) {
      // Chase, and bite when close enough.
      wolf.mode = 'chase';
      const nx = wolf.x + (dx / dist) * WOLF.speed * dt;
      const ny = wolf.y + (dy / dist) * WOLF.speed * dt;
      if (!blockedByBarricade(state, nx, ny)) {
        wolf.x = nx;
        wolf.y = ny;
      }
      if (dist < WOLF.biteRange && wolf.biteCd <= 0) {
        wolf.biteCd = WOLF.biteCooldown;
        p.health -= WOLF.biteDamage;
        p.hurtFlash = 0.35;
        world.float(p.x, p.y - 28, `-${WOLF.biteDamage}`);
        world.say('A wolf bites! Drive it off with the axe.');
        if (p.health <= 0 && state.cause === '') state.cause = 'Torn down by wolves in the dark.';
        events |= EVENT_HIT;
      }
    } else {
      // Stalk: the dark carries a scent. Drift toward the firelight — or, with no fire
      // to circle, toward the survivor — until hunger takes over.
      wolf.mode = 'stalk';
      let target = null;
      let targetD = Infinity;
      for (const s of state.structures) {
        if (s.kind !== 'campfire') continue;
        const d = Math.hypot(s.x - wolf.x, s.y - wolf.y);
        if (d < targetD) {
          targetD = d;
          target = s;
        }
      }
      const tx = target ? target.x : p.x;
      const ty = target ? target.y : p.y;
      const tdx = tx - wolf.x;
      const tdy = ty - wolf.y;
      const td = Math.hypot(tdx, tdy) || 1;
      if (target && td <= WOLF.fireKeepOut + 24) {
        // Circle the firelight, waiting for the survivor to step out of it.
        const fdx = wolf.x - tx;
        const fdy = wolf.y - ty;
        const fd = Math.hypot(fdx, fdy) || 1;
        const want = WOLF.fireKeepOut + 24;
        const radial = (want - fd) * 0.6;
        const tangent = 46;
        wolf.x += ((-fdy / fd) * tangent + (fdx / fd) * radial) * dt;
        wolf.y += ((fdx / fd) * tangent + (fdy / fd) * radial) * dt;
      } else {
        const speed = WOLF.speed * 0.6;
        const nx = wolf.x + (tdx / td) * speed * dt;
        const ny = wolf.y + (tdy / td) * speed * dt;
        if (!blockedByBarricade(state, nx, ny)) {
          wolf.x = nx;
          wolf.y = ny;
        }
      }
    }
    wolf.x = Math.max(WOLF.radius, Math.min(WORLD.width - WOLF.radius, wolf.x));
    wolf.y = Math.max(WOLF.radius, Math.min(WORLD.height - WOLF.radius, wolf.y));
    wolf.stepPhase += dt * 9;
  }

  state.wolves = state.wolves.filter((w) => !w.dead);
  return events;
}
