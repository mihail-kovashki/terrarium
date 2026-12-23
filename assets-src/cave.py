"""
What grows in caves: stalagmites, a dripstone column and a rimstone pool.

  python3 assets-src/build.py rock-dripstone
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from solids import ball, carve, cut, finish, join  # noqa: E402

FAMILIES = [
    {"kind": "rock", "look": "dripstone", "label": "Dripstone", "shapes": ["cluster", "column", "shelf", "pools"], "triangles": 3400, "cage": 0.016, "roughness": 0.42},
]


def drip(x, y, high, wide, seed, base=-0.10, down=False, top=None):
    """
    A stalagmite: built up ring by ring, so its sides swell and shrink. `down`
    hangs it from the height `top` instead.
    """
    random = np.random.default_rng(seed)
    phase, bend = random.uniform(0, 6.28, 4), random.uniform(-0.05, 0.05, 2)
    long = high - base

    def field(p):
        t = np.clip((p[:, 2] - base) / long, 0, 1)
        if down:
            t = np.clip((top - p[:, 2]) / long, 0, 1)
        dx, dy = p[:, 0] - x - bend[0] * t**2, p[:, 1] - y - bend[1] * t**2
        r, angle = np.hypot(dx, dy), np.arctan2(dy, dx)
        swell = 1 + 0.055 * np.sin(t * long * 58 + phase[0]) + 0.085 * np.sin(t * long * 23 + phase[1]) + 0.03 * np.sin(t * long * 111 + phase[2]) + 0.13 * fractal(p * np.array([5, 5, 9]) + phase[0], seed, 2)
        flute = 1 + 0.055 * np.sin(angle * 7 + phase[3] + t * 3) * (1 - t)
        profile = wide * ((1 - t) ** 0.72 * 0.86 + 0.13) * swell * flute + wide * 0.75 * np.exp(-t * 11)
        ends = np.maximum(base - p[:, 2], p[:, 2] - high) if not down else np.maximum(p[:, 2] - top, top - long - p[:, 2])
        tip = np.hypot(np.maximum(r - profile * 0.4, 0), np.maximum(ends + profile * 0.6, 0)) - profile * 0.6
        return np.maximum(np.maximum(r - profile, ends), tip) * 0.6

    return field


def pool(x, y, r, high, seed, wall=0.022):
    """A basin with a scalloped rim, as lime water builds where it spills over."""
    phase = np.random.default_rng(seed).uniform(0, 6.28, 3)

    def outline(p):
        dx, dy = p[:, 0] - x, p[:, 1] - y
        angle = np.arctan2(dy, dx)
        return np.hypot(dx, dy * 1.15) - r * (1 + 0.09 * np.sin(angle * 3 + phase[0]) + 0.06 * np.sin(angle * 5 + phase[1]) + 0.025 * np.sin(angle * 13 + phase[2]))

    def field(p):
        out = outline(p)
        slope = (high - p[:, 2]) * 0.35
        body = np.maximum(out - slope, p[:, 2] - high)
        hollow = np.maximum(out + wall, high - 0.035 - p[:, 2])
        return np.maximum(body, -hollow) * 0.75

    return field


def shapes(shape):
    if shape == "cluster":
        parts = [
            drip(-0.03, 0.05, 0.86, 0.082, 1), drip(0.125, -0.02, 0.56, 0.072, 2), drip(-0.165, 0.0, 0.43, 0.066, 3),
            drip(0.035, -0.125, 0.29, 0.056, 4), drip(0.225, 0.075, 0.27, 0.050, 5), drip(-0.10, -0.14, 0.17, 0.046, 6),
            drip(-0.235, 0.11, 0.20, 0.044, 7), drip(0.20, -0.14, 0.12, 0.040, 8),
            ball((0.31, 0.24, 0.085), (0, 0, -0.045)),
        ]
        return join(*parts, soft=0.030), (0.36, 0.31, 0.90)
    if shape == "column":
        # The top has broken away from the roof it once held on to.
        broken = lambda p: p[:, 2] - 0.90 - fractal(p * 7, 31, 3) * 0.10 - p[:, 0] * 0.35
        thick = join(
            drip(-0.03, 0.02, 0.66, 0.135, 11), drip(-0.035, 0.02, 1.15, 0.125, 12, base=0.30, down=True, top=1.15),
            drip(0.075, 0.05, 1.15, 0.085, 13, base=0.46, down=True, top=1.15), drip(-0.14, 0.03, 1.15, 0.080, 14, base=0.55, down=True, top=1.15),
            drip(0.03, -0.075, 1.15, 0.060, 15, base=0.64, down=True, top=1.15), soft=0.05,
        )
        parts = [
            cut(thick, lambda p: -broken(p), soft=0.01), drip(0.17, -0.06, 0.40, 0.064, 16), drip(-0.20, -0.05, 0.24, 0.054, 17),
            drip(0.03, -0.165, 0.17, 0.046, 18), drip(0.22, 0.10, 0.19, 0.044, 19), ball((0.29, 0.23, 0.085), (0, 0, -0.045)),
        ]
        return join(*parts, soft=0.028), (0.34, 0.30, 1.02)
    if shape == "shelf":
        # A flat ledge that something can stand on, with drips along its edge.
        ledge = lambda p: np.maximum(np.maximum(np.hypot((p[:, 0]) / 1.35, (p[:, 1] - 0.06) / 0.86) - 0.235 - 0.022 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 7), p[:, 2] - 0.385), 0.325 - p[:, 2]) * 0.8
        parts = [ledge, drip(-0.07, 0.14, 0.40, 0.125, 41), drip(0.12, 0.15, 0.40, 0.105, 42), ball((0.30, 0.22, 0.080), (0, 0.04, -0.045))]
        edge = [(-0.25, -0.02, 0.17), (-0.16, -0.10, 0.12), (-0.06, -0.125, 0.20), (0.05, -0.13, 0.10), (0.15, -0.105, 0.19), (0.24, -0.03, 0.13)]
        parts += [drip(x, y, 0.345, 0.034, 43 + k, base=0.345 - long, down=True, top=0.345) for k, (x, y, long) in enumerate(edge)]
        parts += [drip(-0.17, -0.115, 0.15, 0.040, 51), drip(0.16, -0.125, 0.11, 0.036, 52)]
        return join(*parts, soft=0.022), (0.37, 0.31, 0.46)
    parts = [
        pool(-0.05, 0.09, 0.17, 0.235, 21), pool(0.13, 0.0, 0.145, 0.150, 22), pool(-0.12, -0.055, 0.135, 0.110, 23), pool(0.04, -0.135, 0.12, 0.060, 24),
        drip(-0.185, 0.155, 0.45, 0.050, 25), drip(-0.085, 0.20, 0.33, 0.040, 26),
    ]
    return join(*parts, soft=0.012), (0.36, 0.31, 0.50)


def detailed(look, shape, draft):
    solid, (wide, deep, high) = shapes(shape)
    seed = 700 + 20 * ["cluster", "column", "shelf", "pools"].index(shape)
    obj, p, out = carve(solid, (-wide, -deep, -0.11), (wide, deep, high), 0.0042, 1, draft)
    up = out[:, 2]
    runs = fractal(p * np.array([26, 26, 3.2]), seed, 3)
    rings = np.sin(p[:, 2] * 300 + fractal(p * 9, seed + 1, 3) * 7)
    grain = fractal(p * 70, seed + 2, 3)
    broad = fractal(p * 5, seed + 3, 3)
    knobs = smoothstep(0.30, 0.65, fractal(p * 33, seed + 4, 2)) * smoothstep(0.35, -0.1, np.abs(up))
    wet = smoothstep(0.05, 0.4, fractal(p * np.array([13, 13, 2]), seed + 5, 3) + 0.05)

    dark, light, cream = linear("#6b5848"), linear("#b9a58c"), linear("#e9e0d0")
    tone = 0.52 + runs * 0.42 + broad * 0.35 + rings * 0.03 + grain * 0.15
    colour = dark + (light - dark) * np.clip(tone, 0, 1)[:, None]
    # Fresh lime is almost white: at the tips, along the rims, and where water still runs.
    fresh = np.clip(smoothstep(0.35, 0.9, p[:, 2] / high + broad * 0.35) * 0.55 + wet * 0.35 + smoothstep(0.55, 0.9, up) * 0.25, 0, 0.85)
    colour += (cream - colour) * fresh[:, None]
    rust = smoothstep(0.22, 0.5, fractal(p * np.array([8, 8, 2]), seed + 6, 3)) * 0.6
    colour += (linear("#9c5c38") - colour) * rust[:, None]
    if shape == "pools":
        # Still water lies in the basins, a little below their rims.
        lying = smoothstep(0.93, 0.985, up) * smoothstep(0.02, 0.05, p[:, 2])
        colour += (linear("#6fa9a3") - colour) * (lying * 0.7)[:, None]
    stain = smoothstep(0.02, -0.06, p[:, 2] + broad * 0.03)[:, None] * 0.5
    colour += (linear("#4b382b") - colour) * stain
    relief = runs * 0.0030 + rings * 0.0009 + grain * 0.0007 + knobs * 0.0035
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.8)
