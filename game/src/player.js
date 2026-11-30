// player.js — the survivor: movement, vitals (health / hunger / warmth) and inventory.

import { WORLD_W, WORLD_H } from './world.js';

export const PLAYER_SPEED = 215; // px per second
export const PLAYER_RADIUS = 20;

/** Fresh survivor state, spawned at the island's south clearing. */
export function makePlayer() {
  return {
    x: WORLD_W / 2,
    y: WORLD_H - 260,
    vx: 0, vy: 0,
    facing: 1, // -1 left, 1 right
    walkPhase: 0,
    moving: false,
    health: 100,
    hunger: 100,
    warmth: 100,
    torch: false,
    torchTime: 0,
    inv: { wood: 0, stone: 0, fiber: 0, berries: 2, herbs: 0, meat: 0 },
    swing: 0, // axe-swing animation timer
    hurtFlash: 0,
    eatFlash: 0,
  };
}

export const INV_SLOTS = [
  { key: 'wood',    label: 'Wood',    icon: '🪵' },
  { key: 'stone',   label: 'Stone',   icon: '🪨' },
  { key: 'fiber',   label: 'Fiber',   icon: '🌿' },
  { key: 'berries', label: 'Berries', icon: '🫐' },
  { key: 'herbs',   label: 'Herbs',   icon: '🌱' },
  { key: 'meat',    label: 'Meat',    icon: '🍖' },
];

export function invTotal(p) {
  return Object.values(p.inv).reduce((a, b) => a + b, 0);
}

/** Move the player with WASD/arrows, clamped to the island, pushing out of walls. */
export function movePlayer(p, keys, dt, structures) {
  let mx = 0, my = 0;
  if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
  if (keys.has('d') || keys.has('arrowright')) mx += 1;
  if (keys.has('w') || keys.has('arrowup')) my -= 1;
  if (keys.has('s') || keys.has('arrowdown')) my += 1;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    mx /= len; my /= len;
    p.moving = true;
    p.walkPhase += dt * 11;
    if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  } else {
    p.moving = false;
  }
  p.x += mx * PLAYER_SPEED * dt;
  p.y += my * PLAYER_SPEED * dt;
  // Island bounds.
  p.x = Math.max(40, Math.min(WORLD_W - 40, p.x));
  p.y = Math.max(60, Math.min(WORLD_H - 40, p.y));
  // Solid walls block movement.
  for (const s of structures) {
    if (s.kind !== 'wall') continue;
    const dx = p.x - s.x, dy = p.y - s.y;
    const d = Math.hypot(dx, dy);
    const min = 44 + PLAYER_RADIUS;
    if (d > 0 && d < min) {
      p.x = s.x + (dx / d) * min;
      p.y = s.y + (dy / d) * min;
    }
  }
  if (p.swing > 0) p.swing -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;
  if (p.eatFlash > 0) p.eatFlash -= dt;
  if (p.torch) {
    p.torchTime -= dt;
    if (p.torchTime <= 0) p.torch = false;
  }
}

/**
 * Vitals tick. Returns a list of event strings for the message log.
 * - Hunger drains always (faster at night); at 0 it eats health.
 * - Warmth drains at night away from fire, refills near fire / by day.
 * - Fed + warm + not freezing slowly heals.
 */
export function tickVitals(p, isNight, fireDist, dt) {
  const events = [];
  p.hunger = Math.max(0, p.hunger - dt * (isNight ? 1.15 : 0.8));
  if (isNight) {
    if (fireDist < 260) p.warmth = Math.min(100, p.warmth + dt * 14);
    else p.warmth = Math.max(0, p.warmth - dt * 2.6);
  } else {
    p.warmth = Math.min(100, p.warmth + dt * 6);
  }
  if (p.hunger <= 0) p.health -= dt * 2.2;
  if (p.warmth <= 0) p.health -= dt * 3.0;
  if (p.hunger > 55 && p.warmth > 55 && p.health > 0 && p.health < 100) {
    p.health = Math.min(100, p.health + dt * 1.6);
  }
  if (p.hunger <= 0 && p.health > 0) events.push('starving');
  if (p.warmth <= 0 && p.health > 0) events.push('freezing');
  p.health = Math.max(0, p.health);
  return events;
}

/** Eat the best food on hand. Returns a message or null. */
export function eatFood(p) {
  if (p.inv.berries > 0) {
    p.inv.berries -= 1;
    p.hunger = Math.min(100, p.hunger + 26);
    p.health = Math.min(100, p.health + 4);
    p.eatFlash = 0.6;
    return 'Ate berries (+26 hunger)';
  }
  if (p.inv.meat > 0) {
    p.inv.meat -= 1;
    p.hunger = Math.min(100, p.hunger + 45);
    p.health = Math.min(100, p.health + 8);
    p.eatFlash = 0.6;
    return 'Ate roasted wolf-meat (+45 hunger)';
  }
  if (p.inv.herbs > 0) {
    p.inv.herbs -= 1;
    p.health = Math.min(100, p.health + 18);
    p.eatFlash = 0.6;
    return 'Chewed herbs (+18 health)';
  }
  return null;
}

/** Hurt the player (wolf bite). Returns true if this killed them. */
export function hurtPlayer(p, amount) {
  p.health = Math.max(0, p.health - amount);
  p.hurtFlash = 0.45;
  return p.health <= 0;
}
