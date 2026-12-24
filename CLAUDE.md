# Terrarium

A calm browser game about building a small terrarium in a glass jar and coming back to find it has grown a little. It should feel quiet, tactile and unhurried.

`docs/BRIEF.md` is the source of truth. Read it before starting any task. If this file and the brief disagree, the brief wins.

## Current scope: a hundred landscapes

On 2026-12-23 the owner asked to go beyond the three landscapes of Milestone 3. `docs/LANDSCAPES.md` is the list in waves, best first, and `docs/MODELS.md` the Blender models it needs. Keep the statuses there up to date in the pull request that changes them. The remaining Milestone 3 issues still count, but nobody has to wait for the owner between them. Experiments such as water or day and night stay behind a switch until the owner has seen them.

## Rules the code must keep

- Nothing can go wrong for the player: no death, timers, scores, currency or streaks.
- Growth never moves or removes anything the player placed.
- Simulation (what is placed, age, growth) stays separate from rendering. It imports neither Three.js nor the DOM, so it can be tested without a browser.
- A landscape changes only the ground's look, the light and what is offered first. It never limits what can be placed, and changing it moves nothing.
- Saves are versioned JSON. Store each plant's seed and age, never its geometry. A reload restores the arrangement exactly.
- The same plant type, seed and age always give the same plant. No `Math.random()` or clock reads inside plant generation or growth; pass seeds and time in.
- A saved jar opens looking and standing as it was left. `tests/saves` has one of every version. When something about placing changes, check that nothing in them moves.
- 60 fps on a recent Mac laptop with 30 placed items.

## Stack and commands

TypeScript, Three.js and Vite, built as a static site with no backend. The game must start with `npm install` and `npm run dev`.

- `npm test` runs the tests, `npm run types` checks types, `npm run build` builds into `dist/`
- `npm run check` runs all three, as the pull request check does
- `npm run smoke` plays the built game for a moment in a real browser, and is part of the pull request check too. It fails when the first download grows past its limit, so load models only when they are needed

`?game=whole` shows the game as friends will get it, with every experiment that is not `apart` and no word about trying. `docs/RELEASE.md` says how to freeze a version for them.

`?fps` in the address shows the frame rate under Time. `/picture.html?visitors=2&near=0` on the dev server shows who visits on day 2, close up. `/picture.html?landscape=sunken-reef&vessel=tank&swim=20` shows an aquarium's fish after 20 seconds.

`src/sim` is the simulation, `src/render` draws it, and `src/app` handles input, storage and interface. `/gallery.html?kind=fern` on the dev server shows a plant at several seeds and ages. `npm run pictures` takes a picture of every landscape into `pictures/`, and `npm run pictures -- --plants=fern,moss` does the same for plants. A plant is one file in `src/sim/plants/`, a landscape is one file in `src/landscapes/`, and a vessel is one file in `src/sim/` with a line in `vessels.ts`. Nothing else in the code has to change to add one, but plants and landscapes need a small picture: `npm run pictures -- --plant-thumbs` and `-- --thumbs`. After a change to the first landscape, `-- --welcome` takes the two pictures a newcomer chooses from.

`src/main.ts` only puts the parts together. What lives in the jar beside the plants, such as visitors or dew, is an `Extra` in `src/app/extras/`. An experiment is one file in `src/app/tries/` that says what it is and makes its `Extra` out of the `Game` (`src/app/game.ts`), and `main.ts` finds it by itself. How the landscape shows is in `src/app/look.ts`, the tools behind Ground in `groundTools.ts`, and the keys in `keys.ts`. `docs/IDEAS.md` says how to add an experiment and what taking one out touches.

There is one of each of these, so use it instead of writing another: `src/sim/math.ts` for easing and mixing, `src/render/noise.ts` for noise in shaders, `src/render/colors.ts`, `src/render/calm.ts` for players who want less movement, `src/app/kept.ts` for what the browser remembers (`keptPerJar` when it belongs to one jar), `src/app/download.ts`, and `src/sim/wall.ts` for the way around the glass.

A terrarium is kept in a `Vessel`, and `state.soil.vessel` says which. Nothing measures against `JAR`: ask `fromCore`, `pullIn` and `innerRadiusAt` in `src/sim/vessel.ts` how far the glass is, and `placeIn(vessel, x, z)` in `src/sim/terrain.ts` where a place in a landscape is.

When the save format changes, raise `SAVE_VERSION` in `src/sim/save.ts` and add a migration.

## How to work

- Tasks are GitHub Issues. Changes arrive as small pull requests, each about one thing.
- Any number of pull requests can be open at once. When one is ready, put the label `queued` on it and start the queue as `docs/QUEUE.md` says, and do nothing more: the queue merges it in its turn, checked together with everything that came before. If it takes the label off, its comment says why. `docs/QUEUE.md` has the rest. Changes to `.github` are merged by hand.
- Visual changes include a screenshot or short clip in the pull request.
- To compare speed, draw the builds turn by turn in one session with the same jar: `npm run measure -- --builds=../other-checkout,.`, and `--parts` for what each part of the picture costs. `npm run compare -- ../other-checkout` says whether the pictures are still the same. One build alone swings between 5 and 10 ms, so numbers from different sessions say nothing.
- To tidy without changing anything, take pictures of the saved jars, the switches and the landscapes before and after, with the clock and chance held still, and compare them.
- Ask the owner about anything that changes feel, scope or art direction. Decide routine technical matters yourself and record notable ones in `docs/DECISIONS.md`.
- Cloud machines have no GPU, so take frame rate measurements on the owner's Mac. Numbers from the PC can't be compared with them.
- Work is shared between the Mac, a Windows PC and the cloud. Read `docs/MACHINES.md` before starting anything on the Mac or the PC.

## Assets

- Plants are generated in code. Rocks, wood, ornaments and glass come from Blender as GLB files in `public/models/`, made by the scripts in `assets-src/`. They stay as Blender wrote them, and `npm run build` packs them for the finished game.
- Blender work runs on the owner's Mac or Windows PC, never in a cloud thread. `docs/MACHINES.md` says which does what. Follow the Blender method in the brief.
- Third-party assets are CC0 only, with the source recorded in `docs/ASSETS.md`. The first one creates that file.
