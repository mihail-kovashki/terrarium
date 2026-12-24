"""
Makes the glass jar and exports it as a GLB. This script is the source of truth.

  blender --background --factory-startup --python assets-src/jar.py -- \
      --glb public/models/jar.glb

The shape follows the numbers in src/sim/jar.ts, which decide where things fit,
so the two cannot drift apart. The glass is then made to look blown by hand: a
rolled lip, a collar at the neck, a heavy foot, and slow waves in the wall that
bend the reflections. Its look comes from src/render/glass.ts, so
the file holds only the surface.

Afterwards, scripts/pack-glass.mjs packs it into a quarter of the size.
"""
import argparse
import os
import re
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.append(HERE)
from kit import fractal, only  # noqa: E402

AROUND = 128
SEED = 71
# The surface keeps this close to the shape in jar.ts, apart from the lip and collar.
CLOSE = 0.014

source = open(os.path.join(HERE, "..", "src", "sim", "jar.ts")).read()
WALL, BODY, CORNER, SHOULDER_START, SHOULDER_END, NECK, RIM = (
    float(re.search(rf"^const {name} = ([\d.]+);", source, re.M).group(1))
    for name in ("WALL", "BODY_RADIUS", "CORNER", "SHOULDER_START", "SHOULDER_END", "NECK_RADIUS", "RIM_HEIGHT")
)


def outside(y):
    """The radius of the outside at a height, as outerProfile() in jar.ts has it."""
    if y < CORNER:
        return BODY - CORNER + np.sqrt(max(CORNER**2 - (CORNER - y) ** 2, 0))
    if y < SHOULDER_START:
        return BODY
    t = min((y - SHOULDER_START) / (SHOULDER_END - SHOULDER_START), 1)
    return BODY + (NECK - BODY) * t * t * (3 - 2 * t)


def profile():
    """From the middle of the base, up the outside and over the lip: radius, height and how much it may wave."""
    points = [(r, 0.018 * (1 - (r / 0.8) ** 2), 0) for r in np.linspace(0, 0.8, 7)]
    points += [
        (BODY - CORNER + np.sin(a) * CORNER, CORNER - np.cos(a) * CORNER, np.sin(a)) for a in np.linspace(0, np.pi / 2, 12)
    ]
    points += [(outside(y), y, 1) for y in np.linspace(CORNER, SHOULDER_START, 22)[1:]]
    points += [(outside(y), y, 1) for y in np.linspace(SHOULDER_START, SHOULDER_END, 22)[1:]]
    bead = WALL * 0.78
    middle, top = NECK - WALL / 2, RIM - bead
    points += [(NECK, y, 0.6) for y in np.linspace(SHOULDER_END, top - bead, 6)[1:]]
    points += [
        (middle + np.cos(a) * bead * 1.12, top + np.sin(a) * bead, 0.35) for a in np.linspace(-0.75, np.pi + 0.75, 18)
    ]
    return np.array(points)


def bump(y, at, wide):
    return np.exp(-(((y - at) / wide) ** 2))


def build():
    line = profile()
    angle = np.linspace(0, 2 * np.pi, AROUND, endpoint=False)
    r, y, loose = (np.repeat(line[:, k][:, None], AROUND, 1) for k in range(3))
    x, z = np.cos(angle)[None], np.sin(angle)[None]
    place = np.stack([x * r, z * r, y], -1).reshape(-1, 3)
    # Long waves up the wall, as glass has when it is turned while it cools.
    waves = fractal(place * np.array([3.4, 3.4, 1.5]), SEED, 2) * 0.019
    turned = fractal(place * np.array([1.1, 1.1, 6.0]), SEED + 9, 2) * 0.0065
    drift = CLOSE * np.tanh((waves + turned) / CLOSE)
    # Less inwards, because the soil is drawn almost out to the glass.
    drift = np.where(drift < 0, drift * 0.5, drift).reshape(r.shape) * loose
    wall = np.arange(len(line)) < len(line) - 18
    # A collar where the neck begins, and a foot that is a little heavier.
    shape = (bump(y, SHOULDER_END + 0.015, 0.022) * 0.013 + bump(y, 0.13, 0.05) * 0.011) * wall[:, None]
    r = r + drift + shape
    points = np.stack([x * r, z * r, y], -1)

    faces = []
    for row in range(len(line) - 1):
        for k in range(AROUND):
            n = (k + 1) % AROUND
            a, b = row * AROUND + k, row * AROUND + n
            faces.append((a, a + AROUND, b + AROUND, b) if row else (a, a + AROUND, b + AROUND))
    mesh = bpy.data.meshes.new("jar")
    mesh.from_pydata(points.reshape(-1, 3).tolist(), [], faces)
    obj = bpy.data.objects.new("jar", mesh)
    bpy.context.collection.objects.link(obj)
    only(obj)
    # The rings of the first row are all one point.
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=1e-6)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode="OBJECT")

    away = np.abs(drift + shape)[wall].max()
    print("JAR furthest from jar.ts", round(float(away), 4))
    assert away < WALL / 2, "the glass strays too far from the shape in jar.ts"
    return obj


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--glb", required=True)
    options = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    jar = build()
    only(jar)
    jar.data.shade_smooth()
    jar.data.calc_loop_triangles()
    print("JAR", len(jar.data.loop_triangles), "triangles", np.array(jar.bound_box).max(0).round(3))
    os.makedirs(os.path.dirname(os.path.abspath(options.glb)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(options.glb),
        export_format="GLB",
        use_selection=True,
        export_texcoords=False,
        export_materials="NONE",
        export_yup=True,
    )


main()
