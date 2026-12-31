# Aurora Sheet Curling

![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)
![rank](https://make.fun/badge/best-curling-game-20261228-2125/seuhif/makefun-curling-game/rank.svg)
![reward](https://make.fun/badge/best-curling-game-20261228-2125/seuhif/makefun-curling-game/reward.svg)

A complete curling match against the Aurora AI skip, played on an
aurora-lit rink seen from above. Built for the
[make.fun](https://make.fun) "Make the best curling game" bounty.

## The match

- 4 ends, 8 stones per team per end, real scoring: the team closest to
  the button counts one for every stone nearer than the opponent's best.
- The hammer (last stone) goes to the team that did not score; a blank
  end keeps the hammer. A tied match goes to an extra end.
- Stones slide with ice friction, curl late as they slow, collide with
  elastic takeouts and spin, and die short of the hog line, past the
  back line, or off the side — just like the real sheet.
- Sweeping visibly works: it stretches the stone farther and holds its
  line straighter, leaving brush trails on the ice.
- The AI skip reads the house and simulates candidate draws, guards and
  takeouts before calling its shot, with club-level execution error.

## How to play

- **Mouse** — aim the skip's broom (the dotted line previews the curl).
- **A / D** or **← / →** — set the turn: in-turn, straight, out-turn.
- **Hold SPACE or mouse** — charge the weight meter (green guard,
  yellow draw, red takeout); **release** to deliver.
- **Hold mouse or S** while your stone slides — sweep.
- **M** mute, **R** rematch. Touch works too: drag to aim, hold and
  release to deliver, hold to sweep.

## Run it

No build step and no network requests: the game is static files in
`game/`.

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `index.html`.

Hand-in (writes `out/game`, `out/screenshots`, `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/config.js` — sheet geometry, teams, ice and shot constants
- `game/src/physics.js` — sliding, curl, sweeping, collisions, scoring
- `game/src/ai.js` — the AI skip: candidate shots, simulation, evaluation
- `game/src/render.js` — rink, house, stones, brush trails, scoreboard
- `game/src/audio.js` — synthesised rumble, clack, sweep and chimes
- `game/src/main.js` — match flow, ends, hammer, input
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed. Original art, names and sounds; no external assets.
