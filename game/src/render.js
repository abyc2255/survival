// The look of Embervale: a flat-colour clearing drawn on canvas — grass and
// dirt, pine trees, grey rocks, berry bushes, a teal-cloaked survivor, slate
// wolves, and a campfire that is the only warm light after dark. The HUD
// carries the same palette. One render call draws a world state; the browser
// calls it every frame, the screenshotter once per scene.
import {
  CAMPFIRE_RADIUS,
  NIGHT_START,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config.js';

// 1 in full daylight, 0.25 in the deep night, ramping through dusk and dawn.
export function daylightFactor(timeOfDay) {
  if (timeOfDay < 0.65) return 1;
  if (timeOfDay < 0.8) return 1 - ((timeOfDay - 0.65) / 0.15) * 0.75;
  if (timeOfDay < 0.97) return 0.25;
  return 0.25 + ((timeOfDay - 0.97) / 0.03) * 0.75;
}

export function computeCamera(world, view) {
  const p = world.state.player;
  const x = Math.max(0, Math.min(WORLD_WIDTH - view.w, p.x - view.w / 2));
  const y = Math.max(0, Math.min(WORLD_HEIGHT - view.h, p.y - view.h / 2));
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(8, 12, 8, 0.6)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x + 2, y + 2, Math.max(0, (w - 4) * Math.max(0, Math.min(1, frac))), h - 4, 3);
  ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w + 8, y + h / 2);
}

function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 0.001 + t.sway) * 2;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(t.x - 3, t.y - 2, 6, 14);
  ctx.fillStyle = '#2f6b2f';
  ctx.beginPath();
  ctx.arc(t.x + sway, t.y - 12, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a7d33';
  ctx.beginPath();
  ctx.arc(t.x - 6 + sway, t.y - 4, 11, 0, Math.PI * 2);
  ctx.arc(t.x + 7 + sway, t.y - 4, 11, 0, Math.PI * 2);
  ctx.fill();
  if (t.hits > 0) {
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(t.x - 5, t.y + 2);
    ctx.lineTo(t.x + 5, t.y + 8);
    ctx.stroke();
  }
}

function drawRock(ctx, r) {
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(r.x - 16, r.y + 8);
  ctx.lineTo(r.x - 10, r.y - 10);
  ctx.lineTo(r.x + 6, r.y - 13);
  ctx.lineTo(r.x + 16, r.y + 4);
  ctx.lineTo(r.x + 8, r.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6f6f76';
  ctx.beginPath();
  ctx.moveTo(r.x - 6, r.y - 8);
  ctx.lineTo(r.x + 4, r.y - 10);
  ctx.lineTo(r.x + 10, r.y - 2);
  ctx.lineTo(r.x - 2, r.y + 2);
  ctx.closePath();
  ctx.fill();
  if (r.hits > 0) {
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r.x - 4, r.y - 4);
    ctx.lineTo(r.x + 4, r.y + 4);
    ctx.stroke();
  }
}

function drawBush(ctx, b) {
  ctx.fillStyle = '#2c5d2a';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 13, 0, Math.PI * 2);
  ctx.arc(b.x - 9, b.y + 4, 8, 0, Math.PI * 2);
  ctx.arc(b.x + 9, b.y + 4, 8, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#d64545';
    ctx.beginPath();
    ctx.arc(b.x - 5, b.y - 3, 3, 0, Math.PI * 2);
    ctx.arc(b.x + 4, b.y + 1, 3, 0, Math.PI * 2);
    ctx.arc(b.x + 1, b.y - 7, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCampfire(ctx, s, time) {
  const flick = Math.sin(time * 0.012 + s.x) * 2 + Math.sin(time * 0.031 + s.y) * 1.5;
  ctx.fillStyle = '#8d8d94';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 16, s.y + Math.sin(a) * 16, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x - 10, s.y + 6);
  ctx.lineTo(s.x + 10, s.y - 6);
  ctx.moveTo(s.x + 10, s.y + 6);
  ctx.lineTo(s.x - 10, s.y - 6);
  ctx.stroke();
  ctx.fillStyle = '#ff7b24';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 16 - flick);
  ctx.quadraticCurveTo(s.x + 9, s.y - 2, s.x, s.y + 6);
  ctx.quadraticCurveTo(s.x - 9, s.y - 2, s.x, s.y - 16 - flick);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 9 - flick * 0.6);
  ctx.quadraticCurveTo(s.x + 5, s.y + 1, s.x, s.y + 5);
  ctx.quadraticCurveTo(s.x - 5, s.y + 1, s.x, s.y - 9 - flick * 0.6);
  ctx.fill();
}

