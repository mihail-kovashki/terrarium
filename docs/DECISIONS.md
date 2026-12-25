# Decisions

Technical choices worth remembering, newest last. Anything that changes feel, scope or art direction is the owner's to decide.

## Vite 6 and Vitest 4, not the latest

Vite 8 and Vitest 5 need a newer Node than the 20.11.1 that is the default on the owner's Mac. The brief asks for `npm install` and `npm run dev` to be enough, so we use the newest versions that run there. `package-lock.json` has to be made with npm 11 or later, because npm 10 fails when it works out Vitest's dependencies from nothing. Installing from the lockfile works with both.

## An unreadable save is copied to its own key

A save that cannot be read, including one from a newer version of the game, is copied to `terrarium.unreadable.<time>` before a fresh jar starts. If the copy fails, that visit is not saved, so the original is never overwritten.

## The camera position is saved with the jar

It makes coming back feel like returning to the same spot, and it is part of the versioned save.

## The glass is a fake, without refraction

Chosen by the owner on 2026-12-23, after seeing both on the same jar with thirty stand-in objects inside ([pull request 10](https://github.com/mihail-kovashki/terrarium/pull/10) has the pictures).

| Camera | Real refraction | Fake |
|---|---|---|
| Default view | 8.1 ms | 2.6 ms |
| From above | 9.3 ms | 2.8 ms |
| Close up | 11.1 ms | 3.1 ms |

Time for a whole frame on an M1 Max at 3024 × 1964 in Chrome, median of five runs of 150 frames. 60 fps allows 16.7 ms. Real refraction also draws everything behind the glass a second time, so its cost grows with the contents.

## Shaping the soil is a tool you switch on

With it off, dragging anywhere turns the camera. With it on, dragging on the soil shapes it and dragging anywhere else still turns the camera. A drag moves the ground with the pointer, and slopes are kept gentle enough that the soil never forms spikes.

## Undo steps record only what they changed

Each step knows how to take back its own change, instead of restoring a copy of the whole jar. Growth that happened in between is therefore kept.

## Height and lean come from the soil and are not saved

An item stores where it is, its turn and its size. How high it sits and how it leans on a slope are worked out from the soil each time, so reshaping the soil carries things along without changing what the player chose.

## Plants bend to the soil and the glass when drawn

A plant is generated for flat ground from its seed and age alone. `fitPlant` then lets its low parts follow the soil and leans anything that would reach through the glass along it. Only its foot has to fit inside the jar, so growing never has to move it.

## Growth is worked out from the time, not saved as it happens

The save holds each plant's age and the time up to which it has grown. On return, the time since then is added once. A clock that has moved backwards adds nothing, and growth carries on from the new time, so a wrong clock can neither shrink a plant nor stop it growing.

## Only one tab writes the jar

When another tab saves, this one stops saving and opens the newer jar. Otherwise an old tab could write over a newer arrangement.

What was done in the older tab and not saved yet used to be lost without a word: the last second or two, or a longer drag. That tab now puts its jar on the shelf before it opens the newer one, and says so. It does not ask, because nothing is lost either way, and only a jar with work of its own is kept, so looking on or taking turns never fills the shelf. When both write at the same moment, one overwrites the other unseen. So a save made less than a second before the other tab was heard of counts as unsaved. If the shelf has no room, the tab stays open as it is and says that the jar is not being kept. A tab does the same when it is closed, or when another jar is opened in it, before it has heard of the other's save.

## Milestone 1 holds 60 fps with 30 grown items

Measured on 2026-12-23 on the owner's M1 Max in Chrome at 3024 × 1964, with 30 items placed and every plant mature (about 300,000 triangles, 65 draw calls).

| Camera | Whole frame |
|---|---|
| Default view | 2.3 ms |
| From above | 2.6 ms |
| Close up | 3.0 ms |

Median of five runs of 100 frames, waiting for the GPU after each. 60 fps allows 16.7 ms. In normal play at 60 fps, turning the camera, shaping the soil, dragging a plant and growing a day per second dropped one frame in about 1,500.

## Plants grow over a ground made of the soil and what lies on it

`src/sim/ground.ts` lays the tops of the rocks and wood on a grid over the jar, and `fitPlant` follows that instead of the soil alone. Steep sides are filled in to a slope a plant could climb. The ground follows from the placed items and the soil, so nothing about it is saved, and no item is ever moved by it.

Leaves carry the point where they are attached, so that each one tilts as a whole on a steep side. Bending them point by point stretched them.

A rock or piece of wood in the player's hand does not count until it is put down. The plants then drape over it in about half a second.

## Stiff things rest on each other in the order they were put down

Each rock or piece of wood tips to where its middle sits lowest without passing through what is below it. On bare soil it lies as it did in Milestone 1. Picking something up and putting it down again places it on top, which is why that moves it to the end of the list of items. Height and lean are still worked out and never saved.

This works from the triangles of whatever shape an item has, so a new model needs no special handling here. Only `OUTLINES` in `src/sim/items.ts`, the ground it covers, and `STANCE` in `src/sim/ground.ts`, how it lies on bare soil, are set for each kind by hand.

## A tall pile is kept clear of the neck when it is touched

Low down, a thing stays inside by the ground it covers. Where the jar narrows, `src/sim/ground.ts` looks at its real shape in the place it would come to rest, and moves the spot inwards until nothing reaches through the glass. This happens only while the player places, moves, turns or resizes that thing. Resizing something low in a pile, or raising the soil under it, stops where it would push the rest through the glass. Nothing already placed is ever moved by this, so a pile from before that reaches through stays as it is until it is picked up.

## A jar can be kept as a file, because Safari may clear it

Safari deletes what a site has stored after seven days of browser use without a visit. `navigator.storage.persist()` does not prevent this in an ordinary tab: in WebKit's source (read on 2026-12-23) it is granted only to sites that are already exempt, such as web apps added to the Home Screen or Dock ([bug 209563](https://bugs.webkit.org/show_bug.cgi?id=209563) asks for more). We still call it, because it helps in other browsers when space runs short. Firefox shows the player a question, so there we ask only when they save a copy. Not tested: Safari itself, including the seven-day deletion, and Firefox's prompt.

Opening a file first keeps the present jar in a list under `terrarium.before`, and is refused if that fails. Going back swaps the present jar with the last one in the list and puts the present one at the far end, so no jar is ever dropped. The page then reloads. A tab writes only over a save it has itself read or written.

## The jar is drawn only while something moves

Each frame still asks the camera and the items whether anything is moving, which costs very little. The picture is drawn only if something is, for 0.3 seconds after any input, and otherwise once a second. That slow tick covers ordinary growth and anything that nobody announced.

## Sounds are made in code

There are no sound files to license or load, except for leaves and waves (see "Leaves and waves are recordings"). A sound plays when a thing touches down, which is about 0.2 seconds after it is let go, and the soil's crumble follows how fast the ground really moves. Audio is made ready just after loading, because that takes about 0.2 seconds and would show on the first click. It sleeps until the player touches the page, and again after 15 quiet seconds, because running audio can keep a Mac awake.

## Trimming limits how old a plant looks

A trimmed plant keeps its age and seed, and stores the age it may look at most. It therefore looks like its younger self, and stays that size however long the player is away. Letting it grow back to its real age removes the limit.

## Milestone 2 still holds 60 fps with 30 grown items

Measured on 2026-12-23 on the owner's M1 Max in headless Chromium at 3024 × 1964, the same way as in Milestone 1, with the same 30 items in both versions. The Mac was busy with other work, so these are higher than on a quiet one.

| Camera | Milestone 1 | Milestone 2 |
|---|---|---|
| Default view | 3.6 ms | 3.3 ms |
| From above | 3.5 ms | 3.0 ms |
| Close up | 3.1 ms | 3.3 ms |

The differences are within the noise. Dragging a rock, a piece of wood or a plant through that jar at 1200 × 900 kept 95 of 100 frames at 16.8 ms or less.

## Turn, resize and trim open a slider when clicked

They first worked only by dragging the button itself, and the owner took the lack of response to a click for a bug. A click now opens a slider, and dragging the button still works as a shortcut. Trim is greyed out on a plant too young to cut.

## Each rock keeps the name of its model

A rock from Blender is saved with its model's name, such as `rock-craggy-tall`, picked when it is taken from the bar from those the jar has fewest of. One jar can mix looks, and adding models later never changes a rock that is already placed. Rocks from before this have no model and are still made in code. The bar loads the looks it offers first before the jar shows, and those under "More" right after. If a model cannot be loaded, its rock is drawn in code for that visit and the name is kept. Thirty items with ten of these rocks take 3.1 ms a frame, the same as with rocks made in code (M1 Max, 3024 × 1964, close up).

## A landscape and a plant are one file each

The jar stores only its landscape's name. `src/landscapes/<name>.ts` describes the rest: the shape a new jar's ground starts with, the look, the light and what comes first in the bar. A plant is `src/sim/plants/<name>.ts`, with its label, its foot, its rustle and the function that grows it. Both folders are read as a whole, so adding a file is all it takes, and the tests check every file in them. Everything that is not offered first goes under "More" by itself.

Changing the landscape is one undo step that touches only the name. A jar whose landscape this version does not know still opens. It looks like a forest and keeps its name.

`src/sim/terrain.ts` builds the starting ground from a few named features, such as a mound, a ridge or dunes. Their places are given as the player first sees them, and each seed shifts them a little.

## Ground brushes work on a copy of the heights, and only a terrace may be steep

`src/sim/brushes.ts` turns the soil into new soil and knows nothing of the pointer. Brushes that are held work once a frame by the time that has passed, so the frame rate does not change how fast they are. One press is one undo step. Soil slides from slopes steeper than 1.15, but the side of a terrace may stand at 2.6, and an edge that is already there is left alone by the other brushes unless they work on it.

## Tilt and lift are on top of how a thing comes to rest

An item saves the tilt the player gave it, or none, and how far it was lifted or buried (save version 10). Without a tilt a stiff thing still finds its own way to lie. With one it keeps that angle and comes down until it touches something. The lift is added after that, so both still follow the soil and whatever is underneath. Something tipped over is kept inside the glass by its real shape, because the ground it covers is no longer its outline. What floats well clear of the ground carries nothing, and plants do not climb to it.

## Several things move as one, or not at all

What is chosen keeps its places among each other: at the glass all of it moves inwards alike, and where a pile would be pushed through the neck it stays where it was. All tools change things through `src/app/edit.ts`, where everything between `begin` and `finish` is one undo step.

## Visitors follow from the jar and the day, and are never saved

An experiment behind the switch `visitors`. `src/sim/visitors.ts` works out from the jar's seed, its plants and the day who is there and what it does until midnight. It looks at the jar as it was when the day began, so a plant put in today brings nobody until tomorrow, and reloading changes nothing. A walker has a loop with a timetable, so where it is at any second can be looked up without having been there before. The list is made when the jar is opened, or looked at again on another day, and never while the player is watching. Moving rocks or plants and then reloading can give a different loop, and removing most plants can bring fewer visitors after a reload. Saving them would be the only way around that.

There are three places to fill: a snail where it is damp, something that walks on wood and rocks (a beetle, or a ladybird among grass, flowers and trees), and something with wings (a moth, a butterfly among flowers, trees and dry plants, or a damselfly on reeds and lilies). So a jar never has more than three, however much grows in it. Where snow lies, only the moth is about.

They walk on `src/sim/surface.ts`: the bare tops of rocks and wood, not the filled-in slopes that plants use, with moss on top. They rest where they are best seen, go around the feet of plants, and step aside for what is in hand. They keep to dry ground. If water is poured in over one, it is hidden until its spot is dry again.

Someone walking has the jar drawn 5 (snail) or 15 times a second, a moth in flight every frame, and someone at rest not at all. In a full jar in the cloud that came to between 1 and 6 pictures a second, against 1 without visitors. Choosing who comes takes a while in a full jar, so it is spread over several frames. A jar that is opened shows first, without waiting for its visitors, and they are in their places about half a second later. So is working out the surface after the player has changed something. Until that is ready, visitors keep to the old one, raised or lowered with the ground. With reduced motion they stay where they were when the jar was opened. **Skip a day** under Time also shows the next day's visitors.

## Watching a jar grow needs nothing saved

Every plant's age says when it was planted, so `src/sim/life.ts` can work out what the jar held at any time. Stretches in which nothing was growing are left out, or a year-old jar would stand still for most of it. The drawing gets a copy of the items at that time, and the jar itself is never touched. What was taken out of the jar in the meantime is not shown, and neither is ground that has been reshaped or a thing that has been moved.

## One program draws every ground

`src/render/groundShader.ts` turns a landscape's data into numbers for a single shader: patches such as moss or snow, ripples, raked lines, cracks, fallen leaves, stones on top, and up to five layers seen through the glass. Changing the landscape only changes numbers, so it is instant and nothing has to compile. Raked lines get the places of the eight largest rocks and flow around them.

Water, mist and specks are in `src/render/air.ts`. They are only drawn, and things rest where they would without them. Only plants with floating leaves take notice of the water.

Measured with 30 grown items on the owner's M1 Max at 3024 × 1964 while the Mac was very busy: 3.8 to 4.7 ms a frame for the forest, 4.7 ms for the dry sands, and at most 5.8 ms with water, mist, leaves and snow all at once. 60 fps allows 16.7 ms.

## Plants that don't climb stand on their own foot

The ground that plants grow over has the steep sides of rocks filled in, so that moss and vines can climb. A plant that stands, such as grass or a tree, would seem to float there. It therefore stands on the bare soil beside a rock, or level on top of it. `clings` in a plant's file says that it climbs.

## Layers are how thick each material lies, on top of the landscape's own ground

`JarState.soil` is still the height of the surface. `layers` (save version 12) lists what the player poured or painted, from the bottom up, as a thickness for each point of the same grid. To find what is at a height, one goes down from the surface through the layers, and whatever is left is the landscape's own ground. That is why digging uncovers the right material without storing anything else, and why changing the landscape leaves the layers alone. A jar has at most 12, and pouring adds to a layer of the same material wherever nothing covers it.

The shader does the same walk for every point, from three small pictures with four layers each. Materials are a table in `src/materials.ts`. A name that this version does not know looks like soil and is kept.

## Scattered things are pieces, not items

A leaf or a pebble can't be chosen or moved by itself. It is a place and a seed (save version 13), and its size, turn, shade and height follow from those and the ground below. Each kind is drawn in one go, so hundreds cost about as much as one plant.

## The hour bends the light and is never saved

This is the experiment `day`. `atHour` in `src/render/daylight.ts` takes a landscape and an hour and gives back the same landscape with its light, backdrop and fill changed. From 10:30 to 15:30 it gives back the landscape itself. The hours are the same all year, so that an evening in December is as golden as one in June. The sun hands over to the moon at dawn and dusk, when there is almost no direct light, so that the shadows are never seen to turn. At night a moon stands where the light comes from, with stars, and a landscape's own low sun is gone by then. The room that the glass reflects is drawn again only when its colour has changed a little.

A landscape with a dark sky is taken for night, a cave or a deep wood, and looks the same at any hour. Two words in its file say otherwise. `dusk` is for a place that is made for the evening and still has a night, such as the lighthouse. `daylit` is for a day whose sky only happens to be dark, such as the coming storm or the moss temple: evening and night come there as anywhere. From 10:30 to 15:30 neither changes anything.

Fireflies are drawn apart from the specks of a landscape, because each keeps to a plant and comes and goes on its own. They light nothing around them. A landscape with glowing specks of its own gets no others, and none come to snow. They keep the jar drawing 20 times a second, 10 times once the page has been left alone for a minute, and not at all after ten minutes.

Measured on 2026-12-23 on the owner's M1 Max in Chrome at 3024 × 1964 with 30 grown items, while the Mac was busy: with the day on and off, the frame time differs by no more than the noise (3.9 to 5.4 ms in the default view). A step of the hour slider that draws the room again takes about 20 ms. At 23:00, before drawing was slowed for an untouched page, an idle jar took 6 to 12% of one core, against 3 to 5% with the day off.

A landscape that is dark by design, such as moonlit dunes, keeps its own light all day.

## A season bends the look, and lays only what it can take away

This is the experiment `seasons`. `atSeason` in `src/render/seasons.ts` takes a landscape and a moment of the year and gives back the same landscape with its light, backdrop, ground, dusting and specks changed. Summer gives back the landscape itself. The hour is applied after it, so an autumn night works without either knowing of the other. A landscape has seasons only when its file names a kind of year. Caves, rooms, places under water and those that are already one season stay as they are, and the buttons don't show there.

Leaves turn in the shader. Each plant carries one number for what it turns to (`turns` on a species, or what its group usually does), and only green is changed, so bark, petals and shapes stay. Fallen leaves, spring flowers and small mushrooms are drawn apart from the jar's own things, in a place that follows from the jar's seed. They can't be picked up, are in nobody's way and are never saved. The chosen season is kept in the browser and not in the jar, for each jar by its seed. It used to hold for all of them, and then a jar nobody had touched was found under snow.

Since 2026-12-24 there are seven kinds of year in `src/render/years.ts`, and 80 landscapes name one: woodland, meadow, heights, mild (olives and lavender), desert, tropics and coast. Only the first three have snow. A desert blooms after rain, the tropics have a great rain and dry months, and the sea has storms and a low white winter light. A small line under the buttons says what the chosen season brings. Places made dim keep their dusk: what a season mixes in is darkened to their own brightness. On the owner's Mac this costs 0.3 to 1 ms more than before; the heaviest view, the hot spring in winter close up, takes 11.2 ms.

Planted flowers dry in winter: their petals fade to straw in the shader (`withers`), and a cherry turns red as a whole (`blossoms`). Nothing is removed.

Measured on 2026-12-23 on the owner's Mac at 3024 × 1964 with a forest jar of 30 grown items, turn by turn with main, medians in ms. Something else used the graphics card for part of the run.

| | Default view | Main | Close up | Main |
| --- | --- | --- | --- | --- |
| Switch off | 6.2 | 5.9 | 10.0 | 10.0 |
| Summer | 6.0 | 6.2 | 10.4 | 10.2 |
| Autumn | 6.1 | 5.3 | 10.3 | 9.3 |
| Winter | 6.3 | 6.6 | 10.5 | 10.6 |

So autumn costs up to about 1 ms. While summer turned to autumn no frame took longer than 17.9 ms, the same as on main while the jar turns. That was not timed close up.

## The player's water level is saved, and the landscape's is not

A jar stores `water`: a height, 0 for none, or null while the player leaves it to the landscape. So a pool stays where the player put it when the landscape changes, and a jar that nobody touched follows its landscape. The first two thirds of the slider run from the lowest to just under the highest ground, or a little above a level bed, where small steps matter. The rest covers the land, up to a full jar, and a dark pool turns clear on the way. Shaping the ground never changes the level, only where the slider stands. While the experiment `water` is off, a level the player set is kept but not used, and a landscape's own water shows as always.

`floats` in a plant's file says how deep the water is that its leaves are drawn for. Its stalks are stretched to where the water really stands. That follows from the level and is not saved, as with everything else that rests on something. In a jar without water it stands as it is drawn.

## Water mirrors the jar with a second, smaller picture

With only the reflection of the room, a pool in a dark forest looked like grey glass. So the scene is drawn once more from below at half the width and height, without glass, water or new shadows, using three.js's `Reflector`. It costs nothing in a jar without water, and nothing while the jar rests. `src/render/mirror.ts` is separate, so it can be made smaller or taken out if it proves slow.

On an M1 Max at 3024 × 1964 with 30 grown items, water added 1.5 to 2 ms a frame, and most of that was drawing the items again, not the number of pixels. So whatever lies wholly under the water is left out of the mirror, which in a full aquarium is nearly everything, and so are tufts and scattered pebbles. The picture is also drawn again at most every other frame while the camera turns, and about 20 times a second while it rests. An old picture stays in its place on the water, so that doesn't show. Measured again on the same Mac with the camera turning, a frame takes 4.4 ms without water, about 4.8 with a jar of water and 5.0 in the aquarium. Close up it is 5.6, about 6.4 and 7.6.

## What is put down on the side of a rock slides off it

A thing whose middle has nothing under it would seem to hover beside the rock it touches. While it is in the player's hand, `placeOnTop` therefore moves it away from what it leans on until it stands firm on the rock, the soil or both. If the glass is in the way, it stays where it was asked for. This only happens in the hand. Things that already lie in a saved jar are never moved by it.

## A cut plant is the whole plant, brought back inside a shape

The cut is a form and a size (save version 14), measured against how large that very plant will be when it is grown. The plant is still made from its seed and age, and then `src/sim/shapes/cut.ts` brings back what reaches out of the shape. It needs nothing from the plant's own code, because it finds the separate leaves and stems from the triangles. Leaves outside are gone from low plants, and move into the crown of a tree. A cut therefore stays while the plant grows, and can always be taken back.

## What is behind the jar is drawn as one picture

`src/render/sky.ts` draws the backdrop in a single pass: a fade, and in some landscapes a far horizon in three pale rows, a moon or low sun, stars or northern lights. It turns with the camera and repeats after a whole turn, so it feels like a place without any far scenery to model. It stays faint on purpose, because the jar is meant to be the only sharp thing in the picture.

## Snow, fireflies and wind move for a minute after the last touch

The jar is otherwise drawn only when something moves. Falling snow, rising bubbles and fireflies would keep it drawing for ever, so they move while the player is there and for a minute afterwards, and then rest where they are. Moving the pointer wakes them again. How often the jar is drawn meanwhile depends on what moves (`src/app/stir.ts`): 30 times a second for fish, snow, rain, brooks and storms, 20 for fireflies and a fresh wind, and 15 for a light breeze, where even the fastest leaf moves by less than a point between two pictures. On a MacBook Pro a full forest jar takes about 4.7 ms to draw, so in a light breeze this and the shorter wait leave a quarter of the drawing there was after each touch. For players who ask their computer for less movement they stay still.

## Lanterns light up as it gets dark

`src/render/lamps.ts` puts a flame and a warm light in every model that has one, and lights the windows of cottages in the same way. Up to three give light, because each light costs time for every point on the screen. How dark it is comes from the landscape's `fill`, so a lantern also comes on when the day in the jar turns to evening.

## Places can be heard, at a whisper

`src/app/ambience.ts` makes wind, crickets, birds and drips in code. Leaves, waves and all water are recordings. A landscape names one or two of them, or none. Measured in an offline render, the steady ones lie at about -37 to -44 dB, where a rock landing peaks at -13 dB. The mute button covers them too. They fade away two minutes after the last touch and as soon as the page is hidden, because running audio can keep a Mac awake.

## Rain is drawn on the glass itself

The drops are part of the glass's own shader, on its outside, so they cost nothing where it doesn't rain. They move for as long as snow does.

## Every landscape holds 60 fps with 30 of its own grown plants

Measured on 2026-12-23 on the owner's M1 Max in headless Chromium at 3024 × 1964, with 30 mature plants from each landscape's own bar, waiting for the GPU after each frame. The slowest ten, measured again after the water's mirror was made cheaper, took these times. The Mac was busy with other work.

| Landscape | Default view | Close up |
|---|---|---|
| Hot spring | 10.5 ms | 12.4 ms |
| Mangrove edge | 7.6 ms | 11.5 ms |
| Jungle floor | 9.0 ms | 11.5 ms |
| Ink landscape | 7.6 ms | 10.7 ms |
| Waterfall gorge | 8.1 ms | 10.4 ms |

60 fps allows 16.7 ms. All others were quicker than these in the first round. Mist costs the most, because it is drawn in 15 sheets that all cover the same part of the screen.

One and the same jar can take 5 ms or 10 ms here, depending on what else the Mac is doing. So two versions are only comparable when both are open at once and drawn turn by turn, several times over.

Measured that way with 30 grown items, the fish and the soft shade cost too little to tell from the noise, about half a millisecond at most. The fullest case is a reef aquarium close up, at 13.7 ms with fish and 13.1 ms without. No frame came late while a stone was carried through it.

## Washing flutters without bones or a second model

`src/render/flutter.ts` finds the cloth in the washing line by where it hangs, and the graphics card moves it with the same wind as the plants. The numbers for the line come from `line_height` in `assets-src/village.py`, so the two have to change together. Its shadow stays still, as it does for plants.

## Sails turn on the graphics card, and stay part of one thing

A model may bring a second mesh named `turning`, with its origin at the hub and its z axis along the shaft (`with_turning` in `assets-src/kit.py`). `loadModel` joins both meshes, so that picking, measuring and drawing still see one thing, and `src/render/turning.ts` turns the marked vertices with the wind of the landscape. Its shadow turns too, because a still one would show on the grass. While a mill or washing stirs, the jar is drawn 30 times a second until it rests as always.

Swings and weathercocks use the same part named "turning" and the same code, each with a rule of its own for the angle. A swing keeps its own time in any wind and goes further in a stronger one, never more than 25 degrees, because the models are checked up to there. Weathercocks all point to where the wind comes from, whichever way they were put down, and waver a little. What moves in another way needs a name of its own for its program, or the graphics card uses the wrong one.

## Plants that stand grow under an arch, not on it

Only x and z are saved for a plant, so what it stands on follows from what is there. Under a model that is an arch (`ARCHES` in `src/sim/ground.ts`), where it is more than 0.3 high, a plant on its own foot stands on the soil below: flowers grow inside a whale's ribs and grass goes through a gate. Moss and vines still climb over the top. Stones and ornaments still come to rest on the highest thing there. Everything that is not such an arch keeps plants on top, even over a gap, because planted jars must open as they were left.

## Plants move in the wind on the graphics card

Each plant bends a little by its height, in the vertex shader, so nothing about its shape is worked out again. How easily it moves comes from its group, or from `sways` in its file, and how windy it is from the landscape. Rocks, wood and cacti stand still. Shadows don't follow, which doesn't show at these small distances. It comes to rest with the snow, a minute after the last touch, and stays still for players who ask for less movement.

## A picture is the average of many, taken through different parts of a lens

`src/render/photo.ts` draws the jar 96 times from places spread over a small disc, all aimed at the same sharp plane, and shows the average. That is what a lens does, so leaves in front, glass and water blur correctly without any of them knowing about it, and every edge is smooth. A jar stands still for a picture, so it can take its time: the picture on the screen gets finer over about a second. Each of the 96 is finished in colour the way the screen is, because the glass is drawn to blend with finished colours, and then turned back into light before it is added up. For this the picture is marked as one for a headset (`isXRRenderTarget`), the only way three.js offers.

No iPhone can add up in 32-bit numbers (`EXT_float_blend`, [WebKit 247240](https://bugs.webkit.org/show_bug.cgi?id=247240)), so there the light is added up in 16 bits, with a tenth of grain on each of the 96 so that their rounding evens out. The two pictures are a third of one step of 255 apart on average. A large picture is made in strips, because all of it at once took more than 600 MB of graphics memory. On an iPhone or iPad, Save opens the sheet for sharing, which is the only way from a page to Photos. That sheet only opens soon after a press, so when the picture took longer, a second press opens it.

The jar's names and the views that were kept are in this browser and not in the save.

## The soil knows which vessel it is in

A terrarium is kept in a `Vessel` (`src/sim/vessel.ts`), and `src/sim/vessels.ts` lists them all. The soil's grid only makes sense together with the glass around it, so `Soil` holds both, and everything that is given the soil can ask how far the glass is. There is no current vessel kept anywhere else.

Seen from above, every vessel is a rectangle with round corners. For the jar the rectangle has no size, which leaves a circle. The distance to the glass is then the same small sum for all of them, and a bowl or a bottle needs only another silhouette. Every vessel has its floor at the same height and its soil on squares of the same size, so landscapes, brushes and plants work in all of them. A landscape is drawn out to fill a longer vessel.

An aquarium is full of water unless its landscape has a level of its own. The model of the glass made in Blender is only for the jar, and any other vessel is made from its silhouette in code.

## The shelf shows pictures of jars and not jars

`src/render/portrait.ts` draws one whole jar with nothing behind it, with the same parts as the game, and `src/app/shelf.ts` keeps the picture in the browser's cache under the jar's seed. A picture is taken again when its jar has changed or grown by a day, one at a time and only while the shelf is open, and the old one shows until then. All pictures have the same scale, so an aquarium is really wider than a jar and a bowl really lower.

Snow, wind and water are shared by everything the renderer draws. The portraits dress them for each jar, so the game stands still while the shelf is open and is dressed again when it closes.

Jars keep their places on the shelf. That order and their names are in this browser and not in the saves.

It was switched on for everyone on 2026-12-23, before the owner had seen it, and took the place of the list of other jars in the chooser. A jar that cannot be drawn stands there as the picture of its landscape and opens like any other. If the shelf itself fails, the chooser shows the old list.

## Nothing moves while the shelf fills

A jar on the shelf is a picture, and the first time there is none yet. Its place used to be as wide as a guess, so jars went from board to board as the pictures came. Now the vessel says how wide its picture will be (`wideOf` in `src/app/shelfOutline.ts`, and a test measures the models), and a place keeps that width for good. Trees grow, so each has the room of a large one. Until the picture is there, the outline of the vessel stands in its place, drawn from the same silhouette that the sand and the plants keep to.

Pictures are drawn in the order in which one reads, and first those that are in sight and show in the light of the hour. The shelf opens with whole boards in the window and the open jar on one of them. When that is near the end, an empty board below makes room for it.

## The shelf in the evening is a second picture

With the switch `evening`, the shelf follows the hour of the jars. Each jar and tree has a second picture for it, taken in the light of 22:00 with its lamps lit, and the browser mixes the two by how dark it is. There are no lights on the shelf itself. What a lamp throws on the wall and its shine are soft spots laid over the page (`src/app/evening.ts`), and fireflies are five small spots at most for each jar. Where they belong is kept with the picture. So a shelf at night costs one more picture of each jar, taken once a day as by day, and about as many bytes again.

When it is fully night, only the night pictures are drawn, and by day only those of the day. Coming from a dark jar, one finds the shelf in the last light, which then falls for three seconds. Whoever wants less movement finds it dark at once. Names stay dark ink on paper, which only gets dimmer, because ink that turned light would be lost halfway.

At night no frame shows which jar is open or which one the keyboard is at, because it would be the only thing that isn't in the room. The jar and its label are a little brighter instead, and it is lifted when the keyboard reaches it.

The button on the shelf saves it as a picture as large as the player's screen (`src/app/shelfPicture.ts`). It is drawn anew on a canvas, in rows that fill the picture, because the page can be longer than the screen and browsers don't let a page save itself. So the wall, the boards and the glow are written down twice, there and in `tools.css`. Whoever changes one has to look at the other.


Most jars have some light of their own at night: a lamp, a fire, glowing mushrooms or fireflies. Landscapes whose water is the `sea` have plankton (`src/render/plankton.ts`), which lights up along the beach or drifts between the corals, in the jar and in its picture on the shelf. A few places stay dark on purpose, such as the canyon and the blossom hill, so that the others shine. Whatever adds light, such as this and the fireflies, covers only as much as it shines (`src/render/glow.ts`), or its dark rims would show in a picture without a background.

Ten landscapes whose night was only a darker day have a `night` of their own (`src/landscape.ts`): one thing that belongs to the place and comes by itself. Rice fields hold a moon on every step, the salt flat is full of stars, fireflies in the mangroves flash as one, marsh lights wander over the bog, glow-worms sit on the banks of the gully, old wood glows, and somebody looks out under the root arch (`src/render/nightGlow.ts`). Others change what is there already: northern lights over the ice, mist that sinks, windows on far hills. By day nothing of it exists, so no jar looks different then, and none needed a new name. These lights light nothing around them, because a real light would cost time at every point of the screen. They find their places from the ground and from what stands there, so a jar without wood has no glowing wood. `calls` in the same place names who is heard there after dark when the group of the landscape would leave it silent.

## An empty jar offers to start planted

The chooser shows every landscape planted, but a new jar is bare, and nothing told a new player that there were other landscapes. The line under an empty jar now offers both. "Start with it planted" puts in what stands in the picture, as one step that one undo takes out. `src/app/planting.ts` does it for the game and for the pictures. A jar that nothing was done to is not kept on the shelf when another takes its place, so looking through the landscapes leaves nothing behind.

Since 2026-12-24 the owner lets the player choose this along with the landscape: "Planted" or "Empty" beside the title of the chooser, for every landscape below it. It begins with "Planted", because that is what the pictures show, and this browser remembers the choice. The page opens the new jar with bare ground and then plants it, so one undo still gives the empty jar. The line under an empty jar stays for those who start with one.

## A planted jar can start young

The plants in a landscape's picture are ten and a half days old, which is 97% of their size, so a jar that starts like that has little left to come back for. Behind the switch `young` they start at five days, or about two thirds, and the chooser says that the jar grows into its picture. Three days was tried first and disappointed: the tulips were green buds and the cherry had no blossom, so the colours that the picture promises were missing. At five days the tulips are open and half the blossom is still to come.

## A plant put in by hand is young, and not a sprout

A plant started from nothing and stayed a sprout for all of its first day, so ten minutes of planting looked bare. Behind the switch `nursery` a new plant comes three days old. That is about two thirds of its height, and less than half of its growing. A flower comes in bud, a day and a half before it opens, because the green tufts of younger ones can't be told apart, and because something then opens for whoever comes back on the second or third day. A tree comes six days old, with a trunk and about 85 percent of its height, because a jar is often built around it.

In the hand it is still a little folded, and it opens over the first minute and a half, quickest at first. This is only drawn. The jar has the real age from the start, so closing the page in the middle loses nothing, and nobody gains by waiting. Players who asked for less movement see it open at once.

While it opens it is shaped anew in about 16 steps, at most one plant in a frame, and its leaves glide from one step to the next. Shaping it at every small change took about 110 steps for each plant. On a processor slowed four times that made every eighth frame late while 29 plants were put in.

Nothing is new in the save, because every plant always had its own age, and plants that are already in a jar stay as they are. A jar with nothing in it no longer gets older, or its first plant would make it look three days old at once. One thing is left: if somebody takes out every plant from a jar that remembers earlier days and plants it anew, its label can say up to five days too many.

Five things in an empty jar still looked like almost nothing, because young ferns and moss were as green as the ground. Behind the same switch, the leaves of a plant put in by hand are now lighter for two days, and moss a little lighter for six. The soil around it is dark and loose for a day. The view of a jar begun empty comes closer to the first things, as far as the whole jar stays in the picture, and draws back as it fills, until 14 stand in it. The view belongs to the player as soon as they move it, also after a reload, because the browser remembers how close it was brought. From version 23 a save says of each plant how old it was when it was put in, so nothing in a planted or an older jar looks different. A parcel doesn't say it, so its plants look a few days older on arrival. Letting the first plants start older was tried and left out: they were still as green as the ground, and had less left to grow by the next visit.

Working on the next step of an opening plant takes three frames, one each for growing it, fitting it and showing it. No plant glides in those frames, and three at most in the others, because Windows with a slowed processor had frames over 50 ms when all of it came together.

## Landscapes are found by mood

With over seventy landscapes, one long list hides most of them. The chooser begins with a few that are as different as can be, and other ones each time, and has a button for each mood in `src/app/moods.ts`. A mood reads what a landscape already says about itself, such as its group, its water or how dark it is, so a new landscape needs nothing extra. Storybook is the first mood, because the owner likes it most and wants to add to it. The catalogue likewise begins with the groups of plants that the landscape offers first.

## One real jar for each save version

`tests/saves/` holds a jar as the game of each version wrote it, made by running that version's own code, and `tests/savedBefore.test.ts` opens them all. When `SAVE_VERSION` goes up, first add a jar from the version before. Version 13 is missing because it was never on main.

## Fish belong to deep water, not to the save

An aquarium or a jar with enough water has nine small fish. Nobody places, feeds or loses them, so nothing about them is saved: they follow from the jar's seed, and the landscape says which kind it is. `src/sim/shoal.ts` moves them. The whole shoal wanders slowly, each fish has its own place in it, and they keep off the glass, the surface, the ground and the stones. They swim through plants. All nine are one mesh whose bodies bend on the graphics card, and they rest with the wind, two minutes after the last touch.

## Soft shade where things meet the ground

The light in the jar comes from one side and the sky fills in the rest, so things in shadow used to look pasted on the ground. `src/render/shade.ts` draws everything that stands in the jar once from below into a small picture as wide as the vessel, blurs it narrowly and widely, and the ground and the feet of things are darkened by it. The picture is only made again when something in the jar has changed, so a still jar costs one texture read per pixel. It is a look only and is never saved.

## Round vessels share the jar's ground

The globe, tall cylinder, low bowl, bottle and bell jar stand on exactly the jar's round ground and grid, so every landscape works in them and only the glass above the ground differs (`src/sim/roundVessels.ts`). A closed one bends plants under its top. Their glass comes from `assets-src/vessel.py`, which follows the same silhouettes. A vessel is chosen for a new jar only, because things already placed could stick out of another.

## Each landscape suggests a vessel

In one and the same jar, low landscapes looked lost under a lot of empty glass. A landscape can therefore name the vessel it looks best in: a low bowl for what stays low, a globe for what is dense, a bell jar for a single tree, a bottle for damp places. Its picture shows it that way, and a new jar starts that way unless the player picks a vessel. Jars that exist keep theirs, and changing the landscape of a jar never changes its glass.

## The jar shows before what is on offer has arrived

A new player downloaded 2 MB before the jar appeared, and 1.3 MB of that was rocks and wood that were only on offer. Now the start waits for the glass and for what is in the jar, about 750 KB. The rest follows at once, and anything wanted sooner is fetched when it is pointed at. `npm run smoke` fails above 850 KB.

Plants and landscapes stay in the first download. All of them together are about 90 KB zipped, and the simulation needs them at hand without waiting. Splitting them would complicate every place that asks for one, to save about a tenth.

The glass of the jar was then almost half of what was left. So `npm run build` packs the shape of every model with meshopt (`scripts/pack-models.mjs`), which Three.js can read. The files in `public/models` stay as Blender wrote them, and the dev server uses those. Every triangle stays. The jar goes from 386 to about 105 KB and a planted jar loads a quarter to a third less. What is left of a model is mostly its two pictures, 31 of 39 MB, which are untouched. Places keep 16 bits, because things rest on these triangles, and normals 12, because 8 would show as bands in the reflections of glass. Pictures before and after differ in fewer than 200 pixels, all along edges. Reading the packed shapes of a dozen models takes at most 20 ms longer with the processor slowed to a quarter.

## Moss lies on slopes in whole cushions

Moss followed every slope as a cloth would, so on a steep stone it was drawn out: long blades like grass, or bare green between short ones. Now each cushion is laid on the ground whole (`drapes` in `Shape`). It goes as far from the plant's foot as on level ground, but measured along the ground, stands out from the slope there, and follows what is under it. So moss reaches only a little way up or down a stone and has the same soft look everywhere. Moss in saved jars stays where it was and only looks different.

## Less to see at the start

Found by playing as someone who had never seen the game. The buttons for the views wait until something stands in the jar or the ground is being shaped, because an empty jar gives no reason to look at it another way. Their keys work all the time. Precise tools are last in the Jar menu, the experiments under Time have a heading of their own, and the frame rate is only shown there with `?fps` in the address.

## Dew is a small map of the glass, and is never saved

With the switch `dew`, fine drops gather inside the glass in the cool morning and are gone by midday. There is more near water and in a well planted jar, and none in dry or far places. The simulation keeps a map of 384 × 128 cells around the glass that says how wet each is (`src/sim/dew.ts`), and the glass draws a drop wherever a place is wet enough for one. So there is no geometry for them, and a drop that runs down leaves a clear track by wiping its cells. At most six run at once, and only while the jar is awake: they rest with the wind after a minute, and never run for someone who prefers less motion.

The mister wets the same map, or the leaves around a place, for a minute or two. It does nothing for the plants, because nothing here needs care. None of it is saved: the hour brings the dew back, and what was sprayed would have dried by then. The aquarium has no dew. It is under water nearly to its rim, and close up it is already the slowest view.

Measured on the Mac in a forest jar with 30 grown items at seven in the morning (3024 × 1964, builds drawn turn by turn), before two small savings in the shaders:

| | Without dew | With dew |
|---|---|---|
| Default view | 9.0 ms | 10.0 ms |
| Close up | 10.8 ms | 12.9 ms |

Running drops, misting and the heaviest landscapes are not measured. The hot spring takes 12.4 ms close up without dew, so measure it before dew is switched on for everyone.

## The stick saves its lines, not what they did to the sand

With the switch `layers`, a bar of its own pours layers at the glass: gravel, charcoal, a sheet of moss, soil and sand in eight colours. They are the same layers as those of the brushes, so digging, undo and a change of landscape treat them alike. **Pour all around** lets more run into the hollows, and **Dig all out** clears the ground down to what cannot be dug. Coloured sands stay out of the row of brushes. A material says how far its grains stray over its edge, and those from before kept theirs.

A line drawn with the stick is a list of points (save version 17): how far around the glass, how high, and how high the ground was there at that moment. `src/sim/lines.ts` turns them into a field that says where everything at the glass was before the stick came by, and the shader looks up the layer from there. So nothing about the layers themselves changes, and a line takes a few hundred bytes. The height of the ground is kept because a layer poured later must not appear in an old line.

Only the layers are dragged, never the landscape's own ground. Lines keep their height, so pulling the whole ground up or down afterwards moves the layers past them. Jars show their layers and lines with the switch off too.

## Close up, the ground is only worked out once for each point

At the glass, a point first finds out which poured layer it is in, and works out the landscape's own ground only where there is none. All layers of the ground share one lookup of the noise, and stones are only looked for near their own layer. The glass is black and scatters no light, so it no longer looks up how bright the room is all around. Pictures of five kinds of ground before and after are the same to the pixel.

Before this, on the Mac (3024 × 1964, a jar without plants, medians): bare ground 8.5 ms, and 14.8 close up; with ten layers 9.0 and 16.8. Lines of the stick cost nothing measurable.

On the Mac this took ten layers close up from 14.2 to 10.9 ms, and bare ground from 12.1 to 11.4, in one session with the builds drawn turn by turn.

## Sand is told apart by its edge

A material with a crisp edge is sand, and gets a finer grain than soil or clay. Its noise is turned off the grid, because grains in rows look like weave. White and yellow sand that was poured before looks finer too, and nothing about it is saved.

## Shape, layers and mist share the Ground button

With every experiment on, the bar grew too long to read. The three now open from **Ground**, and which of them is meant shows on top of the bar that is open. With `layers` and `dew` off there is only the one, and nothing of this shows.

## Patterns of the stick are ordinary lines

Peaks, flames and petals are worked out in `src/sim/patterns.ts` as lines, spaced evenly around the glass. So they save, undo and draw like lines drawn by hand. While a pattern is dragged deeper, all of it is drawn again from the ground as it was.

## Starting layers are ordinary layers

A landscape can say in `art` which layers a new jar starts with. They are given only with the switch `layers` on, and only to a new jar. `src/sim/sandArt.ts` raises the ground to make room and fills it from the bottom, and the surface keeps its shape. On top lies a layer called `ground`, which stands for the landscape's own ground, so its ripples, pebbles and moss still show, and follow when the landscape changes. A version that does not know that name shows soil.

## A paper boat floats

`src/sim/floating.ts` lists the models that float and how deep they sit. The layout that puts everything stiff in its place now knows how high water stands. A floating thing lies level on it, and rests on the ground like anything else where the water is too shallow or gone. Nothing rests on it, and plants below it grow on the bed. The rowing boats don't float, because they are modelled lying on their side.

## A vessel stands on the table

The table has no surface of its own, so the jar seemed to hover. `src/render/table.ts` paints one flat piece around the foot of the vessel: a contact shadow, and on the side away from the light a faint band, as behind a drinking glass. A wooden base gathers no light, nor does glass in a dim place, where the band looked like a smudge. Paper and ink keep a white backdrop and only a hint of a shadow. It costs about 0.1 ms on the Mac. The backdrop has a soft pool of light behind the jar. `FILL` and `KEY` in `stage.ts` turn every landscape a little towards more contrast, so no landscape had to be tuned again. A second light from behind was tried and left out: it cost light on every surface and barely showed.

## A jar has an age of its own

A jar that starts planted has plants of about ten days, and used to say that it was ten days old at once. Now the jar keeps its own age, which grows with the plants. What it says is counted from its first plant that is still there, and never more than the age of the jar, so one that was just made says "planted today". Older jars take the age of their oldest plant, and say what they said before.

## Moss loses its colour by moonlight

At night the light is blue, but the bright green of moss on the ground stayed green and stood out as if it had a light of its own. Eyes hardly see colour by moonlight, so the stronger a green on the ground is, the more of it is lost. `src/render/moonlight.ts` does it for the ground and its tufts. Plants are darker and look right as they are, and so do landscapes that are dark at any hour.

## Ice is part of the water

In winter still water has a skin of ice, drawn by the water's own material in `src/render/air.ts` and only while there is any. It grows from the banks as autumn turns to winter. It is thin and clear, so that the bed and the fish still show, with a few straight cracks, and snow lies only on its edge. A brook keeps running. Nothing in the jar knows about it: things put in the water sink as always, without a ring.

## A film is made picture by picture

`src/app/film.ts` draws each picture of a film at a fixed size, however long it takes, and hands it to the browser's own video encoder (WebCodecs). So the film is as smooth from a slow computer as from a quick one. Recording the screen with MediaRecorder was left out, because it films every stutter, and every current desktop browser has WebCodecs. Where there is none, Film doesn't show. The browser gives coded pictures without a file around them, and `src/app/mp4.ts` writes that file, which spares a library. It is no part of the first download.

A turn, a day and a year end where they began, but snow, leaves and wind do not. The last half second therefore melts into the half second before the beginning. While it is filmed, the jar is only drawn differently: `filming` in `main.ts` stands in for the hour and the season, a copy of the camera goes round, and nothing is saved.

On a Mac in Chrome, with 30 grown items at 1080 × 1080, a turn of 12 seconds takes 16 seconds to make and is 13 MB, and a year of 16 seconds takes 23 seconds and is 18 MB. The longest pause was 0.22 seconds.

A film brings the sound of its place, mixed by the same rules as in the game for each hour and season it shows. `src/app/filmSound.ts` works it out ahead of the pictures, so it is as steady from a slow computer, and its end melts into its beginning too. In the game a place is a whisper beside the player's own hands. In a film it is all there is, so the louder moments of every film are brought to about the same level, a little softer than most films, and a place without a sound stays silent. "With sound" is on when the player has sound on in the game, and off when not. The sound is AAC, or Opus in a browser that can't write AAC. When neither works the film is made without sound, and says so.

## A planted jar is the jar in the picture

Each new jar used to shift its hills a little, and its stones leaned and turned in their own way. A landscape's things are arranged for one ground, so in some jars a cactus came to stand on top of the pinnacle it should stand beside. Now the ground of a new jar, its sand and everything that "start with a planted jar" puts in it come from the seed of the picture (`PICTURE_SEED` in `src/landscape.ts`). The jar keeps a seed of its own for its name, its visitors and what the player adds, so jars still grow apart. Jars from before keep their ground.

## Ferns and roses stand on the ground

Climbing plants follow a filled-in slope at the side of everything tall, because no plant clings to a wall. Beside a tall column that slope is mostly air, and a fern stood on it with its foot far above the soil. Ferns, roses and pumpkins (`clings: "rooted"`) now stand on what is really under their foot and lean up the slope from there. Moss and vines still cover the slope itself. Moss lies on that slope, so a fern whose foot reaches a cushion stands on the moss and not under it, and comes down when the moss is taken away (`src/sim/cushions.ts`). In jars from before, only such plants come down, by as much as they hung, and their place stays the same. No plant stands halfway up an edge any more: it is on top or beside it (`standsAt` in `src/sim/ground.ts`).

## What lives in the jar beside the plants has one shape

After a night of experiments, `main.ts` held a part of each: a variable, a rule for when to draw, a few lines in the loop. Each is now an `Extra` in `src/app/extras/`. It moves on in `step` and returns after how many milliseconds it needs a new picture, and the loop draws when the most impatient of them is due. An experiment can so be added or taken out without reading the others. The tools behind Ground, the keys and the way a landscape shows moved to files of their own.

Things that had been written twice, such as noise, easing and what the browser remembers, are kept once. `CLAUDE.md` lists them.

## A slow computer draws less sharply

Computers used to be left alone, because something else may keep one busy for a moment. But an ordinary laptop's graphics chip can be ten or twenty times slower than the Mac this is made on, and there the jar would never turn smoothly. Now a computer gets there after three slow seconds in a row, step by step down to 0.8 pixels for each on the page. If the last step is no quicker than the first, the drawing was not to blame, as on a laptop that saves its battery with 30 pictures a second, and it is sharp again for the rest of the visit. After about 40 good seconds it tries one step sharper, once.

The next visit begins with what the last one found, on a screen of the same density, or else every visit would begin with those jerky seconds again. It doesn't trust that for long: after five good seconds it tries one step sharper, and goes on until a step is too much, so that one busy evening doesn't leave a quick computer blurred. When it is still slow at the last step, it looks for a second whether full sharpness is any slower, and stays sharp if not.

Only frames that follow each other at once are counted. Snow, fish and wind are drawn more slowly on purpose, and used to make a quick phone look slow.

Without graphics, or when the game's files don't arrive, the page says so (`src/app/trouble.ts`). It used to show buttons that did nothing.

## A quiet word about copies, now and then

Jars live in one browser alone, so with the switch `copies` one line offers to save all of them in a file (`src/app/copyHint.ts`). It speaks when there are several jars, or one that is two weeks old, and never in the first three days with the game. After that it is quiet for two weeks, and each time it is passed over the pause doubles, up to 16 weeks. After a copy of everything it is quiet for 30 days. Saving one jar doesn't count while others are on the shelf.

In Safari any jar with something in it is reason enough, because Safari clears what a page has kept after seven days of use without a visit, and the line says so. It doesn't suggest adding the game to the Dock, though such a web app is said to be spared from clearing: Safari [does not copy local storage](https://developer.apple.com/videos/play/wwdc2023/10120/) into it, so the player would find an empty jar there. Not tested in real Safari.

The line leaves by itself after a minute. It waits until nothing else is being said, which `src/app/quiet.ts` decides for every line that speaks up by itself.

## The bench moves the controls and makes none

The redesigned interface (switch `bench`) has to live beside the old one until MiKo has chosen. A second set of buttons would have to be kept in step with the first, so `src/app/bench.ts` moves the buttons and sliders of the page into its drawers, where they go on working. What is in hand is still decided by `groundTools.ts` and `arrangeTool.ts`, and the drawers only follow. The bench measures how high it is and moves the jar up to match, so the bars' own numbers for that count only without it.

The catalogue has so many groups that they fill three rows of words. On the bench they are gathered into a few families, and it opens with what suits the landscape.

Several brushes do nearly the same, such as Pull and Raise or Dig and Spoon, so the bench shows six and keeps the others behind More. When a new jar is started, the pictures come first: the glasses fold into one button, half of the moods wait behind More, and changing the landscape of this jar is a choice in the same window.

The picture of the jar in the corner is copied from what the game has just drawn. Drawing the jar once more, as the shelf does, would cost a visible pause.

## A place is mixed from shared layers

With the switch `sounds` on, what a place sounds like is a mix of thirteen layers, all made in code but the leaves and the waves. `src/app/soundMix.ts` says how much there is of each. It works that out from what a landscape already says (its group, its named sounds, wind, rain, brook, snow and season) and from the hour, so a new landscape needs nothing extra. Only a cave or a room has to say so, with `indoors`. `src/app/soundscape.ts` plays the mix and glides from one to the next in a few seconds.

Birds are busiest at dawn, bees come at noon, crickets, frogs and an owl after sunset. Snow silences everything that lives, and on the moon there is nothing to hear. Without `day`, it is mid-morning, or night where a landscape is dark by itself.

A mix rests and stops as the older sounds do: two minutes after the last touch, when the page is hidden, and with the mute button. Measured in offline renders, the steady layers are no louder than the wind and the leaves were before. All of it was made by looking at pictures of the sound, and nobody had listened to it when it was merged.

The owner then listened: the animals stayed, but the wind sounded like a fan and the quiet parts like static. Both came from noise that never stops and swells evenly. Single gusts with silence between them came next, and those were too choppy. Now `src/app/gusts.ts` works out long gusts that run into each other over a soft breeze. This holds with the switch off too, because both ways of playing a place share these sounds.

## Water is recorded, and its lulls are made deeper

Rain, brook, waterfall and the sound under water used to be filtered noise, and steady noise is what the owner heard as static in the wind. They are CC0 recordings now, played like leaves and waves in long pieces that melt into each other. Even real water that runs evenly comes close to noise: measured over short moments, a mill dam varies hardly more than noise does. So the livelier recordings were chosen, and `assets-src/sounds/water.py` makes every pitch quieter while nothing happens there, which leaves the drops and gurgles standing. A waterfall is a sound of its own, `waterfall`, because it is not a loud brook.

Each file has 350 to 450 KB and is only fetched when a place that needs it is heard for the first time.

## A tool in the hand saves steps

Working by hand (the switch `hands`) is only worth keeping if it is still pleasant at the tenth plant. So tweezers add no step: one press plants, turns and presses in, which otherwise takes a click, a second click and two buttons, and a plain click plants as before. Nothing can be dropped, spilled or missed. The tweezers and the spoon are drawn in code while they are being tried.

A spoonful keeps its size wherever it goes. While it fills and while it tips out, the ground is always worked out from how it was before, so nothing adds up from picture to picture. One pull with the usual brush raises as much ground as about eight spoonfuls, which is why the spoon stands beside the brushes and does not replace them.

## Raked lines are kept as the way of the rake

The soil's grid is far too coarse for the lines of a rake, so they are not part of its height. A jar keeps the way each pull took (`furrows`, save version 19), and `src/sim/rake.ts` works out from it, on a grid of a millimetre, how the sand leans. The ground's shader reads that as one picture, only in jars where something was raked. A later pull lies over an earlier one, and pulls that nothing is left of are dropped when one ends. Any brush cuts the lines out where it works, except pulling, which carries the ground along as it is. Where the player raked, a landscape's own ripples and lines don't show.

## The jar grows before your eyes when you return

With the switch `return` the plants are drawn as they were when the jar was last saved, and then as they grow to today. Growth slows down with age, so playing the time evenly would show all of it in the first moment after two months away. Up to two weeks away the time is played evenly, because nights pass over the jar as well (see "The time away is played back" below). `ageBetween` therefore spreads the change evenly and not the time. Only the drawing waits, and the jar can be used from the first moment. The first click, key or scroll does what it always does, and the plants catch up in the usual way, which takes about a second.

## Plants grow old over a year

After two weeks nothing in a jar changed any more. With `year` switched on, moss, ferns, vines, eight kinds of trees and three desert plants go on, far more slowly, until they are a year old. `stageAt` counts on from 1 to 2, and a plant gets the second part as `elder`. A fern stands on a short trunk with its first fronds dry around it, moss swells, turns golden and sends up stalks, a vine turns woody and runs on, a tree gets a stout trunk with moss at its foot, and a cactus grows tall and corky. Up to two weeks every plant is exactly what it was, and a plant that takes no `elder` stays as it is.

At first the ageing was spread so evenly that a forest looked the same at two weeks and at two months. So the first months now show most of it: at two months a plant is a bit over a third of the way, at half a year most of it. Old moss also starts up to seven small cushions on the ground around it, one after the other from the third week on. They belong to the moss that started them and are worked out from its seed and age, so there is nothing to save.

Six kinds of flowers seed themselves in the same way: up to two smaller ones come up beside a plant in its first months (`src/sim/shapes/seedlings.ts`). They are part of its shape, so they move, turn and go with it, and trimming or cutting it takes them away. How a plant leans on a slope is still measured on the plant alone (`own`), or it would tip over when the first one appears. Tulips do not: they come from bulbs, are often planted in rows, and a full bed of them would have had more than twice as much to draw.

Old moss also creeps onto the stones and logs near it. That is worked out from where things lie and how old the moss is, for each point of a stone, so it is in no save and goes when the two are moved apart. Ornaments stay clean. Trimming makes a plant young again. Wood that turns silver was left out, because wood and stones have no age in a save.

## The ground is felt in plain loops

While the ground is shaped, every plant near the brush is fitted to it again, point by point, and each point asks several times how high the ground is. `heightsOf` and `soilSampler` answer the same as `groundHeight` and `soilHeight`, to the last digit, but find what they need only once. They repeat the formula on purpose, and `tests/quickGround.test.ts` holds them to it. On a processor slowed to a quarter, a frame of raising the ground in a jar with 30 things takes 29 ms instead of 37. Laying only those stones again that a change can reach was tried and left out: in a full jar the brush is near most of them, and it gained nothing.

## Small things come by themselves

With the switch `life`, about every nineteen hours of the jar's age something small happens, and the first time within a day. `src/sim/finds.ts` works it out from the jar's seed when the jar is opened, and keeps what came in the save, so that nothing jumps when the player plants something new. Never more than six are there, and all but the young plants go again after some days, always while others come. They need no care, they are not items and cannot be in the way: put something where one stands and it is hidden, and nothing the player placed ever changes. New ones come up on the side the player last looked from. One sentence says what is new, and leads to it.

What comes fits the place. Only young water plants, snails and shells come under water, and everything else needs dry ground: a daisy beside a paper boat used to come up out of the sea. Where snow always lies, crocuses come through it in every season, pine cones lie under pines, and a feather turns up. Coasts and the reef get shells, and coasts get sea thrift instead of daisies. A landscape can say for itself what comes (`comes` in its file), as the lighthouse does, where the sea is too dark to see a shell on its floor. The names in the save are only added to, so a version that doesn't know one leaves it out.

That sentence speaks of the player's own plants first: a fern unrolled two new fronds, the poppy came into flower, the birch grew taller, the moss filled out. `src/sim/grown.ts` grows up to four plants as they were and as they are now and compares the two, so it only says what can be seen. A flower that opened comes first, and otherwise the plants take turns. A find is named beside a plant about three times in ten, and in half of the visits when no plant has changed. The others are left to be discovered, and the line never says how many there are.

What a line spoke of is kept in the browser for each jar, and the next line speaks of something else or stays away. After five days or more in which nearly every plant grew a good deal, it begins with "Everything grew while you were away". With `year` it names what only an old plant does: a poppy that seeded itself, moss that started a new cushion. A cactus flowers in three of ten cases in which it could, or every line in the desert would speak of it.

Since a friend's two weeks were played through on 2026-12-24 and "mushrooms came up beside the wood" was heard on four visits in a row, the last four pieces of news stay untold, however long ago they were (`REMEMBERS` in `src/app/findWords.ts`). A visit without news counts as one of the four. When nothing else is left, only the nights pass. Of clams only the last two count (`isStale`), because under water there is little else, and a reef fell silent for a week.

What stands at the edge of a plant counts as seen from its own side (`hiddenFrom` in `src/app/sight.ts`). A plant used to be a solid column for this, so a clam in plain sight beside a wide sea fan was never told of.

"Show me" is a visit. Until the player takes hold of the camera, the jar keeps the view from before (`home` in `src/render/camera.ts`), for the next time and for its picture, and the last press leads back there.

## What is on its way is settled when it is first seen

With the switch `soon`, one thing in the jar is always about to happen, where there is something that can: a few mushrooms lift the moss, a bud stands beside the stone, a frond is still rolled up, a cactus has a closed flower. Nothing says so, and nothing says when. The same friend said of their two weeks: "All of it was surprise; no visit showed me that something was about to happen."

- **The promise.** What is shown when somebody leaves has opened when they come back, after four hours as after a year. `promise` in `src/sim/finds.ts` settles everything about it at once, down to the shape, and saves it as a find that is `born` a few hours from now. Nothing is worked out again later, so another season, other plants or another view can't change it. That needs no new save format, and with the switch off the same find shows as what would have come out of it.
- **After a long time** it would have come and gone. `openBuds` then lets it open later, so that half of its days are still ahead.
- **It only fails** when the player takes out what it stood beside, or puts something on it. Then another is chosen.
- **It opens in front of whoever stays** for eight hours, and waits for whoever only looks in again after an hour.
- **One at a time**, and only three things come unannounced instead of six, so that a jar visited every day doesn't fill up: nine small things at the very most, with the young plants that stay. Where somebody comes every day, the oldest makes way for the next bud after three days.
- A new jar gets its first after two minutes, not between the first things that are put there.
- In a forest or a meadow it is there after every visit, however often somebody comes. For that, woods get a wild flower and deserts a poppy now and then (`ahead` in `src/app/extras/life.ts`). In the ash, on salt and on an iceberg there is nothing that could come, and nothing was made up for them.
- **Under water** it is a shell with only a chink open: beside corals a small giant clam, which then shows its blue lips, and elsewhere a mussel, as rivers and cold seas have them (`src/sim/shapes/clam.ts`). A young coral or anemone is a round knob at first, because that is how they settle. Clams only come announced, so with the switch off there are none.
- **In the snow** it is the tip of a crocus, also in a winter that the player chose, where that brings snow (`aheadIn`). Tracks that lead somewhere were left out: whoever follows them would look for what isn't there.

- **A chrysalis** hangs from a twig that stands in the ground, in woods, meadows, mountains and storybook places, in spring and summer. It darkens until the wings show through. By the next visit it hangs empty and split, and its butterfly sits on the same twig and dries its wings. However long somebody was away, it opened only just before they came, so that they always meet the butterfly. It stays for six hours, and leaves only while nobody looks. The empty case hangs there for five days (`src/sim/shapes/chrysalis.ts`). It only comes announced.

The second two weeks of the same friend went well, but they only found the buds afterwards, by enlarging their pictures. So of ten possible places the bud now takes the one where it is noticed most easily (`inView`): in front, near what was planted last, and not behind something. It is a little larger, and when the player stops for seven seconds or reaches for the edge of the page, a soft light rests on it for five (`src/render/glint.ts`). There is still no word about it.

A reef that is visited every day had fallen silent after the third, because every clam counted as the same news. Under water the same thing beside something else is news again (`findNewsOf`).

The buds have shapes of their own (`src/sim/shapes/bud.ts`), because young mushrooms and crocuses look much like grown ones. Each flower that can come has a bud like its real one (`flowerBuds.ts`), and young mushrooms tear the ground open (`caps.ts`). They stay in code and are not modelled in Blender, because each has to open bit by bit and look different in every jar.
The buds have shapes of their own (`src/sim/shapes/bud.ts`), because young mushrooms and crocuses look much like grown ones. Each flower that can come has a bud like its real one (`flowerBuds.ts`), young mushrooms tear the ground open (`caps.ts`), and young corals and seedlings show already what they will be (`firstSigns.ts`). They stay in code and are not modelled in Blender, because each has to open bit by bit and look different in every jar.

## Small flowers spread once the plants are grown

Plants have nearly grown up after ten days, and with `year` they only change over months. So a planted jar looked the same on day 28 as on day 14. With the switch `spread`, small flowers now spread over the bare ground around the plants, from the second week to the fifth. They are three to five hundredths of the jar's radius high, lower than anything that is planted, so they never stand in front of anything.

- **All of it follows from the plants** (`src/sim/spread.ts`): their place, seed and age. Nothing is saved, and older jars have theirs at once.
- **Each plant has its own days.** The first begins on the seventh day at the earliest, the last on the sixteenth, so there is something new every few days. None goes again while time passes: whichever was there first keeps its place.
- **What the player made stays free**: poured sand, paths, water, moss, stones and steep ground.
- They come where the ground is soil or leaves and there are seasons. Heath, sand, snow, caves and the sea have none.
- They are one mesh of at most some 30,000 triangles, worked out again only when something was moved or a quarter of a day has passed.
## In the evening, what is told is shown in the last light

Friends mostly come after dark, and in the playtest of 2026-12-24 the mushrooms that the news spoke of could hardly be seen. So the days that pass over the jar now stop at 18:36, when it is dark at the hour the player comes. What is told is seen in that light, and night falls over six seconds as the view goes back, or in two and a half for whoever goes on at once (`dusk` in `src/app/comeBack.ts`). A lamp of its own was the other idea, but one more light means new shaders for everything in the jar. Without news, and after a short evening away, the nights end where they did.

An hour chosen under Time goes along to a tree and back after the `#` of the address (`hourAlong` in `src/app/hourControl.ts`). It is read once and taken out of the address, so it holds for this visit only.

## A jar keeps a page of itself at certain ages

After a day, a week, a month and every year, `grow` in `sim/growth.ts` puts the jar as it then is on a page (`sim/pages.ts`). That is the one place where time passes, so a jar left alone for a year has the same pages as one that was watched. The page holds the arrangement and never a picture, and is drawn when somebody looks at it, so later improvements to plants show on it too.

In the save, a page says only how it differs from the one after it, and the last how it differs from the jar. Four pages of a jar where little was moved take less than a kilobyte. Pages that can't be read are left out, because a jar without its past is better than no jar.

Older jars get their pages from the plants that are still there. They say "Drawn from what still stands here", because what was moved or taken out is not known. Missing pages and those still to come are not mentioned anywhere, so there is nothing to collect.

## The story of a jar is worked out, not stored

"What it remembers" can save the jar's story as one picture: four jars at most, each with its day and one line. `src/sim/story.ts` chooses them from the pages and from what happened in between, such as a flower that opened. For that, the plants are aged back to the day on which it happened, as `tidings.ts` finds it. Only when nothing was moved, taken out or built between two pages is it known how the jar looked in between, and otherwise there is no such picture. The save holds nothing new for this.

The first page and today are always shown. Of the others, those stay that differ most from their neighbours, so two pictures never show the same. The light runs from the morning of the first day to the evening of today. The line is the player's own words where they wrote some. The first day says when the jar was planted, counted back from its age, so after "Skip a day", which is only there for trying things out, it is too early.

## What is built decides who comes

With the switch `guests`, `src/sim/draws.ts` says what in a jar draws somebody: open flowers, plants beside open water, old wood, moss in the shade of something taller, and mist within the last day. `visitors` and `life` both ask it, so chance only leaves a quiet day now and then. There is still room for three at once, and what was planted today brings somebody tomorrow. Glow-worms do not count, because they sit still, and by day they can hardly be seen.

Nothing lists who has come or could come, because a list would turn this into a collection to complete. The first time somebody comes to a jar, one line says who it is and why ("A damselfly has come to the water"), and after that they come unannounced. The browser remembers that and the last misting, not the save. All lines about what is new go through `src/app/notice.ts`, so only one shows at a time.

## The time away is played back, and one true thing is told

`docs/COMING-BACK.md` says what a return should be. With the switch `return`, `src/app/comeBack.ts` shows it: the light runs through the hours that were missed, plants grow evenly with them, what came by itself comes up when it was born, and the view leans in to what is told. Only the drawing waits. The jar is up to date from the first frame, so whatever the player does ends it at once and nothing can be lost.

`src/sim/tidings.ts` finds what to tell by growing the plants again as they were, and searches for the hour in which something came to be: a vine on a stone, two patches of moss that touch, a plant above its neighbour. So a sentence can't say what isn't there. It rests after each step, because that takes a few milliseconds a plant, and nothing moves before it is known where to. What is hidden behind something else is worth less. The side to look from is worked out from how large everything is today, because it is still drawn as it was.

A flower that is ready at night is said to open in the morning. What only grew is told when it is at least 1.4 times as large as before, and never in millimetres, which read like a report. After two weeks no date is named, only "In late October".

At most three nights are shown and each takes two seconds or more. Morning and evening are held back (`src/app/passing.ts`), because the light would otherwise go from dark to bright within a quarter of a second. For somebody who asked for less movement, a picture of the jar as it was fades into the jar of now, and the view stays.

Something is told once in twenty hours at most and the same news again after three days, for each jar in this browser. In between the hours only pass over the jar, with the tools in reach. When nothing true is worth telling, nothing is said.

## A figure is found, never seen moving

With the switch `residents`, `src/sim/residents.ts` says what a small figure does at which hour. The hedgehog sleeps by day and has its lantern lit from dusk, the mouse is out with its stick by day and reads in the evening, and the frog fishes in the morning and late afternoon. The tortoise is out while it is warm and rests in its shell at noon and at night. Only a figure that the player chose with "Lives here" changes, and only after an hour or more away.

Nobody walks while the player watches. They are found somewhere after an hour or more away. Three things make somebody you know out of them, and the coordinator agreed to each on 2026-12-24:

- **A place of its own at dusk.** The hedgehog takes its lantern to a door, the mouse reads where there is light, and each keeps that place from then on. The hedgehog's lantern is a light too, so the two end up together. The place is only picked anew when what it is beside was moved or the place is no longer free.
- **A look at what is new.** From some hours until three days after something was planted, one of them stands before it, once for each plant and not more often than every day and a half.
- **Tracks** in snow and sand, from home to where it stands. They are thin shapes on the ground (`src/render/tracks.ts`), not part of it, and are gone when it is home again.

This changes a promise, for figures with "Lives here" and only for them: such a figure may be seen elsewhere than where it was put, and the button says so. The save still has its home, turn and size as the player left them, so an old jar opens the same everywhere. What it was last found doing and where is kept beside the save, in the browser. Nobody stands in a plant, on another thing, in water or on a steep slope (`Room` in `src/sim/whereabouts.ts`), and where there is no good place it stays at home. In a jar with water nobody goes anywhere.

Whoever takes such a figure in hand takes it from where it is seen. If it is only chosen and let go again, its home stays. If it is moved, that is its home now. Undo brings it back to where it was picked up. In the hand it is as the player put it again. Where another pose has no room, it stays as it is. A mouse at its tea belongs on a chair and a frog under its leaf may have no water before it, so those two always stay as they are.

Coming back may tell of a new place once, and of a look at a plant. The last picture of a jar's story shows them where they like to be at dusk. They never want anything and are never sad.

One deliberate exception to "a saved jar opens as it was left" came with this. The sleeping hedgehog and the reading mouse used to be set upright on a slope, so that they hung over it on one side. They now lean as the ground does, and in jars that already had one they sit 1 to 5 mm differently. Their place and turn are the same, nothing else in the jar moves, and lying on the ground is what the player meant. Only these two have it (`UPRIGHT` in `src/sim/ground.ts`). For everything else the rule stays. The coordinator decided this on 2026-12-24.

Who and what comes also keeps to the season that the player picked. Damselflies, butterflies and glow-worms come in spring and summer, and in winter only a moth is about. Mushrooms, wild flowers, fallen leaves and snails do not turn up in winter either, and no line says that a flower opened. When the player turns to another season, the visitors are chosen again halfway there. What had come by itself before stays. `seasonFelt` in `src/render/seasons.ts` says what a season means in a landscape: the tropics are warm all year, and a winter without snow or frost counts as autumn.

## A jar from before an update is kept as it was

Before the game first writes a jar in a newer format, its text is put aside untouched under `terrarium.older` (`src/app/olderCopies.ts`), and the Jar menu offers it: to open, or as a file that an earlier version can read. There is one copy for each jar, known by its seed. It is replaced only when it is a week old, because updates can follow each other quickly, and the last good copy should not be lost to the next one. All copies together take at most a million letters, about a fifth of what a browser allows. Whenever a jar itself finds no room, the oldest copy gives way.

An earlier version of the game that meets a jar from a later one puts it aside under `terrarium.unreadable.` and starts afresh. Such a jar now comes back to the shelf by itself as soon as the game can read it.

## Nothing unreadable replaces a jar

Every save is read back before it takes the place of the last one (`save` in `src/app/storage.ts`). It costs a tenth of a millisecond, and whatever goes wrong elsewhere can then no longer cost a jar. It came from a real case: opening the shelf in the middle of turning the jar left the canvas without a size, the camera's angles became no numbers at all, and the jar with them could not be opened again. A jar also opens without a readable view now, seen from its usual place.

While something covers the page, all keys belong to that. Keys with Cmd used to reach the jar behind it.

## Leaves and waves are recordings

Two tries at leaves in code were not recognised as leaves, and waves in code were either huge or hardly there. So these two are cut from real recordings (`docs/ASSETS.md`). Each is about half a megabyte and is only fetched when a place needs it and sound is on, so the first download stays as it was. Until it has arrived, or without a connection, the rest of the place plays without it.

A loop of 46 seconds would soon be known by heart. `src/app/recordings.ts` therefore plays pieces of 15 to 24 seconds from anywhere in the recording, and each melts into the next for four seconds. Loudness was set by comparing offline renders as an ear weighs them (dBA): the forest is as loud as the windy hill, and the sea about 3 dB louder.

## Models are baked on the processor, on the PC too

Tried on 2026-12-24 on the owner's PC (RTX 4070, Blender 5.3.1) with `ornament-door-round`. Baking on the graphics card changed nothing in the mesh and very little in the textures, but the whole build took 38 seconds either way, because nearly all of it is making and thinning the detailed model. So the scripts stay on the processor. For large renders the card is worth it.

The PC does not give the Mac's models, even on the processor and with the scripts as they were when the model was made. The door has 2,894 corners instead of 2,918 and `ornament-step-a` 629 instead of 632, with the same number of triangles. Building twice on the PC gives the same file. It is rounding: both have the same number of places in their mesh (1,476 and 502), and the surfaces are at most 0.0043 apart on the door, which is 0.46 at its longest, and 0.0009 on the step. Moving half the numbers of the detailed model by the smallest step a computer can make, three times on the PC alone, gave 2,883 to 2,927 corners for the door and 629 to 632 for the step. Unwrapping the texture places its seams a little differently each time, and corners are counted on both sides of a seam. `docs/MACHINES.md` says what follows from it.
The PC does not give the Mac's models, even on the processor and with the scripts as they were when the model was made. The door has 2,894 corners instead of 2,918 and `ornament-step-a` 629 instead of 632, with the same number of triangles. Building twice on the PC gives the same file. Why the two differ was not looked into. `docs/MACHINES.md` says what follows from it.

## A file holds the jar and what is kept beside it

A jar's name, season, kept views and plan stay in the browser and not in the save. "Save a copy" used to leave them behind, so a jar arrived in another browser without its name. The file now has them under `beside` (`src/app/beside.ts`), which earlier versions pass over. When the browser already knows something about that jar, that stays, so opening an old copy never takes back a new name.

A plant or vessel this version has never heard of means that the file is from a newer one, even in the same save format, and the message says so. A landscape or a shape it doesn't know is no reason to refuse a jar.

## The hand is heard through recordings

With the switch `touch`, what the hand tools do is cut from real recordings (`docs/ASSETS.md`) into one file, `public/sounds/hand.mp3`, which is fetched only with the switch on. Sand and soil from the spoon, the rake and the cloth on glass are strips that sound for as long as the hand moves, louder and brighter when it is quick. A plant and the spray are single takes, never the same twice in a row. Until the file is there, today's sounds play.

The recorded hand had strokes of its own, so `hand.py` evens them out, and the player's hand brings them back. The rake keeps most of its strokes, because an even hiss sounds like a fan. A stone keeps the sound made in code: the only recording found was a dropped brick, a short tap without weight. All of it was set by measuring and not by ear.

## Nothing is worked out that gives no light or is not seen

On 2026-12-24 the owner asked for the game to become much quicker, in passes. The first took out two things that changed no picture:

- The three lamps are always in the scene, because adding a light later makes every material start again. three.js worked out the shine of each at every point of everything, also by day, when they are out. Now each point first asks whether a lamp is lit and near (`src/render/lamps.ts`).
- The backdrop was drawn first and over the whole screen, and alone cost about 1 ms of 8 to 9 close up. It now comes after everything solid, and is worked out only where it shows.

Medians by the graphics card's own clock on the owner's M1 Max at 3024 × 1964, with 30 grown things and all experiments on, drawn turn by turn with the version before. The Mac was busy with other work (load 6 to 12), and one run differs from the next by up to 1 ms.

| While the camera turns | Before | After |
|---|---|---|
| Hot spring, very close | 9.0 ms | 7.1 ms |
| Fog forest, very close | 7.8 ms | 6.0 ms |
| Kelp forest, very close | 7.0 ms | 6.0 ms |
| Reef in the aquarium, very close | 6.9 ms | 5.6 ms |
| Hot spring, from the usual place | 3.9 ms | 3.8 ms |

A whole frame takes 2 to 3 ms longer than the card works: under 1 ms is our own code, and the rest is handing the work over and waiting for the answer. Shadows cost less than 0.1 ms there, and hiding the plants makes a close view slower, because the ground behind them is dearer than they are.

`npm run measure` takes such numbers, and with `--parts` what each part costs. `npm run compare` holds the pictures of two checkouts against each other: over 16 landscapes by day, close up and by night, no point differed by more than 1 of 255.
## A newcomer chooses between two pictures

With the switch `welcome`, somebody without a jar in this browser is asked how to begin: with a planted jar or an empty one, in two pictures of the same size, and a quiet line for another landscape. The planted picture is as young as the jar one gets. Neither is marked as chosen. Escape leaves the bare jar with the hint as it was.

Whoever takes the empty jar sees only Plant and Ground, and one line about dragging something in. Water, Time, undo and the settings come with the first thing that stands in the jar, because before that there is nothing to do with them.

Eight seconds after three things stand in the jar, at least one of them a plant, one line says that the jar grows while the player is away and is kept in this browser. It waits its turn (`src/app/quiet.ts`), and is only counted as said once it has stood there for four seconds.

## A bonsai is its seed, its age and what was done to it

The tree behind the switch `bonsai` keeps a list of cuts and wires, each with the limb's name, the place and the tree's age. The limbs are worked out from that every time (`src/sim/bonsai/tree.ts`). Names say where a limb comes from, such as "0/3~1a", so a cut finds its limb however old the tree is. Limbs grow only at their tips and thicken by the age of their wood, not by what they carry, or a trunk would grow thin when a branch is cut.

At first every cut twig forked. After twelve weekly clippings that made 61,000 limbs. Now a limb forks twice at most and fine wood simply grows again, and twenty weekly clippings end at 13,000 triangles.

A maple follows the year (`src/bonsai/year.ts`). Its shape does not know the season: every leaf carries its foot and its turn in `grain`, and the shader opens, colours and drops it. A cut on a maple remembers the season it was made in, because the season changes the answer and can be picked freely, so it can't be worked out from the age. Elms are drawn exactly as before.

What the tree does about a cut that leaves almost nothing is worked out once, when the cut is made, and kept as deeds of its own (`sprout`, bonsai save version 4). Working it out from the cuts each time would have changed trees that are already kept.

On a pine, which wood is dead is worked out from the cuts every time (`findDead` in `src/sim/bonsai/tree.ts`), because nothing else can change it. Only taking the bark off is a deed of its own (`strip`, bonsai save version 5). Dead wood stops getting thicker on the day it dies. Its needles stay all year, so only the candles follow the year in the shader.

The flower buds of a cherry are worked out too (`budsOn` in `src/sim/bonsai/tree.ts`), from how old the wood is, how long the shoot is and in which season it was cut. So flowers need nothing in the save. They are part of the shape all year, and the shader closes them, opens them and lets them fall.

A repotting is one of the deeds of a tree and not a field beside them, so undo, the story and an old picture of it all know the pot without more work. The roots it bares are drawn beside the tree and are no limbs, because nobody can cut them.

A tree on the shelf is drawn by `src/bonsai/portrait.ts`, which shares `src/render/cutout.ts` with the jars and is only fetched when there is a tree. Two windows may tend different trees: each saves its own tree wherever it is kept (`saveTree` in `src/app/trees.ts`), never over the other one.

## All jars in one file

"Save all jars" writes every jar into one file, as a list of what each would be in a file of its own (`packAll` in `src/app/beside.ts`). "Open a copy" takes both kinds. Jars from such a file go on the shelf and never in place of anything: one that is here exactly like that is passed over, and one that differs is kept beside the other. Either all that can be read are kept or none, and what came from a newer version stays in the file and is counted. A jar keeps its seed, because chance in it comes from there, so two versions of one jar share a name.

## A jar can be given in a link, without a server

Behind the switch `gift`, which `together` leaves out. The whole jar is in the part of the link after `#`, which browsers don't send to anybody. A jar with a dozen things takes about 1,800 letters, and 24,000 as it is saved. `src/sim/parcel.ts` guesses every height of the ground from its neighbours and keeps only how far off that was, and `src/sim/coder.ts` packs the numbers. Heights are kept to 0.2 mm, and coarser only when the link would be longer than 3,900 letters, because Telegram takes 4,096 in a message. A jar that is too full even then goes as a file.

The first letter says how a parcel is packed. Links are kept for years, so a new way of packing gets a new letter and the old one stays readable. For the same reason nothing in it leans on what a landscape looks like today. Three bytes of checksum tell a link that was cut off, which is the most likely thing to go wrong. A parcel is somebody else's data: there is a limit for every count, everything lands inside the glass, and names and words are only ever shown as text. What a jar remembers, and the player's own words in it, stay behind.

It arrives tied in a cloth, alone on the page. The cloth is one sheet with a bend at every point from its middle outwards, and opening it only changes the bends, so it never stretches (`src/render/wrapping.ts`). At first it fell open flat, which covered the whole table and looked like a hill. Now the sack opens, slides down and gathers around the foot. The light warms meanwhile and becomes the jar's own again within half a minute. While it is wrapped, the game runs with a stand-in for the browser's storage, so nothing is kept and nothing replaced. Opening it puts the jar that was there on the shelf. The link is then remembered as opened, so whoever comes back with it finds their own jar as it has grown.

A server would make the link short and let messengers show a picture of this very jar. The packing would stay as it is.
## A hand that only passes over the jar changes nothing

Every movement of the pointer used to count as something that may change the picture. The jar was then drawn as often as the screen can show, and the shade under things was worked out anew each time, also with the pointer beside the jar. Now the jar is drawn at full speed for 0.3 seconds after a press, a key, the wheel, or a movement with a button down or a tool in hand. Pointing at something lights it up, which takes one picture. Leaves, snow and fish go on at their own pace as before (`src/app/stir.ts`), and any movement still keeps them going for another minute.

Pictures a second on 2026-12-24, on the owner's Mac in headless Chromium at 60 a second, with 30 grown things and all experiments on:

| | Before | After |
|---|---|---|
| Forest, pointer moving over the jar | 60 | 17 |
| Hot spring, pointer moving over the jar | 60 | 17 |
| Either, pointer moving beside the jar | 60 | 15 |
| Either, nothing moving but the wind | 15 | 15 |

What follows the hand must never lag behind it. `src/app/hand.ts` holds the rule and `tests/hand.test.ts` keeps it. Counted in a browser, every frame still has its picture with a plant from the bar in hand, with the brush, the spoon, the rake and the spray, while a standing thing is dragged, and on a slider under Time.

## Shadows are kept while nothing that throws one moves

The shadows were drawn anew for every picture, which is nearly every plant and stone a second time. They don't follow the wind anyway, so while only the camera turns or leaves sway they now stay as they are. Whatever else moves brings new ones: the player's hand, things that settle or grow, fish, sails, falling leaves, and every experiment that asks for pictures of its own. Once a second they are drawn anew in any case.

Counted on 2026-12-24 with 30 grown things and without experiments: the forest goes from 371,000 to 209,000 triangles and from 66 to 36 draws a picture while the camera turns, the hot spring from 391,000 to 229,000 and from 86 to 55. In an aquarium with fish out, nothing changes. On the owner's Mac that saves at most a twentieth of the time. It is meant for phones, where the picture has fewer points and triangles weigh more, but it has not been timed on one.

## A better model keeps the old shape to lie on

On 2026-12-24 four storybook models got better looks, with outlines and heights within 0.003 of the old ones. That was not enough: in 61 jars laid out by a script with the old and the new files, 20 of 243 things tilted differently by more than a degree, one stone by 50, because which way a leaning thing tips can hang on a hair. So the new files also hold the old shape as a part named `lying` (`assets-src/lying.py`), about 40 KB before packing. Things rest on that, and the footprint is measured from it. In the same jars nothing moved at all.

## The ground's shader is written for Windows' compiler

On Windows a browser hands every shader to Direct3D's compiler, which pastes in each function wherever it is used and unrolls each loop it can count. The ground's took 25 to 34 seconds there, on a first visit and on a strong computer, and nothing showed until it was done. The Mac's compiler does neither, so nobody saw it. Later visits are quick, because the browser keeps what it made.

The same look comes from less text now: the surface is called from one place, the noise works out four corners at once and is asked for once with a chosen place, and loops end at a uniform. A first visit takes 3.3 to 3.8 seconds. Pictures differ in single grains, where rounding tips the other way. `tests/shaderSize.test.ts` counts what is pasted in. To time it for real, use a browser profile that is new each time.

What a jar may need soon is prepared before the first picture too, side by side with the ground, because one shader alone takes longest anyway. `standIns` in `src/render/shape.ts` are one plant and one model that are never seen, for whatever is planted later. Everything drawn into the reflection in water needs a second set, which is made in the background, and on a first visit the reflection fades in when it is there. So nothing halts for more than half a second after the first picture. Two things make three.js ask for another shader without a sign of it: a geometry that gets its normals later, and a material with a name.

## A finger is not a small mouse

A finger may slip 10 pixels and still be a tap, a mouse 4 (`slopOf`). What a finger holds stands 44 pixels above it, so that it can be seen. A tap of less than a quarter of a second plants right where it landed, because whoever taps has already chosen the spot and has not waited to see where the plant hovers.

The page cannot be zoomed with two fingers. A pinch that began on a button enlarged it up to five times, and because the jar takes every gesture on it, there was no way back. The price is that nobody can enlarge the words that way, so words on a phone stay at 12 pixels or more, apart from the ages on the shelf. Heights are in `dvh`, because on a phone `100vh` reaches behind the browser's own bar.

A window up to 480 pixels high is a phone held sideways. Everything meant for it stands together at the end of `bench.css`, except the shelf, which is in `tools.css`.

Everything a finger presses is 44 pixels high where there is room. Where there isn't, only the place that answers grows and the button looks as before (`src/touch.css`). On a narrow phone undo stands above the list of steps, because side by side they cut off what lies in the tray.

## One way out of everything

A window, which lies over the jar and is looked at, is left with a cross in its corner (class `leave`). A mode, in which the jar itself is still there and presses mean something else, is left with "Done". Menus and drawers close with the button that opened them, or with a press elsewhere. Escape leaves all of them.

Behind More on a chosen thing stands what fewer people look for, as a second row of the same buttons. Tilting and burying are one button there, because both are about how a thing sits in the ground. The bar stays under the jar's name and the buttons beside it as long as there is room, and where there is none it covers them fully instead of shining through.

## The picture people send

Photo mode opens as a postcard with the jar and everything in it fitted into the frame, because that is the picture somebody wants when they think "I want to show this". On an upright window the postcard is upright too. The last frame is remembered. A view the player has found by hand is never fitted again, until they press the frame once more. A jar seen close up isn't fitted either.

While a picture is taken, the camera may leave its usual bounds, and the hour can be set with Light. Both are lent: afterwards the view and the hour are as they were, and the save knows nothing of it.

The bar shows only what somebody needs who wants to send a picture: the hour, the shape, the name, and Send. Everything else is behind More. Moving needs no button: a drag that begins on the jar turns it, and one that begins beside it moves the picture.

Pictures are JPEG at 0.93 instead of PNG, about a tenth of the size, because they go into chats. Where the browser can share files there is Send. A browser only opens that sheet right after a press, so when the picture took too long it waits, and a second press sends it.

The horizon follows the direction the camera looks in, and less so from high above. It stood at a fixed height of the window before and sank below the jar in low views. Evenings have a gold sun and a cool sky now. Both used to be warm, which made everything brown. A landscape made for dusk keeps most of its own colours then.
## A mirror draws only what the water shows

The reflection in still water is a second picture of the jar, half as wide and high as the screen, and it was drawn in full however small the pool. Now only the part that the water shows is drawn, and things whose reflection lies beside it are left out (`src/render/mirror.ts`). The pictures of eight landscapes with water, by day, close up and by night, are the same to the last point.

On 2026-12-24 on the owner's M1 Max at 3024 × 1964, from the usual place, with 30 grown things and all experiments on, at load 11 to 13, medians by the graphics card's own clock while the camera turns: hot spring 4.8 to 4.2 ms, forest pool 3.6 to 3.2, a canyon with a pool in it 4.0 to 3.2. With only the wind: 3.1 to 2.6, 2.6 to 2.1 and 2.4 to 1.5. Very close, where the water fills the picture, there is little to save.

A landscape without `mirror` still shows the jar in its water, more so the flatter one looks across, so its reflection can't simply be left out. Drawing the reflection before the main picture instead of in the middle of it was tried in several runs and made no clear difference on that Mac.

## The first question does not wait for the game

A graphics card makes its programs anew on a first visit, on a Mac as on Windows. Earlier times for the first picture on the Mac were those of a second visit, because macOS keeps the programs even for a new browser profile. With programs it had never seen, the page stood still for more than a second right after the first question had appeared.

- **The question comes first.** `src/start.ts` fetches only a few kilobytes and asks at once, from what the browser keeps (`src/app/beginning.ts`). The game is fetched meanwhile (`src/load.ts`), and an answer given early waits for it. `tests/beginning.test.ts` keeps anything large out of that first part, and `scripts/fetch-early.mjs` tells the browser right away what comes next, so that nobody else waits longer.
- **The page can be used while the jar gets ready.** Behind the question, `src/render/prepare.ts` has all programs made side by side and draws nothing until they are there. Then it draws one of each kind of thing on a single point, one after the other, because even a finished program costs a Mac up to 0.3 s when it is first used. The reflection in water does the same for itself. Until the jar shows, its tools don't either.
- **The light of the room is rehearsed.** three.js works it out in one go and waits for one program after the other. `src/render/rehearse.ts` goes through it once without drawing, sees which programs it takes, and has them made side by side first. That helps every first visit, also without the question.

`renderer.compileAsync` can't be trusted while something is drawn at the same time. It asks each material for its present program, which may be the one for the screen again, and then says too early that all are ready. On Windows the page stood still for 1.7 to 2.8 s because of that. `prepare` therefore remembers which programs were missing.

Measured on 2026-12-24 on the owner's Mac with the built game, at load 10 to 20, all experiments on, with programs it had never seen:

| | Before | After |
|---|---|---|
| The question with its two pictures | 2.1 s (one run) | 0.05 s |
| The page stands still after the question | 1.2 to 1.5 s, and 0.3 s later on | once, for 0.2 s |
| The jar shows | 1.8 to 2.1 s | 2.2 to 2.3 s |

So the jar itself comes a little later, behind a question that people look at for longer than that. Where nothing is asked, everything but the light of the room is still made at once, because that is quickest. On an imitated phone with a slow line (1.6 Mbit/s, processor 4 times slower) the question is there after 0.5 s instead of 4.2, and the jar after 4.4 instead of 4.3.

## A plant in the hand shows how big it gets

Behind the switch `fullsize`. The plant itself is drawn faintly where it would stand, as it is after two weeks, with its own seed and size. An outline was tried first: on snow and grass it was hardly seen, and it said "bubble" more than "fern". It comes a moment after the plant is over the jar and goes slowly once it is put down. It shows as well while a plant in the jar is resized, and the bar above it goes faint for that time, because it stands just where the crown will be: a tree chosen by how it stood among the grass on its first day was more than twice as tall two weeks later, and filled the picture close up.

What has a face or a door turns towards whoever puts it down (`turnTowards` in `src/sim/items.ts`), each a little differently. Models are therefore made to look along z. `R`, or the button above the bar, gives what is in the hand another pose.

Painted ground runs out in one short, even slope of two and a half cells. It used to depend on how long and how strongly one painted: at once it showed the grid, and as a thin fringe it was ragged, because the ground's shader moves its edge a little.
What a jar may need soon is prepared before the first picture too, side by side with the ground, because one shader alone takes longest anyway. `standIns` in `src/render/shape.ts` are one plant and one model that are never seen, for whatever is planted later. Everything drawn into the reflection in water needs a second set, which is made in the background, and on a first visit the reflection fades in when it is there. A model that shines, flutters or turns has a shader of its own, so it only counts as loaded once that is made. So nothing halts for more than half a second after the first picture. Two things make three.js ask for another shader without a sign of it: a geometry that gets its normals later, and a material with a name.

## A picture of the jar stands where the jar will be

Between the first question and the jar there was only the outline of one. Now a picture of the bare jar stands behind the question, the plants come into it for whoever chooses the planted one, and it melts into the real jar once that is drawn and its plants stand still (`src/app/waiting.ts`).

- The pictures are taken by `npm run pictures -- --welcome` with the game's own camera, one wide and one tall for phones, 10 to 17 KB each. Held against the real jar in windows of five shapes, the best match was with no shift and no change of size.
- The game moves the jar up to make room for the tools, but not what is behind it. The usual room is in the pictures already, and only the few points that are left move the whole picture.
- The reflection in water comes about a second after the jar on a first visit, so it is not in the pictures either. Waiting for it kept the tools away for a second longer.
- The picture stays behind the question until it is answered, however long that takes, and the models of the planted jar are fetched meanwhile. So nobody who chose plants sees a bare jar first. Where one is seen all the same, it is "being planted" and not "still empty".
- They show the jar by day. At other hours the melting takes twice as long, and looks as if the light changed.
- When the first landscape or its planting changes, the pictures have to be taken again. `tests/welcomePictures.test.mjs` fails until that is done. It knows how the landscape is made, its models and the size of its plants, but not how the ground, the glass or the light are drawn.
- When the first landscape or its planting changes, the pictures have to be taken again.
## A jar can go back and forth, and is never merged

Each sending gets a number by chance, and a jar keeps those of all its sendings with the names and lines that went along (`hands` in the save, `src/sim/hands.ts`). When a jar arrives, its numbers are compared with those of every jar here (`src/app/comingBack.ts`):

- **It was made out of mine, and mine was not changed since:** it takes the place of mine. The tag says so before it is opened, mine is kept one step back, and one press puts it on the shelf beside the other. Only the last one is kept like that, or ten rounds would fill the shelf.
- **Both were changed:** both stay, and mine is marked "as you had it". Two arrangements can't be merged without guessing what somebody meant.
- **Mine has gone on since:** nothing opens.
- **It is my own link:** it is shown as others see it, and nothing is kept.

Whether mine was changed is known from a short sum of everything the player made, noted when a jar is sent and when it arrives. Growing and writing in its pages are no changes. My pages and words go over to the jar that came back, because they never left this browser.

A jar on its way back catches up with the time in between, or it would be younger than the one it replaces. A first gift doesn't: it opens as it was wrapped.

What the other person did is worked out by comparing the two jars (`src/sim/whatChanged.ts`), so the link needs no list of it. A thing is known by its kind and seed, and copies, which share a seed, by where they stand. One sentence says it, and "Show me" leads from one thing to the next with the ring on the ground around it. When both jars were changed, nothing is said, because nobody knows any more who did what.

The names and lines stand under one's own words on today's page of what a jar remembers. A line that a full link had to leave behind stays with whoever has read it.

Names and lines are somebody else's text. They are cut to length, freed of signs that can't be seen, and only shown as text. A link takes along as many lines as fit, the latest always. "Send it back" needs no switch, because whoever was given a jar only opened a link.
## Five things in the jar's menu

The menu had grown to ten entries and covered a phone's screen. It keeps the name, "What it remembers", "Show or give", "New jar or landscape" and "Your shelf". A picture, a film, the story and a gift open in place under "Show or give". Everything about copies is in Settings, because a copy is for safety and no part of tending a jar. The reminder to save one still does it with one press.

The camera button goes straight to the picture, because a choice before it would be one more step. "Watch it grow" is a look back, so it stands in "What it remembers". On a phone, Settings leaves out the keys and the precise tools.

After coming back, "Show me" is only offered when the view has not been there yet.
A flat drag along the tray belongs to the browser, which scrolls and cancels the pointer. It goes on telling where the finger touches, so `sweepOut.ts` hands the thing over once the finger leaves the tray upwards. Scrolling by hand instead would have lost the way a phone glides.

## Three moments have a sound of their own

An empty jar has only wind and leaves. The first plant is answered by a bird, and the other animals come after it, because creatures live only where something grows. Coming back, crickets swell once while the missed nights pass: once and not with every night, since a sound that comes and goes quickly was found choppy before. A gift's cloth is heard as it slides down. Everything else that could sound stays silent on purpose. `src/app/momentSounds.ts` has them. None is waited for: a browser may keep the page silent until it is touched, and with less movement or the sound off nothing is even fetched.

## A path is where feet went, and not a colour

Behind the switch `path`. What is kept is the way of the hand and how old the jar was then (`trails`, `src/sim/path.ts`), and how worn each place is follows from that. So walking to and fro wears deeper by itself, a save has only a few numbers for each path, and a path that nobody uses can grow over with time: its edges first and most, the middle slowly, and never all of it. Working on the ground there wipes it out.

The first try had one width and one edge, and looked like a painted stripe. What made it a path: whole clumps hold out longer than others, its width wanders, blades stand along the edge, and trodden earth is uneven with small stones in it. The first walk already lays the grass flat along the whole way, or whoever tries it once thinks that nothing happened. In sand and snow, feet leave dents in a shallow track, because a smooth groove looks like a raised roll. Leaves are pushed aside as a whole. The ground itself isn't lowered, or everything standing on it would sink.

Each way there or back is a step of its own to undo, and Shift wipes only as wide as a path is. Wiping with the wide smoothing brush took the way next to a wrong fork as well.

A jar without a path must look the same and cost nothing. The noise, the stones and the dents are therefore in two small pictures (`troddenGrain.ts`), which are made with the first path. In the shader they would make every first visit on Windows longer (`tests/shaderSize.test.ts`).
## A returning player sees their own jar at once

With the switch `welcome`, the page keeps a small picture of the jar when it is left (`src/app/lastLook.ts`), and shows it on the next visit until the jar can be drawn. Then the two melt into each other.

- It is taken from the canvas itself, 18 to 26 KB in two jars, only once the page is hidden, and that took 32 to 41 ms on the owner's Mac. Nothing is taken while a picture still stands there, a shelf or the photo mode is open, something is in the hand, or a gift is on the table.
- It is only shown for the same jar seen from the same place, and only in a window that it fills. Otherwise the outline of a jar stands there as before.
- It is for show. When a jar finds no room in the browser, it is the first to go.
- The moment of coming back begins when the picture goes, and until then the jar behind it stands as it was left.

On the owner's Mac on 2026-12-24 the picture was there after 0.03 s, and began to melt after 0.4 s, or after 2.1 to 2.3 s with programs the Mac had never seen. Held against the real jar, the best match was with no shift and no change of size.
## Faint mist takes fewer sheets

Mist was always drawn in 15 sheets over the same part of the screen, however thin it was. A sheet shows as a faint line where it meets a stem or the ground, the more so the denser it is. So faint mist now takes only as many sheets as keep each of them below 7 % (`sheetsFor` in `src/render/air.ts`): 10 for the mossy forest and the stone circle, 13 for the greenhouse, and still all 15 from an amount of 0.2 on. With 10 % one line could be seen on the ground of the greenhouse.

In five landscapes at most 2.3 % of the points differ by more than 3 of 255, and none by more than 13. Very close up, the mossy forest and the stone circle are drawn 4 to 10 % quicker on the owner's Mac.

## One line says how to come back, and it depends on where the page is open

Once, after the first few plants, a line says that the jar grows while one is away. It now also says how to find it again (`src/app/wayBack.ts`), because jars are kept in one place only:

- **A browser**: open this page again in this browser.
- **Safari**: it keeps a jar for a week of use between visits. The hint about copies comes after three days at the earliest, too late for somebody who plays once and returns after ten days, so this line names the copy.
- **Inside a chat app**: the jar stays in that app, and the phone's browser doesn't have it. Recognised by what the app says about itself. Apps that open links in a sheet of Safari look like Safari and can't be told apart.
- **From an iPhone's home screen**: that has a store of its own ([bug 181849](https://bugs.webkit.org/show_bug.cgi?id=181849)). So the game never suggests "Add to Home Screen", which would show an empty jar.

Somebody who opened a gift hears it too, after they put the giver's words away. The note with those words no longer says that the jar grows.

A private window forgets the jar, and browsers hide that they are one. Nothing is said about it. Tried only with imitated browsers.
## A press just beside the ground belongs to the tool

With a brush, the spoon or the rake in hand, a press that misses the ground by up to 24 pixels begins at the nearest ground (`findNear` in `src/app/soilTool.ts`). Lines in the sand look best when they run in from the edge, and a stroke begun there used to turn the jar, which loses both the stroke and the view. Further out a drag still turns the jar.

## Jars move to another address through two open pages

A browser keeps things for one address, and only a page at that address can read them. So the page at the old one opens the new one and hands everything over with `postMessage`. A frame inside the page would be simpler, but browsers give a frame from elsewhere a storage of its own. A link would have to carry millions of letters. A server or an account would do it too, but the game has neither.

The old page sends every `terrarium.` key as it is, without reading it, so it works for whatever version a friend played last. All the judgement is at the new address (`src/moving/moveIn.ts`), which takes jars only from the addresses in `MOVED_FROM`, writes everything or nothing, and answers once it has read it back. Whatever the game keeps in the browser must therefore stay in `localStorage` under a name that begins with `terrarium.`, and a test looks for anything else.

## Scissors cut where one points, and the plant finds out what falls

Trim could only make a whole plant younger or keep it to one of five shapes. Real scissors cut one stem.

- **What falls:** a plant is only triangles, and nothing in it says which leaf hangs on which stem. So the game works out the shortest way from every point to the ground, along the plant. Each leaf or stem hangs on another one in exactly one place. That is whatever it touches, and only without that the nearest thing. At first the shortest way decided, and then leaves that were counted to a neighbour stayed in the air when their own twig fell. A cut holds back whatever could only be reached through it (`src/sim/shapes/snip.ts`). This needs nothing from the plants themselves, so a new kind can be cut without any work.
- **What is kept:** the place, how wide the blades were open, and how old the plant was. The place is measured in parts of the plant's size, so a cut stays where it was on a plant that still grows. That is save version 25, and packing `d` for links.
- **Growing back** follows the same way outwards, a twentieth of the plant's size a day. A tip is soon there again, and what was cut near the ground takes longest.
- **What it costs:** working out what hangs on what takes 40 to 100 ms, once for each plant that is cut or pointed at (measured in Node). It is taken over as the plant grows, until a new leaf comes. Pointing takes 1 to 3 ms after that.
- **Leaf or limb:** pointing at a leaf cuts the twig behind it, but only when at most 80 leaves and stems fall with it. Otherwise a stroke over the crown of a tree took off whole limbs. For a limb, one points at the limb.
- **What they refuse:** what is thicker than about a tenth of the plant, and any cut that would take more than 60% of it. Remove is there for that.

The shears themselves are those of the bonsai. Not done: a butterfly doesn't notice that the flower under it was cut.
## A sketchbook page is drawn, not filtered

A filter over a photograph of the jar looks like one: it treats a leaf and a shadow alike. The page (`src/app/sketch/`, switch `sketch`) is made the way somebody would draw it.

- **Lines** come from the shapes themselves. `render/measure.ts` renders which leaf, thing and depth each point belongs to, `trace.ts` follows the borders between them, and leaves out what stands too close to a line that is there already. Nobody draws every leaflet. The pencil then strays, presses unevenly, lifts at the ends and draws long outlines twice.
- **The wash** is the picture of the jar turned into thickness of paint, run together into a few tones, moved a little off the lines and left out where it is light.
- **Water** that covers the ground is left out of that picture, because its even light looked printed. It is one graded wash, with the line of its surface and a few ripples in pencil. Ponds stay in the picture.
- **The glass** is never in the picture. Its outline, rim and highlights are drawn from the vessel's silhouette.
- **Writing** is an alphabet of single strokes in `lettering.ts`, drawn with the same pencil, for Latin and Cyrillic. Other alphabets get a font.

The same jar from the same side gives the same page. It is always drawn by day, and figures drawn singly are turned to show their face. The line at the bottom is only ever about plants, so it can't give away what a jar hides.
## Some parts of the game show themselves once

Three visits played with nothing but what the screen shows never led to the shelf. A second jar opened, and nothing said where the first had gone. So a part that waits behind a menu may show itself once, when it fits (`src/app/doors.ts`):

- It is the thing itself. No tour, no box and no arrow.
- At most one on a visit, and never one that the player has already found. Whoever ignores it is not asked again. The offer of a name counts as one of them.
- It ends by itself, and whatever the player does ends it sooner or lets them stay.

The first is the shelf. When a second jar is begun, the first stands there and the new one is set down beside it, for four and a half seconds. Then the shelf goes into the jar's label, where it is found again. With less movement, it closes at once. Behind the switch `doors`.

## The lamp is the moon in another place

After dark a jar is lovely to look at and hard to work in, and most people come in the evening. So with the switch `lamp` a small lamp comes on while something is in the hand (`src/app/extras/lamp.ts`). It stays for twelve seconds after that, or it would go on and off between two plants.

It is not one more light, because three.js would work that out for every point of the jar, also while it is off. The one light that throws shadows goes out as the moon, moves while there is none, and comes on again as the lamp. The sky, the stars and the window in the glass stay as they are, so it is still night, and glowing plants and seas go on glowing. By the sea the lamp has less than half its strength, because warm light takes the blue out of the water.

Pictures show the jar by itself: the photo mode, the little picture in the label and the one for coming back never have the lamp in them. Places that are dark at any hour have no lamp, because they were made to look right as they are.
## Small pictures travel together, each as it is

Looking through the landscapes and the catalogue asked for well over a hundred small files. `npm run build` now puts those that show side by side one behind the other into one file (`scripts/join-pictures.mjs`), and the game takes them apart again (`src/app/smallPictures.ts`). A real sheet would have to be packed as a picture once more, which loses quality and needs another package. This way every byte stays, and in `public` each picture is still a file that can be redrawn alone.

Which go together follows from the moods, groups and offers (`src/app/sheets.ts`), so a new landscape or plant finds its place by itself. Parts of the chooser with many landscapes have a file for every twelve, and some landscapes are in several: that costs room on the host, and saves friends from loading what they never look at. The dev server, and a game whose joined file doesn't come, use the single pictures.
## A stone has a weight, but only for the eye

With `hands` on, stones and wood lag behind the pointer, fall and settle by their size (`src/render/heft.ts`). Before, a boulder glided down on the same soft spring as a fern, and bounced. The state knows nothing of it: a thing is where it was put from the first moment, so saves and undo are as before, and the last of the movement always ends exactly there. A stone never pushes a plant aside for good, because nothing a player placed is ever moved. Without movement, for who asked for that, it only falls.
The first is the shelf. When a second jar is begun, the first stands there and the new one is set down beside it, for four and a half seconds. Then the shelf goes into the jar's label, where it is found again. With less movement, it closes at once.

The other two are small pictures on white paper, laid down beside the jar on a return (`src/app/prints.ts`):

- **Take a picture**, from the first day on: the jar as it stands, in the last light of the day whatever hour it is. It leads to the camera, which opens in that light.
- **Its first day**, once a week has passed. It leads to that page of what the jar remembers.

They come when nothing else speaks and the hand is still, only to a jar with six things in it, and go after half a minute. While the first day is drawn, the jar stands still for a moment, because both share their light. All of it is behind the switch `doors`.

Films, the spoon, the path and precise tools are left to be found. The surprises of a landscape are never hinted at.

## The camera begins with finished pictures

A good picture of a jar takes the right side, height, light and sharpness at once, and most people never try the four together. So when the camera opens, up to six small pictures of the player's own jar lie beside the frame: as they see it now, whole in the last light, one or two things close up, at night, and from above. Pressing one goes to exactly where it was taken, and everything can still be changed from there (`src/app/angles.ts`, behind the switch `angles`).

- Whatever has the most to look at is chosen first: a figure or something built, then flowers and mushrooms, then the largest plant. Moss, climbers and stones are never the subject. What came by itself isn't either, so that nothing hidden is given away.
- A figure is seen from its front. For the rest the camera goes round until as little as possible stands in the way, and if nothing works there is no close-up.
- A place that is dark at any hour gets no evening and no night.
- Each is drawn by the same lens as the real picture, 184 pixels wide and in ten steps instead of 96, one after the other.
## The hollow for a plant is only drawn

With `hands` on, a plant opens a small hollow when it touches down, and the earth closes around the stem when the tweezers let go (`src/render/dug.ts`). The ground itself is never dug: its height decides where everything stands, and a hollow that stayed would move what a player placed near it. So the loose earth lies on top of the ground, with a dark place where the hollow would be, and a few seconds later it is level again. Sand comes out finer and in more grains than earth. Under water there is none, because it came through the surface of shallow ponds.
## A story is told by what lies there

Behind the switch `stories`, a mouse in a jar builds a boat. Whoever comes back after eight hours or more finds the next step: half a walnut shell, the shell on two twigs with a mast ready, the mast up and a leaf laid out, the leaf as a sail, and at last a flag and a lamp that is lit. In a jar with water it floats then. Nobody sees the mouse at work, and no line of text ever speaks of the boat, so whoever finds it has found it alone.

- **One step for each return, however long it was.** With a step for each day, whoever stays away for a week would miss the story. This way it waits.
- **Each step is a find of its own in the save** (`src/sim/craft.ts`), all with the name `boat`. A version that doesn't know the name leaves them out when it reads the jar, so the save format stays as it is. How many there are is how far the boat is.
- **It keeps out of the way.** It only uses free and level ground beside the mouse. When the player puts something there, the boat is hidden, and on the next return it stands elsewhere, if there is room. Nothing the player placed moves. When the mouse goes, so does its boat.
- **It is not one of the things that come by chance.** It counts for nothing in `live` and `promise`, and nothing is on its way beside it.
- **A mouse only gets one boat.** Finished, it stays as it is.

The boat is made in code, like the plants, because it has to follow the ground and change by step. A story that needs furniture or cloth should ask for models.
## The camera begins with finished pictures

A good picture of a jar takes the right side, height, light and sharpness at once, and most people never try the four together. So when the camera opens, up to six small pictures of the player's own jar lie beside the frame: as they see it now, whole in the last light, one or two things close up, at night, and from above. Pressing one goes to exactly where it was taken, and everything can still be changed from there (`src/app/angles.ts`, behind the switch `angles`).

- Whatever has the most to look at is chosen first: a figure or something built, then flowers and mushrooms, then the largest plant. Moss, climbers and stones are never the subject. What came by itself isn't either, so that nothing hidden is given away.
- A figure is seen from its front. For the rest the camera goes round until as little as possible stands in the way, and if nothing works there is no close-up.
- A place that is dark at any hour gets no evening and no night.
- Each is drawn by the same lens as the real picture, 184 pixels wide and in ten steps instead of 96, one after the other.

## The second story goes across the jar and never ends

Also behind `stories`, a hedgehog gathers leaves (`src/sim/leafbed.ts`). They lie under a tree, are raked into a heap, are lost on the way through the jar, and become a bed. It should not feel like the boat once more, so it differs where the boat has its shape:

- **It happens in two places.** The leaves have the colours of the tree they lie under, and a trail leads from there to the bed.
- **It has no end.** Once a glow-worm sits on the rim, the bed is lived in, and on each return another small thing lies beside it: acorns, berries, a snail's shell or a daisy, never the same twice in a row.
- **A hedgehog that sleeps lies in its bed.** One that is up with its lantern has it close by, because it would look odd standing in it. Put elsewhere, it has its bed there by the next return.

Leaves lie only where nothing stands, so nothing has to be hidden when the player puts something there. The save has at most five finds with the name `bed`, by the same rules as the boat.
