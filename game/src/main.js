// Embervale in the browser: title screen, play loop, win and lose screens,
// and the staged screenshot scenes the maker shoots with ?shot=. The world
// itself lives in world.js; this file only wires it to a canvas, a keyboard,
// a mouse and a speaker.
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { stageShot } from './shots.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { computeCamera, renderGame } from './render.js';
import { createSound } from './sound.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shotName = params.get('shot');
const sound = createSound();

const view = { w: 1280, h: 720 };
function resize() {
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = view.w;
  canvas.height = view.h;
}
window.addEventListener('resize', resize);
resize();

let world = createWorld(createRandom(seed));
let screen = 'title';
let paused = false;
let last = performance.now();

const input = createInput(canvas, (sx, sy) => {
  const cam = computeCamera(world, view);
  return { x: sx + cam.x, y: sy + cam.y };
});

function statusText() {
  const s = world.state;
  const p = s.player;
  if (screen === 'title') return 'Embervale — press Enter to begin. Gather by day, build a fire, survive three nights.';
  if (screen === 'win') return `Dawn of Day 4 — you survived. Wolves slain ${s.stats.wolves}, fires built ${s.stats.fires}.`;
  if (screen === 'lose') {
    return s.cause === 'froze'
      ? 'The cold took you in the dark. Press Enter to try again.'
      : s.cause === 'starved'
        ? 'Hunger took you before the wolves could. Press Enter to try again.'
        : 'The wolves took you in the dark. Press Enter to try again.';
  }
  if (paused) return 'Paused — press Esc or P to carry on.';
  if (s.timeOfDay >= 0.72) {
    return s.wolves.length > 0
      ? `Night ${s.day} — ${s.wolves.length} ${s.wolves.length === 1 ? 'wolf' : 'wolves'} in the dark. Stay by the fire and swing.`
      : `Night ${s.day} — hold the fire until dawn.`;
  }
  if (!s.structures.some((x) => x.kind === 'campfire')) {
    return `Day ${s.day} — gather wood and stone, then press 1 and click to build a campfire before dark.`;
  }
  return `Day ${s.day} — fire is lit. Gather, eat with Q and E, and be ready for the night.`;
}

function playEventSounds() {
  for (const e of world.state.events) {
    if (e.type === 'chop') sound.chop();
    else if (e.type === 'fell') sound.fell();
    else if (e.type === 'pick') sound.pick();
    else if (e.type === 'hit') sound.hit();
    else if (e.type === 'kill') sound.kill();
    else if (e.type === 'build') sound.build();
    else if (e.type === 'eat') sound.eat();
    else if (e.type === 'hurt') sound.hurt();
    else if (e.type === 'howl') sound.howl();
    else if (e.type === 'dawn') sound.dawn();
    else if (e.type === 'win') sound.win();
    else if (e.type === 'lose') sound.lose();
  }
}

function ghostPreview() {
  const kind = input.pickedBuild();
  if (!kind || screen !== 'play') return null;
  const m = input.mouse();
  const cam = computeCamera(world, view);
  const p = world.state.player;
  const ok = kind === 'campfire'
    ? p.wood >= 5 && p.stone >= 2
    : p.wood >= 4;
  return { kind, x: m.x + cam.x, y: m.y + cam.y, ok };
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const actions = input.takeActions();
  if (actions & ACTION_CONFIRM) {
    sound.unlock();
    if (screen === 'title' || screen === 'win' || screen === 'lose') {
      world = createWorld(createRandom(seed));
      screen = 'play';
      paused = false;
    }
  }
  if (actions & ACTION_PAUSE) paused = !paused;
  if (screen === 'play' && !paused) {
    world.step(input.direction(world.state.player), dt);
    playEventSounds();
    if (world.state.over) screen = world.state.won ? 'win' : 'lose';
    input.clearQueued();
  }
  statusEl.textContent = statusText();
  renderGame(ctx, world, screen, view, now, ghostPreview());
  requestAnimationFrame(frame);
}

if (shotName) {
  // A staged scene for the screenshots: build the world, pose it, paint it
  // twice and flag ready. No input, no loop, no sound.
  const scene = stageShot(shotName, world);
  screen = scene.screen;
  statusEl.textContent = statusText();
  renderGame(ctx, world, screen, view, performance.now(), null);
  requestAnimationFrame(() => {
    renderGame(ctx, world, screen, view, performance.now(), null);
    window.__shotReady = true;
  });
} else {
  requestAnimationFrame(frame);
}
