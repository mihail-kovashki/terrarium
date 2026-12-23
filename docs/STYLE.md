# Style

What a Blender model has to keep to. The palette for each type of terrarium is still to come.

- **Look:** natural and calm, a little softer than real. Surface detail comes from texture, and nothing is glossy or outlined.
- **Scale:** one unit is ten centimetres. A model's foot is a little below y = 0, so that it sits in the soil.
- **Space:** a rock stays within about 0.6 × 0.52 on the ground and 0.55 high. `OUTLINES` in `src/sim/items.ts` keeps it inside the glass.
- **Budget:** about 2,400 triangles for a rock, with one colour and one normal texture of 1024 × 1024 as WebP. A file stays under 0.5 MB.
- **Material:** roughness about 0.88 and no metal. Some of the shade in cracks is painted into the colour, because the game's lights cannot reach it.
- **Colour:** muted, so that the plants stay the brightest thing in the jar.

## Rocks

`assets-src/rock.py` makes three looks (river, craggy, layered) in three shapes each (round, tall, flat). To rebuild one:

```
blender --background --factory-startup --python assets-src/rock.py -- --look river --shape tall --glb public/models/rock-river-tall.glb
```

Add `--draft --render <folder>` instead of `--glb` for a quick picture. Open the game with `?rock=river`, `craggy`, `layered` or `all` to see them.
