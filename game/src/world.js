// Embervale's world: the valley, its trees and stones, the day-night clock, and the
// survivor's needs. One step advances everything by a fixed slice of time; the renderer
// only paints what this file holds, so the same seed and inputs always reach the same state.

import { BUILD, DAY, GATHER, PLAYER, STEP, WOLF, WORLD, WORLD_GEN } from './config.js';
import { updatePlayer } from './player.js';
import { spawnPack, updateWolves } from './wolves.js';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;
export const EVENT_HIT = 4;
export const EVENT_GATHER = 8;
export const EVENT_BUILD = 16;
export const EVENT_EAT = 32;

/** How much light the world has at this point in the day: 1 at noon, ~0.15 at deep night. */
export function daylight(timeOfDay) {
  if (timeOfDay < DAY.duskStart) return 1;
  if (timeOfDay < DAY.nightStart) {
    const f = (timeOfDay - DAY.duskStart) / (DAY.nightStart - DAY.duskStart);
    return 1 - 0.78 * f;
  }
  if (timeOfDay < DAY.dawnStart) {
    const f = (timeOfDay - DAY.nightStart) / (DAY.dawnStart - DAY.nightStart);
    return 0.22 - 0.08 * Math.sin(f * Math.PI);
  }
  const f = (timeOfDay - DAY.dawnStart) / (1 - DAY.dawnStart);
  return 0.22 + 0.78 * f;
}

function scatter(rng, count, minGap, placed) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard += 1;
    const x = rng.range(60, WORLD.width - 60);
    const y = rng.range(60, WORLD.height - 60);
    const cx = WORLD.width / 2;
    const cy = WORLD.height / 2;
    if (Math.hypot(x - cx, y - cy) < WORLD_GEN.spawnClear) continue;
    let clear = true;
    for (const other of placed) {
      if (Math.hypot(x - other.x, y - other.y) < minGap) {
        clear = false;
        break;
      }
    }
    if (clear) points.push({ x, y });
  }
  return points;
}

export function createWorld(rng) {
  const world = {
    rng,
    state: null,
  };

  function freshState() {
    const placed = [];
    const trees = scatter(rng, WORLD_GEN.trees, 64, placed).map((p) => {
      placed.push(p);
      return { x: p.x, y: p.y, hits: 0, alive: true, size: rng.range(0.85, 1.2) };
    });
    const rocks = scatter(rng, WORLD_GEN.rocks, 70, placed).map((p) => {
      placed.push(p);
      return { x: p.x, y: p.y, hits: 0, alive: true, size: rng.range(0.8, 1.25) };
    });
    const bushes = scatter(rng, WORLD_GEN.bushes, 60, placed).map((p) => {
      placed.push(p);
      return { x: p.x, y: p.y, berries: GATHER.berriesPerBush, regrow: 0 };
    });
    const tufts = [];
    for (let i = 0; i < WORLD_GEN.grassTufts; i += 1) {
      tufts.push({ x: rng.range(20, WORLD.width - 20), y: rng.range(20, WORLD.height - 20), s: rng.range(0.7, 1.3) });
    }
    const patches = [];
    for (let i = 0; i < WORLD_GEN.groundPatches; i += 1) {
      patches.push({ x: rng.range(40, WORLD.width - 40), y: rng.range(40, WORLD.height - 40), r: rng.range(26, 90), dark: rng.chance(0.5) });
    }
    return {
      day: 1,
      timeOfDay: 0.06,
      elapsed: 0,
      player: {
        x: WORLD.width / 2,
        y: WORLD.height / 2,
        faceX: 0,
        faceY: 1,
        health: PLAYER.maxHealth,
        hunger: PLAYER.maxHunger,
        warmth: PLAYER.maxWarmth,
        swing: 0,
        swingAnim: 0,
        hurtFlash: 0,
        wood: 0,
        stone: 0,
        berries: 0,
        meat: 0,
        moving: false,
      },
      trees,
      rocks,
      bushes,
      tufts,
      patches,
      structures: [],
      wolves: [],
      floats: [],
      messages: [],
      stats: { wood: 0, stone: 0, berries: 0, wolves: 0, fires: 0, walls: 0 },
      over: false,
      won: false,
      cause: '',
      nightSpawned: false,
    };
  }

  world.state = freshState();

  world.reset = () => {
    world.state = freshState();
  };

  /** A short toast under the HUD, kept to the last three. */
  world.say = (text) => {
    const messages = world.state.messages;
    messages.push({ text, life: 5 });
    if (messages.length > 3) messages.shift();
  };

  /** A floating "+3 wood" label over the world. */
  world.float = (x, y, text) => {
    world.state.floats.push({ x, y, text, life: 1.1 });
  };

  world.isNight = () => {
    const t = world.state.timeOfDay;
    return t >= DAY.nightStart && t < DAY.dawnStart;
  };

  world.nearFire = (x, y, range) => {
    for (const s of world.state.structures) {
      if (s.kind !== 'campfire') continue;
      if (Math.hypot(x - s.x, y - s.y) < (range ?? BUILD.campfire.warm)) return s;
    }
    return null;
  };

  world.step = (dt, input) => {
    const s = world.state;
    if (s.over) return 0;
    let events = 0;
    const prevTime = s.timeOfDay;

    // The clock: a day rolls over at dawn, and each nightfall brings a wolf pack.
    s.elapsed += dt;
    s.timeOfDay += dt / DAY.seconds;
    if (s.timeOfDay >= 1) {
      s.timeOfDay -= 1;
      s.day += 1;
      s.nightSpawned = false;
      world.say(`Day ${s.day} — the valley wakes.`);
      if (s.day >= DAY.winDay) {
        s.over = true;
        s.won = true;
        return EVENT_WIN;
      }
    }
    if (!s.nightSpawned && prevTime < DAY.nightStart && s.timeOfDay >= DAY.nightStart) {
      s.nightSpawned = true;
      spawnPack(world, s.day);
      world.say(`Night ${s.day} — something howls in the dark.`);
    }

    events |= updatePlayer(world, dt, input);
    events |= updateWolves(world, dt);

    // Needs: hunger always falls; an empty belly eats health, and the night cold does too.
    const p = s.player;
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    if (p.hunger <= 0) p.health -= PLAYER.starveDamage * dt;
    const night = world.isNight();
    const fire = world.nearFire(p.x, p.y);
    if (night && !fire) p.warmth = Math.max(0, p.warmth - PLAYER.chillDrain * dt);
    else p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + 6 * dt);
    if (p.warmth <= 0) p.health -= PLAYER.freezeDamage * dt;
    if (p.hunger > 60 && p.health > 0) p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.regen * dt);
    if (p.hurtFlash > 0) p.hurtFlash -= dt;
    if (p.swingAnim > 0) p.swingAnim -= dt;

    // Bushes grow their berries back.
    for (const bush of s.bushes) {
      if (bush.berries < GATHER.berriesPerBush) {
        bush.regrow -= dt;
        if (bush.regrow <= 0) bush.berries = GATHER.berriesPerBush;
      }
    }

    // Floating labels and toasts fade out.
    for (const f of s.floats) f.life -= dt;
    s.floats = s.floats.filter((f) => f.life > 0);
    for (const m of s.messages) m.life -= dt;
    s.messages = s.messages.filter((m) => m.life > 0);

    if (p.health <= 0) {
      p.health = 0;
      s.over = true;
      if (s.cause === '') s.cause = p.hunger <= 0 ? 'Starved in the valley.' : 'The cold and the dark took them.';
      return events | EVENT_OVER;
    }
    return events;
  };

  return world;
}
