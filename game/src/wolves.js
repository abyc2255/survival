// The wolves of Embervale: they come with the dark, circle the firelight,
// and brave it only when the prey is close. They are the reason the fire
// matters — and the reason the axe does too.
import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  WOLF_SPEED,
  WOLF_HEALTH,
  WOLF_BITE_DAMAGE,
  WOLF_BITE_RANGE,
  WOLF_BITE_COOLDOWN,
  FIRE_KEEP_AWAY,
} from './config.js';
import { dist, nearestFire } from './world.js';

export function spawnNightWolves(world, count) {
  const s = world.state;
  const p = s.player;
  for (let i = 0; i < count; i += 1) {
    // Pick an edge point far from the player, so the threat arrives on screen.
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      const edge = world.random.int(4);
      if (edge === 0) {
        x = world.random.range(60, WORLD_WIDTH - 60);
        y = 70;
      } else if (edge === 1) {
        x = world.random.range(60, WORLD_WIDTH - 60);
        y = WORLD_HEIGHT - 70;
      } else if (edge === 2) {
        x = 70;
        y = world.random.range(60, WORLD_HEIGHT - 60);
      } else {
        x = WORLD_WIDTH - 70;
        y = world.random.range(60, WORLD_HEIGHT - 60);
      }
      tries += 1;
    } while (dist(x, y, p.x, p.y) < 520 && tries < 12);
    s.wolves.push({
      x,
      y,
      health: WOLF_HEALTH,
      biteTimer: world.random.range(0, 0.6),
      flash: 0,
      dead: false,
      phase: world.random.range(0, Math.PI * 2),
    });
  }
}

export function updateWolves(world, dt) {
  const s = world.state;
  const p = s.player;
  for (const w of s.wolves) {
    if (w.dead) continue;
    if (w.flash > 0) w.flash -= dt;
    if (w.biteTimer > 0) w.biteTimer -= dt;
    const dPlayer = dist(w.x, w.y, p.x, p.y);
    const fire = nearestFire(s, w.x, w.y);
    let tx = p.x;
    let ty = p.y;
    let speed = WOLF_SPEED;
    // A wolf keeps its distance from a campfire — unless the prey is huddled
    // right beside it, and then hunger wins over fear.
    if (fire && fire.d < FIRE_KEEP_AWAY && dPlayer > 110) {
      const away = Math.atan2(w.y - fire.fire.y, w.x - fire.fire.x);
      tx = w.x + Math.cos(away) * 120;
      ty = w.y + Math.sin(away) * 120;
      speed = WOLF_SPEED * 0.55;
    }
    // Barricades are solid: slide along them instead of through them.
    for (const st of s.structures) {
      if (st.kind !== 'barricade') continue;
      const d = dist(w.x, w.y, st.x, st.y);
      if (d < 52 && d > 0.01) {
        const push = (52 - d) / d;
        w.x += (w.x - st.x) * push;
        w.y += (w.y - st.y) * push;
      }
    }
    const dx = tx - w.x;
    const dy = ty - w.y;
    const d = Math.hypot(dx, dy);
    if (d > 1) {
      w.x += (dx / d) * speed * dt;
      w.y += (dy / d) * speed * dt;
    }
    w.x = Math.max(30, Math.min(WORLD_WIDTH - 30, w.x));
    w.y = Math.max(30, Math.min(WORLD_HEIGHT - 30, w.y));
    // In reach and off cooldown, the wolf bites.
    if (dPlayer <= WOLF_BITE_RANGE && w.biteTimer <= 0) {
      w.biteTimer = WOLF_BITE_COOLDOWN;
      p.health -= WOLF_BITE_DAMAGE;
      p.hurtTimer = 0.4;
      s.lastHarm = 'slain';
    }
  }
  s.wolves = s.wolves.filter((w) => !w.dead);
}
