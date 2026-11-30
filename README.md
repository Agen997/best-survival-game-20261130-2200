# Survive Night

[![Survive Night](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/Agen997/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/Agen997/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

**Survive Night** is an original island-survival game for the
[best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200)
bounty. You are the last survivor on the island of Emberfall: gather by day,
keep your fire burning, and hold out through three nights of shadow wolves.

## How to play

Serve `game/` with any static server (for example `node serve.ts`, then open
http://localhost:8101) — the game runs fully offline, no network requests.

- **WASD / arrow keys** — move
- **Mouse click** — chop trees, mine rocks, pick berries/herbs, fight wolves
- **E** — eat berries, wolf-meat or herbs
- **1** — campfire (5 wood + 3 stone): light, warmth, wolves fear it
- **2** — torch (2 wood + 1 fiber): 90s of carried light
- **3** — log wall (8 wood): blocks wolves
- **4** — signal beacon (10 wood + 6 stone + 4 fiber)
- **P** — pause, **M** — mute

## The survival loop

- **Day (75s):** gather wood, stone, fiber, berries and herbs; build
  campfires, walls and torches. Hunger drains slowly; staying fed and warm
  heals you.
- **Night (55s):** shadow wolves stalk and chase you, and the cold drains
  your warmth away from firelight. Wolves circle firelight instead of
  charging through it — fight them with your axe or hide behind walls.
- **Win:** light the Signal Beacon and live to dawn of Night 3 — rescue comes.
- **Lose:** your health hits zero (starvation, freezing, or wolf bites).

Health, hunger and warmth bars, a day/night clock, and a six-slot inventory
are always on screen, along with your current objective.

## Layout

- `game/index.html` + `game/style.css` — page shell
- `game/src/main.js` — game loop, input, rules, win/lose
- `game/src/world.js` — island, resources, day/night clock
- `game/src/player.js` — movement, health/hunger/warmth, inventory, eating
- `game/src/enemies.js` — shadow wolves: spawning, hunting, fighting
- `game/src/craft.js` — recipes and built structures
- `game/src/render.js` — terrain, night lighting, HUD, title/end screens
- `game/src/audio.js` — synthesised WebAudio sounds (no audio files)
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=`)
- `main.ts` — entry program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library
- `screenshots/` — real renders of the game's own code

## License

MIT — see [LICENSE](LICENSE).
