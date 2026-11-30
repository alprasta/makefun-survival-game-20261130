# Thornvale — Survive Five Days

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/alprasta/makefun-survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/alprasta/makefun-survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A survival game for the make.fun bounty
`best-survival-game-20261130-2200` ($100, 50 places).

You are Wren, a forager stranded in Thornvale, a seeded wilderness that
never plays the same way twice. Gather by day, build before dark, and hold
off the gloomwolves that hunt after nightfall. Survive five days to win.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts` and visit
http://localhost:8080). No network request, no build step.

- **Move**: WASD or arrow keys. **Gather / chop / mine / attack**: click
  the mouse on the nearest tree, rock, berry bush or mushroom in reach —
  or on a wolf, to swing the hatchet. **Pick up**: E.
- **Hotbar**: keys 1–5 select wood, stone, berries, mushrooms and cooked
  meals. **Eat**: press the hotbar key for berries or a cooked meal (or
  click the food in the inventory) — eating restores hunger.
- **Craft (C or Tab)**: Campfire (5 wood + 3 stone — light, warmth, and a
  place to cook), Shelter (8 wood — rest near it at night to heal),
  Spike Fence (4 wood — blocks wolves), Torch (2 wood — light that
  follows you). Cooked meals are made at a campfire from berries.
- **Day / night**: a full cycle lasts about 150 seconds. At dusk the
  warning sounds and gloomwolves come out of the dark — they hunt you,
  but campfire light holds them back and a hatchet swing drives them off.
- **Health and hunger**: hunger drains as you work; eat to keep it up.
  Health regens while you are well fed and near a shelter at night, and
  drains while starving or mauled. Survive to dawn on day 5 to win;
  falling to 0 health ends the run with your totals. R restarts, Esc
  pauses, M mutes.
- **Sound** is synthesized with WebAudio — no sound files.

## How it works

- `game/src/world.js` — seeded world generation: trees, rocks, berry
  bushes, mushrooms, a pond, and regrowth, all from one seed.
- `game/src/main.js` — boot, the fixed-step loop, day/night clock, win
  and lose checks, and the survival rules (hunger, health, wolves).
- `game/src/render.js` — canvas drawing: the world, the day/night tint
  and light radii, the HUD (health and hunger bars, inventory, clock),
  particles, banners and screens.
- `game/src/shots.js` — the four staged screenshot scenes; each builds
  with the same gather and craft calls the player uses and runs the real
  simulation a fixed number of steps from a fixed seed, so screenshots
  are reproducible.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with
  the vendored make.fun library. Run it twice: the output is byte-identical.

## Screenshots

1. `1-day.jpg` — bright day: chopping a tree by a campfire and shelter,
   inventory filling up, a wolf watching from the treeline.
2. `2-build.jpg` — golden hour: campfire, shelter and spike fence built,
   the crafting panel open.
3. `3-night.jpg` — full night: the campfire's glow against the dark,
   gloomwolves closing in with glowing eyes.
4. `4-dawn.jpg` — dawn of day 5: sunrise over the camp, the run survived.

## License

MIT — see `LICENSE`.

<sub>Entered on [make.fun](https://make.fun/?ref=58yp00jq&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
