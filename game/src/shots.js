// shots.js — deterministic scenes for screenshots: ?shot=title|day|night|win
// Each scene sets the game state to a fixed, readable moment and freezes the clock
// so a screenshot captures the game at its best. Used only by the maker.

import { makeIsland, DAY_LEN, NIGHT_LEN } from './world.js';
import { makePlayer } from './player.js';
import { spawnPack } from './enemies.js';

export const SHOT_NAMES = ['title', 'day', 'night', 'win'];

/** Build a full game state for the named shot. `rng` is a seeded function. */
export function stateForShot(name, rng) {
  const island = makeIsland(20261130);
  const player = makePlayer();
  const structures = [];
  const messages = [];
  const base = {
    island, player, structures, messages,
    wolves: [], time: 0, screen: 'play',
    paused: false, nightsSurvived: 0, wolvesSlain: 0, gathered: 0,
    deathCause: '', shot: name, frozen: true,
  };
  if (name === 'title') {
    base.screen = 'title';
    base.time = 30;
    player.x = 1200; player.y = 900;
    structures.push({ kind: 'campfire', x: 1130, y: 830, lit: true, hp: Infinity, born: 0 });
    structures.push({ kind: 'wall', x: 1060, y: 880, lit: false, hp: 5, born: 0 });
    player.inv = { wood: 14, stone: 9, fiber: 7, berries: 5, herbs: 2, meat: 1 };
    return base;
  }
  if (name === 'day') {
    base.time = 40; // mid-afternoon, bright and busy
    player.x = 1150; player.y = 950;
    player.inv = { wood: 11, stone: 6, fiber: 5, berries: 4, herbs: 1, meat: 0 };
    structures.push({ kind: 'campfire', x: 1080, y: 900, lit: true, hp: Infinity, born: 0 });
    structures.push({ kind: 'wall', x: 1010, y: 960, lit: false, hp: 5, born: 0 });
    structures.push({ kind: 'wall', x: 1290, y: 960, lit: false, hp: 5, born: 0 });
    messages.push('Chopped pine +2 wood', 'Picked berries +3', 'Built a campfire');
    base.gathered = 19;
    return base;
  }
  if (name === 'night') {
    base.time = DAY_LEN + 26; // deep into night 1
    base.nightsSurvived = 0;
    player.x = 1180; player.y = 930;
    player.torch = true; player.torchTime = 60;
    player.inv = { wood: 9, stone: 8, fiber: 4, berries: 2, herbs: 2, meat: 1 };
    player.health = 82; player.hunger = 64; player.warmth = 71;
    structures.push({ kind: 'campfire', x: 1120, y: 880, lit: true, hp: Infinity, born: 0 });
    structures.push({ kind: 'wall', x: 1030, y: 900, lit: false, hp: 5, born: 0 });
    structures.push({ kind: 'wall', x: 1330, y: 900, lit: false, hp: 5, born: 0 });
    const pack = spawnPack(1, 2400, 1800, rng);
    pack[0].x = 1330; pack[0].y = 900; pack[0].state = 'circle';
    pack[1].x = 1010; pack[1].y = 1080; pack[1].state = 'chase';
    base.wolves = pack;
    messages.push('Night falls — wolves are near!', 'The campfire keeps them at bay');
    base.gathered = 34;
    return base;
  }
  // win
  base.time = (DAY_LEN + NIGHT_LEN) * 3; // dawn after night 3
  base.screen = 'win';
  base.nightsSurvived = 3;
  base.wolvesSlain = 5;
  base.gathered = 61;
  player.x = 1180; player.y = 900;
  player.inv = { wood: 4, stone: 2, fiber: 1, berries: 3, herbs: 1, meat: 2 };
  structures.push({ kind: 'campfire', x: 1100, y: 860, lit: true, hp: Infinity, born: 0 });
  structures.push({ kind: 'beacon', x: 1280, y: 820, lit: true, hp: Infinity, born: 0 });
  structures.push({ kind: 'wall', x: 1020, y: 940, lit: false, hp: 5, born: 0 });
  messages.push('Signal Beacon lit!', 'Rescue is coming at dawn');
  return base;
}
