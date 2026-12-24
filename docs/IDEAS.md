# Bold ideas

What could turn a pleasant jar into something people love and come back to, without breaking the calm. Written on 2026-12-23. Nothing here is a commitment, and MiKo decides what stays.

**The test for every idea:** would it still be nice if the player never came back? If it only works by making them feel they are missing something, it is not for this game. No timers, collections to complete, streaks, needs or rewards.

## Picked to try first

### 1. The day in the jar

The jar follows the player's own clock. Morning is pale and low, noon is clear, evening is gold, and night is deep blue with a little moonlight and a few fireflies. Someone who opens the game before bed sees a different jar than at lunch. This gives a reason to come back that asks nothing of anyone.

Built, and waiting for MiKo to see it: `?try=day`, with a slider for the hour under **Time**. `npm run pictures -- --view=hour=23` takes pictures of any hour.

### 2. Still water

Water has a level, and the ground can rise above it. Pulling the soil down makes a pond, and leaving a hill makes an island. The shaping tool gets a second meaning without a new rule. About 25 of the hundred landscapes need water.

### 3. Visitors (being tried, `?try=visitors`)

Small creatures move in quietly. A snail crosses the moss, a beetle rests on a log, a moth comes at night. What visits depends on what is planted. They are never fed, never leave because of the player and never touch the arrangement. The best moment is noticing one that was not there before.

### 4. Watch it grow

A jar already knows every plant's seed and age, so its whole life can be drawn again from planting to today, in about fifteen seconds. It costs little, needs no new save data and may be the thing people want to show to others.

## Good, and later

- **A shelf by the window.** All of a player's jars in a row, each alive and at its own age. With a hundred landscapes this becomes the front door of the game. Issue #41 is the first step.
- **Photo and postcard.** Hide the interface, choose the focus and the blur, and save a picture with the jar's name and age.
- **A page from a sketchbook.** Being tried behind the switch `sketch`: under More in photo mode, the jar becomes a page of pencil and wash, with a few of its plants beside it, its age and one true line.
- **A film of your own jar.** Being tried behind the switch `film`: a slow turn, a day or a year in a few seconds, with the sound of its place, to keep or send.
- **See what grew.** Being tried behind the switch `return`: the jar opens as it was left, and the days that were missed pass over it. It ends at one thing worth telling. [COMING-BACK.md](COMING-BACK.md) describes it. After less than four hours it only grows to today.
- **Who comes to your jar.** Being tried behind the switch `guests`: open flowers bring a butterfly, water a damselfly, old wood a beetle and mushrooms, mist a snail, and moss in the shade glows with glow-worms at night.
- **The shelf in the evening.** Being tried behind the switch `evening`, together with `day`: after sunset the shelf is dim, and the lanterns, fires and glowing mushrooms of all jars shine side by side, with fireflies between them. A button saves the whole shelf as a wallpaper, by day too.
- **A lamp to work by.** Being tried behind the switch `lamp`, together with `day`: after dark, taking something in hand turns on a small warm lamp beside the jar, and it goes out a little after the hands are empty. Looking at the jar stays as dark as it is.
- **Small figures that live here.** Being tried behind the switch `residents`: a hedgehog, mouse, frog or tortoise that the player lets live in the jar is found doing something else after an hour or more away. It is a figurine, so nobody sees it move. At dusk it has a place of its own, now and then it looks at what was planted, and it leaves small tracks in snow and sand.
- **A life of its own.** Being tried behind the switch `life`: mushrooms, young plants, wild flowers, fallen leaves, a cactus in flower, an acorn or a snail's shell come by themselves while nobody looks.
- **Something on its way.** Being tried behind the switch `soon`, together with `life`: when somebody leaves, one thing in the jar can be seen to be about to happen, such as caps that lift the moss, a bud, a frond still rolled up, a clam in a reef with only a chink open, the tip of a crocus in the snow, or a chrysalis on a twig. By the next visit it has opened, and with `return` the news may say so. Only a soft light rests on it for a moment when the player stops.
- **Flowers that spread.** Being tried behind the switch `spread`: from the second week to the fifth, small flowers spread over the bare ground around the plants, in woods, meadows and gardens.
- **Small stories.** Being tried behind the switch `stories`: a mouse in the jar builds a boat out of a walnut shell, one step for each return, and a hedgehog gathers leaves for a bed. Nothing ever speaks of either. No third one before the owner has seen these two.
- **Mist and touch.** Breathing on the glass, drawing on it with a finger, a spray bottle that leaves drops. Useless and lovely.
- **Real tools.** Long tweezers, a small brush, a spoon and a rake, each with its own feel and sound. More precision for those who want it, and nothing they have to learn.
- **A bonsai.** Being tried behind the switch `bonsai`: one tree in an open tray, to cut, clip and bend as it grows. [BONSAI.md](BONSAI.md) has the plan.
- **Weather.** Rain on the glass, first snow, fog in the morning. Best after the day in the jar, because it uses the same light.
- **A jar as a gift.** Send a jar as a file or link. It opens with its real age and keeps growing at the other person's place.
- **Notes under the jar.** A small paper label with a name and a date, in the player's words.
- **A quiet sound of place.** Each landscape has one or two sounds. Being tried behind the switch `sounds`: shared layers that follow the hour and the season as well.

