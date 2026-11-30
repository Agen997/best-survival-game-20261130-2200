// enemies.js — shadow wolves: they prowl the dark, circle firelight, and hunt the survivor.

export const WOLF_SPEED = 150;
export const WOLF_BITE = 9;
export const WOLF_HP = 3;

/** Spawn a pack for the night. Count grows each night: 2, 3, then 4. */
export function spawnPack(night, worldW, worldH, rng) {
  const count = night + 1;
  const wolves = [];
  for (let i = 0; i < count; i++) {
    const edge = Math.floor(rng() * 4);
    let x, y;
    if (edge === 0) { x = rng() * worldW; y = 60; }
    else if (edge === 1) { x = rng() * worldW; y = worldH - 60; }
    else if (edge === 2) { x = 60; y = rng() * worldH; }
    else { x = worldW - 60; y = rng() * worldH; }
    wolves.push({
      x, y, hp: WOLF_HP, maxHp: WOLF_HP,
      state: 'stalk', // stalk | circle | chase | flee
      biteCd: 0, howlCd: rng() * 4, phase: rng() * Math.PI * 2,
      flash: 0, dead: false,
    });
  }
  return wolves;
}

/**
 * One wolf's brain, per frame.
 * - Far away: stalk toward the player.
 * - Near a lit campfire: circle it, afraid to cross the light.
 * - Close to the player and no fire nearby: chase and bite.
 * - Hurt badly: flee into the dark.
 */
export function updateWolf(w, player, fireDist, structures, dt) {
  if (w.dead) return;
  const dx = player.x - w.x;
  const dy = player.y - w.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist;

  if (w.hp <= 1) w.state = 'flee';
  else if (fireDist < 200 && dist < 420) w.state = 'circle';
  else if (dist < 560) w.state = 'chase';
  else w.state = 'stalk';

  let speed = WOLF_SPEED;
  let mx = 0, my = 0;
  if (w.state === 'flee') {
    speed = WOLF_SPEED * 1.35;
    mx = -ux; my = -uy;
  } else if (w.state === 'circle') {
    // Orbit the player at ~240px, tangent + a gentle pull toward that ring.
    const tangX = -uy, tangY = ux;
    const radial = dist - 240;
    mx = tangX * 0.8 + ux * (radial > 0 ? 0.5 : -0.5);
    my = tangY * 0.8 + uy * (radial > 0 ? 0.5 : -0.5);
    speed = WOLF_SPEED * 0.75;
  } else if (w.state === 'chase') {
    mx = ux; my = uy;
    speed = WOLF_SPEED * 1.08;
  } else {
    mx = ux; my = uy;
    speed = WOLF_SPEED * 0.55;
  }
  const len = Math.hypot(mx, my) || 1;
  w.x += (mx / len) * speed * dt;
  w.y += (my / len) * speed * dt;
  w.phase += dt * 9;

  // Walls stop wolves too.
  for (const s of structures) {
    if (s.kind !== 'wall') continue;
    const sdx = w.x - s.x, sdy = w.y - s.y;
    const sd = Math.hypot(sdx, sdy);
    if (sd > 0 && sd < 56) {
      w.x = s.x + (sdx / sd) * 56;
      w.y = s.y + (sdy / sd) * 56;
    }
  }

  if (w.biteCd > 0) w.biteCd -= dt;
  if (w.howlCd > 0) w.howlCd -= dt;
  if (w.flash > 0) w.flash -= dt;
}

/** A wolf bite: true when it lands on the player this frame. */
export function wolfBite(w, player) {
  if (w.dead || w.biteCd > 0) return false;
  const d = Math.hypot(player.x - w.x, player.y - w.y);
  if (d < 46) {
    w.biteCd = 1.1;
    return true;
  }
  return false;
}

/** Hit a wolf with the axe. Returns 'hit' | 'kill' | 'miss'. */
export function hitWolf(wolves, x, y, radius) {
  for (const w of wolves) {
    if (w.dead) continue;
    if (Math.hypot(w.x - x, w.y - y) < radius + 26) {
      w.hp -= 1;
      w.flash = 0.25;
      if (w.hp <= 0) { w.dead = true; return 'kill'; }
      return 'hit';
    }
  }
  return 'miss';
}
