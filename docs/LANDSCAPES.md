# Landscapes

One hundred places a jar can be. This is the design list for building them, best first. MiKo asked for it on 2026-12-23. The briefs are starting points: keep what each is **known by**, and change the rest when something looks better.

## What makes one worth building

- **It is recognisable in grey, from across the room.** If only the colours differ from another landscape, it is not finished. Change the shape of the ground, the biggest thing in the jar or the direction of the light.
- **It has one hero.** A tree, a crag, a pool or an arch, and quieter things around it.
- **It uses the upper half of the jar.** Today everything stays in the bottom third. Trees, tall rocks and things to climb are the most valuable parts we can add.
- **Ground is never one flat colour.** It has a cover that changes with height, slope or wetness, and layers that tell a story through the glass.
- **An empty jar already feels like the place.** Before anything is planted, the shape, cover, light and backdrop have to be enough.
- **The rules stay.** A landscape sets how the ground looks, the light and what is offered first. It never limits what can be placed, and changing it moves nothing. Colours of plants, rocks and wood belong to the thing itself, so they are saved with it and don't change with the landscape. Snow, ash or petals may be drawn on top of things, because that is weather and not a change to them.

## How to build one

A landscape is one file in `src/landscapes/`, and its file name is the name in the save. Keep it a short recipe made of shared parts, so that the twentieth takes minutes:

- **Terrain** from the named features in `src/sim/terrain.ts`. Add a feature there when a new form is needed: bowl, steps, channel, peak, pits.
- **Cover** and **layers** as shared kinds with their own colours. Covers: crumbs, patches by height or slope, ripples, litter, snow, raked lines, chips, cracks. Layers: pebbles, bands, gravel, plates.
- **Vessel**, when another one than the jar suits it better: `bowl` for what stays low, `globe` for what is dense, `bell` for a single tree, `bottle` for damp places. Try a few with `--view="vessel=bowl"`.
- **Light and backdrop.** Vary the direction and the softness, not only the colour. A backdrop may fade gently from top to bottom.
- **First:** about five things, the hero first.
- **Sample:** the planting that shows the design below, with the hero at about a third of the width and open ground left somewhere.

The name in the save is permanent once it is merged, because saved jars hold it. Before merging, look at `npm run pictures` for the empty jar and the sample, also from above and close up, and put the sample in the pull request. Then set the status here.

Statuses: **Idea**, **Next**, **Building**, **Built**, and **Needs work** with an issue number. Parts from Blender are listed in [MODELS.md](MODELS.md).

## The bar

Look at the sheet of all pictures in small before adding one, because that is how players choose. The best share four things, and one that has fewer than three of them is not ready:

- **One hero** that reaches about half the height of the jar. If everything is low, the jar looks empty.
- **Clear light and dark**, still readable at the size of a stamp.
- **One colour that belongs only to it.** Grey on grey and brown on brown disappear.
- **Ground that is more than a flat disc:** a slope, a channel, water, or a pattern one remembers.

One that still falls short after two rounds leaves the chooser. Its file stays, because a jar may use it.

## Where each one stands

### Wave 0: The first three

Agreed with the owner. They set the pattern that everything else follows.

**Unlocked by:** Moss, fern, vine, succulent, cactus, grass, heather. Rocks, wood and jar from Blender.

