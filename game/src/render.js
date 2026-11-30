// render.js — everything drawn: the island, the survivor, wolves, firelight and the HUD.

import { WORLD_W, WORLD_H, NODE_KINDS } from './world.js';
import { INV_SLOTS } from './player.js';
import { RECIPES } from './craft.js';

const VW = 1280;
const VH = 720;

/** Camera: follows the player, clamped to the island. */
export function cameraFor(p) {
  return {
    x: Math.max(0, Math.min(WORLD_W - VW, p.x - VW / 2)),
    y: Math.max(0, Math.min(WORLD_H - VH, p.y - VH / 2)),
  };
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#2a2118';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${label} ${value}`, x + 6, y + h - 4);
}

export function drawWorld(ctx, island, cam, t) {
  // Ground: grass with a soft vignette of darker patches.
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#3d6b2f');
  g.addColorStop(1, '#2c5423');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);
  // Scattered grass tufts (deterministic by position hash).
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 260; i++) {
    const hx = (i * 7919) % WORLD_W;
    const hy = (i * 104729) % WORLD_H;
    const sx = hx - cam.x, sy = hy - cam.y;
    if (sx < -10 || sx > VW + 10 || sy < -10 || sy > VH + 10) continue;
    ctx.fillRect(sx, sy, 3, 7);
  }
  // Pond.
  ctx.fillStyle = '#2f6d8f';
  ctx.beginPath();
  ctx.arc(island.pond.x - cam.x, island.pond.y - cam.y, island.pond.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(island.pond.x - cam.x - 30, island.pond.y - cam.y - 20, island.pond.r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  // Ruined stone circle.
  ctx.strokeStyle = '#7d7468';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(island.circle.x - cam.x, island.circle.y - cam.y, island.circle.r, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const px = island.circle.x + Math.cos(a) * island.circle.r - cam.x;
    const py = island.circle.y + Math.sin(a) * island.circle.r - cam.y;
    ctx.fillStyle = '#8a8172';
    ctx.fillRect(px - 7, py - 16, 14, 32);
  }
  // Resource nodes, sorted by y so nearer ones draw on top.
  const nodes = [...island.nodes].filter((n) => n.hp > 0).sort((a, b) => a.y - b.y);
  for (const n of nodes) drawNode(ctx, n, cam, t);
}

function drawNode(ctx, n, cam, t) {
  const kind = NODE_KINDS[n.kind];
  const x = n.x - cam.x, y = n.y - cam.y;
  if (x < -80 || x > VW + 80 || y < -80 || y > VH + 80) return;
  const sway = Math.sin(t * 1.4 + n.sway) * 2;
  const hurt = 1 - n.hp / n.maxHp;
  ctx.save();
  ctx.globalAlpha = 1 - hurt * 0.35;
  if (n.kind === 'tree') {
    ctx.fillStyle = kind.trunk;
    ctx.fillRect(x - 6, y - 6, 12, 34);
    ctx.fillStyle = kind.color;
    ctx.beginPath();
    ctx.moveTo(x + sway - 30, y - 6);
    ctx.lineTo(x + sway, y - 78);
    ctx.lineTo(x + sway + 30, y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a7d40';
    ctx.beginPath();
    ctx.moveTo(x + sway - 22, y - 34);
    ctx.lineTo(x + sway, y - 92);
    ctx.lineTo(x + sway + 22, y - 34);
    ctx.closePath();
    ctx.fill();
  } else if (n.kind === 'rock') {
    ctx.fillStyle = kind.color;
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 12);
    ctx.lineTo(x - 14, y - 26);
    ctx.lineTo(x + 12, y - 30);
    ctx.lineTo(x + 28, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9adb3';
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 18);
    ctx.lineTo(x + 2, y - 26);
    ctx.lineTo(x + 12, y - 10);
    ctx.closePath();
    ctx.fill();
  } else if (n.kind === 'bush' || n.kind === 'herb') {
    ctx.fillStyle = kind.color;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(x + i * 14 + sway, y - 6 - Math.abs(i) * -4, 15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (n.kind === 'berry') {
    ctx.fillStyle = kind.trunk;
    ctx.beginPath();
    ctx.arc(x, y - 8, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kind.color;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 14, y - 8 + Math.sin(a) * 12, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // HP pips when damaged.
  if (n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 18, y - 100, 36, 6);
    ctx.fillStyle = '#ffd34d';
    ctx.fillRect(x - 18, y - 100, 36 * (n.hp / n.maxHp), 6);
  }
  ctx.restore();
}

export function drawStructures(ctx, structures, cam, t) {
  for (const s of structures) {
    const x = s.x - cam.x, y = s.y - cam.y;
    if (x < -120 || x > VW + 120 || y < -120 || y > VH + 120) continue;
    if (s.kind === 'campfire') {
      ctx.fillStyle = '#6b6b6b';
      ctx.beginPath();
      ctx.arc(x, y + 6, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a4a4a';
      ctx.beginPath();
      ctx.arc(x, y + 6, 18, 0, Math.PI * 2);
      ctx.fill();
      // Logs.
      ctx.strokeStyle = '#7a5230';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x - 16, y + 2); ctx.lineTo(x + 16, y + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 16, y + 2); ctx.lineTo(x - 16, y + 10); ctx.stroke();
      if (s.lit) {
        const fl = 1 + Math.sin(t * 9 + s.x) * 0.18;
        ctx.fillStyle = '#ff8c1a';
        ctx.beginPath();
        ctx.moveTo(x - 12, y + 4);
        ctx.quadraticCurveTo(x - 4, y - 30 * fl, x, y - 6);
        ctx.quadraticCurveTo(x + 4, y - 30 * fl, x + 12, y + 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd34d';
        ctx.beginPath();
        ctx.moveTo(x - 6, y + 4);
        ctx.quadraticCurveTo(x - 2, y - 16 * fl, x, y - 2);
        ctx.quadraticCurveTo(x + 2, y - 16 * fl, x + 6, y + 4);
        ctx.closePath();
        ctx.fill();
      }
    } else if (s.kind === 'wall') {
      ctx.fillStyle = '#8a6a3f';
      ctx.fillRect(x - 22, y - 34, 44, 62);
      ctx.fillStyle = '#6e5230';
      ctx.fillRect(x - 22, y - 34, 44, 8);
      ctx.fillRect(x - 22, y - 6, 44, 6);
      ctx.fillStyle = '#a8845a';
      ctx.fillRect(x - 22, y - 34, 6, 62);
    } else if (s.kind === 'beacon') {
      ctx.fillStyle = '#7d7468';
      ctx.fillRect(x - 20, y - 10, 40, 22);
      ctx.fillStyle = '#8a6a3f';
      ctx.fillRect(x - 6, y - 74, 12, 64);
      ctx.fillStyle = '#ff8c1a';
      ctx.beginPath();
      ctx.arc(x, y - 84, 12 + Math.sin(t * 6) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.arc(x, y - 84, 6, 0, Math.PI * 2);
      ctx.fill();
      // Signal beam to the sky.
      const beam = ctx.createLinearGradient(x, y - 90, x, 0);
      beam.addColorStop(0, 'rgba(255,220,120,0.5)');
      beam.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 90);
      ctx.lineTo(x + 10, y - 90);
      ctx.lineTo(x + 46, 0);
      ctx.lineTo(x - 46, 0);
      ctx.closePath();
      ctx.fill();
    }
  }
}

export function drawPlayer(ctx, p, cam, t) {
  const x = p.x - cam.x, y = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.walkPhase) * 3 : Math.sin(t * 2) * 1;
  ctx.save();
  if (p.hurtFlash > 0) ctx.globalAlpha = 0.55 + Math.sin(t * 30) * 0.3;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 22, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: hooded survivor in ember-orange.
  ctx.fillStyle = '#c96a1e';
  ctx.beginPath();
  ctx.arc(x, y + bob * 0.4, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a4a12';
  ctx.beginPath();
  ctx.arc(x, y - 16 + bob * 0.4, 13, 0, Math.PI * 2);
  ctx.fill();
  // Face + hood point.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x + p.facing * 5, y - 15 + bob * 0.4, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c96a1e';
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 22 + bob * 0.4);
  ctx.lineTo(x + p.facing * 2, y - 32 + bob * 0.4);
  ctx.lineTo(x + 10, y - 20 + bob * 0.4);
  ctx.closePath();
  ctx.fill();
  // Axe, swinging.
  const swing = p.swing > 0 ? Math.sin((0.35 - p.swing) / 0.35 * Math.PI) * 1.4 : 0.3;
  ctx.save();
  ctx.translate(x + p.facing * 14, y + 2);
  ctx.rotate(p.facing * (0.5 + swing));
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(p.facing * 16, -14); ctx.stroke();
  ctx.fillStyle = '#b9bec6';
  ctx.fillRect(p.facing * 12, -22, 12, 10);
  ctx.restore();
  // Torch glow in hand.
  if (p.torch) {
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.arc(x - p.facing * 16, y - 6, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawWolves(ctx, wolves, cam, t) {
  for (const w of wolves) {
    if (w.dead) continue;
    const x = w.x - cam.x, y = w.y - cam.y;
    if (x < -80 || x > VW + 80 || y < -80 || y > VH + 80) continue;
    const bob = Math.sin(w.phase) * 2;
    ctx.save();
    if (w.flash > 0) ctx.globalAlpha = 0.6;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 12, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Faint violet rim-light so the wolf reads against the dark.
    ctx.fillStyle = 'rgba(176,108,255,0.30)';
    ctx.beginPath();
    ctx.ellipse(x, y + bob * 0.3, 30, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: shadow wolf, dark fur with violet eyes.
    ctx.fillStyle = '#3a3348';
    ctx.beginPath();
    ctx.ellipse(x, y + bob * 0.3, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    const faceDir = Math.sign(w.x - (w.tx || w.x)) || 1;
    ctx.beginPath();
    ctx.arc(x + faceDir * 22, y - 6 + bob * 0.3, 10, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.beginPath();
    ctx.moveTo(x + faceDir * 16, y - 14);
    ctx.lineTo(x + faceDir * 20, y - 26);
    ctx.lineTo(x + faceDir * 26, y - 14);
    ctx.closePath();
    ctx.fill();
    // Tail.
    ctx.strokeStyle = '#23202e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x - 22, y);
    ctx.quadraticCurveTo(x - 34, y - 8 + Math.sin(t * 5 + w.phase) * 5, x - 30, y - 16);
    ctx.stroke();
    // Glowing eyes.
    ctx.fillStyle = '#c98aff';
    ctx.beginPath();
    ctx.arc(x + faceDir * 26, y - 8 + bob * 0.3, 3.4, 0, Math.PI * 2);
    ctx.arc(x + faceDir * 20, y - 8 + bob * 0.3, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // HP pips.
    if (w.hp < w.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 18, y - 32, 36, 5);
      ctx.fillStyle = '#c65cff';
      ctx.fillRect(x - 18, y - 32, 36 * (w.hp / w.maxHp), 5);
    }
    ctx.restore();
  }
}

/** Night darkness + firelight, drawn on a separate layer so the light holes
 *  only cut the darkness — never the world underneath. */
const lightLayer = document.createElement('canvas');
lightLayer.width = VW;
lightLayer.height = VH;
export function drawLighting(ctx, darkness, lights, cam) {
  if (darkness <= 0.02) return;
  const lctx = lightLayer.getContext('2d');
  lctx.clearRect(0, 0, VW, VH);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(6, 8, 26, ${darkness})`;
  lctx.fillRect(0, 0, VW, VH);
  // Punch holes of warm light out of the darkness layer only.
  lctx.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const x = l.x - cam.x, y = l.y - cam.y;
    const g = lctx.createRadialGradient(x, y, 10, x, y, l.r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, l.r, 0, Math.PI * 2);
    lctx.fill();
  }
  ctx.drawImage(lightLayer, 0, 0);
  // Warm tint inside the light.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const x = l.x - cam.x, y = l.y - cam.y;
    const g = ctx.createRadialGradient(x, y, 4, x, y, l.r * 0.8);
    g.addColorStop(0, 'rgba(255,170,60,0.20)');
    g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, l.r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawHUD(ctx, state) {
  const { player, clock, structures, messages, objective } = state;
  // Top bar.
  ctx.fillStyle = 'rgba(10,10,14,0.72)';
  ctx.fillRect(0, 0, VW, 64);
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${clock.day} — ${clock.isNight ? '🌙 Night' : '☀️ Day'} ${clock.isNight ? `Night ${clock.day} of ${3}` : ''}`, 16, 28);
  ctx.fillStyle = '#d8c9a3';
  ctx.font = '15px "Trebuchet MS", sans-serif';
  ctx.fillText(objective, 16, 50);
  // Day/night dial.
  const cx = VW - 120, cy = 32;
  ctx.strokeStyle = '#d8c9a3';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.stroke();
  const ang = -Math.PI / 2 + clock.phaseT * Math.PI * 2;
  ctx.fillStyle = clock.isNight ? '#b06cff' : '#ffd34d';
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8c9a3';
  ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText(clock.isNight ? 'Night falls' : 'Daylight', cx + 30, cy + 5);
  // Vitals.
  bar(ctx, 16, 76, 220, 16, player.health / 100, '#d94f3d', '❤ HP', Math.ceil(player.health));
  bar(ctx, 16, 98, 220, 16, player.hunger / 100, '#e8a13a', '🍗 Hunger', Math.ceil(player.hunger));
  bar(ctx, 16, 120, 220, 16, player.warmth / 100, '#4f9ed9', '🔥 Warmth', Math.ceil(player.warmth));
  // Inventory (bottom-left, 6 slots).
  const slot = 62, gap = 8;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#d8c9a3';
  ctx.fillText('INVENTORY  (E: eat)', 16, VH - 96);
  INV_SLOTS.forEach((s, i) => {
    const x = 16 + i * (slot + gap);
    const y = VH - 88;
    ctx.fillStyle = 'rgba(10,10,14,0.72)';
    ctx.fillRect(x, y, slot, slot);
    ctx.strokeStyle = '#4a3d28';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, slot, slot);
    ctx.font = '26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.icon, x + slot / 2, y + 32);
    ctx.font = 'bold 14px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffd34d';
    ctx.fillText(String(player.inv[s.key] || 0), x + slot / 2, y + 54);
    ctx.font = '10px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#d8c9a3';
    ctx.fillText(s.label, x + slot / 2, y + 74);
  });
  // Craft bar (bottom-right).
  const craftX = VW - 430;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#d8c9a3';
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText('BUILD', craftX, VH - 96);
  Object.values(RECIPES).forEach((r, i) => {
    const x = craftX + i * 106;
    const y = VH - 88;
    const afford = Object.entries(r.cost).every(([k, v]) => (player.inv[k] || 0) >= v);
    ctx.fillStyle = afford ? 'rgba(46,90,40,0.85)' : 'rgba(10,10,14,0.72)';
    ctx.fillRect(x, y, 100, 62);
    ctx.strokeStyle = afford ? '#7ac74f' : '#4a3d28';
    ctx.strokeRect(x, y, 100, 62);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.fillText(`[${r.key}] ${r.name}`, x + 6, y + 16);
    ctx.fillStyle = '#d8c9a3';
    ctx.font = '10px "Trebuchet MS", sans-serif';
    const parts = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`);
    ctx.fillText(parts.slice(0, 2).join(' + '), x + 6, y + 31);
    if (parts.length > 2) ctx.fillText(parts.slice(2).join(' + '), x + 6, y + 44);
    ctx.fillText(r.desc.split('.')[0], x + 6, y + 57);
  });
  // Message log (above inventory, left).
  ctx.font = '14px "Trebuchet MS", sans-serif';
  messages.slice(-4).forEach((m, i) => {
    ctx.fillStyle = 'rgba(10,10,14,0.6)';
    const w = ctx.measureText(m).width + 16;
    ctx.fillRect(16, VH - 170 - i * 24, w, 20);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(m, 24, VH - 155 - i * 24);
  });
  // Structures count.
  const fires = structures.filter((s) => s.kind === 'campfire').length;
  const walls = structures.filter((s) => s.kind === 'wall').length;
  const beacon = structures.some((s) => s.kind === 'beacon');
  ctx.textAlign = 'right';
  ctx.fillStyle = '#d8c9a3';
  ctx.font = '14px "Trebuchet MS", sans-serif';
  ctx.fillText(`🔥 ${fires} campfire${fires === 1 ? '' : 's'}   🧱 ${walls} walls   📡 beacon ${beacon ? 'LIT' : '—'}`, VW - 16, 88);
  ctx.textAlign = 'left';
}

/** Full-screen overlay: title, pause, win, lose. */
export function drawScreen(ctx, kind, state) {
  ctx.fillStyle = kind === 'title' ? 'rgba(8,10,18,0.82)' : 'rgba(8,10,18,0.78)';
  ctx.fillRect(0, 0, VW, VH);
  ctx.textAlign = 'center';
  if (kind === 'title') {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
    ctx.fillText('SURVIVE NIGHT', VW / 2, 190);
    ctx.fillStyle = '#d8c9a3';
    ctx.font = '22px "Trebuchet MS", sans-serif';
    ctx.fillText('The last survivor on the island of Emberfall', VW / 2, 232);
    ctx.font = '18px "Trebuchet MS", sans-serif';
    ctx.fillText('Gather by day. Keep the fire burning. Hold out through 3 nights.', VW / 2, 268);
    ctx.fillText('Build the Signal Beacon and live to the dawn of Night 3 — rescue comes.', VW / 2, 296);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '17px "Trebuchet MS", sans-serif';
    ctx.fillText('WASD / arrows — move      Click — chop · mine · pick · fight      E — eat', VW / 2, 360);
    ctx.fillText('1 campfire · 2 torch · 3 wall · 4 beacon      P pause · M mute', VW / 2, 390);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.fillText('— Click or press Enter to begin —', VW / 2, 470);
    ctx.fillStyle = '#8a8172';
    ctx.font = '14px "Trebuchet MS", sans-serif';
    ctx.fillText('An original game. No network, no tracking — just you, the island, and the dark.', VW / 2, 540);
  } else if (kind === 'pause') {
    ctx.fillStyle = '#ffd34d';
    ctx.font = 'bold 48px "Trebuchet MS", sans-serif';
    ctx.fillText('PAUSED', VW / 2, VH / 2 - 20);
    ctx.fillStyle = '#d8c9a3';
    ctx.font = '20px "Trebuchet MS", sans-serif';
    ctx.fillText('Press P to keep surviving', VW / 2, VH / 2 + 24);
  } else if (kind === 'win') {
    ctx.fillStyle = '#7ac74f';
    ctx.font = 'bold 56px "Trebuchet MS", sans-serif';
    ctx.fillText('RESCUED!', VW / 2, 260);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '22px "Trebuchet MS", sans-serif';
    ctx.fillText(`You lit the beacon and lived to dawn. Nights survived: ${state.nightsSurvived}`, VW / 2, 310);
    ctx.fillText(`Wolves driven off: ${state.wolvesSlain}   ·   Resources gathered: ${state.gathered}`, VW / 2, 346);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillText('Press R to play again', VW / 2, 420);
  } else if (kind === 'lose') {
    ctx.fillStyle = '#d94f3d';
    ctx.font = 'bold 56px "Trebuchet MS", sans-serif';
    ctx.fillText('THE NIGHT TOOK YOU', VW / 2, 260);
    ctx.fillStyle = '#d8c9a3';
    ctx.font = '22px "Trebuchet MS", sans-serif';
    ctx.fillText(state.deathCause || 'Your strength gave out on Emberfall.', VW / 2, 310);
    ctx.fillText(`You reached Day ${state.clock.day}${state.clock.isNight ? ' (night)' : ''} · Wolves driven off: ${state.wolvesSlain}`, VW / 2, 346);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    ctx.fillText('Press R to try again', VW / 2, 420);
  }
  ctx.textAlign = 'left';
}
