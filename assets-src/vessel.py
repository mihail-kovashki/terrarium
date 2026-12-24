"""
Makes the glass of the other vessels, following their shapes in src/sim/roundVessels.ts.

  python3 assets-src/build.py --vessels

The glass is blown by hand like the jar in jar.py: a rolled lip and slow waves
that bend the reflections. A cork or a wooden base is a second part, named
"trim", with its own colours. The look of the glass is in src/render/glass.ts.

Afterwards, scripts/pack-glass.mjs packs them into a third of the size.
"""
import argparse
import json
import os
import sys

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import bake, fractal, linear, only, simplified, smoothstep  # noqa: E402
from solids import ball, carve, cut, finish, join, ring, turned  # noqa: E402

AROUND, SEED, WALL = 128, 71, 0.055


def line_of(shape, name):
    """The outside from the middle of the base to the rim, evenly divided: radius, height, and how much it may wave."""
    outer = np.array(shape["outer"], float)
    foot = [(r, 0.018 * (1 - (r / 0.9) ** 2), 0) for r in np.linspace(0, 0.88, 7)]
    side = outer[2:]
    step = np.linalg.norm(np.diff(side, axis=0), axis=1)
    along = np.r_[0, np.cumsum(step)]
    at = np.linspace(0, along[-1], int(along[-1] / 0.05))
    r, y = np.interp(at, along, side[:, 0]), np.interp(at, along, side[:, 1])
    loose = np.clip((y - 0.05) / 0.2, 0, 1)
    if name == "bell":
        # Closed at the top, with a knob to lift it by.
        top = y[-1]
        keep = r > 0.075
        points = list(zip(r[keep], y[keep], loose[keep] * np.clip(r[keep] / 0.6, 0, 1)))
        knob = [(0.052, top + 0.004), (0.045, top + 0.03), (0.062, top + 0.055), (0.098, top + 0.085), (0.115, top + 0.125), (0.10, top + 0.168), (0.06, top + 0.196), (0.0, top + 0.205)]
        fine = np.linspace(0, len(knob) - 1, 30)
        points += [(np.interp(t, range(len(knob)), [k[0] for k in knob]), np.interp(t, range(len(knob)), [k[1] for k in knob]), 0) for t in fine]
        return np.array(foot + points), 0
    bead = WALL * (1.05 if name == "bottle" else 0.8)
    middle, high = r[-1] - WALL / 2, y[-1] - bead
    low = y < high - bead * 0.6
    points = list(zip(r[low], y[low], loose[low]))
    lip = [(middle + np.cos(a) * bead * 1.12, high + np.sin(a) * bead, 0.3) for a in np.linspace(-0.75, np.pi + 0.75, 18)]
    return np.array(foot + points + lip), 18


def glass(shape, name):
    line, lip = line_of(shape, name)
    angle = np.linspace(0, 2 * np.pi, AROUND, endpoint=False)
    r, y, loose = (np.repeat(line[:, k][:, None], AROUND, 1) for k in range(3))
    x, z = np.cos(angle)[None], np.sin(angle)[None]
    place = np.stack([x * r, z * r, y], -1).reshape(-1, 3)
    seed = SEED + 13 * len(name)
    waves = fractal(place * np.array([3.4, 3.4, 1.5]), seed, 2) * 0.019 + fractal(place * np.array([1.1, 1.1, 6.0]), seed + 9, 2) * 0.0065
    drift = 0.014 * np.tanh(waves / 0.014)
    # Less inwards, because the ground is drawn almost out to the glass.
    drift = np.where(drift < 0, drift * 0.5, drift).reshape(r.shape) * loose
    r = r + drift + np.exp(-(((y - 0.13) / 0.05) ** 2)) * 0.011 * (loose > 0)
    points = np.stack([x * r, z * r, y], -1)
    faces = []
    for row in range(len(line) - 1):
        for k in range(AROUND):
            a, b = row * AROUND + k, row * AROUND + (k + 1) % AROUND
            faces.append((a, a + AROUND, b + AROUND, b))
    mesh = bpy.data.meshes.new("glass")
    mesh.from_pydata(points.reshape(-1, 3).tolist(), [], faces)
    obj = bpy.data.objects.new("glass", mesh)
    bpy.context.collection.objects.link(obj)
    only(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=1e-6)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    mesh.shade_smooth()
    return obj