| # | Landscape | Name in the save | Status |
|---|---|---|---|
| 1 | [Mossy forest](#1-mossy-forest) | `mossy-forest` | Built |
| 2 | [Dry sands](#2-dry-sands) | `dry-sands` | Built |
| 3 | [Highlands](#3-highlands) | `highlands` | Built |

### Wave 1: Trees and seasons

One tree generator fills the empty upper half of the jar and unlocks most of this wave. No new Blender work is needed to start.

**Unlocked by:** **Small tree** with pine, maple, cherry and birch forms. **Meadow flowers. Mushrooms.** Ground covers: leaf litter, snow, ripples, raked gravel, moss patches.

| # | Landscape | Name in the save | Status |
|---|---|---|---|
| 4 | [Autumn wood](#4-autumn-wood) | `autumn-wood` | Built |
| 5 | [Raked garden](#5-raked-garden) | `raked-garden` | Built |
| 6 | [Snowy pines](#6-snowy-pines) | `snowy-pines` | Built |
| 7 | [Wildflower meadow](#7-wildflower-meadow) | `wildflower-meadow` | Built |
| 8 | [Red canyon](#8-red-canyon) | `canyon-river` | Built |
| 9 | [Blossom hill](#9-blossom-hill) | `blossom-cloud` | Built |
| 10 | [Black shore](#10-black-shore) | `black-shore` | Built |
| 11 | [Mushroom hollow](#11-mushroom-hollow) | `fairy-ring` | Built |
| 12 | [Moonlit dunes](#12-moonlit-dunes) | `stranded-ship` | Built |
| 13 | [Lone pine](#13-lone-pine) | `lone-pine` | Built |
| 14 | [Succulent mosaic](#14-succulent-mosaic) | `succulent-mosaic` | Built |

### Wave 2: New stone and new leaves

Four new rock families from Blender and three plant generators.

**Unlocked by:** Blender: **slate slabs, basalt columns, white limestone, stump, a big hero rock**. Plants: **reeds, big-leaf plant, cushion plant and lichen**. Ground covers: ash, cracked clay, scree. **Mist**, a slow low layer.

| # | Landscape | Name in the save | Status |
|---|---|---|---|
| 15 | [Slate steps](#15-slate-steps) | `slate-falls` | Built |
| 16 | [Basalt coast](#16-basalt-coast) | `basalt-coast` | Built |
| 17 | [White karst](#17-white-karst) | `white-karst` | Built |
| 18 | [Jungle floor](#18-jungle-floor) | `jungle-floor` | Built |
| 19 | [Reed marsh](#19-reed-marsh) | `reed-marsh` | Built |
| 20 | [Old stump](#20-old-stump) | `old-stump` | Built |
| 21 | [Birch light](#21-birch-light) | `birch-light` | Built |
| 22 | [Ash field](#22-ash-field) | `ash-field` | Built |
| 23 | [Cracked basin](#23-cracked-basin) | `cracked-basin` | Built |
| 24 | [Alpine cushions](#24-alpine-cushions) | `alpine-cushions` | Built |
| 25 | [Fern gully](#25-fern-gully) | `fern-gully` | Built |
| 26 | [Copper heath](#26-copper-heath) | `heather-moor` | Built |
| 27 | [Giant's table](#27-giants-table) | `giants-step` | Built |
| 28 | [Lichen tundra](#28-lichen-tundra) | `lichen-tundra` | Built |
| 29 | [Pebble beach](#29-pebble-beach) | `pebble-beach` | Built |
| 30 | [Root arch](#30-root-arch) | `root-arch` | Built |
| 31 | [Spring thaw](#31-spring-thaw) | `spring-thaw` | Built |

### Wave 3: Gardens and small ruins

Traces of people, never people themselves. Each ornament sits still and lets plants climb over it.

**Unlocked by:** Blender: **stone lantern, stepping stones, broken wall and arch, small bridge, clay pots, garden bench, fence pieces**. Plants: **clipped shrub, bamboo, climbing rose, lavender**.

| # | Landscape | Name in the save | Status |
|---|---|---|---|
| 32 | [Tea garden path](#32-tea-garden-path) | `tea-path` | Built |
| 33 | [Ruined abbey](#33-ruined-abbey) | `ruined-abbey` | Built |
| 34 | [Bamboo grove](#34-bamboo-grove) | `bamboo-grove` | Built |
| 35 | [Walled garden](#35-walled-garden) | `walled-garden` | Built |
| 36 | [Lavender terraces](#36-lavender-terraces) | `lavender-terraces` | Built |
| 37 | [Moss temple](#37-moss-temple) | `moss-temple` | Built |
| 38 | [Potting bench](#38-potting-bench) | `potting-bench` | Built |
| 39 | [Stone circle](#39-stone-circle) | `stone-circle` | Built |
| 40 | [Little bridge](#40-little-bridge) | `garden-bridge` | Built |
| 41 | [Orchard corner](#41-orchard-corner) | `orchard-corner` | Built |
| 42 | [Topiary court](#42-topiary-court) | `topiary-court` | Built |
| 43 | [Forgotten greenhouse](#43-forgotten-greenhouse) | `winter-garden` | Built |
| 44 | [Rice steps](#44-rice-steps) | `terraced-rice` | Built |
| 45 | [Vegetable patch](#45-vegetable-patch) | `vegetable-patch` | Built |
| 46 | [Forgotten railway](#46-forgotten-railway) | `forgotten-railway` | Built |
| 47 | [Tulip rows](#47-tulip-rows) | `tulip-rows` | Built |

### Wave 4: Water

Starts with the still pool experiment. Water is a level the ground can rise above, so shaping the soil makes ponds, islands and shores.

**Unlocked by:** **Still water** with depth colour and a soft edge. Then flow, foam lines and underwater light. Plants: **water lily, seaweed, coral, mangrove roots**. Blender: **shells, coral rock**.

| # | Landscape | Name in the save | Status |
|---|---|---|---|
| 48 | [Forest pool](#48-forest-pool) | `forest-pool` | Built |
| 49 | [Lily pond](#49-lily-pond) | `lily-pond` | Built |
| 50 | [Tide pools](#50-tide-pools) | `tide-pools` | Built |
| 51 | [White atoll](#51-white-atoll) | `blue-hole` | Built |
| 52 | [Mountain stream](#52-mountain-stream) | `mountain-stream` | Built |
| 53 | [Mangrove edge](#53-mangrove-edge) | `mangrove-edge` | Built |
| 54 | [Frozen lake](#54-frozen-lake) | `frozen-lake` | Built |
| 55 | [Hot spring](#55-hot-spring) | `hot-spring` | Built |
| 56 | [Waterfall gorge](#56-waterfall-gorge) | `maple-falls` | Built |
| 57 | [Sunken reef](#57-sunken-reef) | `blue-reef` | Built |
| 58 | [Kelp forest](#58-kelp-forest) | `kelp-forest` | Built |
| 59 | [Planted river](#59-planted-river) | `river-aquarium` | Built |
| 60 | [Sunken temple](#60-sunken-temple) | `sunken-temple` | Built |
| 61 | [Salt mirror](#61-salt-mirror) | `salt-mirror` | Built |
| 62 | [Beaver dam](#62-beaver-dam) | `beaver-dam` | Built |

### Wave 5: Night, weather and light

The same jar at another hour. Needs the day and night experiment, then particles that fall, float or glow.

**Unlocked by:** **Night light, fireflies, rain, falling snow, fog banks, aurora glow, light shafts.** Plants: **glowing mushrooms, night flowers**.

| # | Landscape | Name in the save | Status |
|---|---|---|---|
| 63 | [Firefly glade](#63-firefly-glade) | `firefly-glade` | Built |
| 64 | [Rain on the glass](#64-rain-on-the-glass) | `rainy-window` | Built |
| 65 | [Northern lights](#65-northern-lights) | `aurora-camp` | Built |
| 66 | [Fog forest](#66-fog-forest) | `fog-forest` | Built |
| 67 | [Glow cave](#67-glow-cave) | `glow-cave` | Built |
| 68 | [Coming storm](#68-coming-storm) | `storm-coast` | Built |
| 69 | [First snow](#69-first-snow) | `first-snow` | Built |
| 70 | [Dawn in the valley](#70-dawn-in-the-valley) | `dawn-valley` | Built |
| 71 | [Star desert](#71-star-desert) | `star-desert` | Built |
| 72 | [After the monsoon](#72-after-the-monsoon) | `monsoon-green` | Built |
| 73 | [Harvest moon](#73-harvest-moon) | `harvest-moon` | Built |
| 74 | [Candle grotto](#74-candle-grotto) | `candle-grotto` | Built |

### Wave 6: Far places

Plants with shapes seen nowhere else in the list. Each needs one new generator, and brings a whole region with it.

**Unlocked by:** Plants: **palm, baobab, agave, protea, pitcher plant, orchid, tree fern, papyrus**. Blender: **red earth mound, ice block, petrified log**.

| # | Landscape | Name in the save | Status |
|---|---|---|---|
| 75 | [Palm oasis](#75-palm-oasis) | `palm-oasis` | Built |
| 76 | [Baobab plain](#76-baobab-plain) | `baobab-plain` | Built |
| 77 | [Agave ridge](#77-agave-ridge) | `agave-ridge` | Built |
| 78 | [Fynbos hill](#78-fynbos-hill) | `cape-fynbos` | Built |
| 79 | [Pitcher bog](#79-pitcher-bog) | `pitcher-bog` | Built |
| 80 | [Orchid branch](#80-orchid-branch) | `orchid-bough` | Built |
| 81 | [Tree fern valley](#81-tree-fern-valley) | `tree-fern-valley` | Retired |
| 82 | [Petrified plain](#82-petrified-plain) | `petrified-plain` | Built |
| 83 | [Iceberg bay](#83-iceberg-bay) | `iceberg-bay` | Built |
| 84 | [Steppe](#84-steppe) | `steppe-wind` | Built |
| 85 | [Cinder vineyard](#85-cinder-vineyard) | `cinder-vineyard` | Built |
| 86 | [Cenote](#86-cenote) | `cenote` | Built |

### Wave 7: Imagined places

Still calm and natural, but nowhere on a map. These come last because each needs the most taste.

**Unlocked by:** Blender: **crystals, fossils, tiny house and lighthouse, paper boat, toy pieces**. Odd ground: floating islands, glass sand, clouds.

| # | Landscape | Name in the save | Status |
|---|---|---|---|
| 87 | [Inside a geode](#87-inside-a-geode) | `crystal-geode` | Built |
| 88 | [Floating islands](#88-floating-islands) | `island-above` | Built |
| 89 | [Lighthouse rock](#89-lighthouse-rock) | `lighthouse-dusk` | Built |
| 90 | [Old bones](#90-old-bones) | `whale-fall` | Built |
| 91 | [Above the clouds](#91-above-the-clouds) | `cloud-tops` | Built |
| 92 | [Paper garden](#92-paper-garden) | `paper-garden` | Built |
| 93 | [Ink landscape](#93-ink-landscape) | `ink-landscape` | Built |
| 94 | [Sugar hills](#94-sugar-hills) | `candy-hills` | Built |
| 95 | [Moon garden](#95-moon-garden) | `moon-garden` | Built |
| 96 | [Sunken machine](#96-sunken-machine) | `clockwork-moss` | Built |
| 97 | [Village at dusk](#97-village-at-dusk) | `nearly-home` | Built anew on 2026-12-24. Jars with the first one, `tiny-village`, keep it |
| 98 | [Paper boat](#98-paper-boat) | `paper-boat` | Built |
| 99 | [One of everything](#99-one-of-everything) | `seed-of-everything` | Built |
| 100 | [Fossil dig](#100-fossil-dig) | `fossil-dig` | Built |

### Storybook

Little scenes with someone just out of sight. Each has one warm light, one small joke and room for a visitor. They came after the hundred, because the owner liked the village at dusk and the paper boat best and asked for more.

| # | Landscape | Name in the save | Status |
|---|---|---|---|
| 101 | Snow globe | `snow-globe` | Built |
| 102 | Cottage in the clouds | `cloud-cottage` | Built |
| 103 | Toadstool lane | `toadstool-lane` | Built |
| 104 | Frog harbour | `frog-harbour` | Built |
| 105 | Campfire clearing | `second-cup` | Built anew on 2026-12-24. Jars with the first one, `campfire`, keep it |
| 106 | Tea under the cherry | `last-slice` | Built anew on 2026-12-24. Jars with the first one, `tea-party`, keep it |
| 107 | Miller's hill | `before-rain` | Built anew on 2026-12-24. Jars with the first one, `millers-hill`, keep it |
| 108 | The moon gate | `moon-gate` | Built anew on 2026-12-24. Jars with the first one, `open-gate`, keep it |

## The landscapes

### 1. Mossy forest

Built anew on 2026-12-24 as `mossy-forest`: an old root arch with the morning sun in it, a still puddle, and foxfire that shows after dark. The first one keeps its name `forest` and is retired, so jars that have it look as before.

*Close, damp and lush.* Known by ferns leaning over a mossy log.

- **Ground:** Low mound at the back. Dark soil with crumbs. Round grey pebbles below.
- **Light:** Soft and slightly green, from the front right.
- **Rock:** River.
- **Wood:** Mossy log.
- **Plants:** Moss, fern, vine.
- **Sound and extras:** Soft earthy crumble.
- **Reuses:** Sets the pattern.

### 2. Dry sands

*Warm, still and spare.* Known by bands of coloured sand and one long shadow.

- **Ground:** One dune with a sharp side. Pale sand. Bands of rust, ochre and cream.
- **Light:** Low, strong and golden, from the right.
- **Rock:** Layered.
- **Wood:** Driftwood.
- **Plants:** Succulent, cactus, dry grass.
- **Sound and extras:** Fine hiss when the sand moves.
- **Reuses:** Existing rock and wood.

### 3. Highlands

*Wide and airy.* Known by a big crag over tiny purple heather.

- **Ground:** Ridge at the back. Dark peat with moss patches. Blue-grey gravel below.
- **Light:** Cool and clear, from the front left.
- **Rock:** Craggy.
- **Wood:** Weathered root.
- **Plants:** Heather, green grass, moss.
- **Sound and extras:** A little grit in the sound.
- **Reuses:** Moss, grass, craggy rock.

### 4. Autumn wood

*Crisp, golden and a little nostalgic.* Known by a red maple above a carpet of its own leaves.

- **Ground:** Gentle slope down to the front. Leaf litter in rust and gold, thickest in the hollows. Dark soil with a thin line of old leaves.
- **Light:** Low amber afternoon, from the left.
- **Rock:** River.
- **Wood:** Mossy log.
- **Plants:** Maple, mushrooms, fern in bronze.
- **Sound and extras:** Dry rustle when the ground moves.
- **Reuses:** Tree, forest soil, river stone, log.

### 5. Raked garden

*Ordered, silent and pale.* Known by rings raked in gravel around three stones.

- **Ground:** Flat, with one low moss island off centre. White gravel with raked lines that flow around every rock. Pale grit over charcoal.
- **Light:** High, even and neutral, with short shadows.
- **Rock:** Craggy, always in threes.
- **Wood:** None.
- **Plants:** Moss, one pine.
- **Sound and extras:** Rake lines follow rocks as they are moved. A single soft wood knock on landing.
- **Reuses:** Pine, moss, craggy rock.

### 6. Snowy pines

*Hushed and bright.* Known by snow lying on everything, with dark pines through it.

- **Ground:** Two soft drifts with a hollow between. Snow with blue shade and small sparkles. White over frozen dark soil.
- **Light:** Pale winter sun, low from the back left, blue shadows.
- **Rock:** Craggy, white on top.
- **Wood:** Weathered root, white on top.
- **Plants:** Pine, heather gone brown.
- **Sound and extras:** Snow settles on the upper side of all things. Soft creak.
- **Reuses:** Pine, heather, craggy rock, root.

### 7. Wildflower meadow

*Open, breezy and cheerful.* Known by knee-high flowers with almost no bare ground.

- **Ground:** Rolling, three low swells. Short green turf all over. Brown loam with fine roots.
- **Light:** Clear noon with a hint of blue from above.
- **Rock:** One half-buried river stone.
- **Wood:** None.
- **Plants:** Meadow flowers in white, yellow and blue, green grass, clover.
- **Sound and extras:** Stems sway very slightly now and then.
- **Reuses:** Grass, flowers, turf from the moss patches.

### 8. Red canyon

Built anew on 2026-12-24 as `canyon-river`: a turquoise river runs through it, under a bridge of rock. The first one keeps its name `red-canyon` and is retired, so jars that have it look as before.

*Vast, hot and ancient.* Known by a stepped gorge of red walls through the middle.

- **Ground:** Deep channel from front to back with stepped sides. Rust-red dust. Many thin layers of red, plum and cream that line up with the steps.
- **Light:** High and hard, warm bounce from below.
- **Rock:** Layered, in red.
- **Wood:** Driftwood.
- **Plants:** Cactus, dry grass at the edges.
- **Sound and extras:** Small dry rattle.
- **Reuses:** Sand bands, layered rock, cactus.

### 9. Blossom hill

Built anew on 2026-12-24 as `blossom-cloud`: three cherries grown into one pink cloud, a large pale moon behind it, petals all over the ground, and an empty bench. The first one keeps its name `blossom-hill` and is retired, so jars that have it look as before.

*Tender and brief.* Known by one cherry tree alone on a round hill, petals below.

- **Ground:** One round hill in the middle. Short turf with fallen petals on the side away from the light. Brown soil.
- **Light:** Soft morning with a pink edge, from the left.
- **Rock:** River, small.
- **Wood:** None.
- **Plants:** Cherry, short grass, a few white flowers.
- **Sound and extras:** A petal falls every so often.
- **Reuses:** Tree, turf, flowers.

### 10. Black shore

*Stark and windswept.* Known by pale driftwood on black rippled sand.

- **Ground:** Long flat spit rising to one side. Black sand in fine ripples. Black, charcoal and one thin white line.
- **Light:** Overcast silver, almost no shadow.
- **Rock:** River, dark and wet-looking.
- **Wood:** Driftwood, a pile of it.
- **Plants:** Pale grass in tufts.
- **Sound and extras:** Long soft wave far away.
- **Reuses:** Ripples from the dunes, driftwood, grass.

### 11. Mushroom hollow

Built anew on 2026-12-24 as `fairy-ring`: a circle of red toadstools in a dark wood, and something glows in its middle. The first one keeps its name `mushroom-hollow` and is retired, so jars that have it look as before.

*Secret and dim.* Known by a ring of mushrooms down in a bowl.

- **Ground:** Deep bowl with a raised rim. Near-black leaf mould. Dark soil with white threads in it.
- **Light:** One soft shaft from above, the rest in shade.
- **Rock:** River, mossy.
- **Wood:** Mossy log, half sunk.
- **Plants:** Mushrooms in clusters, moss, fern on the rim.
- **Sound and extras:** Drip now and then.
- **Reuses:** Mushrooms, forest set.

### 12. Moonlit dunes

Built anew on 2026-12-24 as `stranded-ship`: at night a low mist fills the valleys between the dunes, and the ship has its sea back. The first one keeps its name `moonlit-dunes` and is retired, so jars that have it look as before.

*Cool, wide and awake.* Known by silver ripples under a moon, with long blue shadows.

- **Ground:** Three crescent dunes in a row. Rippled sand that looks blue-grey. Sand bands in cool tones.
- **Light:** Moonlight, low from the back right, on a deep blue backdrop.
- **Rock:** Layered.
- **Wood:** One piece of driftwood.
- **Plants:** Cactus, dry grass.
- **Sound and extras:** Crickets, very faint.
- **Reuses:** All of Dry sands, ripples.

### 13. Lone pine

*Brave and quiet.* Known by a bent pine growing from a steep crag.

- **Ground:** One steep peak at the side falling to low ground. Thin grit with moss in the seams. Grey gravel almost to the top.
- **Light:** Late sun behind, with a pale gold backdrop.
- **Rock:** Craggy, piled high.
- **Wood:** Weathered root.
- **Plants:** Leaning pine, moss.
- **Sound and extras:** Wind, barely there.
- **Reuses:** Pine, craggy rock, Highlands ground.

### 14. Succulent mosaic

*Tidy, plump and satisfying.* Known by rosettes packed edge to edge like tiles.

- **Ground:** Shallow dome, highest in the middle. Small white pebbles between the plants. Pebbles, charcoal and gritty soil in clear layers.
- **Light:** Bright window light with soft shadows.
- **Rock:** None.
- **Wood:** None.
- **Plants:** Succulents in blue, green, pink and plum, many small ones.
- **Sound and extras:** Light pebble patter.
- **Reuses:** Succulent in more colours, pebbles.

### 15. Slate steps

Built anew on 2026-12-24 as `slate-falls`: a brook falls from step to step into a clear pool. The first one keeps its name `slate-steps` and is retired, so jars that have it look as before.

*Cool, clean and architectural.* Known by flat slabs stacked into a stair.

- **Ground:** Straight slope from high back to low front. Slate chips. Thin blue-black plates in layers.
- **Light:** Cool side light that catches every edge.
- **Rock:** Slate slabs.
- **Wood:** None.
- **Plants:** Fern in the gaps, moss, cushion plant.
- **Sound and extras:** Bright clink.
- **Reuses:** Fern, moss, scree.

### 16. Basalt coast

*Monumental and orderly.* Known by six-sided columns rising like an organ.

- **Ground:** A wall along one side falling to a flat shelf. Black grit. Broken column ends show in the glass.
- **Light:** Grey sea light with a bright horizon.
- **Rock:** Basalt columns.
- **Wood:** Driftwood.
- **Plants:** Cushion plant, pale grass.
- **Sound and extras:** Low distant surf.
- **Reuses:** Black shore sand, driftwood, grass.

### 17. White karst

*Bright, dry and full of holes.* Known by pierced white limestone with green in every pocket.

- **Ground:** Many small knobs and pits. Cream dust and chips. Chalk white with thin flint lines.
- **Light:** Strong white sun, soft blue shade.
- **Rock:** Limestone.
- **Wood:** Weathered root.
- **Plants:** Small ferns, cushion plant, olive-toned grass.
- **Sound and extras:** Hollow tap.
- **Reuses:** Fern, grass, scree.

### 18. Jungle floor

*Hot, crowded and alive.* Known by huge leaves pressed against the glass.

- **Ground:** Uneven, with root-like ridges. Wet leaf litter in dark tones. Red-brown clay.
- **Light:** Green, high and broken into spots.
- **Rock:** River, nearly hidden.
- **Wood:** Mossy log, vine-covered.
- **Plants:** Big-leaf plants, vine, fern, moss.
- **Sound and extras:** Drips and one far frog.
- **Reuses:** Forest set, leaf litter.

### 19. Reed marsh

*Flat, whispering and pale.* Known by tall reeds standing in rows above low mist.

- **Ground:** Flat with small raised tussocks. Dark wet mud with a shine. Grey silt over black peat.
- **Light:** Early morning, pale yellow, very soft.
- **Rock:** None.
- **Wood:** Weathered root, half sunk.
- **Plants:** Reeds, green grass, moss.
- **Sound and extras:** Mist lies in the low parts. Reeds rustle.
- **Reuses:** Grass, wet shine, root.

### 20. Old stump

*Gentle, about time passing.* Known by one great stump with a small new tree growing from it.

- **Ground:** Low mound around the middle. Leaf litter and wood chips. Forest soil.
- **Light:** Warm gap in the canopy, straight down on the stump.
- **Rock:** River, small.
- **Wood:** Stump.
- **Plants:** Moss, mushrooms, birch sapling, vine.
- **Sound and extras:** Slow woodpecker, very far.
- **Reuses:** Tree, mushrooms, litter.

### 21. Birch light

*Slim, clear and upright.* Known by white trunks in a loose group.

- **Ground:** Flat with a slow rise. Yellow leaves on pale grass. Sandy brown soil.
- **Light:** Bright and cool, through from the back.
- **Rock:** River.
- **Wood:** None.
- **Plants:** Birches, five or more, short grass, moss.
- **Sound and extras:** Leaves flicker lightly.
- **Reuses:** Tree, turf, litter.

### 22. Ash field

*Still after something big.* Known by first green shoots in soft grey ash.

- **Ground:** Low cone with a dent on top. Fine grey ash that keeps finger marks. Alternating black and grey layers.
- **Light:** Flat grey with a faint warm horizon.
- **Rock:** Basalt, broken.
- **Wood:** Driftwood, charred dark.
- **Plants:** Fern shoots, moss, single flowers.
- **Sound and extras:** Muffled, almost no sound.
- **Reuses:** Sand surface, moss, fern.

### 23. Cracked basin

*Empty and patterned.* Known by plates of dry clay curling at the edges.

- **Ground:** Wide shallow bowl. Cracks that follow the lowest ground. Pale clay over salt-white.
- **Light:** Hard noon, bleached backdrop.
- **Rock:** Layered, small and few.
- **Wood:** One bare driftwood branch.
- **Plants:** Dry grass on the rim only.
- **Sound and extras:** Dry crackle.
- **Reuses:** Sand bands, grass.

### 24. Alpine cushions

*Tiny, tough and jewel-like.* Known by round cushions dotted with flowers among grey stones.

- **Ground:** Steep scree with small ledges. Grey stone chips. Coarse gravel, large at the bottom.
- **Light:** Thin, very clear, deep blue from above.
- **Rock:** Craggy, small and many.
- **Wood:** None.
- **Plants:** Cushion plants in pink, white and yellow, short grass.
- **Sound and extras:** Small stones trickle.
- **Reuses:** Craggy rock, scree, gravel.

### 25. Fern gully

*Narrow, green and wet.* Known by a deep V with ferns meeting over it.

- **Ground:** Deep narrow valley. Wet black soil and moss up both sides. Dark layers with a line of water.
- **Light:** Only from above, a thin bright strip.
- **Rock:** Slate, wet.
- **Wood:** Mossy log across the gap.
- **Plants:** Fern in many sizes, moss, vine.
- **Sound and extras:** Trickle under the ground.
- **Reuses:** Forest set, slate.

### 26. Copper heath

Built anew on 2026-12-24 as `heather-moor`: the hill is purple with heather, and a sandy path runs up through it. It is called Purple heath. The first one keeps its name `copper-heath` and is retired, so jars that have it look as before.

*Wide and glowing.* Known by whole ground copper and purple at sunset.

- **Ground:** Two long low waves. Sandy peat with paths. Pale sand under black peat.
- **Light:** Red-gold sunset, very low.
- **Rock:** None.
- **Wood:** Weathered root.
- **Plants:** Heather in copper and purple, dry grass, birch far back.
- **Sound and extras:** Evening insects, faint.
- **Reuses:** Heather, grass, birch.

### 27. Giant's table

Built anew on 2026-12-24 as `giants-step`: whoever set the table left a footprint, and it is full of water. The first one keeps its name `giants-table` and is retired, so jars that have it look as before.

*Strange and balanced.* Known by a huge flat rock resting on two small ones.

- **Ground:** Plain with a slight rise. Short dry turf. Brown soil over bedrock drawn as large blocks.
- **Light:** Low side light with a long shadow of the table.
- **Rock:** Hero rock with craggy supports.
- **Wood:** None.
- **Plants:** Short grass, lichen, a few flowers.
- **Sound and extras:** A heavy, soft thud on landing.
- **Reuses:** Resting on each other, grass, craggy rock.

### 28. Lichen tundra

*Low, soft and endless.* Known by a patchwork of pale lichen with nothing tall.

- **Ground:** Small rounded hummocks in a net. Lichen in mint, grey and orange. Thin soil over a blue frozen layer.
- **Light:** Sun that never rises far, pale pink and blue.
- **Rock:** River, lichen-spotted.
- **Wood:** None.
- **Plants:** Lichen, cushion plant, dwarf willow as a flat tree.
- **Sound and extras:** Wind over open ground.
- **Reuses:** Moss patches, cushion plant.

### 29. Pebble beach

*Smooth, cool and easy to sort.* Known by stones graded from fist size to grain.

- **Ground:** Three long steps left by the tide. All rounded pebbles, large at the back. Pebbles to the bottom, smallest lowest.
- **Light:** Milky morning, very soft.
- **Rock:** River, many, in all sizes.
- **Wood:** Driftwood, one long piece.
- **Plants:** Pale grass on the top step only.
- **Sound and extras:** Stones click and roll.
- **Reuses:** River stone, driftwood, forest pebbles.

### 30. Root arch

*Old and protective.* Known by a tree standing on its own roots, with room to look under.

- **Ground:** Bank on both sides and a hollow in the middle. Bare earth and moss. Dark soil with thick roots in it.
- **Light:** Side light passing under the roots.
- **Rock:** River.
- **Wood:** Weathered root, two crossing.
- **Plants:** Birch or pine on arched roots, fern, moss.
- **Sound and extras:** Things can be placed under the arch.
- **Reuses:** Tree, root, moss.

### 31. Spring thaw

*Patient, then sudden.* Known by crocuses coming up through the last snow.

- **Ground:** Low hills with snow only on the shaded sides. Snow edges, wet dark soil, first green. Brown soil.
- **Light:** White sun, warmer than it looks.
- **Rock:** River.
- **Wood:** Mossy log.
- **Plants:** Crocus, short grass, birch in bud.
- **Sound and extras:** Snow draws back a little each real day. Drips.
- **Reuses:** Snow, birch, flowers as bulbs.

### 32. Tea garden path

*Humble and expectant.* Known by stepping stones leading to a lantern.

- **Ground:** Gentle rise with a winding low path. Deep moss, with bare earth along the path. Dark soil, fine gravel.
- **Light:** Late, dim and warm near the lantern.
- **Rock:** River.
- **Wood:** None.
- **Plants:** Moss, fern, maple in green.
- **Sound and extras:** Stone lantern, stepping stones. The lantern glows at dusk.
- **Reuses:** Moss, maple, fern.

### 33. Ruined abbey

*Solemn and overgrown.* Known by one broken arch held together by ivy.

- **Ground:** Flat floor with rubble mounds. Turf over old paving. Soil, rubble, and a line of tiles.
- **Light:** Long gold beam through the arch.
- **Rock:** Limestone blocks.
- **Wood:** None.
- **Plants:** Vine, fern, short grass, white flowers.
- **Sound and extras:** Arch and wall pieces.
- **Reuses:** Vine climbing, limestone, turf.

### 34. Bamboo grove

*Vertical and cool.* Known by straight green stems from ground to neck.

- **Ground:** Flat, falling slightly. Pale fallen bamboo leaves. Yellow-brown clay.
- **Light:** Green light in upright stripes.
- **Rock:** River, one large.
- **Wood:** Cut bamboo pieces.
- **Plants:** Bamboo, moss.
- **Sound and extras:** Hollow knock of stems.
- **Reuses:** Leaf litter, river stone.

### 35. Walled garden

*Sheltered and generous.* Known by a warm brick corner with roses climbing it.

- **Ground:** Raised beds in two levels. Rich dark soil, gravel path. Loam over broken brick.
- **Light:** Warm afternoon, with light bouncing off the brick.
- **Rock:** None.
- **Wood:** Fence pieces.
- **Plants:** Climbing rose, lavender, clipped shrub.
- **Sound and extras:** Brick wall corner, clay pots. Bees, faint.
- **Reuses:** Vine as the rose's base, flowers.

### 36. Lavender terraces

*Warm, ordered and fragrant.* Known by purple rows stepping down a hill.

- **Ground:** Four clear steps across the jar. Pale stony earth. Cream chalk in even layers.
- **Light:** Dry southern sun from the front right.
- **Rock:** Limestone, as edging.
- **Wood:** Weathered root.
- **Plants:** Lavender in rows, olive tree, dry grass.
- **Sound and extras:** Cicadas, very low.
- **Reuses:** Tree, limestone, canyon steps.

### 37. Moss temple

*Ancient and green.* Known by broken steps swallowed by moss.

- **Ground:** Stepped pyramid shape, worn round. Moss over everything but the edges. Dark soil and cut stone.
- **Light:** Dim green with one bright patch on top.
- **Rock:** Limestone blocks, mossy.
- **Wood:** Root gripping the stones.
- **Plants:** Moss, vine, big-leaf plant.
- **Sound and extras:** Wall pieces.
- **Reuses:** Moss, vine, jungle light.

### 38. Potting bench

*Homely and half finished.* Known by small clay pots, some upright and some tipped.

- **Ground:** Level, with one spilled heap. Loose potting mix with white specks. Compost over clay shards.
- **Light:** Window light from one side.
- **Rock:** None.
- **Wood:** Plank and fence pieces.
- **Plants:** Succulents, seedlings of any plant.
- **Sound and extras:** Clay pots that hold a plant. Clay clink.
- **Reuses:** Succulent, all young plants.

### 39. Stone circle

*Old, open and watchful.* Known by seven standing stones in a ring.

- **Ground:** Broad flat top with a ditch around it. Short turf. Chalk under thin soil.
- **Light:** Sunrise lined up through the ring.
- **Rock:** Tall craggy stones.
- **Wood:** None.
- **Plants:** Short grass, small white flowers.
- **Sound and extras:** New jars get marks for the ring, not the stones.
- **Reuses:** Craggy tall, turf.

### 40. Little bridge

*Composed and playful.* Known by an arched bridge over a stream of blue gravel.

- **Ground:** Winding dry channel between two banks. Blue-grey gravel laid like water. Gravel and dark soil.
- **Light:** Soft high light, pale backdrop.
- **Rock:** River, along the banks.
- **Wood:** None.
- **Plants:** Clipped shrub, maple, moss.
- **Sound and extras:** Small bridge.
- **Reuses:** Raked gravel, maple, moss.

### 41. Orchard corner

*Ripe and unhurried.* Known by one apple tree with fruit in the grass.

- **Ground:** Small slope with a worn hollow. Long grass with fallen fruit. Deep brown loam.
- **Light:** Honey-coloured late afternoon.
- **Rock:** None.
- **Wood:** Fence pieces.
- **Plants:** Apple tree, long grass, daisies.
- **Sound and extras:** A ladder leaning on the tree. An apple drops rarely.
- **Reuses:** Tree, meadow.

### 42. Topiary court

*Formal with a sense of humour.* Known by clipped balls, cones and one bird.

- **Ground:** Perfectly flat with a raised square. Fine cream gravel. Even layers with straight lines.
- **Light:** Bright, even, with crisp shadows.
- **Rock:** None.
- **Wood:** None.
- **Plants:** Clipped shrubs in five shapes, box edging.
- **Sound and extras:** A small urn. Trimming snips are heard here most.
- **Reuses:** Raked gravel, shrub.

### 43. Forgotten greenhouse

Built anew on 2026-12-24 as `winter-garden`: it stands in deep snow on a blue evening, and inside, in the light of a lantern, somebody has kept the summer. The first one keeps its name `forgotten-greenhouse` and is retired, so jars that have it look as before.

*Warm and reclaimed.* Known by rusted window frames with leaves pushing through.

- **Ground:** Level with sunken beds. Tiles broken by roots. Soil and tile pieces.
- **Light:** Diffuse, white and hazy.
- **Rock:** None.
- **Wood:** Fence pieces, fallen.
- **Plants:** Big-leaf plant, vine, fern, climbing rose.
- **Sound and extras:** Iron frame pieces. Rain on glass.
- **Reuses:** Jungle plants, vine.

### 44. Rice steps

*Patient and mirrored.* Known by curved flooded steps catching the sky.

- **Ground:** Curved steps like contour lines. Mud banks with thin water on each step. Brown clay layers.
- **Light:** Early sun with a pale sky mirrored in the steps.
- **Rock:** None.
- **Wood:** Fence pieces.
- **Plants:** Young rice as fine grass, bamboo at the edge.
- **Sound and extras:** Thin water that only reflects.
- **Reuses:** Canyon steps, grass, bamboo.

### 45. Vegetable patch

*Useful and proud of it.* Known by neat rows of cabbages with one giant pumpkin.

- **Ground:** Straight raised rows with paths between. Dark, crumbly soil. Rich brown with small stones.
- **Light:** Honest mid-morning sun.
- **Rock:** None.
- **Wood:** Fence pieces.
- **Plants:** Cabbage, beans on sticks, pumpkin, clover.
- **Sound and extras:** A tiny watering can. Robin nearby.
- **Reuses:** Furrows from raked lines, fence, succulent as the cabbage base.

### 46. Forgotten railway

*Going nowhere, happily.* Known by two thin rails disappearing into birches.

- **Ground:** Low straight bank from front to back. Stone ballast with weeds. Gravel over brown soil.
- **Light:** Hazy late summer, along the rails.
- **Rock:** Small craggy stones.
- **Wood:** Rail pieces with wooden sleepers.
- **Plants:** Birch, long grass, meadow flowers.
- **Sound and extras:** A small signal post. Grasshoppers.
- **Reuses:** Birch, flowers, gravel.

### 47. Tulip rows

*Bold and orderly.* Known by broad stripes of pure colour under a huge sky.

- **Ground:** Dead flat, with two narrow ditches. Sandy soil. Sand over grey clay.
- **Light:** Fresh spring noon, pale blue.
- **Rock:** None.
- **Wood:** None.
- **Plants:** Tulips in single-colour rows, short grass.
- **Sound and extras:** Rows are offered as one placement of several plants.
- **Reuses:** Flowers, raked lines.

### 48. Forest pool

*A held breath.* Known by a dark round pool that mirrors the ferns.

- **Ground:** Bowl with the lowest part off centre. Forest soil, wet at the edge. Pebbles visible below the water line.
- **Light:** Soft green with one sky reflection.
- **Rock:** River, some under water.
- **Wood:** Mossy log reaching in.
- **Plants:** Fern, moss, water lily.
- **Sound and extras:** A ring spreads now and then.
- **Reuses:** All of the forest, still water.

### 49. Lily pond

*Drowsy and round.* Known by flat leaves and one open flower.

- **Ground:** Wide shallow pond with a thin bank. Mud and turf. Brown silt.
- **Light:** Hazy summer midday.
- **Rock:** River, few.
- **Wood:** None.
- **Plants:** Water lily, reeds, green grass.
- **Sound and extras:** Lily pads drift slightly.
- **Reuses:** Still water, reeds.

### 50. Tide pools

*Curious and salty.* Known by several small pools, each its own little world.

- **Ground:** Rocky shelf with five hollows. Barnacle-rough stone and wet sand. Sand over grey stone.
- **Light:** Bright, cool and sparkling.
- **Rock:** Basalt, worn.
- **Wood:** None.
- **Plants:** Seaweed, sea pinks as cushion plants.
- **Sound and extras:** Shells. Small gurgle.
- **Reuses:** Still water, cushion plant, basalt.

### 51. White atoll

Built anew on 2026-12-24 as `blue-hole`: a ring of sand around a deep blue hole, and a boat at the bottom of it that shows only from above. The first one keeps its name `white-atoll` and is retired, so jars that have it look as before.

*Bright and carefree.* Known by a ring of white sand around turquoise.

- **Ground:** Ring with a gap. White sand. White with coral pieces.
- **Light:** High sun, light ripples on the bottom.
- **Rock:** Coral rock.
- **Wood:** Driftwood.
- **Plants:** Palm, short grass.
- **Sound and extras:** Shells. Tiny waves.
- **Reuses:** Still water, driftwood, tree generator.

### 52. Mountain stream

*Fresh and busy.* Known by a narrow stream stepping between boulders.

- **Ground:** Channel from high back to low front. Gravel bed, grassy banks. Coarse gravel.
- **Light:** Clear morning, white glints.
- **Rock:** River and craggy.
- **Wood:** Weathered root.
- **Plants:** Fern, moss, green grass.
- **Sound and extras:** Flowing water, always quiet.
- **Reuses:** Highlands, gravel.

### 53. Mangrove edge

*Tangled and brackish.* Known by arched roots standing in still water.

- **Ground:** Flat mud with low banks. Grey-brown mud. Silt with shells.
- **Light:** Green-gold, low through the roots.
- **Rock:** None.
- **Wood:** Weathered root.
- **Plants:** Mangrove, seaweed, reeds.
- **Sound and extras:** Plop of a mudskipper, unseen.
- **Reuses:** Still water, tree generator, root.

### 54. Frozen lake

*Clear, blue and silent.* Known by black ice with white cracks and bubbles inside.

- **Ground:** Flat lake with snowy banks. Ice at water level. Blue ice above dark stones.
- **Light:** Low winter sun across the ice.
- **Rock:** Craggy, white on top.
- **Wood:** Weathered root, frozen in.
- **Plants:** Pine, dry reeds.
- **Sound and extras:** A long deep ice note, rare.
- **Reuses:** Water level, snow, pine.

### 55. Hot spring

*Soft, warm and drifting.* Known by a steaming milky blue pool with an orange rim.

- **Ground:** Low cone with a pool on top and small steps around. Bands of orange, rust and yellow. White mineral layers.
- **Light:** Cool air, warm glow on the steam.
- **Rock:** Limestone.
- **Wood:** None.
- **Plants:** Hardy short grass, moss far from the rim.
- **Sound and extras:** Steam. Slow bubbling.
- **Reuses:** Mist, still water, ash cone.

### 56. Waterfall gorge

Built anew on 2026-12-24 as `maple-falls`: a higher fall between dark, wet rocks, a clear pool, and one red maple that leans over it. The first one keeps its name `waterfall-gorge` and is retired, so jars that have it look as before.

*Loud place heard from far away.* Known by one thin white fall down a dark wall.

- **Ground:** High wall at the back, plunge pool in front. Wet black stone and moss. Slate layers.
- **Light:** From above, with bright mist.
- **Rock:** Slate and basalt.
- **Wood:** Mossy log.
- **Plants:** Fern, moss.
- **Sound and extras:** Falling water, softly. Spray.
- **Reuses:** Fern gully, mist, flowing water.

### 57. Sunken reef

Built anew on 2026-12-24 as `blue-reef`: above the water a tiny island with one palm and a paper boat, and a whole reef below it. The first one keeps its name `sunken-reef` and is retired, so jars that have it look as before.

*Weightless and bright.* Known by coral shapes under moving light.

- **Ground:** Mounds and sand channels. Pale sand. White sand, shells.
- **Light:** Blue-green with ripples of light over everything.
- **Rock:** Coral rock.
- **Wood:** None.
- **Plants:** Coral, seaweed.
- **Sound and extras:** The whole jar is filled with water. Bubbles.
- **Reuses:** Ripples, light patterns.

### 58. Kelp forest

*Tall, slow and green-gold.* Known by ribbons rising to the surface and swaying together.

- **Ground:** Rocky floor with gullies. Dark sand and stones. Grey gravel.
- **Light:** Shafts from above through green water.
- **Rock:** River, dark.
- **Wood:** None.
- **Plants:** Kelp, short seaweed.
- **Sound and extras:** Full of water. Low hum.
- **Reuses:** Reef water, river stone.

### 59. Planted river

*Combed and flowing.* Known by long green blades all leaning one way.

- **Ground:** Slope from back to front with a sand path. Pale sand and dark planting soil. Layered.
- **Light:** Bright white from above, as over an aquarium.
- **Rock:** Slate, standing.
- **Wood:** Root, branching.
- **Plants:** Long water grass, moss on wood, small red stems.
- **Sound and extras:** Full of water. Small bubbles on leaves.
- **Reuses:** Grass, moss, reef water.

### 60. Sunken temple

*Lost and blue.* Known by a leaning arch in deep water.

- **Ground:** Sloping seabed with half-buried steps. Silt. Sand over cut stone.
- **Light:** One pale beam, deep blue around.
- **Rock:** Limestone blocks.
- **Wood:** None.
- **Plants:** Seaweed, coral, few.
- **Sound and extras:** Full of water. Arch pieces.
- **Reuses:** Arch, reef water, seaweed.

### 61. Salt mirror

*Nothing but sky.* Known by a perfect mirror with a faint net of salt lines.

- **Ground:** Completely flat. White salt net under a film of water. Pure white layers.
- **Light:** Pink and blue dusk from edge to edge.
- **Rock:** One small island of craggy rock.
- **Wood:** None.
- **Plants:** One cactus or none.
- **Sound and extras:** Almost no sound at all.
- **Reuses:** Cracked clay pattern, still water.

### 62. Beaver dam

*Busy, but nobody is home.* Known by a heap of gnawed sticks holding back a pond.

- **Ground:** Two water heights with a bank between. Mud and wood chips. Brown silt.
- **Light:** Golden evening on the water.
- **Rock:** River.
- **Wood:** Many sticks and the stump.
- **Plants:** Reeds, birch, green grass.
- **Sound and extras:** Water trickles through.
- **Reuses:** Still water, stump, birch.

### 63. Firefly glade

*A summer night you remember.* Known by slow yellow lights between dark ferns.

- **Ground:** Clearing with a raised edge. Short grass, forest soil. Pebbles below.
- **Light:** Deep dusk blue, lit by the fireflies.
- **Rock:** River.
- **Wood:** Mossy log.
- **Plants:** Fern, grass, night flowers that open.
- **Sound and extras:** Fireflies drift and rest on plants.
- **Reuses:** Forest set, meadow.

### 64. Rain on the glass

*Snug.* Known by drops running down the jar itself.

- **Ground:** Two mounds with puddles between. Dark wet soil. Dark layers.
- **Light:** Grey window light, soft.
- **Rock:** River, wet.
- **Wood:** Mossy log.
- **Plants:** Fern, big-leaf plant, moss.
- **Sound and extras:** Rain that wets everything, then stops.
- **Reuses:** Wet shine, puddles from still water.

### 65. Northern lights

Built anew on 2026-12-24 as `aurora-camp`: a still lake, snow that takes on the green of the sky, and one small fire by a tent against all that cold. The first one keeps its name `aurora-snow` and is retired, so jars that have it look as before.

*Wonder in the cold.* Known by green light moving across snow.

- **Ground:** Broad snowfield with one drift. Blue-white snow. White over blue ice.
- **Light:** Green and violet from above, slowly changing.
- **Rock:** Craggy.
- **Wood:** None.
- **Plants:** Pine, small.
- **Sound and extras:** A very faint shimmer.
- **Reuses:** Snow, pine, night.

### 66. Fog forest

*Near and far at once.* Known by trunks fading into white.

- **Ground:** Rows of low waves from front to back. Needles and moss. Dark soil.
- **Light:** White, from nowhere.
- **Rock:** River.
- **Wood:** Mossy log.
- **Plants:** Pine in three sizes, fern.
- **Sound and extras:** Fog thicker at the back. One bird.
- **Reuses:** Pine, mist, forest.

### 67. Glow cave

*Hidden and alive.* Known by blue mushrooms as the only light.

- **Ground:** High sides all round, open only at the front. Damp dark stone. Black with crystal specks.
- **Light:** Almost none, except what the plants give.
- **Rock:** Slate and basalt.
- **Wood:** None.
- **Plants:** Glowing mushrooms, moss.
- **Sound and extras:** Drops echo.
- **Reuses:** Mushrooms, bowl, slate.

### 68. Coming storm

*Charged and exciting, never dangerous.* Known by yellow grass against a dark sky.

- **Ground:** Cliff on one side, falling to grey sand. Bent turf. Sand and stones.
- **Light:** One bright gap under a slate-grey backdrop.
- **Rock:** Basalt.
- **Wood:** Driftwood.
- **Plants:** Long pale grass blown one way, cushion plant.
- **Sound and extras:** Wind in gusts, far thunder.
- **Reuses:** Grass, basalt coast.

### 69. First snow

*The hour when everything changes.* Known by autumn leaves with new snow falling on them.

- **Ground:** Autumn slope. Leaf litter, slowly half covered. As Autumn wood.
- **Light:** Grey and soft, a little warm.
- **Rock:** River.
- **Wood:** Mossy log.
- **Plants:** Maple nearly bare, mushrooms.
- **Sound and extras:** Snow falls and settles over real hours.
- **Reuses:** Autumn wood, snow.

### 70. Dawn in the valley

*Beginning.* Known by sun reaching one side while mist fills the other.

- **Ground:** Wide U between two ridges. Turf with dew. Brown soil, gravel.
- **Light:** Pink-gold from very low at the back.
- **Rock:** Craggy on the ridges.
- **Wood:** None.
- **Plants:** Grass, flowers, small birches.
- **Sound and extras:** Mist thins through the morning. First birds.
- **Reuses:** Meadow, mist, birch.

### 71. Star desert

*Endless overhead.* Known by stars showing in the glass above dark dunes.

- **Ground:** Low, wide dunes. Sand almost black. Sand bands barely seen.
- **Light:** Starlight, with one small warm lantern.
- **Rock:** Layered.
- **Wood:** None.
- **Plants:** Cactus that flowers at night.
- **Sound and extras:** Lantern on the sand.
- **Reuses:** Moonlit dunes, lantern.

### 72. After the monsoon

*Washed and steaming.* Known by every leaf shining, with sun after rain.

- **Ground:** Steep little hills. Bright moss and red earth. Red clay with a wet line.
- **Light:** Sudden strong sun with haze.
- **Rock:** Limestone.
- **Wood:** Weathered root.
- **Plants:** Big-leaf plant, vine, bamboo, moss.
- **Sound and extras:** Drops fall from leaves.
- **Reuses:** Jungle, karst, wet shine.

### 73. Harvest moon

*Full and round.* Known by a huge orange moon behind cut stubble.

- **Ground:** Straight low furrows. Golden stubble. Brown loam.
- **Light:** Orange, large and low from the back.
- **Rock:** None.
- **Wood:** Fence pieces.
- **Plants:** Wheat, a few standing sheaves.
- **Sound and extras:** Pumpkins. Crickets.
- **Reuses:** Furrows from raked lines, grass.

### 74. Candle grotto

*Private and thankful.* Known by small flames in stone niches.

- **Ground:** Stepped wall of hollows. Smooth worn stone. Pale stone with wax drips.
- **Light:** Only candle glow, warm and moving slowly.
- **Rock:** Limestone.
- **Wood:** None.
- **Plants:** Moss, small ferns near the light.
- **Sound and extras:** Candles that never burn down.
- **Reuses:** Karst, fern.

### 75. Palm oasis

*Relief.* Known by three palms round a small blue pool in sand.

- **Ground:** Dunes around a low middle. Pale sand to damp edge. Sand bands with a green line.
- **Light:** Hot and high outside, cool in the shade.
- **Rock:** Layered.
- **Wood:** None.
- **Plants:** Palm, papyrus, dry grass.
- **Sound and extras:** Pool. Palm leaves clatter.
- **Reuses:** Dry sands, still water.

### 76. Baobab plain

*Grand and slow.* Known by one fat trunk with tiny branches.

- **Ground:** Flat with one worn hollow. Red-orange earth. Rust soil over pale stone.
- **Light:** Heavy orange evening.
- **Rock:** Layered, small.
- **Wood:** None.
- **Plants:** Baobab, long dry grass.
- **Sound and extras:** Red earth mound. Distant birds.
- **Reuses:** Tree generator, grass.

### 77. Agave ridge

*Sharp, sculpted and blue.* Known by giant blue rosettes on a stony spine.

- **Ground:** Narrow ridge across the jar. Broken limestone. Cream and rust.
- **Light:** Hard side light on blue leaves.
- **Rock:** Limestone.
- **Wood:** Driftwood.
- **Plants:** Agave, cactus, succulent.
- **Sound and extras:** One agave sends up a tall flower.
- **Reuses:** Succulent scaled up, ridge.

### 78. Fynbos hill

*Rich and odd.* Known by large pink flower heads among wiry leaves.

- **Ground:** Sloping, with white sandy pockets. Quartz sand and grey stones. White over rust.
- **Light:** Bright, salty, clean.
- **Rock:** Layered, pale.
- **Wood:** Root, burnt silver.
- **Plants:** Protea, heather, reeds.
- **Sound and extras:** Sugarbird call, rare.
- **Reuses:** Heather, grass, succulent.

### 79. Pitcher bog

*Quietly hungry.* Known by red and green pitchers standing in wet moss.

- **Ground:** Flat with moss cushions and dark pools. Bright sphagnum. Brown peat, very deep.
- **Light:** Cool, even, slightly yellow.
- **Rock:** None.
- **Wood:** Weathered root.
- **Plants:** Pitcher plant, sundew, moss in lime and red.
- **Sound and extras:** Small wet pops.
- **Reuses:** Marsh, moss, still water.

### 80. Orchid branch

Built anew on 2026-12-24 as `orchid-bough`: orchids bloom all along a mossy branch that rises out of the mist. The first one keeps its name `orchid-branch` and is retired, so jars that have it look as before.

*Suspended and precious.* Known by flowers hanging from a branch above empty ground.

- **Ground:** Low and nearly bare, so the eye goes up. Fine bark. Bark over charcoal.
- **Light:** Warm haze from the top.
- **Rock:** None.
- **Wood:** A tall forked branch.
- **Plants:** Orchid, vine, hanging moss.
- **Sound and extras:** Things can sit on the branch.
- **Reuses:** Wood, vine, resting on each other.

### 81. Tree fern valley

Retired on 2026-12-24, because jungle floor and fern gully are so close to it. `retired: true` in its file keeps it out of the chooser, and jars that have it look as before.

*Before flowers existed.* Known by ferns with trunks, like umbrellas.

- **Ground:** Valley with a flat floor. Moss and brown fronds. Dark red soil.
- **Light:** Dense green with pale mist.
- **Rock:** River, large.
- **Wood:** Fallen fern trunk.
- **Plants:** Tree fern, fern, moss.
- **Sound and extras:** Deep slow insect hum.
- **Reuses:** Fern on a trunk, mist.

### 82. Petrified plain

*Time turned to stone.* Known by logs of coloured stone lying in grey hills.

- **Ground:** Small striped badland hills. Grey and lilac clay. Bands of lilac, white and grey.
- **Light:** Even and pale, a little violet.
- **Rock:** Layered, lilac.
- **Wood:** Petrified logs.
- **Plants:** Dry grass, very little.
- **Sound and extras:** Glassy clink.
- **Reuses:** Banded sand, canyon.

### 83. Iceberg bay

*Immense and slow.* Known by blue ice standing in black water.

- **Ground:** Black gravel beach under half water. Dark stones. Black gravel.
- **Light:** White above, blue from inside the ice.
- **Rock:** River, black.
- **Wood:** None.
- **Plants:** Lichen only.
- **Sound and extras:** Ice blocks. Slow cracking and drips.
- **Reuses:** Black shore, still water.

### 84. Steppe

*Room to breathe.* Known by one unbroken sea of silver grass.

- **Ground:** One very wide swell. Grass everywhere. Black earth, deep.
- **Light:** Big pale sky, moving cloud shade.
- **Rock:** One weathered craggy stone.
- **Wood:** None.
- **Plants:** Feather grass, a few red poppies.
- **Sound and extras:** Waves pass through the grass.
- **Reuses:** Grass, meadow.

### 85. Cinder vineyard

*Stubborn and clever.* Known by one green vine in each round pit of black cinders.

- **Ground:** Many small pits in rows. Black cinders. Black over red.
- **Light:** Bright, with a sea haze.
- **Rock:** Basalt, as small half walls.
- **Wood:** None.
- **Plants:** Vine bush in each pit.
- **Sound and extras:** Crunch.
- **Reuses:** Vine, black sand, basalt.

### 86. Cenote

*A window down.* Known by a round hole with roots reaching to blue water.

- **Ground:** High flat ground around a deep pool. Turf above, pale stone below. White limestone with roots.
- **Light:** One round beam into the water.
- **Rock:** Limestone.
- **Wood:** Hanging roots.
- **Plants:** Vine, fern, palm sapling.
- **Sound and extras:** Drops echo from below.
- **Reuses:** Karst, still water, vine.

### 87. Inside a geode

*Precious and inward.* Known by walls of violet crystal around a small garden.

- **Ground:** Bowl with steep sides. Crystal grit. Agate rings.
- **Light:** White, broken into small glints.
- **Rock:** Crystals.
- **Wood:** None.
- **Plants:** Moss, small ferns.
- **Sound and extras:** A clear ringing note.
- **Reuses:** Bowl, moss.

### 88. Floating islands

Built anew on 2026-12-24 as `island-above`: a large island hangs in the air and a small one further off, and a tiny cottage on a hill in the clouds makes them look as large as they are. The first one keeps its name `floating-islands` and is retired, so jars that have it look as before.

*Light-hearted.* Known by three green pieces of land with air beneath them.

- **Ground:** Three separate mounds that end above the floor. Turf on top, roots below. Clear air in place of layers.
- **Light:** High and bright from below as well.
- **Rock:** Craggy underneath.
- **Wood:** Hanging roots.
- **Plants:** One small tree each, grass, vine hanging.
- **Sound and extras:** Islands bob by a hair. Wind.
- **Reuses:** Trees, turf, vine.

### 89. Lighthouse rock

Built anew on 2026-12-24 as `lighthouse-dusk`: the sun sets between a black cliff and the tower, and a paper boat comes home. It is a dusk, so a night still comes. The first one keeps its name `lighthouse-rock` and is retired, so jars that have it look as before.

*Someone is watching over you.* Known by a turning light no taller than a thumb.

- **Ground:** One rock island with a stair. Short sea turf. Dark water all round.
- **Light:** Late dusk, with a slow warm beam.
- **Rock:** Basalt and craggy.
- **Wood:** Driftwood.
- **Plants:** Cushion plant, pale grass.
- **Sound and extras:** Tiny lighthouse. Buoy bell, rare.
- **Reuses:** Water, basalt, night.

### 90. Old bones

*Tender about endings.* Known by great white ribs with moss and flowers growing in them.

- **Ground:** Long low swell. Soft turf, or silt if filled with water. Pale soil.
- **Light:** Pale and forgiving.
- **Rock:** None.
- **Wood:** None.
- **Plants:** Moss, flowers, fern.
- **Sound and extras:** Rib bones, large and clean.
- **Reuses:** Meadow, moss climbing.

### 91. Above the clouds

*Free.* Known by green peaks coming through white cloud.

- **Ground:** Four sharp peaks. Turf and stone at the tops. Hidden by cloud.
- **Light:** Clean gold from the side, white below.
- **Rock:** Craggy.
- **Wood:** None.
- **Plants:** Tiny pines, moss.
- **Sound and extras:** A cloud sea that parts around the peaks.
- **Reuses:** Mist made thick, pine, lone peak.

### 92. Paper garden

*Made by hand.* Known by everything as if folded from paper.

- **Ground:** Flat sheets laid in curved layers. Cut paper edges. Coloured sheets in a stack.
- **Light:** Soft lamp from above.
- **Rock:** Folded grey card.
- **Wood:** Rolled card.
- **Plants:** Any plant, in flat paper colours.
- **Sound and extras:** Paper rustle. A second material for all plants.
- **Reuses:** Every plant, canyon steps.

### 93. Ink landscape

*Few strokes, much space.* Known by a world in black, grey and one red leaf.

- **Ground:** Three peaks, one behind another. Pale ground washes. Soft grey layers like wet ink.
- **Light:** Even paper white.
- **Rock:** Craggy, dark.
- **Wood:** Weathered root.
- **Plants:** Pine, bamboo, one red maple.
- **Sound and extras:** Edges fade like a brush. Mist.
- **Reuses:** Pine, bamboo, mist.

### 94. Sugar hills

*A childhood afternoon.* Known by round pastel hills under a mint sky.

- **Ground:** Seven round hills. Fine sugar in pink, cream and mint. Bright layers like cake.
- **Light:** Soft pink from all sides.
- **Rock:** River, in pastel.
- **Wood:** None.
- **Plants:** Round-headed trees, cushion plants.
- **Sound and extras:** Soft crunch.
- **Reuses:** Tree, cushion plant, banded sand.

### 95. Moon garden

*Alone, and fine with it.* Known by craters, a black sky and one glass-green sprout.

- **Ground:** Several round craters. Grey dust that keeps every mark. Grey over dark.
- **Light:** One hard white sun, black backdrop.
- **Rock:** Craggy, small and dusty.
- **Wood:** None.
- **Plants:** A single plant of any kind.
- **Sound and extras:** Silence, except landings heard as if from inside.
- **Reuses:** Ash field, crater.

### 96. Sunken machine

*Rust can be beautiful.* Known by great gears stopped by moss long ago.

- **Ground:** Uneven, over half-buried shapes. Moss and rust-red soil. Soil with washers and springs in it.
- **Light:** Dim gold with green bounce.
- **Rock:** None.
- **Wood:** None.
- **Plants:** Moss, fern, vine.
- **Sound and extras:** Gears and pipes. One slow tick, rare.
- **Reuses:** Moss, vine climbing.

### 97. Village at dusk

Built anew on 2026-12-24 as `nearly-home`, called Nearly home: one house with a lit window, and a mouse looking up at it from the foot of the steps. The first one keeps its name `tiny-village` and is retired, so jars that have it look as before.

*Coming home.* Known by five small lit windows on a hillside.

- **Ground:** Hill with narrow level paths. Turf and dirt lanes. Brown soil.
- **Light:** Blue dusk with warm windows.
- **Rock:** River, as boulders.
- **Wood:** Fence pieces.
- **Plants:** Small trees, grass, clipped shrub.
- **Sound and extras:** Tiny houses with chimney smoke.
- **Reuses:** Tree, turf, night.

### 98. Paper boat

*Childhood and rain.* Known by one paper boat on a puddle as big as a lake.

- **Ground:** Flat, with one long puddle. Wet paving with moss in the cracks. Stone and sand.
- **Light:** After rain, pale blue and bright.
- **Rock:** Slate as paving.
- **Wood:** A twig.
- **Plants:** Moss, clover, one dandelion.
- **Sound and extras:** Paper boat that drifts slowly.
- **Reuses:** Still water, slate, flowers.

### 99. One of everything

*Anything could happen.* Known by clear glass, clean pale soil and one seed.

- **Ground:** Perfectly plain. Pale fine soil. One colour.
- **Light:** Neutral morning.
- **Rock:** Whatever is chosen.
- **Wood:** Whatever is chosen.
- **Plants:** All plants, in one long row.
- **Sound and extras:** The bar offers everything at once, in no order.
- **Reuses:** Everything.

### 100. Fossil dig

*Careful curiosity.* Known by a great spiral shell half brushed out of the ground.

- **Ground:** Square stepped pits. Pale dust, brush marks. Many thin layers with shells and bones in them.
- **Light:** Bright, dusty morning.
- **Rock:** Layered, with fossils.
- **Wood:** None.
- **Plants:** Dry grass at the edges.
- **Sound and extras:** Fossil pieces, a small brush. Shaping sounds like brushing.
- **Reuses:** Canyon steps, banded sand.
