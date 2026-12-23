"""
Makes a rock and exports it as a GLB. This script is the source of truth.

  python3 assets-src/build.py rock-river

A finely detailed rock is built from numbers, simplified to a few thousand
triangles, and its detail is baked into a colour and a normal texture.
One unit is ten centimetres, as in the game. Every rock fits the space the game
sets aside for one, 0.6 wide and 0.52 deep, and its foot is a little below the ground.
"""
import os
import sys

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, coloured, fractal, hashed, linear, run, smoothstep  # noqa: E402

FAMILIES = [
    {"kind": "rock", "look": "river", "label": "River stone", "shapes": ["round", "tall", "flat"], "triangles": 2400, "quality": 88},
    {"kind": "rock", "look": "craggy", "label": "Craggy rock", "shapes": ["round", "tall", "flat"], "triangles": 2400, "quality": 88},
    {"kind": "rock", "look": "red", "label": "Red sandstone", "shapes": ["round", "tall", "flat", "peak"], "triangles": 2600},
    {"kind": "rock", "look": "layered", "label": "Layered rock", "shapes": ["round", "tall", "flat"], "triangles": 2400, "quality": 88},
]

# Half the width, depth and height (z is up in Blender), and a step added to the look's seed.
SHAPES = {
    "round": (np.array([0.30, 0.26, 0.23]), 0),
    "tall": (np.array([0.215, 0.20, 0.33]), 300),
    "flat": (np.array([0.31, 0.26, 0.135]), 600),
    "peak": (np.array([0.27, 0.235, 0.60]), 900),
}

# Turns the folds of the craggy rock away from upright.
TILT = np.array([[0.82, 0.12, -0.56], [-0.2, 0.98, -0.08], [0.54, 0.18, 0.82]])

LOOKS = {
    # Worn round by water. Closest to the first rock, with real surface.
    "river": dict(seed=11, planes=9, hardness=8, near=0.72, dark="#4f4d48", light="#a39c8e", accent="#c9c2b2"),
    # Broken and creased, blue-grey with pale veins, like aquascaping stone.
    "craggy": dict(seed=5, planes=17, hardness=60, near=0.62, dark="#41464a", light="#8d9496", accent="#d6d8d4"),
    # Sandstone in tilted layers, some softer than others.
    "layered": dict(seed=23, planes=12, hardness=44, near=0.64, dark="#65564a", light="#ab9880", accent="#c9b697"),
    # Desert rock in rust, plum and cream, rounded by wind and sand.
    "red": dict(seed=131, planes=13, hardness=30, near=0.60, dark="#6a382c", light="#b4714f", accent="#cfa57e", other={"tall": 17}),
}


