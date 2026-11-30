// Everything the eye sees: the valley, its trees and fires, the night and its light, the
// HUD, and the title, pause, game-over and victory screens. The renderer never changes
// the state; it paints what the world holds, at the moment it is given.

import { BUILD, DAY, FIELD, FONT, GATHER, PALETTE, PLAYER, WOLF, WORLD } from './config.js';
import { daylight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, f) {
  return a + (b - a) * f;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = FIELD.width;
  lightCanvas.height = FIELD.height;
  const lightCtx = lightCanvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
  }

  function frame() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    const ox = (w - FIELD.width * scale) / 2;
    const oy = (h - FIELD.height * scale) / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PALETTE.sky;
    ctx.fillRect(0, 0, w, h);
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    return { scale, ox, oy };
  }

  function cameraFor(state) {
    const p = state.player;
    return {
      x: clamp(p.x - FIELD.width / 2, 0, WORLD.width - FIELD.width),
      y: clamp(p.y - FIELD.height / 2, 0, WORLD.height - FIELD.height),
    };
  }

  function drawGround(state, camera) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(camera.x - 40, camera.y - 40, FIELD.width + 80, FIELD.height + 80);
    for (const patch of state.patches) {
      ctx.fillStyle = patch.dark ? PALETTE.grassDark : PALETTE.grassLight;
      ctx.beginPath();
      ctx.ellipse(patch.x, patch.y, patch.r, patch.r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(20, 50, 18, 0.5)';
    ctx.lineWidth = 1.5;
    for (const tuft of state.tufts) {
      const x = tuft.x;
      const y = tuft.y;
      if (x < camera.x - 20 || x > camera.x + FIELD.width + 20 || y < camera.y - 20 || y > camera.y + FIELD.height + 20) continue;
      ctx.beginPath();
      ctx.moveTo(x - 4 * tuft.s, y);
      ctx.lineTo(x - 2 * tuft.s, y - 7 * tuft.s);
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 8 * tuft.s);
      ctx.moveTo(x + 4 * tuft.s, y);
      ctx.lineTo(x + 2 * tuft.s, y - 7 * tuft.s);
      ctx.stroke();
    }
  }

  function drawTree(tree) {
    if (!tree.alive) {
      ctx.fillStyle = PALETTE.treeTrunk;
      ctx.fillRect(tree.x - 3, tree.y - 4, 6, 8);
      return;
    }
    const s = tree.size;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(tree.x, tree.y + 8 * s, 16 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(tree.x - 4 * s, tree.y - 6 * s, 8 * s, 16 * s);
    const layers = [
      { y: -34, w: 46 },
      { y: -20, w: 56 },
      { y: -6, w: 64 },
    ];
    for (let i = 0; i < layers.length; i += 1) {
      ctx.fillStyle = i === 0 ? PALETTE.treeTopLight : PALETTE.treeTop;
      ctx.beginPath();
      ctx.moveTo(tree.x, tree.y + layers[i].y * s);
      ctx.lineTo(tree.x - (layers[i].w / 2) * s, tree.y + (layers[i].y + 22) * s);
      ctx.lineTo(tree.x + (layers[i].w / 2) * s, tree.y + (layers[i].y + 22) * s);
      ctx.closePath();
      ctx.fill();
    }
    if (tree.hits > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('×'.repeat(tree.hits), tree.x, tree.y - 44 * s);
    }
  }

  function drawRock(rock) {
    if (!rock.alive) return;
    const s = rock.size;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(rock.x, rock.y + 8 * s, 17 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(rock.x - 16 * s, rock.y + 6 * s);
    ctx.lineTo(rock.x - 10 * s, rock.y - 12 * s);
    ctx.lineTo(rock.x + 6 * s, rock.y - 14 * s);
    ctx.lineTo(rock.x + 16 * s, rock.y + 2 * s);
    ctx.lineTo(rock.x + 10 * s, rock.y + 9 * s);
    ctx.lineTo(rock.x - 8 * s, rock.y + 10 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(rock.x - 8 * s, rock.y + 10 * s);
    ctx.lineTo(rock.x + 10 * s, rock.y + 9 * s);
    ctx.lineTo(rock.x + 6 * s, rock.y + 2 * s);
    ctx.lineTo(rock.x - 6 * s, rock.y + 4 * s);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(bush) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(bush.x, bush.y + 7, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.bush;
    ctx.beginPath();
    ctx.arc(bush.x - 7, bush.y, 9, 0, Math.PI * 2);
    ctx.arc(bush.x + 7, bush.y - 2, 9, 0, Math.PI * 2);
    ctx.arc(bush.x, bush.y - 7, 10, 0, Math.PI * 2);
    ctx.fill();
    if (bush.berries > 0) {
      ctx.fillStyle = PALETTE.berry;
      ctx.beginPath();
      ctx.arc(bush.x - 6, bush.y - 4, 3, 0, Math.PI * 2);
      ctx.arc(bush.x + 5, bush.y - 8, 3, 0, Math.PI * 2);
      ctx.arc(bush.x + 2, bush.y + 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCampfire(structure, now) {
    const flicker = 1 + 0.14 * Math.sin(now * 9 + structure.x) + 0.08 * Math.sin(now * 17 + structure.y);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(structure.x, structure.y + 10, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(structure.x + Math.cos(angle) * 17, structure.y + Math.sin(angle) * 10, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.treeTrunk;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(structure.x - 10, structure.y + 4);
    ctx.lineTo(structure.x + 10, structure.y - 2);
    ctx.moveTo(structure.x - 10, structure.y - 2);
    ctx.lineTo(structure.x + 10, structure.y + 4);
    ctx.stroke();
    ctx.fillStyle = PALETTE.fireEdge;
    ctx.beginPath();
    ctx.moveTo(structure.x, structure.y - 26 * flicker);
    ctx.quadraticCurveTo(structure.x + 10, structure.y - 6, structure.x, structure.y + 2);
    ctx.quadraticCurveTo(structure.x - 10, structure.y - 6, structure.x, structure.y - 26 * flicker);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(structure.x, structure.y - 18 * flicker);
    ctx.quadraticCurveTo(structure.x + 6, structure.y - 4, structure.x, structure.y + 2);
    ctx.quadraticCurveTo(structure.x - 6, structure.y - 4, structure.x, structure.y - 18 * flicker);
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(structure.x, structure.y - 2, 4.5 * flicker, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBarricade(structure) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(structure.x, structure.y + 12, 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.barricadeDark;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(structure.x - 18, structure.y + 12);
    ctx.lineTo(structure.x - 18, structure.y - 14);
    ctx.moveTo(structure.x + 18, structure.y + 12);
    ctx.lineTo(structure.x + 18, structure.y - 14);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.barricade;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(structure.x - 22, structure.y - 10);
    ctx.lineTo(structure.x + 22, structure.y + 4);
    ctx.moveTo(structure.x - 22, structure.y + 4);
    ctx.lineTo(structure.x + 22, structure.y - 10);
    ctx.moveTo(structure.x - 22, structure.y - 2);
    ctx.lineTo(structure.x + 22, structure.y - 2);
    ctx.stroke();
  }

  function drawWolf(wolf, now) {
    const bob = Math.sin(wolf.stepPhase) * 1.5;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + 9, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = wolf.flash > 0 ? '#c9cdd6' : PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(wolf.x, wolf.y + bob * 0.4, 17, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(wolf.x + 13, wolf.y - 4 + bob * 0.4, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wolf.x + 8, wolf.y - 10);
    ctx.lineTo(wolf.x + 11, wolf.y - 17);
    ctx.lineTo(wolf.x + 14, wolf.y - 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(wolf.x - 15, wolf.y - 2);
    ctx.quadraticCurveTo(wolf.x - 24, wolf.y - 8, wolf.x - 22, wolf.y + 2);
    ctx.quadraticCurveTo(wolf.x - 18, wolf.y + 4, wolf.x - 15, wolf.y + 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(wolf.x + 15, wolf.y - 5 + bob * 0.4, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.fillRect(wolf.x - 10, wolf.y + 6, 3, 6);
    ctx.fillRect(wolf.x + 7, wolf.y + 6, 3, 6);
  }

  function drawPlayer(state, now) {
    const p = state.player;
    const hurt = p.hurtFlash > 0;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 12, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const swingAngle = p.swingAnim > 0 ? (0.28 - p.swingAnim) / 0.28 : 0;
    const aim = Math.atan2(p.faceY, p.faceX);
    // Axe: held low, sweeping up through the swing.
    const axeAngle = aim - 1.1 + swingAngle * 2.2;
    const hx = p.x + Math.cos(axeAngle) * 16;
    const hy = p.y + Math.sin(axeAngle) * 16 - 4;
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(aim) * 6, p.y - 2 + Math.sin(aim) * 6);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#b9bec9';
    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, Math.PI * 2);
    ctx.fill();
    // Cloak and hood.
    ctx.fillStyle = hurt ? '#d76a5a' : PALETTE.player;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 16);
    ctx.quadraticCurveTo(p.x + 13, p.y - 6, p.x + 11, p.y + 10);
    ctx.lineTo(p.x - 11, p.y + 10);
    ctx.quadraticCurveTo(p.x - 13, p.y - 6, p.x, p.y - 16);
    ctx.fill();
    ctx.fillStyle = hurt ? '#d76a5a' : PALETTE.playerDark;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 12, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(p.x + p.faceX * 2, p.y - 11 + p.faceY * 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (p.moving) {
      ctx.strokeStyle = PALETTE.playerDark;
      ctx.lineWidth = 3;
      const step = Math.sin(now * 10) * 4;
      ctx.beginPath();
      ctx.moveTo(p.x - 5, p.y + 10);
      ctx.lineTo(p.x - 5 + step, p.y + 16);
      ctx.moveTo(p.x + 5, p.y + 10);
      ctx.lineTo(p.x + 5 - step, p.y + 16);
      ctx.stroke();
    }
  }

  function drawFloats(state) {
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'center';
    for (const f of state.floats) {
      const rise = (1.1 - f.life) * 26;
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(f.text, f.x, f.y - rise);
    }
    ctx.globalAlpha = 1;
  }

  /** The night itself: a dark sheet with holes of light around the survivor and the fires. */
  function drawLighting(state, camera, scale) {
    const light = daylight(state.timeOfDay);
    const darkness = 1 - light;
    if (darkness <= 0.02) return;
    lightCtx.setTransform(1, 0, 0, 1, 0, 0);
    lightCtx.clearRect(0, 0, FIELD.width, FIELD.height);
    lightCtx.fillStyle = `rgba(5, 8, 22, ${0.78 * darkness})`;
    lightCtx.fillRect(0, 0, FIELD.width, FIELD.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r) => {
      const g = lightCtx.createRadialGradient(x, y, 8, x, y, r);
      g.addColorStop(0, 'rgba(0, 0, 0, 1)');
      g.addColorStop(0.7, 'rgba(0, 0, 0, 0.85)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(x, y, r, 0, Math.PI * 2);
      lightCtx.fill();
    };
    const p = state.player;
    punch(p.x - camera.x, p.y - camera.y, 150);
    for (const s of state.structures) {
      if (s.kind === 'campfire') punch(s.x - camera.x, s.y - camera.y, BUILD.campfire.glow);
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    // Warm firelight on top of the dark, so the fire reads even at midnight.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of state.structures) {
      if (s.kind !== 'campfire') continue;
      const sx = s.x - camera.x;
      const sy = s.y - camera.y;
      const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, BUILD.campfire.glow * 0.8);
      g.addColorStop(0, 'rgba(255, 160, 50, 0.30)');
      g.addColorStop(1, 'rgba(255, 120, 30, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, BUILD.campfire.glow * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function bar(x, y, w, h, fraction, colour, label) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#20241f';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w * clamp(fraction, 0, 1), h);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 12px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
  }

  function drawHud(state, view) {
    const p = state.player;
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(14, 12, 330, 86);
    bar(24, 22, 190, 16, p.health / PLAYER.maxHealth, PALETTE.health, `Health ${Math.ceil(p.health)}`);
    bar(24, 44, 190, 16, p.hunger / PLAYER.maxHunger, PALETTE.hunger, `Hunger ${Math.ceil(p.hunger)}`);
    bar(24, 66, 190, 16, p.warmth / PLAYER.maxWarmth, PALETTE.warmth, `Warmth ${Math.ceil(p.warmth)}`);
    // Day and the sun's arc: the text sits above the arc, the sun or moon rides it.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(FIELD.width / 2 - 130, 12, 260, 56);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'center';
    const night = state.timeOfDay >= DAY.nightStart && state.timeOfDay < DAY.dawnStart;
    ctx.fillText(`Day ${state.day} — ${night ? 'Night' : 'Daylight'}`, FIELD.width / 2, 32);
    const arcX = FIELD.width / 2;
    const arcY = 58;
    ctx.strokeStyle = PALETTE.hudMuted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(arcX, arcY, 22, Math.PI, 0);
    ctx.stroke();
    const sx = arcX + Math.cos(Math.PI + state.timeOfDay * Math.PI) * 22;
    const sy = arcY - Math.sin(state.timeOfDay * Math.PI) * 22;
    ctx.fillStyle = night ? '#dfe6f2' : '#ffd23f';
    ctx.beginPath();
    ctx.arc(sx, sy, 5, 0, Math.PI * 2);
    ctx.fill();
    // Inventory.
    const items = [
      { icon: 'wood', label: 'Wood', value: p.wood },
      { icon: 'stone', label: 'Stone', value: p.stone },
      { icon: 'berry', label: 'Berry', value: p.berries },
      { icon: 'meat', label: 'Meat', value: p.meat },
    ];
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(FIELD.width - 254, 12, 240, 44);
    items.forEach((item, i) => {
      const x = FIELD.width - 244 + i * 60;
      const y = 34;
      if (item.icon === 'wood') {
        ctx.fillStyle = '#8a6a42';
        ctx.fillRect(x - 8, y - 5, 16, 10);
        ctx.fillStyle = '#c9a06a';
        ctx.beginPath();
        ctx.arc(x + 8, y, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.icon === 'stone') {
        ctx.fillStyle = PALETTE.rock;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.icon === 'berry') {
        ctx.fillStyle = PALETTE.berry;
        ctx.beginPath();
        ctx.arc(x - 3, y - 2, 4, 0, Math.PI * 2);
        ctx.arc(x + 4, y + 2, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#b06a4a';
        ctx.beginPath();
        ctx.ellipse(x, y, 9, 5, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e8e0cc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 7, y - 3);
        ctx.lineTo(x + 11, y - 6);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(`${item.label} ${item.value}`, x - 14, y + 22);
    });
    // Objective and messages.
    const objective = night
      ? `Night ${state.day} — stay by the fire. The wolves are out.`
      : state.day >= DAY.winDay - 1
        ? `Day ${state.day} — one more dawn and the valley is yours.`
        : `Day ${state.day} — gather wood and stone, build a fire before dark.`;
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '15px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(objective, 24, 122);
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = PALETTE.hudMuted;
    state.messages.forEach((m, i) => {
      ctx.globalAlpha = clamp(m.life, 0, 1);
      ctx.fillText(m.text, 24, 142 + i * 18);
    });
    ctx.globalAlpha = 1;
    // Build bar.
    const canFire = p.wood >= BUILD.campfire.wood && p.stone >= BUILD.campfire.stone;
    const canWall = p.wood >= BUILD.barricade.wood;
    const buttons = [
      { kind: 'campfire', text: '1  Campfire — 5 wood, 3 stone', ok: canFire },
      { kind: 'barricade', text: '2  Barricade — 4 wood', ok: canWall },
    ];
    buttons.forEach((b, i) => {
      const x = 24 + i * 300;
      const y = FIELD.height - 46;
      ctx.fillStyle = view.pickedBuild === b.kind ? 'rgba(255, 210, 63, 0.25)' : PALETTE.hudPanel;
      ctx.fillRect(x, y, 288, 32);
      ctx.strokeStyle = view.pickedBuild === b.kind ? PALETTE.title : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 288, 32);
      ctx.fillStyle = b.ok ? PALETTE.hudText : PALETTE.hudMuted;
      ctx.font = '14px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(b.text, x + 12, y + 21);
    });
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '12px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('WASD move · Space / click swing · Q berry · E meat · P pause', FIELD.width - 16, FIELD.height - 14);
  }

  /** Wolves' eyes in the dark: after the night sheet, so the threat reads at midnight. */
  function drawEyesInDark(state, camera) {
    const light = daylight(state.timeOfDay);
    if (1 - light < 0.3) return;
    for (const wolf of state.wolves) {
      const sx = wolf.x - camera.x;
      const sy = wolf.y - camera.y - 5;
      ctx.fillStyle = 'rgba(255, 90, 78, 0.9)';
      ctx.beginPath();
      ctx.arc(sx - 3, sy, 2.2, 0, Math.PI * 2);
      ctx.arc(sx + 3, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function drawGhost(view, camera) {
    if (!view.ghost) return;
    const { kind, x, y, valid } = view.ghost;
    const wx = x - camera.x;
    const wy = y - camera.y;
    ctx.globalAlpha = 0.55;
    if (kind === 'campfire') {
      ctx.fillStyle = valid ? PALETTE.fireMid : PALETTE.health;
      ctx.beginPath();
      ctx.arc(wx, wy, 16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = valid ? PALETTE.barricade : PALETTE.health;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(wx - 20, wy - 8);
      ctx.lineTo(wx + 20, wy + 4);
      ctx.moveTo(wx - 20, wy + 4);
      ctx.lineTo(wx + 20, wy - 8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = valid ? 'rgba(255, 210, 63, 0.8)' : 'rgba(229, 72, 77, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(wx, wy, BUILD.placeRange, 0, Math.PI * 2);
    ctx.stroke();
  }

  function panel(title, lines, accent) {
    const w = 560;
    const h = 130 + lines.length * 30;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2 - 30;
    ctx.fillStyle = 'rgba(8, 12, 10, 0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent || PALETTE.title;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = accent || PALETTE.title;
    ctx.font = 'bold 34px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, y + 56);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '17px ' + FONT;
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, y + 96 + i * 30);
    });
    return { x, y, w, h };
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(6, 10, 16, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.title;
    ctx.font = 'bold 84px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('EMBERVALE', FIELD.width / 2, 240);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '22px ' + FONT;
    ctx.fillText('A valley, an axe, and three nights to live through.', FIELD.width / 2, 282);
    ctx.font = '17px ' + FONT;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.fillText('Chop pines and crack stones. Pick berries. Raise a campfire before dark.', FIELD.width / 2, 330);
    ctx.fillText('Wolves hunt at night — the firelight holds them back. Survive to the dawn of Day 4.', FIELD.width / 2, 356);
    ctx.fillStyle = PALETTE.title;
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('Click or press Enter to begin', FIELD.width / 2, 420);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '14px ' + FONT;
    ctx.fillText('WASD move · Space or click to swing · Q eat a berry · 1 campfire · 2 barricade', FIELD.width / 2, 462);
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(8, 6, 8, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel('THE VALLEY KEEPS YOU', [
      state.cause || 'The valley was stronger.',
      `You lasted ${state.day} day${state.day === 1 ? '' : 's'} — ${state.stats.wood} wood, ${state.stats.stone} stone, ${state.stats.wolves} wolves driven off.`,
      'Click or press Enter to try again.',
    ], PALETTE.health);
  }

  function drawWin(state) {
    ctx.fillStyle = 'rgba(10, 14, 8, 0.35)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel('YOU SURVIVED EMBERVALE', [
      `Three nights by the fire, and the dawn of Day ${DAY.winDay} is yours.`,
      `${state.stats.wood} wood gathered · ${state.stats.stone} stone · ${state.stats.berries} berries · ${state.stats.wolves} wolves driven off.`,
      'Click or press Enter to play again.',
    ], PALETTE.title);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6, 10, 16, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel('PAUSED', ['The valley waits. Press P or click to carry on.'], PALETTE.hudMuted);
  }

  return {
    resize,
    draw(state, screen, view, now) {
      resize();
      const { scale } = frame();
      const camera = cameraFor(state);
      ctx.save();
      ctx.translate(-camera.x, -camera.y);
      drawGround(state, camera);
      // Draw in depth order: bushes and rocks under trees, wolves and player above.
      const drawables = [];
      for (const b of state.bushes) drawables.push({ y: b.y, draw: () => drawBush(b) });
      for (const r of state.rocks) drawables.push({ y: r.y, draw: () => drawRock(r) });
      for (const s of state.structures) {
        drawables.push({ y: s.y, draw: () => (s.kind === 'campfire' ? drawCampfire(s, now) : drawBarricade(s)) });
      }
      for (const t of state.trees) drawables.push({ y: t.y, draw: () => drawTree(t) });
      for (const w of state.wolves) drawables.push({ y: w.y, draw: () => drawWolf(w, now) });
      drawables.push({ y: state.player.y, draw: () => drawPlayer(state, now) });
      drawables.sort((a, b) => a.y - b.y);
      for (const d of drawables) d.draw();
      drawFloats(state);
      ctx.restore();
      drawLighting(state, camera, scale);
      drawEyesInDark(state, camera);
      drawGhost(view, camera);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, view);
      if (screen === SCREEN_TITLE) drawTitle(state);
      else if (screen === SCREEN_OVER) drawOver(state);
      else if (screen === SCREEN_WIN) drawWin(state);
      else if (screen === SCREEN_PAUSED) drawPaused();
    },
    /** Screen pixels of a world point, for the build ghost. */
    toScreen(worldX, worldY, state) {
      const camera = cameraFor(state);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const scale = Math.min(w / FIELD.width, h / FIELD.height);
      const ox = (w - FIELD.width * scale) / 2;
      const oy = (h - FIELD.height * scale) / 2;
      return { x: ox + (worldX - camera.x) * scale, y: oy + (worldY - camera.y) * scale };
    },
    /** World point under screen pixels, for mouse input. */
    toWorld(screenX, screenY, state) {
      const camera = cameraFor(state);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;
      const scale = Math.min(w / FIELD.width, h / FIELD.height);
      const ox = (w - FIELD.width * scale) / 2;
      const oy = (h - FIELD.height * scale) / 2;
      return { x: camera.x + (screenX - ox) / scale, y: camera.y + (screenY - oy) / scale };
    },
  };
}
