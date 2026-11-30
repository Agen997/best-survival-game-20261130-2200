// main.js — Survive Night: boot, game loop, input, rules, win/lose.
// The last survivor on the island of Emberfall: gather by day, keep the fire
// burning, hold out through three nights, light the beacon and live to dawn.

import { makeIsland, clockAt, nodesNear, nearestFire, DAY_LEN, NIGHT_LEN, TOTAL_NIGHTS, WORLD_W, WORLD_H } from './world.js';
import { makePlayer, movePlayer, tickVitals, eatFood, hurtPlayer } from './player.js';
import { spawnPack, updateWolf, wolfBite, hitWolf } from './enemies.js';
import { RECIPES, canAfford, missingCost, payCost, buildStructure } from './craft.js';
import { cameraFor, drawWorld, drawStructures, drawPlayer, drawWolves, drawLighting, drawHUD, drawScreen } from './render.js';
import { sfx, toggleMute } from './audio.js';
import { stateForShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function seededRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function freshState() {
  const rng = seededRng((Date.now() % 100000) + 7);
  return {
    island: makeIsland(Math.floor(rng() * 1e9)),
    player: makePlayer(),
    structures: [],
    wolves: [],
    messages: ['Welcome to Emberfall. Gather wood, stone and berries before dark.'],
    time: 0,
    screen: 'title',
    paused: false,
    nightsSurvived: 0,
    wolvesSlain: 0,
    gathered: 0,
    deathCause: '',
    shot: null,
    frozen: false,
    rng,
    nightSpawned: 0,
    duskPlayed: false,
  };
}

let state = freshState();

// Screenshot mode: ?shot=title|day|night|win freezes a staged scene.
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) {
  const rng = seededRng(20261130);
  state = stateForShot(shotName, rng);
  state.rng = rng;
  state.nightSpawned = state.wolves.length > 0 ? 1 : 0;
}

const keys = new Set();
let mouse = { x: 0, y: 0, down: false };

function log(msg) {
  state.messages.push(msg);
  if (state.messages.length > 8) state.messages.shift();
}

function objectiveFor() {
  const c = clockAt(state.time);
  if (state.structures.some((s) => s.kind === 'beacon')) {
    return c.isNight ? 'Beacon lit — survive the night, rescue comes at dawn!' : 'Beacon lit — hold on until dawn!';
  }
  if (c.day >= TOTAL_NIGHTS && c.isNight) return 'Last night! Light the beacon (4) and survive to dawn.';
  if (c.isNight) return `Night ${c.day} of ${TOTAL_NIGHTS} — stay near fire, watch for wolves.`;
  return `Day ${c.day} — gather & build. Night ${c.day} comes soon.`;
}

function tryBuild(kind) {
  const r = RECIPES[kind];
  const p = state.player;
  if (!canAfford(p.inv, r.cost)) {
    log(`Need ${missingCost(p.inv, r.cost)} for ${r.name}`);
    sfx.denied();
    return;
  }
  payCost(p.inv, r.cost);
  if (kind === 'torch') {
    p.torch = true;
    p.torchTime = 90;
    log('Lit a torch (90s of carried light)');
  } else {
    const ox = p.facing * 70;
    buildStructure(kind, p.x + ox, p.y + 30, state.structures);
    log(kind === 'beacon' ? 'Signal Beacon built — light it by surviving to dawn!' : `Built ${r.name}`);
  }
  sfx.craft();
}

function interactAt(wx, wy) {
  const p = state.player;
  p.swing = 0.35;
  // Wolves first: the axe is also a weapon.
  const res = hitWolf(state.wolves, wx, wy, 70);
  if (res === 'kill') {
    state.wolvesSlain++;
    p.inv.meat += 2;
    log('Wolf driven off! +2 wolf-meat');
    sfx.wolfDie();
    return;
  }
  if (res === 'hit') { sfx.hit(); return; }
  // Then the nearest resource node.
  const node = nodesNear(state.island.nodes, wx, wy, 90);
  if (!node) return;
  node.hp -= 1;
  sfx.chop();
  if (node.hp <= 0) {
    const yields = { tree: 'wood', rock: 'stone', bush: 'fiber', berry: 'berries', herb: 'herbs' }[node.kind];
    const amount = node.kind === 'tree' ? 3 : node.kind === 'rock' ? 3 : node.kind === 'berry' ? 4 : 2;
    p.inv[yields] = (p.inv[yields] || 0) + amount;
    state.gathered += amount;
    log(`${node.kind === 'tree' ? 'Chopped pine' : node.kind === 'rock' ? 'Mined rock' : node.kind === 'berry' ? 'Picked berries' : node.kind === 'herb' ? 'Gathered herbs' : 'Cut shrub'} +${amount} ${yields}`);
    sfx.pickup();
  }
}

function startGame() {
  if (state.screen !== 'title') return;
  state.screen = 'play';
  log('Day 1 — gather before dark!');
  sfx.dawn();
}

function resetGame() {
  state = freshState();
  state.screen = 'play';
  log('A new dawn on Emberfall. Gather before dark!');
}

