// Embervale in the browser: open the page, stage a screenshot scene when the
// URL asks for one, or play the game with keyboard and mouse. The loop runs on
// requestAnimationFrame with a clamped step, so a slow frame never jumps the
// simulation forward.
import { createRandom } from './random.js';
import { createWorld, updateWorld } from './world.js';
import { stageShot } from './shots.js';
import { renderWorld, statusLine } from './render.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
const VIEW_W = canvas.width;
const VIEW_H = canvas.height;
const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : (Date.now() % 100000);
const shot = params.get('shot');
const sound = createSound();

const world = createWorld(createRandom(seed));
const input = createInput(canvas, (sx, sy) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const camX = Math.max(0, Math.min(2200 - VIEW_W, world.state.player.x - VIEW_W / 2));
  const camY = Math.max(0, Math.min(1500 - VIEW_H, world.state.player.y - VIEW_H / 2));
  return { x: sx * scaleX + camX, y: sy * scaleY + camY };
});

function paint(paused) {
  const mouse = input.mouse();
  const rect = canvas.getBoundingClientRect();
  const camX = Math.max(0, Math.min(2200 - VIEW_W, world.state.player.x - VIEW_W / 2));
  const camY = Math.max(0, Math.min(1500 - VIEW_H, world.state.player.y - VIEW_H / 2));
  const mouseWorld = {
    x: (mouse.x / rect.width) * canvas.width + camX,
    y: (mouse.y / rect.height) * canvas.height + camY,
  };
  renderWorld(ctx, world, VIEW_W, VIEW_H, {
    picked: input.pickedBuild(),
    mouseWorld,
    paused,
  });
  statusEl.textContent = statusLine(world);
}

if (shot) {
  // Screenshot mode: stage the scene, paint it, and flag readiness for the
  // capture tool once two frames have landed.
  stageShot(shot, world);
  let frames = 0;
  const step = () => {
    paint(false);
    frames += 1;
    if (frames >= 2) {
      window.__shotReady = true;
      return;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
} else {
  let paused = false;
  let last = performance.now();
  let wasOver = false;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (input.takePause() && world.state.screen === 'playing') paused = !paused;
    if (input.takeConfirm()) {
      if (world.state.screen === 'title' || world.state.screen === 'won' || world.state.screen === 'lost') {
        const fresh = createWorld(createRandom((Date.now() % 100000) + 1));
        world.state = fresh.state;
        world.random = fresh.random;
        world.state.screen = 'playing';
        paused = false;
        wasOver = false;
      }
    }
    if (!paused && world.state.screen === 'playing' && !world.state.over) {
      const before = world.state.stats.wolves;
      const hpBefore = world.state.player.health;
      updateWorld(world, input.frameInput(world.state.player), dt);
      const after = world.state.stats.wolves;
      if (after > before) sound.wolfDown();
      else if (world.state.player.health < hpBefore) sound.hurt();
      if (world.state.screen === 'won' && !wasOver) sound.win();
      if (world.state.screen === 'lost' && !wasOver) sound.lose();
      wasOver = world.state.over;
    } else {
      input.frameInput(world.state.player);
    }
    paint(paused);
    requestAnimationFrame(frame);
  };
  paint(false);
  requestAnimationFrame(frame);
}