def wooden_base(shape):
    """A turned plate of dark wood with a groove that the bell stands in."""
    low = shape["table"]
    plate = turned([(1.36, low), (1.40, low + 0.02), (1.40, low + 0.055), (1.365, low + 0.075), (1.365, low + 0.10), (1.33, 0.03), (1.255, 0.045)], 0.006)
    hollow = turned([(1.215, -0.004), (1.215, 0.2)], 0.0)
    feet = [ball((0.12, 0.12, 0.03), (np.cos(a) * 1.1, np.sin(a) * 1.1, low + 0.012)) for a in np.arange(3) * 2.094]
    obj, p, out = carve(cut(join(plate, *feet, soft=0.01), hollow), (-1.44, -1.44, low - 0.03), (1.44, 1.44, 0.07), 0.013, 1)
    across = p @ np.array([0.18, 0.98, 0.05])
    along = p @ np.array([0.98, -0.18, 0.0])
    bent = across + fractal(np.c_[along * 0.7, across * 2.2, p[:, 2]], SEED, 3) * 0.10
    rings = np.sin(bent * 62 + fractal(np.c_[along * 1.6, across * 6, p[:, 2] * 5], SEED + 1, 3) * 3)
    pores = fractal(np.c_[along * 7, across * 95, p[:, 2] * 60], SEED + 2, 3)
    worn = fractal(p * 5, SEED + 3, 3)
    tone = 0.45 + rings * 0.16 + pores * 0.32 + worn * 0.28
    dark, light = linear("#38251a"), linear("#7d5a3e")
    colour = dark + (light - dark) * np.clip(tone, 0, 1)[:, None]
    return finish(obj, p + out * (pores * 0.0016 + worn * 0.002)[:, None], colour)


def cork(shape):
    r, y = shape["inner"][-1]
    body = turned([(r - 0.012, y - 0.17), (r + 0.004, y - 0.02), (r + 0.030, y + 0.10), (r + 0.026, y + 0.15)], 0.008)
    obj, p, out = carve(body, (-r - 0.1, -r - 0.1, y - 0.22), (r + 0.1, r + 0.1, y + 0.2), 0.0055, 1)
    grain = fractal(p * 34, SEED, 4)
    pits = smoothstep(0.38, 0.62, fractal(p * np.array([46, 46, 26]), SEED + 1, 3))
    fine = fractal(p * 120, SEED + 2, 2)
    tone = 0.6 + grain * 0.4 + fine * 0.3 - pits * 0.75
    dark, light = linear("#6f4d31"), linear("#c49a6c")
    colour = dark + (light - dark) * np.clip(tone, 0, 1)[:, None]
    return finish(obj, p + out * (grain * 0.003 - pits * 0.009)[:, None], colour)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--name", required=True)
    parser.add_argument("--shapes", required=True, help="file written by profiles.mjs")
    parser.add_argument("--glb", required=True)
    options = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    shape = json.load(open(options.shapes))[options.name]

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.engine = "CYCLES"
    bpy.context.scene.cycles.device = "CPU"
    parts = []
    made = {"bell": wooden_base, "bottle": cork}.get(options.name)
    if made:
        high = made(shape)
        low = simplified(high, "trim", 5200 if options.name == "bell" else 1600)
        bake(high, low, 1024 if options.name == "bell" else 512, 0.7, 0.02)
        bpy.data.objects.remove(high)
        parts.append(low)
    parts.append(glass(shape, options.name))
    bpy.ops.object.select_all(action="DESELECT")
    for part in parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = parts[-1]
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(options.glb), export_format="GLB", use_selection=True,
        export_image_format="WEBP", export_image_quality=80, export_yup=True,
    )


main()
