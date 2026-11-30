// world.js — the island of Emberfall: terrain, resource nodes and the day/night clock.
// Everything here is pure data + small helpers; main.js owns the game state that uses it.

export const WORLD_W = 2400;
export const WORLD_H = 1800;
export const DAY_LEN = 75; // seconds of daylight
export const NIGHT_LEN = 55; // seconds of night
export const TOTAL_NIGHTS = 3;

export const NODE_KINDS = {
  tree:   { label: 'Pine',    hp: 3, yields: { wood: 2 }, color: '#2e6b34', trunk: '#6b4a2b' },
  rock:   { label: 'Rock',    hp: 4, yields: { stone: 2 }, color: '#8a8f96', trunk: '#5d6167' },
  bush:   { label: 'Shrub',   hp: 2, yields: { fiber: 2 }, color: '#5c8a3c', trunk: '#4a6b2f' },
  berry:  { label: 'Berries', hp: 2, yields: { berries: 3 }, color: '#7a3b8f', trunk: '#3f6b2a' },
  herb:   { label: 'Herbs',   hp: 1, yields: { herbs: 2 }, color: '#4f9e6b', trunk: '#2f6b4a' },
};

/** Deterministic-ish island: seeded scatter so every run feels familiar but not identical. */
export function makeIsland(seed) {
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const nodes = [];
  const place = (kind, count, margin) => {
    for (let i = 0; i < count; i++) {
      const x = margin + rnd() * (WORLD_W - margin * 2);
      const y = margin + rnd() * (WORLD_H - margin * 2);
      nodes.push({ id: nodes.length, kind, x, y, hp: NODE_KINDS[kind].hp, maxHp: NODE_KINDS[kind].hp, sway: rnd() * Math.PI * 2 });
    }
  };
  place('tree', 46, 90);
  place('rock', 30, 90);
  place('bush', 34, 90);
  place('berry', 22, 110);
  place('herb', 16, 110);

  // A small pond and a ruined stone circle as landmarks.
  const pond = { x: WORLD_W * 0.72, y: WORLD_H * 0.3, r: 150 };
  const circle = { x: WORLD_W * 0.24, y: WORLD_H * 0.68, r: 90 };
  // Keep nodes out of the pond.
  for (const n of nodes) {
    const dx = n.x - pond.x, dy = n.y - pond.y;
    const d = Math.hypot(dx, dy);
    if (d < pond.r + 40) {
      const push = (pond.r + 40 - d) || 1;
      n.x += (dx / (d || 1)) * push;
      n.y += (dy / (d || 1)) * push;
    }
  }
  return { nodes, pond, circle, seed };
}

/** Clock: t counts seconds since dawn of day 1. Returns phase info for HUD + lighting. */
export function clockAt(t) {
  const cycle = DAY_LEN + NIGHT_LEN;
  const day = Math.floor(t / cycle) + 1;
  const inCycle = t % cycle;
  const isNight = inCycle >= DAY_LEN;
  const phaseT = isNight ? (inCycle - DAY_LEN) / NIGHT_LEN : inCycle / DAY_LEN;
  // 0 = high noon, 1 = deep night. Smooth dusk/dawn ramps.
  let darkness;
  if (!isNight) {
    darkness = phaseT < 0.75 ? 0.08 : 0.08 + ((phaseT - 0.75) / 0.25) * 0.55;
  } else {
    darkness = phaseT < 0.12 ? 0.63 + (phaseT / 0.12) * 0.3 : phaseT > 0.85 ? 0.93 - ((phaseT - 0.85) / 0.15) * 0.85 : 0.93;
  }
  return { day, isNight, phaseT, darkness, cycleT: inCycle };
}

/** Nodes within reach of a point (used by the interact action). */
export function nodesNear(nodes, x, y, radius) {
  let best = null;
  let bestD = radius;
  for (const n of nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

/** Distance from a point to the nearest lit campfire (warmth + wolf fear). */
export function nearestFire(structures, x, y) {
  let best = Infinity;
  for (const s of structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    best = Math.min(best, Math.hypot(s.x - x, s.y - y));
  }
  return best;
}