function drawBarricade(ctx, s) {
  ctx.fillStyle = '#7a5a34';
  roundRect(ctx, s.x - 22, s.y - 8, 44, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#8f6d3f';
  roundRect(ctx, s.x - 22, s.y - 1, 44, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#6b4a2f';
  roundRect(ctx, s.x - 22, s.y + 6, 44, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(s.x - 20, s.y - 10, 4, 26);
  ctx.fillRect(s.x + 16, s.y - 10, 4, 26);
}

function drawWolf(ctx, w, time) {
  const bob = Math.sin(time * 0.01 + w.x * 0.05) * 1.5;
  ctx.fillStyle = '#4a4a55';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + bob, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  const hx = w.x + Math.cos(w.angle) * 16;
  const hy = w.y + Math.sin(w.angle) * 10 + bob;
  ctx.beginPath();
  ctx.arc(hx, hy, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx - 5, hy - 6);
  ctx.lineTo(hx - 2, hy - 12);
  ctx.lineTo(hx + 1, hy - 6);
  ctx.moveTo(hx + 2, hy - 6);
  ctx.lineTo(hx + 6, hy - 11);
  ctx.lineTo(hx + 7, hy - 5);
  ctx.fill();
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(w.angle) * 3 - 2, hy - 2, 1.8, 0, Math.PI * 2);
  ctx.arc(hx + Math.cos(w.angle) * 3 + 2, hy - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (w.hp < 40) {
    ctx.fillStyle = 'rgba(8, 12, 8, 0.6)';
    ctx.fillRect(w.x - 14, w.y - 24 + bob, 28, 4);
    ctx.fillStyle = '#d64545';
    ctx.fillRect(w.x - 13, w.y - 23 + bob, 26 * Math.max(0, w.hp / 40), 2);
  }
}

function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(time * 0.02) * 2 : 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Axe, swung out while the swing timer runs.
  const swing = p.swingT > 0 ? (0.25 - p.swingT) / 0.25 : 0;
  const axeAngle = p.face + (swing > 0 ? -1.2 + swing * 2.0 : -0.5);
  const ax = p.x + Math.cos(axeAngle) * 20;
  const ay = p.y + Math.sin(axeAngle) * 20 + bob;
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + bob);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = '#b9bec4';
  ctx.beginPath();
  ctx.arc(ax, ay, 5, 0, Math.PI * 2);
  ctx.fill();
  // Cloak and face.
  ctx.fillStyle = '#2e6f8e';
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.face) * 5, p.y + Math.sin(p.face) * 5 + bob, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e6f8e';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.face) * 5, p.y + Math.sin(p.face) * 5 + bob - 3, 7, Math.PI, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, state, view) {
  const p = state.player;
  ctx.fillStyle = 'rgba(8, 12, 8, 0.55)';
  roundRect(ctx, 12, 10, view.w - 24, 64, 10);
  ctx.fill();
  // Three meters stacked on the left, each labelled at its own right.
  bar(ctx, 26, 18, 130, 12, p.health / 100, '#d64545', `HP ${Math.round(p.health)}`);
  bar(ctx, 26, 34, 130, 12, p.hunger / 100, '#e8963c', `Food ${Math.round(p.hunger)}`);
  bar(ctx, 26, 50, 130, 12, p.warmth / 100, '#4a90d9', `Warm ${Math.round(p.warmth)}`);
  // Day and inventory on the right, right-aligned so nothing overlaps.
  const dayLabel = state.over && state.won ? 'Dawn of Day 4' : `Day ${state.day} of 3 nights`;
  const clock = state.timeOfDay < NIGHT_START ? 'Sun' : 'Moon';
  ctx.fillStyle = '#f2ead8';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`${dayLabel}  ·  ${clock}`, view.w - 26, 28);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3c0';
  ctx.fillText(`Wood ${p.wood} · Stone ${p.stone} · Berries ${p.berries} · Meat ${p.meat}`, view.w - 26, 52);
}

function drawTitle(ctx, view) {
  ctx.fillStyle = 'rgba(6, 10, 6, 0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBERVALE', view.w / 2, view.h / 2 - 90);
  ctx.fillStyle = '#f2ead8';
  ctx.font = '22px Georgia, serif';
  ctx.fillText('Survive three nights. See the dawn of Day 4.', view.w / 2, view.h / 2 - 40);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3c0';
  ctx.fillText('WASD or arrows to walk · Space or click to swing the axe · Q berry · E meat', view.w / 2, view.h / 2 + 10);
  ctx.fillText('1 campfire (5 wood, 2 stone) · 2 barricade (4 wood) · click to place', view.w / 2, view.h / 2 + 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press Enter to begin', view.w / 2, view.h / 2 + 92);
}

