// craft.js — recipes: what the survivor builds from what they gather.

export const RECIPES = {
  campfire: {
    key: '1', name: 'Campfire', cost: { wood: 5, stone: 3 },
    desc: 'Light + warmth. Wolves fear its glow.',
    radius: 260,
  },
  torch: {
    key: '2', name: 'Torch', cost: { wood: 2, fiber: 1 },
    desc: 'Carried light (90s).',
    radius: 190,
  },
  wall: {
    key: '3', name: 'Log Wall', cost: { wood: 8 },
    desc: 'Blocks wolves. Build a ring.',
    radius: 0,
  },
  beacon: {
    key: '4', name: 'Beacon', cost: { wood: 10, stone: 6, fiber: 4 },
    desc: 'Rescue at dawn.',
    radius: 0,
  },
};

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([k, v]) => (inv[k] || 0) >= v);
}

export function missingCost(inv, cost) {
  return Object.entries(cost)
    .filter(([k, v]) => (inv[k] || 0) < v)
    .map(([k, v]) => `${v - (inv[k] || 0)} ${k}`)
    .join(', ');
}

export function payCost(inv, cost) {
  for (const [k, v] of Object.entries(cost)) inv[k] -= v;
}

/** Place a built structure on the island. Walls snap a little away from the player. */
export function buildStructure(kind, x, y, structures) {
  const s = { kind, x, y, lit: kind === 'campfire', hp: kind === 'wall' ? 5 : Infinity, born: 0 };
  structures.push(s);
  return s;
}

/** Structures the player can stand near: campfire light radius for warmth/wolves. */
export function structureRadius(s) {
  if (s.kind === 'campfire') return RECIPES.campfire.radius;
  return 0;
}
