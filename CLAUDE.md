# Terrarium

A calm browser game about building a small terrarium in a glass jar and coming back to find it has grown a little. It should feel quiet, tactile and unhurried.

`docs/BRIEF.md` is the source of truth. Read it before starting any task. If this file and the brief disagree, the brief wins.

## Current scope: Milestone 3

Three landscapes for the jar: mossy forest, dry sands and highlands, finished one at a time. The owner agreed to them on 2026-12-23. The steps are the GitHub issues marked "Milestone 3, step n of 14", in that order. The owner plays the result after steps 7, 11 and 14 and decides whether to go on. If a task seems to need something the brief lists as a later idea, such as other jar shapes or water, ask first.

## Rules the code must keep

- Nothing can go wrong for the player: no death, timers, scores, currency or streaks.
- Growth never moves or removes anything the player placed.
- Simulation (what is placed, age, growth) stays separate from rendering. It imports neither Three.js nor the DOM, so it can be tested without a browser.
- A landscape changes only the ground's look, the light and what is offered first. It never limits what can be placed, and changing it moves nothing.
- Saves are versioned JSON. Store each plant's seed and age, never its geometry. A reload restores the arrangement exactly.
- The same plant type, seed and age always give the same plant. No `Math.random()` or clock reads inside plant generation or growth; pass seeds and time in.
- 60 fps on a recent Mac laptop with 30 placed items.

## Stack and commands

TypeScript, Three.js and Vite, built as a static site with no backend. The game must start with `npm install` and `npm run dev`.

- `npm test` runs the tests, `npm run types` checks types, `npm run build` builds into `dist/`
- `npm run check` runs all three, as the pull request check does

`src/sim` is the simulation, `src/render` draws it, and `src/app` handles input, storage and interface. `/gallery.html?kind=fern` on the dev server shows a plant at several seeds and ages. `npm run pictures` takes a picture of every landscape into `pictures/`, and `npm run pictures -- --plants=fern,moss` does the same for plants. A plant is one file in `src/sim/plants/`, and a landscape is one file in `src/landscapes/`. Nothing else has to change to add one. When the save format changes, raise `SAVE_VERSION` in `src/sim/save.ts` and add a migration.

## How to work

- Tasks are GitHub Issues. Changes arrive as small pull requests, one issue at a time and in order.
- Visual changes include a screenshot or short clip in the pull request.
- Ask the owner about anything that changes feel, scope or art direction. Decide routine technical matters yourself and record notable ones in `docs/DECISIONS.md`.
- Cloud machines have no GPU, so take frame rate measurements on the owner's Mac.

## Assets

- Milestone 1 uses code-generated plants and simple shapes only. It needs no Blender models.
- Blender work runs on the owner's Mac, never in a cloud thread. Follow the Blender method in the brief.
- Third-party assets are CC0 only, with the source recorded in `docs/ASSETS.md`.