function drawEnd(ctx, state, view) {
  ctx.fillStyle = state.won ? 'rgba(20, 40, 16, 0.78)' : 'rgba(30, 8, 8, 0.78)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 56px Georgia, serif';
  const title = state.won ? 'DAWN OF DAY 4' : 'THE EMBER FADES';
  ctx.fillText(title, view.w / 2, view.h / 2 - 70);
  ctx.fillStyle = '#f2ead8';
  ctx.font = '20px Georgia, serif';
  const line = state.won
    ? 'You lived through three nights. The clearing is yours.'
    : state.cause === 'froze'
      ? 'The cold took you in the dark.'
      : state.cause === 'starved'
        ? 'Hunger took you before the wolves could.'
        : 'The wolves took you in the dark.';
  ctx.fillText(line, view.w / 2, view.h / 2 - 22);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe3c0';
  ctx.fillText(
    `Wood ${state.stats.wood} · Stone ${state.stats.stone} · Berries ${state.stats.berries} · Wolves slain ${state.stats.wolves} · Fires ${state.stats.fires} · Walls ${state.stats.walls}`,
    view.w / 2,
    view.h / 2 + 22,
  );
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press Enter to play again', view.w / 2, view.h / 2 + 72);
}

// Draw one frame. `screen` is 'title', 'play', 'win' or 'lose'; `time` is a
// millisecond clock for flicker and sway; `ghost` optionally previews the
// build the player has picked at a world position.
export function renderGame(ctx, world, screen, view, time, ghost) {
  const state = world.state;
  const cam = computeCamera(world, view);
  ctx.save();
  ctx.clearRect(0, 0, view.w, view.h);
  // Ground.
  ctx.fillStyle = '#5d8a4a';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.fillStyle = '#547e42';
  for (let i = 0; i < 24; i += 1) {
    const gx = ((i * 379) % WORLD_WIDTH) - cam.x;
    const gy = ((i * 271) % WORLD_HEIGHT) - cam.y;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 90, 55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // A worn dirt patch where the survivor woke up.
  ctx.fillStyle = '#8a7a54';
  ctx.beginPath();
  ctx.ellipse(WORLD_WIDTH / 2 - cam.x, WORLD_HEIGHT / 2 + 60 - cam.y, 130, 90, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const d of state.decor) {
    const x = d.x - cam.x;
    const y = d.y - cam.y;
    if (x < -10 || y < -10 || x > view.w + 10 || y > view.h + 10) continue;
    if (d.kind === 'tuft') {
      ctx.strokeStyle = '#4a7a3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 3, y - 6);
      ctx.moveTo(x, y);
      ctx.lineTo(x + 3, y - 7);
      ctx.stroke();
    } else if (d.kind === 'flower') {
      ctx.fillStyle = '#e8e36a';
      ctx.beginPath();
      ctx.arc(x, y, d.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#7d8a7d';
      ctx.beginPath();
      ctx.arc(x, y, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const toScreen = (x, y) => ({ x: x - cam.x, y: y - cam.y });
  // Draw one entity at its screen position, skipping it when off-screen.
  const drawAt = (fn, entity) => {
    const s = toScreen(entity.x, entity.y);
    if (s.x < -60 || s.y < -60 || s.x > view.w + 60 || s.y > view.h + 60) return;
    ctx.save();
    ctx.translate(s.x - entity.x, s.y - entity.y);
    fn(ctx, entity, time);
    ctx.restore();
  };
  for (const b of state.bushes) drawAt(drawBush, b);
  for (const r of state.rocks) if (r.alive) drawAt(drawRock, r);
  for (const t of state.trees) if (t.alive) drawAt(drawTree, t);
  for (const s of state.structures) {
    if (s.kind === 'campfire') drawAt(drawCampfire, s);
    else drawAt(drawBarricade, s);
  }
  for (const w of state.wolves) drawAt(drawWolf, w);
  {
    const s = toScreen(state.player.x, state.player.y);
    ctx.save();
    ctx.translate(s.x - state.player.x, s.y - state.player.y);
    drawPlayer(ctx, state.player, time);
    ctx.restore();
  }
  if (ghost) {
    const g = toScreen(ghost.x, ghost.y);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = ghost.ok ? '#7dd87d' : '#d64545';
    ctx.beginPath();
    ctx.arc(g.x, g.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f2ead8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ghost.kind === 'campfire' ? 'Campfire' : 'Barricade', g.x, g.y - 28);
  }
  // Night falls over the clearing; fires punch holes of warm light in it.
  const daylight = daylightFactor(state.timeOfDay);
  const darkness = (1 - daylight) * 0.52;
  if (darkness > 0.01) {
    ctx.fillStyle = `rgba(8, 12, 40, ${darkness.toFixed(3)})`;
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.globalCompositeOperation = 'lighter';
    for (const s of state.structures) {
      if (s.kind !== 'campfire') continue;
      const g = toScreen(s.x, s.y);
      const grad = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, CAMPFIRE_RADIUS + 60);
      grad.addColorStop(0, 'rgba(255, 150, 40, 0.34)');
      grad.addColorStop(1, 'rgba(255, 150, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(g.x, g.y, CAMPFIRE_RADIUS + 60, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  drawHud(ctx, state, view);
  if (screen === 'title') drawTitle(ctx, view);
  else if (screen === 'win' || screen === 'lose') drawEnd(ctx, state, view);
  ctx.restore();
}
