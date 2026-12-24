# Terrarium Game: Project Brief
 
Working title only. Status on 2026-12-23: Milestones 1 and 2 are finished, and the hundred landscapes are being built.

## What the game is now

- **Landscapes:** most of the hundred can be chosen for a new jar, and changed later. [LANDSCAPES.md](LANDSCAPES.md) says which are built.
- **Things to place:** plants grown in code from a seed, and rocks, wood and ornaments made in Blender. The bar offers what suits the landscape first, and **More** has everything else.
- **Tools:** brushes for the ground and its layers, things to scatter, moss, trimming and cutting plants to shape, tilting, burying, groups, copies, redo and exact numbers. [TOOLS.md](TOOLS.md) has them all. A new player sees only the simplest.
- **Keeping:** a jar saves itself in the browser and can be saved to a file. The jar before the present one can be fetched back.
- **Pictures and sound:** a photo mode, and quiet sounds that can be turned off.
- **Being tried, off until switched on under Time:** still water, visitors, day and night, the four seasons, an aquarium, and watching a jar's whole life. [IDEAS.md](IDEAS.md) describes most of them. The owner decides which stay.

The milestones below are kept as they were agreed, because they say why things are as they are.
 
## The idea
 
A calm browser game about building small terrariums in glass jars and aquariums. You pick a vessel, layer the ground, place plants and ornaments, and come back later to find it has grown a little.
 
**It should feel like** tending something small on a windowsill: quiet, tactile, unhurried.
 
**Core loop:** choose a landscape for the jar → layer soil and stones → place and arrange → watch it settle and grow → return, trim, rearrange.
 
## Design principles
 
1. **Nothing can go wrong.** No death, timers, scores, currency or streaks.
2. **Decorating comes first.** Growth supports it and never undoes the player's arrangement.
3. **Growth is slow and visible.** Time away is rewarded, never punished.
4. **Touching things feels good.** Placement, settling and sound matter more than the amount of content.
5. **Small scope, well finished.** One lovely jar beats ten rough ones.
 
## Milestone 1: one-jar prototype
 
**Question to answer: is this pleasant to play with for ten minutes?**
 
In scope:
- One glass jar, with a camera that orbits and zooms
- One soil layer the player can shape simply
- Three plants generated in code: a moss, a fern and a trailing vine
- One rock and one piece of wood, as simple shapes
- Place, move, rotate, scale and remove, with undo
- Slow growth, including growth while away, plus a debug control to speed up time
- Automatic saving in the browser
- Soft lighting and a plain background
 
Out of scope: accounts, backend, multiple jars, water and fish, creatures, sharing, shop, full phone support, final art.
 
Done when:
- It starts with `npm install` and `npm run dev`
- An arrangement survives a page reload exactly
- Growth never moves or removes something the player placed
- It holds 60 fps on a recent Mac laptop with 30 placed items
- The owner has played it for ten minutes and decided: continue, change or stop
 
The owner played it on 2026-12-23 and decided to continue.
 
## Milestone 2: one jar worth coming back to

Milestone 1 was played on 2026-12-23 and the decision was to continue. In build order:

1. Plants grow over rocks and wood
2. Rocks and wood rest on each other
3. Jars are safe from browsers that clear storage, and can be saved to a file
4. Nothing is drawn while nothing moves
5. Quiet sounds
6. Trimming
7. Measure, play and choose what comes next

## Milestone 3: three landscapes

Agreed on 2026-12-23. A jar gets one of three landscapes, finished one at a time in this order:

| | Mossy forest | Dry sands | Highlands |
|---|---|---|---|
| Feels like | Close, damp and lush | Warm, still and spare | Wide and airy |
| Ground | Dark soil over pebbles, low mound | Pale sand in coloured bands, a dune | Dark peat with mossy patches over gravel, a ridge |
| Rock | River stone | Layered sandstone | Craggy blue-grey |
| Wood | Dark, mossy log | Bleached driftwood | Grey, weathered root |
| Plants | Moss, fern, vine | Succulent, cactus, dry grass | Heather, green grass, moss |
| Light | Soft, slightly green | Low, warm sun | Cool and clear |

