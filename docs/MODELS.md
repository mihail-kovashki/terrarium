# Models we need

What to make in Blender for the first waves in [LANDSCAPES.md](LANDSCAPES.md), most wanted first. [STYLE.md](STYLE.md) has the rules for scale, textures and budgets. Trees and all other plants are made in code, so none are listed here.

Statuses: **Wanted**, **Making**, **Made** (the file is in `public/models`), **In the game** (it can be placed).

| # | Model | Names | Size (wide × deep × high) | What it is for | Status |
|---|---|---|---|---|---|
| 1 | Craggy peak: tall, leaning, with ledges and a crack that moss can fill | `rock-crag-peak`, `-ridge`, `-twin` | 0.58 × 0.5 × 0.95 | The hero of Lone pine and Highlands. Fills the empty upper half | In the game |
| 2 | Red sandstone: the layered rock in rust, plum and cream, more worn | `rock-red-round`, `-tall`, `-flat`, and `-peak` as a narrow tower | As the layered ones, peak 0.95 high | Red canyon. Wave 1 waits for it | In the game |
| 3 | Standing driftwood: a forked branch that stands up on its own | `wood-driftwood-tall`, `wood-forest-tall` | 0.5 × 0.4 × 1.0 | Height, and something for vines to climb. Black shore, Orchid branch | Wanted |
| 4 | Stump: sawn or broken top with rings, bark, spreading roots, flat enough to stand things on | `wood-stump-wide`, `wood-stump-broken` | 0.6 × 0.6 × 0.4 | Old stump, Mushroom hollow, Beaver dam | In the game |
| 5 | Slate slabs: thin, sharp-edged, blue-black | `rock-slate-wide`, `-stack`, `-standing` | 0.6 × 0.5 × 0.12, 0.3 and 0.7 high | Stairs, terraces and overhangs. Six landscapes | In the game |
| 6 | Pierced limestone: cream, with holes one can see through | `rock-limestone-round`, `-tall`, `-arch` | 0.6 × 0.5, up to 0.8 high | White karst. Later cenote, ruins and grotto | In the game |
| 7 | Basalt columns: six-sided, uneven tops | `rock-basalt-cluster`, `-low`, `-broken` | 0.58 × 0.5 × 0.9, 0.35 and 0.2 | Basalt coast, Ash field, Coming storm | In the game |
| 8 | Pebble groups: 5 to 9 rounded stones as one piece | `rock-pebbles-a`, `-b`, `-c` | 0.5 × 0.4 × 0.12 | Fills the gap between big rocks and bare ground everywhere | In the game |
| 9 | Stone lantern, plain and a little mossy, with an open light chamber | `ornament-lantern` | 0.26 × 0.26 × 0.6 | Tea garden path. The first ornament | In the game |
| 10 | Stepping stones, three flat ones, single | `ornament-step-a`, `-b`, `-c` | 0.26 × 0.2 × 0.05 | Tea garden path, all gardens | In the game |
| 11 | Broken arch and wall in worn limestone blocks | `ornament-arch`, `ornament-wall`, `ornament-block` | Arch 0.8 × 0.25 × 0.95 | Ruined abbey, Moss temple, Sunken temple | In the game |
| 12 | Clay pots: upright, tipped over, broken | `ornament-pot-up`, `-tipped`, `-broken` | 0.24 × 0.24 × 0.24 | Potting bench, Walled garden | In the game |
| 13 | Shells: spiral, scallop, a small group | `ornament-shell-a`, `-b`, `-c` | 0.16 × 0.14 × 0.08 | All shores | In the game |
| 14 | Floating islands: turf on craggy rock, carried by thin roots with clear air below | `rock-island-wide`, `-small`, `-high` | 0.75, 0.47 and 0.45 wide. Tops at 0.6, 0.45 and 0.95 | Floating islands | In the game |

## Notes for making them

- **Tall pieces** go beyond the 0.55 high in STYLE.md on purpose. They have to pass through the neck at normal size, so nothing is wider than 1.5 in any direction. Up to 3,500 triangles is fine.
- **Ledges and tops** should be real, nearly level places. The game rests things on whatever the triangles are.
- **Colour belongs to the model.** The landscape does not tint rocks or wood, so red sandstone is its own look.
- **Foot:** a rock has to keep to an oval of 0.6 × 0.52 and wood to a bar of 1.12 × 0.26, because `OUTLINES` in `src/sim/items.ts` is set for each kind.

## Needed in the code first

- **A footprint for each model**, falling back to the one for its kind. Stumps, standing branches, stepping stones and arches don't fit the present two outlines. Until this exists, 3, 4 and 9 to 13 can be made but not placed properly.
- **An `ornament` kind**, stiff like a rock, with its own sound on landing.
- **Old saves need nothing**, because each item already stores its model's name.
