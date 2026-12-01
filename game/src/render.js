// Embervale on canvas: a top-down valley, a fire that matters after dark, and
// a HUD in the same colours as the world. Every pixel here is drawn from the
// simulation state, so a screenshot can only ever show the real game.
import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  FIRE_RADIUS,
  PLAYER_RADIUS,
} from './config.js';
import { lightLevel, isNight } from './world.js';

function phaseName(state) {
  const t = state.timeOfDay;
  if (t < 0.25) return 'Morning';
  if (t < 0.55) return 'Afternoon';
  if (t < 0.65) return 'Dusk';
  if (t < 0.92) return 'Night';
  return 'Near dawn';
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${label} ${value}`, x + 6, y + h / 2 + 0.5);
}

function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 0.9 + t.x * 0.01) * 2 * t.lean * 10;
  if (!t.alive) {
    ctx.fillStyle = '#6b4a2c';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 12 * t.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6238';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 7 * t.size, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = '#5d3d22';
  ctx.fillRect(t.x - 4 * t.size, t.y - 2, 8 * t.size, 16 * t.size);
  const greens = ['#2e6b34', '#357a3a', '#2a5f30'];
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.arc(t.x + sway * (i + 1) * 0.3, t.y - 14 * t.size - i * 16 * t.size, (30 - i * 7) * t.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, r) {
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const rad = 20 * r.size * r.corners[i];
    const px = r.x + Math.cos(a) * rad;
    const py = r.y + Math.sin(a) * rad * 0.8;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(r.x - 5 * r.size, r.y - 6 * r.size, 6 * r.size, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, b) {
  ctx.fillStyle = '#2c5a2e';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 20 * b.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3c7a3a';
  ctx.beginPath();
  ctx.arc(b.x - 6 * b.size, b.y - 5 * b.size, 11 * b.size, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#d23c3c';
    for (let i = 0; i < b.berries * 2; i += 1) {
      const a = (i / (b.berries * 2)) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 10 * b.size, b.y + Math.sin(a) * 8 * b.size, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCampfire(ctx, s, time) {
  const flick = Math.sin(time * 9 + s.x * 0.13) * 0.5 + Math.sin(time * 13.7 + s.y * 0.07) * 0.5;
  ctx.fillStyle = '#7d7d84';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 16, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 6);
  ctx.lineTo(s.x + 12, s.y - 4);
  ctx.moveTo(s.x - 12, s.y - 4);
  ctx.lineTo(s.x + 12, s.y + 6);
  ctx.stroke();
  const h = 20 + flick * 4;
  ctx.fillStyle = '#ff9a2e';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 8 - h);
  ctx.quadraticCurveTo(s.x + 11, s.y - 4, s.x + 5, s.y + 6);
  ctx.quadraticCurveTo(s.x, s.y + 10, s.x - 5, s.y + 6);
  ctx.quadraticCurveTo(s.x - 11, s.y - 4, s.x, s.y - 8 - h);
  ctx.fill();
  ctx.fillStyle = '#ffe08a';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 4 - h * 0.55);
  ctx.quadraticCurveTo(s.x + 6, s.y, s.x, s.y + 5);
  ctx.quadraticCurveTo(s.x - 6, s.y, s.x, s.y - 4 - h * 0.55);
  ctx.fill();
}

function drawBarricade(ctx, s) {
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x - 22, s.y + 12);
  ctx.lineTo(s.x + 22, s.y - 12);
  ctx.moveTo(s.x - 22, s.y - 12);
  ctx.lineTo(s.x + 22, s.y + 12);
  ctx.moveTo(s.x, s.y + 16);
  ctx.lineTo(s.x, s.y - 16);
  ctx.stroke();
  ctx.strokeStyle = '#9c6b3f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s.x - 22, s.y + 12);
  ctx.lineTo(s.x + 22, s.y - 12);
  ctx.moveTo(s.x - 22, s.y - 12);
  ctx.lineTo(s.x + 22, s.y + 12);
  ctx.stroke();
}

function drawWolf(ctx, w, time, night) {
  const bob = Math.sin(time * 7 + w.phase) * 2;
  ctx.fillStyle = w.flash > 0 ? '#e8e8e8' : '#5d6068';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + bob, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  const hx = w.x + 24;
  ctx.beginPath();
  ctx.moveTo(hx - 6, w.y - 8 + bob);
  ctx.lineTo(hx + 2, w.y - 18 + bob);
  ctx.lineTo(hx + 8, w.y - 8 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx + 10, w.y - 2 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3c3e44';
  ctx.beginPath();
  ctx.moveTo(hx + 4, w.y - 12 + bob);
  ctx.lineTo(hx + 8, w.y - 20 + bob);
  ctx.lineTo(hx + 12, w.y - 12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = w.flash > 0 ? '#e8e8e8' : '#5d6068';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w.x - 22, w.y - 2 + bob);
  ctx.quadraticCurveTo(w.x - 34, w.y - 10 + bob, w.x - 30, w.y - 18 + bob);
  ctx.stroke();
  ctx.fillStyle = night ? '#ff5a3c' : '#1c1c1c';
  ctx.beginPath();
  ctx.arc(hx + 12, w.y - 4 + bob, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, p, time) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const swing = p.swing > 0 ? Math.sin(p.swing * Math.PI) * 1.1 : 0;
  const armA = Math.atan2(p.faceY, p.faceX) + swing;
  ctx.strokeStyle = '#8a6238';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(armA) * 8, p.y + Math.sin(armA) * 8);
  ctx.lineTo(p.x + Math.cos(armA) * 30, p.y + Math.sin(armA) * 30);
  ctx.stroke();
  ctx.fillStyle = '#b9b9c0';
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(armA) * 30, p.y + Math.sin(armA) * 30);
  ctx.lineTo(p.x + Math.cos(armA - 0.5) * 22, p.y + Math.sin(armA - 0.5) * 22);
  ctx.lineTo(p.x + Math.cos(armA + 0.5) * 22, p.y + Math.sin(armA + 0.5) * 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.hurtTimer > 0 ? '#c25a4a' : '#2e7f7a';
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#256b67';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 4, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2d7b6';
  ctx.beginPath();
  ctx.arc(p.x + p.faceX * 4, p.y - 4 + p.faceY * 4, 6.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, world, viewW) {
  const s = world.state;
  const p = s.player;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(12, 18, 12, 0.6)';
  ctx.fillRect(14, 12, 268, 118);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('EMBERVALE', 26, 36);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#cfe3b8';
  ctx.fillText(`Day ${s.day} — ${phaseName(s)}`, 26, 56);
  bar(ctx, 26, 64, 180, 13, p.health / 100, '#c94f43', 'HP', Math.round(p.health));
  bar(ctx, 26, 82, 180, 13, p.hunger / 100, '#e0a13c', 'Food', Math.round(p.hunger));
  bar(ctx, 26, 100, 180, 13, p.warmth / 100, '#4fa8c9', 'Warm', Math.round(p.warmth));

  ctx.fillStyle = 'rgba(12, 18, 12, 0.6)';
  ctx.fillRect(viewW - 268, 12, 254, 66);
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`Wood ${p.wood}   Stone ${p.stone}`, viewW - 254, 36);
  ctx.fillText(`Berries ${p.berries}   Meat ${p.meat}`, viewW - 254, 58);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#cfe3b8';
  ctx.fillText(`Wolves slain ${s.stats.wolves}   Fires ${s.stats.fires}`, viewW - 254, 78);

  ctx.fillStyle = 'rgba(12, 18, 12, 0.55)';
  const hint = 'WASD move · Space chop · Q berry · E meat · 1 fire (5 wood, 2 stone) · 2 wall (4 wood)';
  ctx.font = '13px sans-serif';
  const hw = ctx.measureText(hint).width;
  ctx.fillRect((viewW - hw) / 2 - 10, 690 - 22, hw + 20, 24);
  ctx.fillStyle = '#e8e0c8';
  ctx.textAlign = 'center';
  ctx.fillText(hint, viewW / 2, 690 - 5);
  ctx.textAlign = 'left';

  if (s.messageTimer > 0 && s.message) {
    ctx.font = 'italic 15px sans-serif';
    const mw = ctx.measureText(s.message).width;
    ctx.fillStyle = 'rgba(12, 18, 12, 0.65)';
    ctx.fillRect((viewW - mw) / 2 - 12, 632, mw + 24, 26);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(s.message, viewW / 2, 651);
    ctx.textAlign = 'left';
  }
}

function overlay(ctx, viewW, viewH, title, lines, foot) {
  ctx.fillStyle = 'rgba(8, 12, 8, 0.72)';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText(title, viewW / 2, viewH / 2 - 70);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#d8e6c2';
  let y = viewH / 2 - 24;
  for (const line of lines) {
    ctx.fillText(line, viewW / 2, y);
    y += 28;
  }
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(foot, viewW / 2, y + 22);
  ctx.textAlign = 'left';
}

export function renderWorld(ctx, world, viewW, viewH, opts = {}) {
  const s = world.state;
  const p = s.player;
  const time = s.animTime;
  const camX = clamp(p.x - viewW / 2, 0, WORLD_WIDTH - viewW);
  const camY = clamp(p.y - viewH / 2, 0, WORLD_HEIGHT - viewH);

  ctx.fillStyle = '#557f43';
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.save();
  ctx.translate(-camX, -camY);
  ctx.fillStyle = '#5d8a4a';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.fillStyle = '#527d41';
  ctx.fillRect(0, 0, WORLD_WIDTH, 60);
  ctx.fillRect(0, WORLD_HEIGHT - 60, WORLD_WIDTH, 60);
  ctx.fillRect(0, 0, 60, WORLD_HEIGHT);
  ctx.fillRect(WORLD_WIDTH - 60, 0, 60, WORLD_HEIGHT);

  for (const t of s.tufts) {
    if (t.kind === 'flower') {
      ctx.fillStyle = '#e8a2c0';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(46, 107, 52, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(t.x - 4, t.y);
      ctx.lineTo(t.x - 6, t.y - 9);
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.x, t.y - 11);
      ctx.moveTo(t.x + 4, t.y);
      ctx.lineTo(t.x + 6, t.y - 9);
      ctx.stroke();
    }
  }

  for (const r of s.rocks) if (r.alive) drawRock(ctx, r);
  for (const b of s.bushes) drawBush(ctx, b);
  for (const st of s.structures) {
    if (st.kind === 'campfire') drawCampfire(ctx, st, time);
    else drawBarricade(ctx, st);
  }
  for (const t of s.trees) drawTree(ctx, t, time);
  for (const w of s.wolves) drawWolf(ctx, w, time, isNight(s));
  drawPlayer(ctx, p, time);

  if (opts.picked && opts.mouseWorld) {
    ctx.globalAlpha = 0.55;
    if (opts.picked === 'campfire') drawCampfire(ctx, { x: opts.mouseWorld.x, y: opts.mouseWorld.y }, time);
    else drawBarricade(ctx, { x: opts.mouseWorld.x, y: opts.mouseWorld.y });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(opts.mouseWorld.x, opts.mouseWorld.y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Night falls over the valley; the fires push it back.
  const dark = (1 - lightLevel(s)) * 0.6;
  if (dark > 0.01) {
    ctx.fillStyle = `rgba(7, 11, 34, ${dark.toFixed(3)})`;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.globalCompositeOperation = 'lighter';
    for (const st of s.structures) {
      if (st.kind !== 'campfire') continue;
      const gx = st.x - camX;
      const gy = st.y - camY;
      const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, FIRE_RADIUS * 1.5);
      grad.addColorStop(0, `rgba(255, 170, 60, ${0.5 * (1 - lightLevel(s)) + 0.12})`);
      grad.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, FIRE_RADIUS * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const px = p.x - camX;
    const py = p.y - camY;
    const pgrad = ctx.createRadialGradient(px, py, 8, px, py, 110);
    pgrad.addColorStop(0, 'rgba(255, 220, 150, 0.10)');
    pgrad.addColorStop(1, 'rgba(255, 220, 150, 0)');
    ctx.fillStyle = pgrad;
    ctx.beginPath();
    ctx.arc(px, py, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  drawHud(ctx, world, viewW);

  if (s.screen === 'title') {
    overlay(ctx, viewW, viewH, 'EMBERVALE', [
      'Three nights. One fire. Dawn on the fourth day.',
      'Chop pines, break stone, pick berries — and build before dark.',
      'Wolves hunt at night. The fire keeps them back; the axe finishes them.',
      'WASD move · Space or click to chop · Q berry · E meat · 1 fire · 2 wall',
    ], 'Press Enter to begin');
  } else if (s.screen === 'won') {
    overlay(ctx, viewW, viewH, 'DAWN OF DAY 4', [
      'You survived Embervale.',
      `Wood gathered ${s.stats.wood} · Stone ${s.stats.stone} · Berries ${s.stats.berries}`,
      `Wolves slain ${s.stats.wolves} · Fires lit ${s.stats.fires} · Walls raised ${s.stats.walls}`,
    ], 'Press Enter to play again');
  } else if (s.screen === 'lost') {
    const cause = s.cause === 'starved'
      ? 'Hunger wore you down.'
      : s.cause === 'frozen'
        ? 'The cold took you in the dark.'
        : 'The wolves took you in the dark.';
    overlay(ctx, viewW, viewH, 'THE VALLEY KEEPS YOU', [
      cause,
      `You reached day ${s.day} of 4.`,
      `Wood gathered ${s.stats.wood} · Wolves slain ${s.stats.wolves}`,
    ], 'Press Enter to try again');
  } else if (opts.paused) {
    overlay(ctx, viewW, viewH, 'PAUSED', ['The valley waits.'], 'Press Esc to keep playing');
  }
}

export function statusLine(world) {
  const s = world.state;
  if (s.screen === 'title') {
    return 'Embervale — press Enter to begin. Gather wood and stone, and build a fire before dark.';
  }
  if (s.screen === 'won') {
    return 'You survived to the dawn of Day 4! Press Enter to play again.';
  }
  if (s.screen === 'lost') {
    return 'You did not survive. Press Enter to try again.';
  }
  const phase = phaseName(s);
  if (isNight(s)) {
    return `Night ${s.day} — wolves are coming. Stay near the fire and keep your axe ready.`;
  }
  return `Day ${s.day} — ${phase}. Gather wood and stone, and build a fire before dark.`;
}