- A landscape sets how the ground looks, the light and what is offered first. It never limits what can be placed, and every plant grows the same way everywhere.
- It is chosen when a new jar is started and can be changed later. Changing it moves nothing and leaves the shape of the ground alone.
- Starting a new jar keeps the present one, and the player can go back to it.
- It stops at these three landscapes and four new plants. All three share one jar shape.
- The owner plays the forest, then the dry sands, then all three, and each time decides: continue, change or stop.

The steps are the GitHub issues marked "Milestone 3, step n of 14".

## Building tools

On 2026-12-23 MiKo asked for more variety in the editing tools and more precision. `docs/TOOLS.md` lists them. They add to the simple bar and never replace it.

## After the first three: a hundred landscapes

On 2026-12-23, after the forest, the owner asked to go further: a list of 100 landscapes, as many of them built as we can, and more variety in the editing tools. This replaces the limit of three landscapes and four new plants above, and the stop after each one.

- [LANDSCAPES.md](LANDSCAPES.md) is the list, in waves, with the state of each. [MODELS.md](MODELS.md) has the Blender models they need.
- The design principles above still hold, and so do the rules for what a landscape may change.
- Bold experiments, such as water or day and night, stay behind a switch until the owner has seen them.

## Technical direction
 
- **Stack:** TypeScript, Three.js, Vite. Static site, no backend.
- **Structure:** keep the simulation (what is placed, age, growth) separate from rendering, so it can be tested without a browser.
- **Saves:** versioned JSON from the first commit. Store each plant's seed and age, not its geometry.
- **Plants:** generated from a seed, so the same seed and age always give the same plant.
- **Glass:** a cheap fake (reflections, rim highlights, slight tint) without refraction, chosen by the owner after comparing both.
 
## Assets
 
- **Plants** are generated in code. **Jars, rocks, wood and ornaments** are made in Blender and exported as GLB.
- **Before any final model:** read [STYLE.md](STYLE.md), which covers palette, scale, polygon budget and materials.
- **Third-party assets:** CC0 only, with the source recorded in `docs/ASSETS.md`. There are none so far, so that file does not exist yet.
- Keep `.blend` source files in the repo under `assets-src/`, using Git LFS. There are none so far, because every model comes from a script.
- **Blender method:** explore live through the Blender MCP, then turn the approved result into a script at `assets-src/<name>.py`. Run final builds and GLB exports with `blender --background --python`, never through the MCP. The script is the source of truth. Hand-sculpted models are the exception: there, the `.blend` is the source.
 
## How to work
 
- **GitHub is the source of truth.** Tasks are Issues, and changes arrive as small pull requests.
- **Many threads may work at once** until about 2026-12-30, as the owner agreed on 2026-12-23. `CLAUDE.md` says how they take turns with the files they share. After that it is two at most again, on different parts of the code, unless the owner says otherwise.
- **Blender work runs on the owner's Mac and Windows PC**, shared as [MACHINES.md](MACHINES.md) says. Cloud threads must not attempt it.
- **Visual changes** include a screenshot or short clip in the pull request.
- **Ask the owner** about anything that changes the feel, scope or art direction. Decide routine technical matters yourself and record notable ones in `docs/DECISIONS.md`.
 
## Later ideas (not commitments)
 
[ROADMAP.md](ROADMAP.md) proposes what comes next and in which order. [IDEAS.md](IDEAS.md) has the list of ideas. Of the first ones, photo mode is built, water, an aquarium, day and night and small creatures are being tried, and more vessels and a shelf of jars are being built. A desktop version is still only an idea.
 
## Open questions for the owner
 
Assume the default until told otherwise.
 
| Question | Default |
|---|---|
| Art style | Soft, stylised, no need to be super realistic for a start, but maybe aiming for more realism once we start iterating with blender|
| Growth speed | Noticeable after a day, mature in about two weeks |
| Main device | Desktop browser first, phone later |
| Name | Undecided |
 