def sculpt(directions, look, name, shape):
    """Where the surface is in each direction, and its colour."""
    half, step = SHAPES[shape]
    seed = look["seed"] + step + look.get("other", {}).get(shape, 0)
    random = np.random.default_rng(seed)
    warp = np.stack([fractal(directions * 1.4 + 5 * k, seed + 100 + k, 3) for k in range(3)], -1)
    d = directions + warp * 0.16
    d /= np.linalg.norm(d, axis=1, keepdims=True)

    normals = random.normal(size=(look["planes"], 3))
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    depths = look["near"] + random.random(look["planes"]) * 0.28
    power = look["hardness"]
    total = np.ones(len(d))
    for normal, depth in zip(normals, depths):
        total += np.maximum(d @ normal / depth, 0) ** power
    base = directions * (total ** (-1 / power))[:, None]
    p = base * half
    dark, light, accent = (linear(look[k]) for k in ("dark", "light", "accent"))

    if name == "river":
        broad = fractal(p * 4.5, seed + 1, 2)
        worn = fractal(p * 15, seed + 2, 3)
        grain = fractal(p * 70, seed + 3, 3)
        speck = chips(p * 60, seed + 4)[1]
        relief = broad * 0.014 + worn * 0.0022 + grain * 0.0009
        tone = 0.5 + broad * 0.25 + worn * 0.38 + grain * 0.3 + (speck - 0.5) * 0.16
        vein = np.zeros(len(p))
        for k, (toward, at, width) in enumerate((((0.5, 0.25, 0.83), 0.035, 0.0032), ((-0.62, 0.4, 0.67), -0.04, 0.0018))):
            bent = p @ np.array(toward) - at + fractal(p * 6, seed + 10 + k, 4) * 0.03
            broken = smoothstep(-0.35, 0.15, fractal(p * 10, seed + 14 + k, 3))
            vein = np.maximum(vein, np.exp(-((bent / width) ** 2)) * broken * 0.6)
    elif name == "craggy":
        bent = p + np.stack([fractal(p * 6 + 9 * k, seed + 40 + k, 3) for k in range(3)], -1) * 0.03
        big, id_big, edge_big = chips(bent * 4.2, seed + 1)
        small, id_small, _ = chips(bent * np.array([11, 11, 8]), seed + 2)
        folds = fractal(bent @ TILT * np.array([16, 16, 5]), seed + 3, 4, ridged=True)
        grain = fractal(p * 48, seed + 4, 3)
        crack = smoothstep(0.05, 0.0, edge_big) * smoothstep(0.0, 0.3, fractal(p * 5, seed + 5, 2))
        relief = big * 0.05 + small * 0.011 + folds * 0.009 + grain * 0.0022 - crack * 0.012
        tone = 0.42 + (id_big - 0.5) * 0.12 + (id_small - 0.5) * 0.16 + folds * 0.42 + grain * 0.3 - crack * 0.4
        vein = np.zeros(len(p))
        for k, (toward, at, width) in enumerate((((0.75, 0.2, 0.63), 0.05, 0.0042), ((0.7, 0.35, 0.62), -0.03, 0.0022), ((-0.5, 0.6, 0.62), 0.0, 0.0018))):
            across = bent @ np.array(toward) - at + fractal(p * 7, seed + 10 + k, 4) * 0.035
            broken = smoothstep(-0.25, 0.2, fractal(p * 9, seed + 14 + k, 3))
            vein = np.maximum(vein, np.exp(-((across / width) ** 2)) * broken * 0.85)
    elif name == "red":
        tilt = np.array([0.09, -0.05, 0.99])
        flow = p @ tilt + fractal(p * 3.2, seed + 1, 2) * 0.03 + fractal(p * 11, seed + 7, 3) * 0.009
        # Thick beds of different hardness, each with fine lines in it that run at their own angle.
        beds = flow / 0.047 + fractal(np.c_[p[:, :2] * 0 + 3, flow * 9], seed + 8, 2) * 1.4
        layer = np.floor(beds)
        within = beds - layer
        strength = lambda n: hashed(np.stack([n, n * 0, n * 0], -1), seed + 9)
        edge = smoothstep(0.7, 1.0, within)
        hard = strength(layer) * (1 - edge) + strength(layer + 1) * edge
        side = smoothstep(0.93, 0.6, np.abs(directions @ tilt))
        lean = (strength(layer + 70) - 0.5) * 0.9
        lines = np.sin((flow + (p[:, 0] + p[:, 1] * 0.6) * lean * 0.35) * 540 + fractal(p * 14, seed + 5, 3) * 5.5) * smoothstep(-0.3, 0.3, fractal(p * 8, seed + 12, 2))
        worn = fractal(p * np.array([9, 9, 14]), seed + 3, 4)
        grain = fractal(p * 75, seed + 4, 3)
        hollow = smoothstep(0.30, 0.62, fractal(p * np.array([11, 11, 20]), seed + 6, 3)) * side
        seam = np.exp(-(((within - 0.88) / 0.07) ** 2)) * side
        big, id_big, edge_big = chips(p * np.array([4.6, 4.6, 2.8]), seed + 2)
        small, id_small, _ = chips(p * np.array([13, 13, 11]), seed + 11)
        crack = smoothstep(0.045, 0.0, edge_big) * smoothstep(-0.05, 0.25, fractal(p * 5, seed + 13, 2))
        relief = (hard - 0.5) * 0.015 * side - seam * 0.0045 + lines * 0.0006 * side + worn * 0.010 - hollow * 0.012
        relief += big * 0.034 + small * 0.007 - crack * 0.010 + grain * 0.0014
        tone = 0.50 + (hard - 0.5) * 0.42 + lines * 0.07 + worn * 0.34 + grain * 0.28 + (id_big - 0.5) * 0.12 + (id_small - 0.5) * 0.12 - seam * 0.22 - hollow * 0.25 - crack * 0.4
        vein = smoothstep(0.72, 0.9, strength(layer + 40)) * (0.3 + 0.5 * side) * 0.7
    else:
        bedding = np.array([0.20, -0.10, 0.975])
        depth = p @ bedding / 0.021 + fractal(p * 3, seed + 1, 2) * 0.8 + fractal(p * 16, seed + 6, 3) * 0.28
        layer = np.floor(depth)
        within = depth - layer
        strength = lambda n: hashed(np.stack([n, n * 0, n * 0], -1), seed + 9)
        edge = smoothstep(0.62, 1.0, within)
        hard = strength(layer) * (1 - edge) + strength(layer + 1) * edge
        # Layers show on the sides and fade where the top follows one of them.
        side = smoothstep(0.88, 0.5, np.abs(directions @ bedding))
        seam = np.exp(-(((within - 0.84) / 0.1) ** 2)) * side
        big, id_big, _ = chips(p * np.array([4.5, 4.5, 3]), seed + 2)
        small, _, _ = chips(p * np.array([12, 12, 16]), seed + 7)
        grain = fractal(p * 55, seed + 4, 3)
        broad = fractal(p * 8, seed + 3, 4)
        relief = (hard - 0.5) * 0.017 * side - seam * 0.004 + big * 0.036 + small * 0.008 + broad * 0.007 + grain * 0.002
        tone = 0.47 + (hard - 0.5) * 0.5 * side + grain * 0.35 + broad * 0.3 - seam * 0.35
        vein = smoothstep(0.7, 0.95, strength(layer + 40)) * side * 0.4

    points = p + directions * relief[:, None]
    colour = dark + (light - dark) * np.clip(tone, 0, 1)[:, None]
    colour += (accent - colour) * np.clip(vein, 0, 1)[:, None]
    if name == "red":
        plum = smoothstep(0.55, 0.8, strength(layer + 90))[:, None] * 0.38
        colour += (colour.mean(1, keepdims=True) * np.array([1.25, 0.78, 0.92]) - colour) * plum
    # Slow drift between a warmer and a cooler grey keeps it from looking printed.
    drift = fractal(p * 4, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.10, 0.03, -0.07])
    # A stain where it has lain in the soil.
    stain = smoothstep(0.05, -0.09, (points[:, 2] + half[2] * 0.5 - 0.115) + drift[:, 0] * 0.04)[:, None] * 0.45
    colour += (linear("#4b382b") - colour) * stain
    # Keeps to the space the game sets aside for a rock.
    points[:, 2] += half[2] * 0.5
    return points, np.clip(colour, 0, 1)


def detailed(name, shape, draft):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=8 if draft else 9, radius=1)
    obj = bpy.context.object
    obj.name = "detailed"
    mesh = obj.data
    at = np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", at)
    at = at.reshape(-1, 3)
    at /= np.linalg.norm(at, axis=1, keepdims=True)
    points, colour = sculpt(at, LOOKS[name], name, shape)
    mesh.vertices.foreach_set("co", points.ravel())
    coloured(mesh, colour)
    return obj


run(FAMILIES, detailed, away=2.5)
