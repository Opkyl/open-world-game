# Mistbound Isles 《雾海群岛》

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Opkyl/open-world-game/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Opkyl/open-world-game/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

A tiny **open-world archipelago adventure** that runs in the browser.
Five hand-drawn islands share one continuous sea — wander them in any
order, gather the **12 tide crystals**, help the villagers with
**3 quests**, and relight the great lighthouse before the mist closes in.

Every pixel is drawn in code on a `<canvas>`: no image assets, no
libraries, no network calls. The whole game is four source files.

![Cover — golden hour over the archipelago](screenshots/1-cover.jpg)

## The five islands

| Island | 中文 | What's there |
| --- | --- | --- |
| Harbor Village | 渔港 | Houses, dock and boats, three cold braziers, Mina, Fisher Bo and Old Fen |
| Pine Forest | 松林 | Tall pines, mushrooms — and a lost cat named Mochi |
| Crystal Cove | 水晶湾 | Teal meadows and purple crystal shards washed up by the tide |
| Windmill Hill | 风车山 | Golden wheat, turning sails, and keeper Tomas |
| Lighthouse Point | 灯塔角 | Rocky cliffs and the dark lighthouse that ends the voyage |

Bridges, stone causeways and one sandbar shallows link the islands;
open water blocks your feet, so the map itself is the road network.

## How to play

You are the hooded traveler who just stepped off the boat at Harbor
Village. The lighthouse has gone dark, and its lamp only wakes for
someone who carries **all 12 tide crystals** and has finished the
**3 villager quests**:

1. **Mina's parcel** — carry the sailcloth from Harbor Village to
   Tomas at the windmill.
2. **Harbor braziers** — light Fisher Bo's 3 braziers around the
   village so the boats can see home.
3. **Lost cat** — find Mochi in the Pine Forest and bring her back
   to Old Fen.

Then climb Lighthouse Point, press **E** at the lighthouse door, and
watch the beams sweep the dusk. Your score rewards crystals, kindness
and a swift voyage.

A golden guide arrow and the archipelago minimap always point at your
current objective, and the day rolls from golden afternoon through
dusk into a starry night while you explore.

## Controls

| Key | Action |
| --- | --- |
| `WASD` / Arrow keys | Explore (free movement, any direction) |
| `Shift` | Sprint (drains stamina) |
| `E` / `Space` | Talk, deliver, light a brazier, call the cat, relight the lighthouse |
| Mouse click | Walk to that spot |
| `P` / `Esc` | Pause |
| `R` | Restart the voyage |
| `Enter` | Set sail from the title screen |

## Screenshots

| Harbor Village | Crystal Cove | The lighthouse relit |
| --- | --- | --- |
| ![Harbor Village](screenshots/2-harbor.jpg) | ![Crystal Cove](screenshots/3-cove.jpg) | ![Win](screenshots/4-win.jpg) |

## Running it

Open `game/index.html` in any modern browser, or serve the folder:

```sh
npx serve game        # or: python3 -m http.server -d game
```

Deterministic screenshot staging is built in:
`?shot=cover`, `?shot=harbor`, `?shot=cove` and `?shot=win` freeze
exact mid-game moments for reproducible renders.

## Project layout

- `game/js/logic.js` — pure game rules (world, collision, quests,
  scoring); no DOM, fully unit-tested.
- `game/js/art.js` — every drawing: water, islands, villages,
  characters, HUD, minimap, overlays.
- `game/js/main.js` — input, camera, loop, WebAudio bleeps, staging.
- `game/index.html` + `game/css/style.css` — the page shell.
- `tests/open-world.test.mjs` — node test suite for the logic.
- `main.ts` + `vendor/makefun-game.ts` — make.fun entry packager.

## Tests

```sh
node tests/open-world.test.mjs
```

Covers movement and water/bridge collision, crystal counting, each
quest's completion, the lighthouse unlock condition (12 crystals +
3 quests), win/score calculation, and world sanity (5 islands,
12 crystals, every crystal and villager on walkable land).

## License

MIT © 2026 Zou Yong. Built for the make.fun bounty
`best-open-world-game-20261224-0000` ("Make the best open world game").