## How experiments work

- Each is one file in `src/app/tries/`, named as its switch. It is off until switched on under **Time → Try**, or with `?try=water` in the address. The choice is remembered in the browser. `?try=` with nothing turns all of them off.
- With the switch off, the game looks and behaves exactly as before.
- Whatever an experiment adds to the save has to open with the switch off, and in both directions nothing may move or be lost.
- Particles and movement keep the jar from resting. Draw them at a low rate, and stop when the page is hidden or the player prefers reduced motion.
- What it adds to the game is an `Extra`, made by `make` in its file in `src/app/tries/`. `make` gets the `Game` (`src/app/game.ts`), with the scene, the jar, the sounds and more, so nothing in `main.ts` has to change. An `Extra` moves on in `step` and says how soon it needs a new picture. It can also hear of new light or ground, and lay a `cover` over the whole jar, which then gets the keys. `dew.ts` and `remember.ts` show how. The older experiments are still made in `main.ts`, and move over when they are touched anyway.

### Taking one out

This was tried on 2026-12-24 by deleting each experiment's own files and looking at what no longer built. For all of them, take its file out of `src/app/tries/`, and what `main.ts` makes when the switch is on, if it is one of the older ones. `src/picture.ts` can show most of them, so its lines go too. Saves stay as they are: what an experiment saved is kept and not used, exactly as with its switch off.

The switch `together` turns on all of them except those marked `apart` in `src/app/tries/`, and hides the list and the speed buttons. A new experiment takes part by itself, so mark it `apart` until it is good enough to be shown with the rest. `touch`, `gift`, `lamp`, `residents`, `bonsai` and `hurry` are apart now. `together` keeps what was chosen before, and leaving it brings that back.

