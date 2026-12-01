# Driftwood — Castaway Survival Game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/0xzur4/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/0xzur4/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete survival game that runs offline in a desktop browser from static files.
Washed ashore with nothing but the clothes on your back, survive three days and
nights on a small island: gather wood, stone and berries, build a campfire and a
shelter, eat to stay fed, and keep the wild boars off when night falls. Built for
the make.fun bounty (best-survival-game-20261130-2200); referral code qmvvr0pk.

## How to play

Serve the folder and open `game/index.html` in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

- **Move:** WASD or arrow keys.
- **Gather / fight:** hold E beside a tree, rock, berry bush or driftwood to gather;
  press E near a boar to swing at it.
- **Eat:** Q eats a berry (+18 hunger).
- **Build:** 1 campfire (3 wood, 2 stone), 2 shelter (5 wood, 4 stone), 3 spear
  (2 wood, 1 stone) — or click the buttons at the bottom right.
- **Rest:** press E beside your shelter at night to sleep until dawn.
- Space or click starts, P pauses, R restarts, M toggles sound.

Hunger drains through the day; starving drains health. Standing in campfire warmth
with a full belly slowly heals you. Boars hunt at night and will not step into
firelight, so a campfire is your best defence — a spear makes your swings hit
harder and further. Reach the dawn of Day 4 to win.

## What is in here

- `game/` — the playable game: `index.html` plus ES modules under `src/` (config,
  random, input, audio, world, render, shots, main). All art is drawn in code and
  all sound is synthesised with WebAudio; zero network requests, zero external assets.
- `screenshots/` — four real renders of the game's own code (title, gathering,
  building, night with the boar), staged by `game/src/shots.js` from `shots.json`.
- `main.ts` — the program that hands the entry in: it copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` with the vendored
  make.fun library.
- `vendor/makefun-game.ts` — the kit's vendored library, copied unchanged.

## Screenshots

The four scenes come from `shots.json`: `?shot=start`, `?shot=gather`,
`?shot=build`, `?shot=night` (each with `&seed=1`). Every scene plays the real rules
forward from a fresh island under a simple autopilot, so the same seed always
stages the same frame.

## License

MIT — see `LICENSE`.
