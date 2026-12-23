"""
Blocks and shards of lake ice: deep blue inside, white where it is bruised, with snow on top.

  python3 assets-src/build.py rock-ice
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, fractal, linear, noise, run, smoothstep  # noqa: E402
from solids import below, box, carve, common, finish, join, moved  # noqa: E402

FAMILIES = [
    {"kind": "rock", "look": "ice", "label": "Ice", "shapes": ["block", "shards", "slabs"], "triangles": 2600, "cage": 0.014, "roughness": 0.28, "quality": 84},
]


def chunk(half, at, turn, tip, seed, cuts=7, most=0.9):
    """A split piece of ice: flat faces that meet in sharp edges."""
    random = np.random.default_rng(seed)
    half = np.array(half, float)
    sides = [box(half, round=0.003)]
    for _ in range(cuts):
        out = random.normal(size=3) * np.array([1, 1, 0.55])
        out /= np.linalg.norm(out)
        sides.append(below(out, np.abs(out) @ half * random.uniform(0.62, most)))
    solid = moved(common(*sides), degrees=turn)
    axis, degrees = tip
    return moved(solid, at, axis, degrees)


SHAPES = {
    "block": [
        ((0.21, 0.17, 0.20), (-0.04, 0.03, 0.12), 14, ((1, 0.4, 0), 6), 3, 7, 0.92),
        ((0.10, 0.09, 0.105), (0.20, -0.10, 0.045), 38, ((0.3, 1, 0), 13), 5, 6, 0.9),
        ((0.075, 0.06, 0.055), (-0.17, -0.17, 0.02), -20, ((1, 1, 0), 10), 8, 6, 0.9),
    ],
    "shards": [
        ((0.115, 0.05, 0.47), (-0.03, 0.05, 0.33), 12, ((0.2, 1, 0), 9), 21, 8, 0.86),
        ((0.09, 0.042, 0.35), (0.125, -0.01, 0.23), -24, ((0.1, 1, 0), 24), 24, 8, 0.86),
        ((0.085, 0.040, 0.30), (-0.165, 0.0, 0.19), 34, ((0.25, -1, 0), 24), 27, 8, 0.86),
        ((0.07, 0.035, 0.19), (0.03, -0.12, 0.11), 6, ((1, 0.2, 0), 22), 29, 7, 0.88),
        ((0.05, 0.045, 0.06), (0.22, -0.12, 0.02), 50, ((1, 0, 0), 14), 31, 6, 0.9),
    ],
    "slabs": [
        ((0.27, 0.21, 0.036), (0.0, 0.02, 0.0), 8, ((1, 0.3, 0), 2), 41, 6, 0.94),
        ((0.20, 0.17, 0.034), (-0.05, 0.01, 0.085), 44, ((0.4, 1, 0), 9), 44, 6, 0.92),
        ((0.17, 0.12, 0.032), (0.07, 0.0, 0.165), -18, ((0.2, 1, 0), -16), 47, 6, 0.92),
        ((0.11, 0.10, 0.030), (0.20, -0.14, 0.045), 26, ((0.6, 1, 0), 27), 49, 6, 0.92),
    ],
}


def detailed(look, shape, draft):
    parts = [chunk(*part) for part in SHAPES[shape]]
    seed = 500 + 40 * list(SHAPES).index(shape)
    solid = join(*parts, soft=0.004)
    obj, p, out = carve(solid, (-0.34, -0.29, -0.09), (0.34, 0.29, 0.86), 0.0036, 1, draft)
    up = out[:, 2]
    # Light is lost where there is a lot of ice behind the surface, and scattered near an edge.
    deep = np.clip(-solid(p - out * 0.055) / 0.055, 0, 1)
    edge = 1 - np.clip(-solid(p - out * 0.018) / 0.018, 0, 1)
    veil = fractal(p * np.array([7, 7, 4]) + fractal(p * 3, seed, 2)[:, None], seed + 1, 4)
    # Flat cracks inside, seen as white sheets at their own angles.
    sheets = np.zeros(len(p))
    random = np.random.default_rng(seed)
    for k in range(5):
        toward = random.normal(size=3)
        toward /= np.linalg.norm(toward)
        across = p @ toward - random.uniform(-0.15, 0.25) + fractal(p * 5, seed + 5 + k, 3) * 0.03
        sheets = np.maximum(sheets, np.exp(-((across / 0.006) ** 2)) * smoothstep(-0.1, 0.3, fractal(p * 6, seed + 12 + k, 2)))
    # Bubbles froze as they rose, one above the other.
    cells = p * np.array([70, 70, 38])
    bubbles = smoothstep(0.42, 0.62, noise(cells, seed + 20)) * smoothstep(0.05, 0.3, fractal(p * np.array([8, 8, 3]), seed + 21, 2))
    frost = fractal(p * 60, seed + 22, 3)
    small, own, _ = chips(p * np.array([15, 15, 11]), seed + 23)

    blue, pale, white = linear("#3f7f9d"), linear("#a5cfdb"), linear("#eaf3f4")
    colour = pale + (blue - pale) * np.clip(deep * 0.85 + veil * 0.45 - 0.12, 0, 1)[:, None]
    colour += (white - colour) * np.clip(edge * 0.75 + sheets * 0.7 + bubbles * 0.55 + (own - 0.5) * 0.12 + frost * 0.10, 0, 1)[:, None]
    # Snow stays on what is level, and drifts against the foot.
    snow = smoothstep(0.70, 0.88, up + fractal(p * 11, seed + 24, 3) * 0.28) + smoothstep(0.035, -0.01, p[:, 2] + fractal(p * 8, seed + 25, 2) * 0.03)
    snow = np.clip(snow, 0, 1)
    colour += (linear("#f3f5f4") - colour) * snow[:, None]
    relief = small * 0.0035 * (1 - snow) + frost * 0.0006 + veil * 0.0015 + snow * (0.009 + fractal(p * 16, seed + 26, 3) * 0.004)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.6)
