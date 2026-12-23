"""
Stone garden lanterns, a little weathered, with moss where rain would sit.

  python3 assets-src/build.py ornament-lantern
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from solids import around, ball, box, carve, common, cut, finish, join, moved, prism, turned  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "lantern", "label": "Stone lantern", "shapes": ["tall", "snow"], "triangles": 3000, "cage": 0.012},
]
SEED = 83


def roof(radius, low, high, sides):
    """A roof that sweeps up at its corners."""

    def field(p):
        angle = np.arctan2(p[:, 1], p[:, 0])
        step = 2 * np.pi / sides
        corner = np.cos((angle - step * np.round(angle / step)) * sides / 2) * 0.5 + 0.5
        r = np.hypot(p[:, 0], p[:, 1])
        lift = 0.030 * (r / radius) ** 3 * corner
        edge = radius * (0.90 + 0.12 * corner)
        slope = low + (high - low) * np.clip(1 - r / edge, 0, 1) ** 1.6
        return np.maximum.reduce([(r - edge) * 0.9, (p[:, 2] - lift - slope - 0.018) * 0.75, (low + lift * 0.8 - p[:, 2]) * 0.8])

    return field


def windows(half, high, at, sides):
    return around(box((0.12, half, high), (0.12, 0, at), 0.008), sides)


def tall():
    base = join(prism(6, 0.125, -0.05, 0.035, 0.008), turned([(0.095, 0.03), (0.09, 0.05), (0.06, 0.065)]), soft=0.01)
    post = join(turned([(0.05, 0.05), (0.043, 0.13), (0.043, 0.2), (0.052, 0.25)]), turned([(0.054, 0.14), (0.054, 0.158)], 0.004), soft=0.008)
    tray = join(turned([(0.05, 0.245), (0.105, 0.282)]), prism(6, 0.118, 0.276, 0.3, 0.005), soft=0.01)
    light = cut(prism(6, 0.078, 0.29, 0.388, 0.004), prism(6, 0.056, 0.306, 0.376), windows(0.022, 0.026, 0.342, 6), soft=0.003)
    top = join(roof(0.155, 0.383, 0.455, 6), turned([(0.03, 0.44), (0.034, 0.47)], 0.003), ball((0.026, 0.026, 0.032), (0, 0, 0.497)), ball(0.008, (0, 0, 0.53)), soft=0.01)
    return join(base, post, tray, light, top, soft=0.004), (-0.17, -0.17, -0.06), (0.17, 0.17, 0.55)


def snow():
    """The low, wide kind that catches snow, on three legs."""
    leg = moved(box((0.024, 0.026, 0.085), round=0.012), (0.108, 0, 0.035), (0, 1, 0), -24)
    tray = join(turned([(0.09, 0.095), (0.12, 0.112), (0.12, 0.128), (0.09, 0.136)], 0.004), prism(6, 0.10, 0.12, 0.144, 0.004), soft=0.006)
    light = cut(prism(6, 0.082, 0.14, 0.24, 0.004), prism(6, 0.06, 0.156, 0.226), windows(0.024, 0.028, 0.190, 6), soft=0.003)
    cap = common(ball((0.215, 0.215, 0.092), (0, 0, 0.240)), lambda p: 0.234 - p[:, 2], soft=0.012)
    top = join(cap, turned([(0.03, 0.323), (0.033, 0.343)], 0.003), ball((0.024, 0.024, 0.028), (0, 0, 0.364)), soft=0.01)
    return join(around(leg, 3, 30), tray, light, top, soft=0.006), (-0.2, -0.2, -0.05), (0.2, 0.2, 0.41)


def detailed(look, shape, draft):
    solid, low, high = {"tall": tall, "snow": snow}[shape]()
    obj, p, out = carve(solid, low, high, 0.0034, 1, draft)
    grain = fractal(p * 85, SEED, 3)
    worn = fractal(p * 17, SEED + 1, 4)
    broad = fractal(p * 6, SEED + 2, 2)
    chips = smoothstep(0.32, 0.6, fractal(p * 30, SEED + 3, 3))
    speck = fractal(p * 190, SEED + 4, 1)
    # Rain and moss gather on what faces up, and in the corners below it.
    up = out[:, 2]
    moss = smoothstep(0.55, 0.85, fractal(p * 9, SEED + 5, 4) * 1.3 + up * 0.5)
    tufts = fractal(p * 130, SEED + 6, 2) * 0.5 + 0.5
    lichen = smoothstep(0.3, 0.42, fractal(p * 21, SEED + 7, 3) + up * 0.08) * (1 - moss)

    dark, light = linear("#5a5b57"), linear("#a5a49b")
    tone = 0.55 + worn * 0.4 + grain * 0.3 + broad * 0.2 + speck * 0.18 - chips * 0.2
    colour = dark + (light - dark) * np.clip(tone, 0, 1)[:, None]
    colour += (linear("#b9b796") - colour) * lichen[:, None] * 0.55
    green = linear("#26351a") + (linear("#6f8a45") - linear("#26351a")) * tufts[:, None]
    colour += (green - colour) * moss[:, None]
    stain = smoothstep(0.05, -0.03, p[:, 2] + worn * 0.03)[:, None] * 0.5
    colour += (linear("#3d2d22") - colour) * stain
    relief = worn * 0.0022 + grain * 0.0009 - chips * 0.0022 + moss * (0.003 + tufts * 0.004)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=1.9)
