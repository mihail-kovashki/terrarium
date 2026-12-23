"""
Floating islands: turf on top, craggy rock below, and clear air under it. Thin
roots hang from the rock, and some reach the ground and carry it.

  python3 assets-src/build.py rock-island
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, fractal, linear, run, smoothstep  # noqa: E402
from limbs import Limb, grown, mix, ramp  # noqa: E402
from solids import carve, finish, join  # noqa: E402

FAMILIES = [
    {"kind": "rock", "look": "island", "label": "Floating island", "shapes": ["wide", "small", "high"], "triangles": 3450, "cage": 0.016, "quality": 82},
]

# How far across it is, how high its top is, and how far the rock reaches down.
SHAPES = {
    "wide": dict(seed=1201, half=(0.385, 0.335), top=0.60, deep=0.42, points=((0.05, 0.0, 1.0), (-0.19, 0.05, 0.72), (0.20, -0.07, 0.62))),
    "small": dict(seed=1322, half=(0.238, 0.215), top=0.45, deep=0.31, points=((-0.02, 0.01, 1.0), (0.10, 0.03, 0.68))),
    "high": dict(seed=1447, half=(0.238, 0.220), top=0.95, deep=0.52, points=((0.015, -0.01, 1.0), (-0.095, 0.04, 0.66), (0.09, -0.06, 0.55))),
}


def island(shape):
    seed, (wide, thick), top, deep = shape["seed"], shape["half"], shape["top"], shape["deep"]

    def rim(p):
        """How far out a point is: 0 in the middle, and 1 at the edge, which goes in and out."""
        angle = np.arctan2(p[:, 1] / thick, p[:, 0] / wide)
        around = np.c_[np.cos(angle), np.sin(angle), np.zeros(len(p))]
        return np.hypot(p[:, 0] / wide, p[:, 1] / thick) / (0.89 + 0.30 * fractal(around * 1.6, seed + 1, 3))

    def crown(p, out):
        flat = np.c_[p[:, :2], np.zeros(len(p))]
        return top - 0.055 * np.clip(out, 0, 1.3) ** 2.4 + 0.012 * fractal(flat * 5, seed + 2, 2) * (1 - 0.6 * np.clip(out, 0, 1))

    def solid(p):
        out = rim(p)
        # The rock hangs down in a few points, the longest near the middle.
        hang = np.zeros(len(p))
        for x, y, long in shape["points"]:
            away = np.hypot(p[:, 0] - x, (p[:, 1] - y) * wide / thick) / (wide * (0.55 + 0.35 * long))
            hang = np.maximum(hang, long * np.clip(1 - away, 0, 1) ** 0.85)
        skirt = 0.30 * np.sqrt(np.clip(1 - np.minimum(out, 1) ** 3, 0, 1))
        rough = fractal(p * np.array([11, 11, 5]), seed + 3, 3) * 0.040
        bottom = top - 0.055 - deep * np.maximum(hang, skirt) * 0.92 + rough
        a, b, c = p[:, 2] - crown(p, out), (bottom - p[:, 2]) * 0.55, (out - 1) * min(wide, thick) * 0.8
        # A rounded lip all the way around.
        lip = 0.022
        q = np.stack([a + lip, np.maximum(b, c) + lip], -1)
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(-1), 0) - lip

    return solid, rim, crown


def roots(shape, random):
    """Four that reach the ground, a little apart, and short ones that end in the air."""
    (wide, thick), top, deep = shape["half"], shape["top"], shape["deep"]
    limbs = []
    clear = top - 0.10
    for k in range(4):
        angle = np.pi / 4 + k * np.pi / 2 + random.uniform(-0.45, 0.45)
        begin, foot = random.uniform(0.16, 0.46), random.uniform(0.50, 0.74)
        size = random.uniform(0.75, 1.25) * 0.0062
        path = []
        for at in np.linspace(0, 1, 7):
            # It wanders on the way down, and spreads out just above the ground.
            out, turn = begin + (foot - begin) * at**1.7, angle + 0.55 * np.sin(at * 5 + k * 2.1) * (1 - at)
            sway = random.uniform(-0.016, 0.016, 2) * (0 < at < 1)
            path.append((np.cos(turn) * wide * out + sway[0], np.sin(turn) * thick * out + sway[1], clear + (-0.05 - clear) * at, size * (1.9 - 2.2 * at + 1.5 * at**2)))
        limbs.append(Limb(path, 150))
        # A finer one winds along it, and lets go before the ground.
        wind = [(x + 0.017 * np.cos(i * 1.9 + k), y + 0.017 * np.sin(i * 1.9 + k), z, size * (0.75 - 0.08 * i)) for i, (x, y, z, _) in enumerate(path[1:6])]
        limbs.append(Limb(wind, 90))
    for k in range(9):
        angle, out = random.uniform(0, 2 * np.pi), random.uniform(0.10, 0.80)
        x, y = np.cos(angle) * wide * out, np.sin(angle) * thick * out
        long = min(random.uniform(0.6, 1.0) * deep * (1.15 - 0.45 * out), top - 0.17)
        s = random.uniform(-0.03, 0.03, 4)
        limbs.append(Limb([(x, y, top - 0.09, 0.0085), (x + s[0], y + s[1], top - 0.09 - long * 0.6, 0.0065), (x + s[0] + s[2], y + s[1] + s[3], top - 0.09 - long, 0.004)], 60))
    return limbs


def detailed(look, shape, draft):
    s = SHAPES[shape]
    seed, (wide, thick), top = s["seed"], s["half"], s["top"]
    land, rim, crown = island(s)
    limbs = roots(s, np.random.default_rng(seed))
    root = grown(limbs, 0.012, 0.9)
    obj, p, out = carve(join(land, root, soft=0.012), (-wide * 1.08, -thick * 1.08, -0.045), (wide * 1.08, thick * 1.08, top + 0.02), 0.0036, 1, draft)
    up, edge = out[:, 2], rim(p)
    wood = smoothstep(0.003, -0.002, root(p) - np.maximum(land(p), -0.004))
    under = crown(p, edge) - p[:, 2]

    # Rock, split into faces like the craggy stone.
    bent = p + np.stack([fractal(p * 6 + 9 * k, seed + k, 3) for k in range(3)], -1) * 0.02
    big, id_big, _ = chips(bent * np.array([8, 8, 5]), seed + 10)
    small, id_small, _ = chips(bent * np.array([18, 18, 11]), seed + 11)
    folds = fractal(bent * np.array([17, 17, 5]), seed + 12, 4, ridged=True)
    grain = fractal(p * 52, seed + 13, 3)
    relief = big * 0.022 + small * 0.009 + folds * 0.006 + grain * 0.002
    colour = mix(np.broadcast_to(linear("#45443f"), p.shape), linear("#a09b8e"), np.clip(0.44 + (id_big - 0.5) * 0.18 + (id_small - 0.5) * 0.18 + folds * 0.32 + grain * 0.28, 0, 1))
    # A band of earth between the rock and the turf.
    earth = smoothstep(0.105, 0.055, under + fractal(p * 13, seed + 14, 3) * 0.045)
    soil = ramp(0.5 + fractal(p * 34, seed + 15, 3) * 0.75, "#2d2018", "#46352a", "#62503f", "#7d6a55")
    colour, relief = mix(colour, soil, earth), relief * (1 - 0.6 * earth) + fractal(p * 30, seed + 16, 3) * 0.004 * earth
    damp = smoothstep(0.3, 0.55, fractal(p * 7, seed + 17, 4) + up * 0.25) * (1 - earth)
    colour = mix(colour, linear("#5d6a3c"), damp * 0.55)

    # Bark on the roots.
    cord = fractal(p * np.array([75, 75, 11]), seed + 18, 3, ridged=True)
    colour = mix(colour, ramp(0.5 + cord * 0.45 + grain * 0.25, "#211a15", "#43362a", "#64533f", "#8a7760"), wood)
    relief = relief * (1 - wood) + cord * 0.0022 * wood

    # Turf over the top. It hangs over the edge in uneven tongues.
    around = np.c_[p[:, :2] * 17, np.zeros(len(p))]
    tongue = 0.030 + 0.024 * fractal(around, seed + 20, 3) + 0.012 * fractal(around * 3, seed + 21, 2)
    turf = smoothstep(0.004, -0.006, under - tongue) * (1 - wood * smoothstep(0.02, 0.05, under))
    blades = fractal(np.c_[p[:, :2] * 95, p[:, 2] * 40], seed + 22, 3)
    clumps = fractal(p * 21, seed + 23, 3)
    green = ramp(0.52 + clumps * 0.34 + blades * 0.42 + fractal(p * 5, seed + 24, 2) * 0.25, "#25341a", "#40592a", "#5e793e", "#829556")
    colour = mix(colour, green, turf)
    relief = relief * (1 - turf) + turf * (0.007 + clumps * 0.003 + blades * 0.0022)
    drift = fractal(p * 4, seed + 33, 2)[:, None]
    colour = colour * (1 + drift * np.array([0.07, 0.03, -0.06]))
    # A little earth clings to the feet.
    colour = mix(colour, linear("#4b382b"), smoothstep(0.05, 0.0, p[:, 2]) * 0.5)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.6)
