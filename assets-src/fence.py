"""
Old garden fences, grey and leaning, and split rails as in high pastures.

  python3 assets-src/build.py wood-fence
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from solids import below, box, carve, common, finish, join, moved, rod  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "fence", "label": "Old fence", "shapes": ["pickets", "broken", "gate"], "triangles": 3000, "cage": 0.010},
    {"kind": "wood", "look": "rails", "label": "Split rails", "shapes": ["zigzag", "post"], "triangles": 2600, "cage": 0.014},
]


def picket(x, height, lean=0.0, wide=0.036, broken=False, seed=0, y=0.0):
    """An upright board with a pointed or broken top. The pointed ones have a little variety in them."""
    random = np.random.default_rng(seed)
    half = (height + 0.10) / 2
    board = box((wide, 0.0095, half), (0, 0, half), 0.004)
    top = 2 * half
    if broken:
        cuts = [below((random.uniform(0.5, 0.9) * side, 0, 0.8), 0.8 * top - 0.012 * k) for k, side in enumerate((1, -1))]
        board = common(board, cuts[seed % 2])
    else:
        board = common(board, below((1, 0, 1.15), (wide * 0.35 + 1.15 * top) / 1.524 - 0.004), below((-1, 0, 1.15), (wide * 0.35 + 1.15 * top) / 1.524 - 0.004))
    board = moved(board, axis=(1, 0, 0), degrees=random.uniform(-2.5, 2.5))
    return moved(board, (x, y, -0.10), (0, 1, 0), lean)


def beam(a, b, thick=0.020, deep=0.013):
    """A flat rail from one point to another."""
    a, b = np.array(a, float), np.array(b, float)
    along = b - a
    turn = np.degrees(np.arctan2(along[2], along[0]))
    return moved(box((np.linalg.norm(along) / 2, deep, thick), round=0.005), (a + b) / 2, (0, 1, 0), -turn)


def post(x, height, thick=0.030, lean=0.0, y=0.0):
    half = (height + 0.12) / 2
    square = common(box((thick, thick, half), (0, 0, half), 0.007), below((0.5, 0.3, 1), (2 * half - 0.004) / 1.157))
    return moved(square, (x, y, -0.12), (0, 1, 0), lean)


def shapes(look, shape):
    if shape == "pickets":
        parts = [post(-0.43, 0.38, lean=-2), post(0.42, 0.36, lean=3)]
        heights = [0.33, 0.345, 0.325, 0.34, 0.33, 0.335, 0.32, 0.34]
        parts += [picket(-0.345 + 0.097 * k, h, lean, seed=k, y=-0.030) for k, (h, lean) in enumerate(zip(heights, (-2, 0, 1.5, -1, 0, 4, 1, 2)))]
        parts += [beam((-0.49, -0.006, 0.075), (0.48, -0.006, 0.085)), beam((-0.49, -0.006, 0.245), (0.48, -0.006, 0.225))]
    elif shape == "broken":
        parts = [post(-0.40, 0.36, lean=-7), post(0.10, 0.34, lean=2)]
        parts += [picket(-0.31, 0.32, -6, seed=11, y=-0.030), picket(-0.21, 0.20, -3, broken=True, seed=12, y=-0.030), picket(-0.10, 0.33, 2, seed=13, y=-0.030), picket(0.005, 0.12, 0, broken=True, seed=14, y=-0.030)]
        parts += [beam((-0.47, -0.006, 0.09), (0.16, -0.006, 0.07)), beam((-0.45, -0.006, 0.26), (0.02, -0.006, 0.215))]
        # What has fallen lies in front.
        lying = moved(picket(0, 0.30, seed=15), axis=(1, 0, 0), degrees=90)
        parts += [moved(lying, (0.28, 0.02, 0.006), (0, 0, 1), 62), moved(lying, (0.36, -0.09, 0.022), (0, 0, 1), 100)]
        parts.append(moved(beam((-0.16, 0, 0), (0.18, 0, 0)), (0.32, -0.02, 0.028), (0, 0, 1), 15))
    elif shape == "gate":
        parts = [post(-0.25, 0.50, 0.034, -2), post(0.25, 0.47, 0.034, 2)]
        parts += [picket(-0.165 + 0.082 * k, h, 2.5, 0.031, seed=20 + k, y=-0.014) for k, h in enumerate((0.30, 0.325, 0.335, 0.32, 0.30))]
        parts += [beam((-0.21, 0.008, 0.07), (0.21, 0.008, 0.055), 0.018), beam((-0.21, 0.008, 0.245), (0.21, 0.008, 0.232), 0.018), beam((-0.19, 0.010, 0.08), (0.19, 0.010, 0.225), 0.015, 0.010)]
    elif shape == "zigzag":
        parts = []
        for k in range(4):
            z = 0.02 + 0.078 * k
            wobble = [0.010, -0.012, 0.006, -0.004][k]
            parts.append(rod((-0.53, 0.09 + wobble, z), (0.05, -0.085, z + 0.012), 0.030, 0.024))
            parts.append(rod((-0.04, -0.085 + wobble, z + 0.039), (0.53, 0.08, z + 0.030), 0.024, 0.030))
        parts += [rod((0.0, -0.13, -0.10), (0.02, -0.01, 0.40), 0.022, 0.017), rod((0.02, 0.0, -0.10), (0.0, -0.14, 0.38), 0.020, 0.016)]
    else:
        parts = [rod((-0.36, 0.0, -0.12), (-0.375, 0.0, 0.40), 0.044, 0.037), rod((0.34, 0.01, -0.12), (0.37, 0.0, 0.36), 0.042, 0.036)]
        parts += [rod((-0.50, 0.005, 0.30), (0.52, -0.005, 0.25), 0.025, 0.021), rod((-0.47, 0.0, 0.165), (0.50, 0.0, 0.15), 0.022, 0.026)]
        parts.append(rod((-0.42, -0.085, 0.012), (0.25, -0.115, 0.004), 0.022, 0.026))
    return join(*parts)


def detailed(look, shape, draft):
    solid = shapes(look, shape)
    seed = 300 + 10 * ["pickets", "broken", "gate", "zigzag", "post"].index(shape)
    if look == "rails":
        # Split with wedges, so that they are more angular than round.
        round_ = solid
        solid = lambda p: round_(p) + 0.006 * fractal(p * np.array([3, 26, 26]), seed, 2)
    obj, p, out = carve(solid, (-0.57, -0.16, -0.13), (0.57, 0.16, 0.44), 0.0030, 1, draft)
    # Grain runs up the boards and along the rails: whichever way the surface is longest there.
    flat = smoothstep(0.55, 0.8, np.abs(solid(p + np.array([0.028, 0, 0])) - solid(p - np.array([0.028, 0, 0]))) / 0.028) if look == "fence" else np.zeros(len(p))
    level = np.abs(solid(p + np.array([0.04, 0, 0]))) + np.abs(solid(p - np.array([0.04, 0, 0])))
    tall = np.abs(solid(p + np.array([0, 0, 0.04]))) + np.abs(solid(p - np.array([0, 0, 0.04])))
    lies = smoothstep(-0.004, 0.012, tall - level)[:, None]
    upright, lying = np.array([75, 75, 5.5]), np.array([5.5, 75, 75])
    grain = fractal(p * upright, seed + 1, 4) * (1 - lies[:, 0]) + fractal(p * lying, seed + 2, 4) * lies[:, 0]
    lines = fractal(p * upright * 2.4, seed + 3, 2) * (1 - lies[:, 0]) + fractal(p * lying * 2.4, seed + 4, 2) * lies[:, 0]
    split = smoothstep(0.62, 0.86, fractal(p * upright * 0.55, seed + 5, 2, ridged=True) * (1 - lies[:, 0]) + fractal(p * lying * 0.55, seed + 6, 2, ridged=True) * lies[:, 0])
    worn = fractal(p * 7, seed + 7, 3)
    up = out[:, 2]

    dark, light = linear("#5a5147"), linear("#b3aa9b")
    tone = 0.58 + grain * 0.45 + lines * 0.25 + worn * 0.35 - split * 0.55 + up * 0.08 - flat * 0.03
    colour = dark + (light - dark) * np.clip(tone, 0, 1)[:, None]
    # A little of the old brown where the weather has not reached, lichen above, damp and moss below.
    colour += (linear("#7b5c40") - colour) * (smoothstep(0.12, 0.45, fractal(p * 5, seed + 8, 2)) * 0.45)[:, None]
    lichen = smoothstep(0.30, 0.44, fractal(p * 27, seed + 9, 3) + np.maximum(up, 0) * 0.14) * 0.6
    colour += (linear("#a8ad84") - colour) * lichen[:, None]
    moss = smoothstep(0.42, 0.74, fractal(p * 12, seed + 10, 3) * 0.8 + np.maximum(up, 0) * 0.35 + smoothstep(0.13, -0.01, p[:, 2]) * 0.45)
    tufts = fractal(p * 140, seed + 11, 2) * 0.5 + 0.5
    colour += (linear("#26351a") + (linear("#6b8443") - linear("#26351a")) * tufts[:, None] - colour) * moss[:, None]
    stain = smoothstep(0.045, -0.03, p[:, 2] + worn * 0.02)[:, None] * 0.55
    colour += (linear("#3d2d22") - colour) * stain
    relief = grain * 0.0014 + lines * 0.0004 - split * 0.0030 + worn * 0.0012 + moss * (0.0015 + tufts * 0.0030) + lichen * 0.0005
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.3)
