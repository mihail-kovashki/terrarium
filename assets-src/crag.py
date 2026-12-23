"""
Tall craggy rock: leaning blocks split along cracks, with level ledges that moss
and small things can stand on. The same stone as the craggy rocks in rock.py.

  python3 assets-src/build.py rock-crag
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, fractal, linear, run, smoothstep  # noqa: E402
from solids import below, box, carve, common, cut, finish, join, moved  # noqa: E402

FAMILIES = [
    {"kind": "rock", "look": "crag", "label": "Craggy peak", "shapes": ["peak", "ridge", "twin"], "triangles": 3400},
]


def block(size, at, turn, lean, seed, cuts=9):
    """A rough block standing at a place, with its corners struck off and its top left level."""
    random = np.random.default_rng(seed)
    half = np.array(size, float)
    sides = [box(half, round=0.004)]
    random_twist, sway = random.uniform(-22, 22), random.uniform(-0.05, 0.05, 2)
    for _ in range(cuts):
        out = random.normal(size=3) * np.array([1, 1, 0.5])
        out /= np.linalg.norm(out)
        reach = np.abs(out) @ half
        sides.append(below(out, reach * random.uniform(0.60, 0.84)))
    rough = common(*sides, soft=0.006)
    # Narrower towards the top, and twisted a little, so that nothing looks sawn.
    taper = random.uniform(0.30, 0.52)

    def solid(p):
        up = np.clip(p[:, 2] / (2 * half[2]) + 0.5, 0, 1)
        angle = np.radians(turn + (up - 0.5) * random_twist)
        grown = 1 / (1.12 - taper * up)
        x, y = p[:, 0] - (up - 0.5) * sway[0], p[:, 1] - (up - 0.5) * sway[1]
        c, s = np.cos(angle), np.sin(angle)
        return rough(np.stack([(x * c + y * s) * grown, (y * c - x * s) * grown, p[:, 2]], -1)) * 0.75

    # Leaned from its foot, so that the ledge at its top stays nearly level when it leans little.
    return moved(solid, (at[0], at[1], at[2] + half[2]), (lean[1], -lean[0], 0) if any(lean) else (0, 0, 1), np.hypot(*lean))


SHAPES = {
    # One leaning tooth, with two steps in front of it.
    "peak": ([
        ((0.135, 0.115, 0.50), (-0.02, 0.05, -0.09), 18, (7, 3), 3, 13),
        ((0.125, 0.10, 0.345), (0.125, 0.02, -0.09), -12, (-4, 2), 8, 9),
        ((0.12, 0.105, 0.215), (-0.145, -0.055, -0.09), 30, (2, -3), 12, 8),
        ((0.13, 0.085, 0.125), (0.06, -0.135, -0.09), 8, (0, -4), 21, 8),
        ((0.09, 0.08, 0.09), (0.20, -0.09, -0.09), 40, (0, 0), 27, 7),
    ], [(np.array([0.74, 0.42, 0.10]), 0.018, 0.0055)]),
    # A long wall that steps down to one side.
    "ridge": ([
        ((0.12, 0.10, 0.36), (-0.15, 0.03, -0.09), 10, (5, 1), 33, 10),
        ((0.115, 0.115, 0.29), (0.0, 0.02, -0.09), -14, (-2, 2), 35, 9),
        ((0.11, 0.10, 0.205), (0.13, 0.0, -0.09), 22, (3, -2), 38, 8),
        ((0.10, 0.09, 0.12), (0.215, -0.04, -0.09), 5, (0, 0), 41, 8),
        ((0.13, 0.075, 0.10), (-0.08, -0.13, -0.09), -8, (0, -3), 44, 8),
    ], [(np.array([0.8, 0.15, 0.12]), 0.055, 0.004)]),
    # Two pillars with a gap one can see through.
    "twin": ([
        ((0.095, 0.10, 0.46), (-0.125, 0.03, -0.09), 12, (-3, 1), 51, 11),
        ((0.10, 0.095, 0.37), (0.115, 0.01, -0.09), -20, (6, 0), 55, 10),
        ((0.20, 0.13, 0.135), (0.0, 0.0, -0.09), 4, (0, 0), 58, 9),
        ((0.11, 0.075, 0.085), (0.02, -0.15, -0.09), -15, (0, -5), 61, 8),
    ], []),
}


def detailed(look, shape, draft):
    blocks, cracks = SHAPES[shape]
    seed = 200 + 100 * list(SHAPES).index(shape)
    solid = join(*[block(*b) for b in blocks], soft=0.012)
    for toward, at, wide in cracks:
        n = toward / np.linalg.norm(toward)
        split = lambda p, n=n, at=at, wide=wide: np.abs(p @ n - at + fractal(p * 6, seed + 90, 2) * 0.02) - wide * smoothstep(0.05, 0.5, p[:, 2])
        solid = cut(solid, split, soft=0.006)
    obj, p, out = carve(solid, (-0.34, -0.29, -0.12), (0.34, 0.29, 0.97), 0.0045, 1, draft)
    up = out[:, 2]
    bent = p + np.stack([fractal(p * 6 + 9 * k, seed + k, 3) for k in range(3)], -1) * 0.02
    big, id_big, _ = chips(bent * np.array([5, 5, 3.2]), seed + 10)
    small, id_small, _ = chips(bent * np.array([13, 13, 8]), seed + 11)
    folds = fractal(bent * np.array([15, 15, 4.5]), seed + 12, 4, ridged=True)
    grain = fractal(p * 48, seed + 13, 3)
    level = smoothstep(0.6, 0.9, up)
    relief = big * 0.026 * (1 - 0.7 * level) + small * 0.010 * (1 - 0.6 * level) + folds * 0.006 * (1 - level) + grain * 0.0022

    dark, light, accent = linear("#3e4347"), linear("#8d9496"), linear("#d6d8d4")
    tone = 0.42 + (id_big - 0.5) * 0.14 + (id_small - 0.5) * 0.16 + folds * 0.34 + grain * 0.3 + level * 0.12
    colour = dark + (light - dark) * np.clip(tone, 0, 1)[:, None]
    vein = np.zeros(len(p))
    for k, (toward, at, wide) in enumerate((((0.55, 0.2, 0.8), 0.18, 0.0042), ((0.5, 0.35, 0.78), 0.42, 0.0026), ((-0.6, 0.5, 0.62), 0.24, 0.0020))):
        across = bent @ np.array(toward) - at + fractal(p * 7, seed + 20 + k, 4) * 0.035
        vein = np.maximum(vein, np.exp(-((across / wide) ** 2)) * smoothstep(-0.25, 0.2, fractal(p * 9, seed + 24 + k, 3)) * 0.85)
    colour += (accent - colour) * vein[:, None]
    # Lichen on the weather side, and a little moss where a ledge holds rain.
    lichen = smoothstep(0.34, 0.5, fractal(p * 19, seed + 30, 3) + up * 0.12)[:, None] * 0.4
    colour += (linear("#a9ab8c") - colour) * lichen
    moss = smoothstep(0.62, 0.9, fractal(p * 8, seed + 31, 4) * 0.9 + up * 0.75)
    tufts = fractal(p * 125, seed + 32, 2) * 0.5 + 0.5
    colour += (linear("#26351a") + (linear("#6b8443") - linear("#26351a")) * tufts[:, None] - colour) * moss[:, None]
    relief += moss * (0.003 + tufts * 0.005)
    drift = fractal(p * 4, seed + 33, 2)[:, None]
    colour *= 1 + drift * np.array([0.08, 0.03, -0.06])
    stain = smoothstep(0.05, -0.04, p[:, 2] + drift[:, 0] * 0.04)[:, None] * 0.5
    colour += (linear("#4b382b") - colour) * stain
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.9)
