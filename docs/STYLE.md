# Style

What a Blender model has to keep to. Plants are made in code and keep to the palettes and the plant budget below.

- **Look:** natural and calm, a little softer than real. Surface detail comes from texture, and nothing is glossy or outlined.
- **Scale:** one unit is ten centimetres. A model's foot is a little below y = 0, so that it sits in the soil.
- **Space:** `LIMITS` in `assets-src/build.py` says how much room each kind may take. Every model has its own footprint, measured when it is built, which keeps it inside the glass.
- **Budget:** about 2,400 triangles for a rock, with one colour and one normal texture of 1024 × 1024 as WebP. A file stays under 0.5 MB.
- **Material:** roughness about 0.88 and no metal. Some of the shade in cracks is painted into the colour, because the game's lights cannot reach it.
- **Colour:** muted, so that the plants stay the brightest thing in the jar.

## Windows and menus

- **Leaving:** a window that lies over the jar has a × in its corner. A mode in which the jar itself is used, such as taking a picture, has Done in its bar. There is no third way.
- **One voice:** only one line speaks to the player at a time, and none while a menu or a window is open (`src/app/quiet.ts`). It stands above whatever a tool shows, and never under it.

## Landscapes

Starting colours, from the mock-ups the owner saw on 2026-12-23. Each may be adjusted when its landscape is built, with a picture for the owner. The forest is built, and `src/landscapes/forest.ts` has its exact values.

| | Mossy forest | Dry sands | Highlands |
|---|---|---|---|
| Backdrop | `#cfd3c4` | `#e6d8c0` | `#cfd8dd` |
| Main light | `#f3f0d2`, soft, from the front right | `#ffdba8`, strong and low, from the right | `#f2f4f6`, soft, from the front left |
| Ground | `#43322a` | `#c7a678` | `#3a322c` with mossy green patches |
| Seen through the glass | Grey pebbles at the bottom, `#4f5049` to `#a09c8f` | Bands of rust, ochre and cream | Blue-grey gravel at the bottom |
| Rock | River | Layered | Craggy |
| Wood | Dark brown with moss | Pale, warm grey | Cool grey |
| Plants | Fresh greens | Grey-green, dry gold, a touch of dusty pink | Olive green, muted purple |

## Plants

- **Budget:** at most 6,000 triangles for a mature plant. The moss, fern and vine have about 3,700 to 5,700. Each is drawn twice, once for its shadow, so 30 of them stay near the 300,000 a frame measured in `docs/DECISIONS.md`.

## Jar

`assets-src/jar.py` makes the one jar for all landscapes. It reads its measurements from `src/sim/jar.ts`, and stops if the glass strays from them by more than half the thickness of the wall. The file holds only the surface, about 21,000 triangles, and `src/render/glass.ts` gives it its look.

```
blender --background --factory-startup --python assets-src/jar.py -- --glb public/models/jar.glb
```

- **Making one:** `src/sim/shapes/kit.ts` has stems, leaves and turned bodies to build with, and `shapes/tuft.ts` grows any grass from a few numbers. A mature plant is at most about 0.75 across and 0.9 high at normal size. It has to look good from every side and from above, and already be recognisable on the day it is planted.
- **Colour:** real plants are never one flat colour. Vary it from root to tip, between leaves and between seeds, and keep it muted.

## Wood

`assets-src/wood.py` makes three finishes (forest, driftwood, root) in two shapes each (long, short).

- **Budget:** about 3,000 triangles, with the same textures as a rock.

## Building models

`assets-src/build.py` builds models with Blender, checks them against the limits for their kind, draws their small pictures and writes `src/sim/models.json`, the list the game reads.

```
python3 assets-src/build.py                          # whatever is missing
python3 assets-src/build.py rock-river               # one family again
python3 assets-src/build.py rock-river --draft /tmp  # quick pictures only
python3 assets-src/build.py --check                  # only check, and write the list
```

- A family is one look in a few shapes, listed under `FAMILIES` at the top of its script. The script needs a function that makes the finely detailed model. `assets-src/kit.py` does the rest.
- Each family has a small picture in `public/thumbs`, and so has each of its shapes. `build.py --pictures` draws the missing ones.
- Models are named `kind-look-shape`. A name that has been released is never changed or removed, because saved jars hold it.
- To give a released model better looks, build it with `--into FOLDER`, keep its outline and height, and run `python3 assets-src/lying.py RELEASED.glb BETTER.glb`. The new file then holds the old shape for things to lie on, so that nothing moves in saved jars.
- Judge them in the game's light: `/models.html?names=rock-river,wood-forest` on the dev server.
- `assets-src/rock.py` makes the river, craggy and layered rocks.

## Playing differently

- Sizes of text are in `rem`, so that they follow the size somebody set in their browser. 13 px is `0.8125rem`.
- White on green uses `#61734e`, and the lightest grey for words is `#6b695c`, or `#5d5b4f` on a tray over the picture. All of them reach 4.5 to 1.
- What had the focus before a window opened gets it back when it closes (`src/app/focusTrail.ts`). A new window needs nothing for that, but moves the focus into itself when `isTabbing()`.
- What is chosen says so with `aria-pressed` or `aria-current`. `src/contrast.css` draws a line around it for who asked for more contrast.