| Switch | Its own files | What else to touch |
|---|---|---|
| `bench` | `app/bench.ts`, `app/toolPictures.ts`, `src/bench.css` | `benched` in `main.ts` and `app/itemBar.ts`, and the families in `app/catalogue.ts` |
| `grow` | `app/watchLife.ts`, `sim/life.ts` | The button `#watch`, `.watching` in `style.css`, and `watching` in `Frame` |
| `return` | `app/comeBack.ts`, `app/passing.ts`, `app/tidingWords.ts`, `sim/tidings.ts`, `COMING-BACK.md` | `comeBack` in `render/items.ts`, `comeBack` in `main.ts`, `hand` in `app/extras/life.ts`, `.returning` and `.then` in `style.css` |
| `guests` | `sim/draws.ts`, `app/lately.ts` | `lately` in `sim/visitors.ts` and `sim/finds.ts`, `drawn` in `app/extras/visitors.ts`, and the glow-worm in `render/visitors.ts` |
| `residents` | `app/residents.ts`, `sim/residents.ts`, `sim/whereabouts.ts`, `render/tracks.ts` | `folk` in `comeBack.ts`, `atDusk` in `game.ts` and `pages.ts`, `sayLives`, `sayLooking` and `sayOwnPlace` in `tidingWords.ts`, `pose`, `fits` and `drawn` in `render/items.ts`, `drawn` for the lamps in `main.ts`, `modelsAtHome` in `start.ts`, and `#lives` |
| `life` | `app/extras/life.ts`, `app/findWords.ts`, `sim/grown.ts`, `render/finds.ts`, `sim/shapes/found.ts` | `#noticed`. `sim/finds.ts` stays for the save, or only its list of names |
| `soon` | `render/glint.ts`, `overGround` in `render/glow.ts`, `sim/shapes/bud.ts`, `sim/shapes/caps.ts`, `sim/shapes/flowerBuds.ts`, `sim/shapes/chrysalis.ts`, `sim/shapes/clam.ts` | `openBuds`, `promise`, `hasFlown`, `chrysalis` and `clam` in `sim/finds.ts`, `soon` and `aheadIn` in `app/extras/life.ts`, `buds` and `fromBuds` in `render/finds.ts`, and `openedWords` in `app/findWords.ts`. A bud that is in a save shows as what would have come out of it |
| `visitors` | `app/extras/visitors.ts`, `render/visitors.ts`, `sim/shapes/creatures.ts`, `sim/visitors.ts`, `sim/walk.ts` | Nothing |
| `day` | `app/extras/day.ts`, `app/hourControl.ts`, `render/daylight.ts`, `render/fireflies.ts`, `render/moonlight.ts` | `light` in `app/look.ts`, `light` in `render/stage.ts`, the moonlight in the ground, tufts and portraits, and `#hour`. Dew asks what time it is, and needs `hourOf` from `hourControl.ts` |
| `lamp` | `app/extras/lamp.ts`, `render/lamplight.ts`, `tests/lamp.test.ts` | `shine` and `putAway` in `app/extras/extra.ts`, `atWork` and `relight` in `app/game.ts`, and all four in `main.ts` |
| `seasons` | `app/extras/seasons.ts`, `app/seasonControl.ts`, `render/seasonal.ts`, `render/seasons.ts`, `render/years.ts` | `bend` in `app/look.ts`, `seasons` in 80 landscapes, `turns` in the plants and `render/shape.ts`, `ice` in `render/air.ts`, and `#season` |
| `dew` | `app/extras/dew.ts`, `app/mister.ts`, `render/spray.ts`, `render/dew.ts`, `sim/dew.ts` | `mister` in `app/groundTools.ts` and `app/keys.ts`, the drops in `render/glass.ts`, the wet leaves in `render/shape.ts`, and `#mist` and `#misting` |
| `layers` | `app/layerTool.ts`, `app/layerBar.ts`, `sim/patterns.ts`, `sim/sandArt.ts` | `layers` in `app/groundTools.ts`, `art` in `landscape.ts` and in the landscapes that have it, and `#layers` and `#pour-layers`. Layers and lines that are in a save go on being drawn, so `sim/lines.ts` stays |
| `tank` | `sim/tank.ts` | Only the choice in `app/chooser.ts`. Keep the file and its line in `sim/vessels.ts`, or saved aquariums no longer open |
| `water` | `app/waterControl.ts` | `hasWater` in `main.ts` and `#water-label`. The water itself stays, because landscapes with a pond and the aquarium use it. The aquarium has no level to set without this control |
| `sounds` | `app/extras/sounds.ts`, `app/soundMix.ts`, `app/soundscape.ts` | `setMix` in `app/sound.ts`, `heard` in `app/look.ts`, and `indoors` in `landscape.ts` and in seven landscapes. The sounds that landscapes name stay, in `app/ambience.ts` and `app/gusts.ts` |
| `scissors` | `app/scissors.ts`, `render/snipped.ts` | `takeScissors` and `scissors` in `main.ts`, "Snip by hand" in `app/handles.ts`, `snip` in `app/sound.ts`, the key in `app/help.ts`, and `#snipping`. `sim/shapes/snip.ts`, `snips` on each item and `snipUnder` in `render/items.ts` stay, because jars may have cuts in them |
| `hands` | `app/extras/hands.ts`, `app/spoon.ts`, `app/rake.ts`, `render/handTools.ts`, `sim/spoon.ts` | `byHand` and `planting` in `app/arrangeTool.ts`, the spoon and the rake in `app/soilTool.ts` and `app/groundBar.ts`, `gripOf` in `render/items.ts`, and `aim` and `spout` in `app/mister.ts`. Raked lines that are in a save go on being drawn, so `sim/rake.ts` stays |
| `touch` | `app/handSounds.ts`, `public/sounds/hand.mp3`, `assets-src/sounds/hand.py` | `hand` and `playTake` in `app/sound.ts`, `Handled` where the spoon and the rake tell how far they moved, and `wiped` in `app/mister.ts` |
| `year` | `sim/creep.ts`, `sim/shapes/seedlings.ts` | `letAge`, `stageAt` and `elderAt` in `sim/growth.ts`, `elder` in the plants, `shapes/tree.ts`, `shapes/ribbed.ts` and `shapes/frond.ts`, `seeding` in six flowers, `own` in `shapes/fit.ts`, and `creep` in `render/items.ts`. Nothing is saved, so taking it out only makes old plants look two weeks old again |
| `spread` | `app/extras/spread.ts`, `render/spread.ts`, `sim/spread.ts` | Nothing |
| `stories` | `app/extras/stories.ts`, `render/craft.ts`, `render/leafbed.ts`, `sim/craft.ts`, `sim/leafbed.ts`, `sim/shapes/boat.ts`, `sim/shapes/leafbed.ts`, `tests/craft.test.ts`, `tests/leafbed.test.ts` | `TRACES`, `isTrace`, `boat` and `bed` in `sim/finds.ts`, and `boat` and `bed` in `sim/save.ts`, `sim/shapes/found.ts`, `render/finds.ts`, `app/comeBack.ts` and `app/findWords.ts`. What is in a save of them is left out when the jar is read |
| `nursery` | `sim/arrival.ts`, `app/nearer.ts`, `render/freshLeaves.ts` | `arrives` and `unfolds` in `app/arrangeTool.ts` and `main.ts`, `closest` in `render/camera.ts`, `turned` in `render/soil.ts`, and `arrive`, `settling` and `freshAt` in `render/items.ts`. Plants that came young stay as old as they are. Saves say since version 23 how old a plant was when it was `put` in, so taking that out needs a migration |
| `remember` | `app/pages.ts`, `pages.css` | `#remember` and `#pages` in `index.html`. The record in `sim/pages.ts` and `sim/savePages.ts` is kept with the switch off too, so that nothing is missing once it is on. Saves have it from version 21, so taking it out needs a migration |
| `remember` | `app/pages.ts`, `app/storyPicture.ts`, `sim/story.ts`, `pages.css` | `#remember` and `#pages` in `index.html`. The record in `sim/pages.ts` and `sim/savePages.ts` is kept with the switch off too, so that nothing is missing once it is on. Saves have it from version 21, so taking it out needs a migration |
| `film` | `app/extras/film.ts`, `app/film.ts`, `app/filmBar.ts`, `app/filmSound.ts`, `app/mp4.ts` | `filmed` in `app/photoMode.ts`, `hold` in the day and the seasons, `hushed` in `app/look.ts`, and `#photo-film` with its bar. A film needs the files of `day` and `seasons` |
| `sketch` | `app/extras/sketch.ts`, `app/sketch/`, `render/measure.ts`, `tests/sketch.test.ts` | `Study` in `render/portrait.ts`, and `#sketch` in the rule for `.photographing` in `tools.css` |
| `bonsai` | `bonsai.html`, `src/bonsai/`, `src/sim/bonsai/`, `src/app/trees.ts`, `tests/bonsai.test.ts`, `tests/trees.test.ts` | `hasTrees` in `src/app/shelf.ts` and `fromTree` in `main.ts`, the trees in `src/app/beside.ts` and `jarMenu.ts`, the second page in `vite.config.js`, and `clay`, `stands` and `baseReach` in `sim/vessel.ts`, `render/table.ts`, `render/soil.ts` and `render/camera.ts`. It keeps its trees under `terrarium.bonsai` and `terrarium.bonsai.shelf`, whether the first one was met under `terrarium.bonsai.met`, the season of a maple with those of the jars, and nothing in a jar's save |
| `bonsai` | `bonsai.html`, `src/bonsai/`, `src/sim/bonsai/`, `src/app/trees.ts`, `tests/bonsai.test.ts`, `tests/trees.test.ts` | `hasTrees` in `src/app/shelf.ts` and `fromTree` in `main.ts`, the trees in `src/app/beside.ts` and `jarMenu.ts`, the second page in `vite.config.js`, and `clay`, `stands` and `baseReach` in `sim/vessel.ts`, `render/table.ts`, `render/soil.ts` and `render/camera.ts`. It keeps its trees under `terrarium.bonsai` and `terrarium.bonsai.shelf`, whether the first one was met under `terrarium.bonsai.met`, the season of any tree that has seasons with those of the jars, and nothing in a jar's save |
| `evening` | `app/evening.ts`, `app/shelfPicture.ts`, `tests/evening.test.ts`, `tests/shelfPicture.test.ts` | `hour`, `drawNight` and the second picture in `app/shelf.ts`, `lit` in `render/portrait.ts`, `hour` in `bonsai/portrait.ts`, and "The shelf in the evening" in `tools.css`, and `#shelf-save` |
| `hurry` | `src/app/tried.ts` | `#hurry` in `bonsai.html` and `src/bonsai/main.ts`. It shows "+ 1 day" and "+ 1 week" beside the tools of the bonsai, also with `bonsai.html?try=hurry` |
| Fish, with `water` or `tank` | `app/extras/fish.ts`, `render/fish.ts`, `sim/shoal.ts` | `fish` in `landscape.ts` and in the landscapes that have it |

To keep one for good, take only its file out of `src/app/tries/` and the question in `main.ts`.