// ---- input ----
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'enter' && state.screen === 'title') { startGame(); return; }
  if ((k === 'r') && (state.screen === 'win' || state.screen === 'lose')) { resetGame(); return; }
  if (k === 'p' && state.screen === 'play') { state.paused = !state.paused; return; }
  if (k === 'm') { log(toggleMute() ? 'Sound muted' : 'Sound on'); return; }
  if (state.screen !== 'play' || state.paused) return;
  if (k === 'e') {
    const msg = eatFood(state.player);
    if (msg) { log(msg); sfx.eat(); } else { log('Nothing to eat — pick berries first'); sfx.denied(); }
    return;
  }
  const recipe = Object.entries(RECIPES).find(([, r]) => r.key === k);
  if (recipe) { tryBuild(recipe[0]); return; }
  keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('mousemove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
  mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
});
canvas.addEventListener('mousedown', (e) => {
  if (state.screen === 'title') { startGame(); return; }
  if (state.screen !== 'play' || state.paused) return;
  const cam = cameraFor(state.player);
  interactAt(mouse.x + cam.x, mouse.y + cam.y);
  mouse.down = true;
});
addEventListener('mouseup', () => { mouse.down = false; });

// ---- update ----
function update(dt) {
  if (state.screen !== 'play' || state.paused || state.frozen) return;
  const p = state.player;
  const c = clockAt(state.time);
  movePlayer(p, keys, dt, state.structures);
  const fireDist = nearestFire(state.structures, p.x, p.y);
  const vitals = tickVitals(p, c.isNight, fireDist, dt);
  if (vitals.includes('starving') && Math.random() < dt * 0.2) log('You are starving — eat something!');
  if (vitals.includes('freezing') && Math.random() < dt * 0.2) log('You are freezing — get to a fire!');

  // Dusk / dawn cues.
  if (c.isNight && !state.duskPlayed) {
    state.duskPlayed = true;
    log(`Night ${c.day} falls — wolves are near!`);
    sfx.dusk();
  }
  if (!c.isNight && state.duskPlayed) {
    state.duskPlayed = false;
    if (c.day > 1) {
      state.nightsSurvived = c.day - 1;
      log(`Dawn of Day ${c.day} — you survived the night!`);
      sfx.dawn();
    }
  }
  // Spawn the night's pack once.
  if (c.isNight && state.nightSpawned !== c.day) {
    state.nightSpawned = c.day;
    const pack = spawnPack(c.day, WORLD_W, WORLD_H, state.rng);
    state.wolves.push(...pack);
    log(`Howls in the dark — ${pack.length} shadow wolves!`);
    sfx.howl();
  }
  // Wolves.
  for (const w of state.wolves) {
    w.tx = p.x;
    updateWolf(w, p, fireDist, state.structures, dt);
    if (wolfBite(w, p)) {
      if (hurtPlayer(p, 9)) {
        state.deathCause = 'Torn apart by shadow wolves in the dark.';
        state.screen = 'lose';
        sfx.lose();
      } else {
        log('A wolf bit you! (-9 HP)');
        sfx.hurt();
      }
    }
    if (w.howlCd <= 0 && c.isNight && Math.hypot(w.x - p.x, w.y - p.y) < 500) {
      w.howlCd = 6 + state.rng() * 6;
      sfx.howl();
    }
  }
  // Drop slain wolves; the pack melts away at dawn.
  state.wolves = state.wolves.filter((w) => !w.dead);
  if (!c.isNight) state.wolves = [];

  state.time += dt;

  // Win: beacon built and dawn after the third night.
  const finalClock = clockAt(state.time);
  if (state.structures.some((s) => s.kind === 'beacon') && finalClock.day > TOTAL_NIGHTS && !finalClock.isNight) {
    state.nightsSurvived = TOTAL_NIGHTS;
    state.screen = 'win';
    sfx.win();
    return;
  }
  // Lose: vitals hit zero.
  if (p.health <= 0) {
    if (!state.deathCause) {
      state.deathCause = p.hunger <= 0 ? 'Starved on Emberfall.' : p.warmth <= 0 ? 'Froze in the cold dark.' : 'Your strength gave out.';
    }
    state.screen = 'lose';
    sfx.lose();
  }
}

// ---- render ----
function render(t) {
  const c = clockAt(state.time);
  const cam = cameraFor(state.player);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawWorld(ctx, state.island, cam, t);
  drawStructures(ctx, state.structures, cam, t);
  drawWolves(ctx, state.wolves, cam, t);
  drawPlayer(ctx, state.player, cam, t);
  // Firelight sources.
  const lights = [];
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.lit) lights.push({ x: s.x, y: s.y, r: 250 });
    if (s.kind === 'beacon') lights.push({ x: s.x, y: s.y, r: 300 });
  }
  if (state.player.torch) lights.push({ x: state.player.x, y: state.player.y, r: 190 });
  drawLighting(ctx, state.screen === 'title' ? 0.25 : c.darkness, lights, cam);
  if (state.screen === 'play' || state.screen === 'pause') {
    drawHUD(ctx, { player: state.player, clock: c, structures: state.structures, messages: state.messages, objective: objectiveFor() });
  }
  if (state.screen === 'title') drawScreen(ctx, 'title', state);
  else if (state.paused) drawScreen(ctx, 'pause', state);
  else if (state.screen === 'win') drawScreen(ctx, 'win', { ...state, clock: c });
  else if (state.screen === 'lose') drawScreen(ctx, 'lose', { ...state, clock: c });
}

// ---- loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
