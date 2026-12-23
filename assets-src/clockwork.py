"""
Old bronze cogwheels gone green, and a piece of clockwork half sunk in the ground.

  python3 assets-src/build.py ornament-cog
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from solids import ball, box, carve, common, cut, finish, join, moved, rod  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "cog", "label": "Old cogwheels", "shapes": ["standing", "sunken", "works"], "triangles": 3400, "cage": 0.010, "roughness": 0.55},
]


def wheel(radius, thick, teeth, spokes, tooth=0.10, hub=0.24, hole=0.09):
    """A cogwheel lying flat around the origin."""

    def field(p):
        r, angle = np.hypot(p[:, 0], p[:, 1]), np.arctan2(p[:, 1], p[:, 0])
        flat = np.abs(p[:, 2]) - thick
        step = 2 * np.pi / teeth
        along = np.abs(angle - step * np.round(angle / step)) * r
        width = radius * np.pi / teeth * (0.62 - 0.32 * np.clip((r / radius - 1 + tooth) / tooth, 0, 1))
        cogs = np.maximum(np.maximum(along - width, r - radius), radius * (1 - tooth * 1.6) - r)
        rim = np.abs(r - radius * 0.83) - radius * 0.095
        middle = r - radius * hub
        step = 2 * np.pi / spokes
        # Spokes that curve a little, as in old cast wheels.
        turned = angle + 0.35 * (r / radius - 0.5)
        arm = np.abs(turned - step * np.round(turned / step)) * r - radius * (0.075 - 0.025 * r / radius)
        arms = np.maximum(arm, np.maximum(r - radius * 0.8, radius * hub * 0.8 - r))
        plate = np.minimum(np.minimum(cogs, rim), arms)
        body = np.maximum(plate, flat)
        boss = np.maximum(middle, np.abs(p[:, 2]) - thick * 1.7)
        lip = np.maximum(np.abs(r - radius * 0.76) - radius * 0.022, np.abs(p[:, 2]) - thick * 1.3)
        return np.maximum(np.minimum(np.minimum(body, boss), lip), radius * hole - r) * 0.85

    return field


def parts(shape):
    if shape == "standing":
        return [
            moved(moved(wheel(0.36, 0.030, 22, 5), axis=(1, 0, 0), degrees=80), (-0.03, 0.06, 0.27), (0, 0, 1), 14),
            moved(moved(wheel(0.15, 0.024, 13, 4, hub=0.3), axis=(1, 0.3, 0), degrees=12), (0.23, -0.13, 0.022)),
            moved(moved(wheel(0.10, 0.018, 10, 3, tooth=0.15, hub=0.34), axis=(1, 0, 0), degrees=66), (-0.24, -0.10, 0.065), (0, 0, 1), -28),
        ]
    if shape == "sunken":
        return [
            moved(moved(wheel(0.42, 0.038, 24, 6), axis=(1, 0, 0), degrees=74), (0.0, 0.05, 0.02), (0, 0, 1), -8),
            moved(moved(wheel(0.12, 0.020, 12, 4, hub=0.3), axis=(0.4, 1, 0), degrees=20), (-0.19, -0.17, 0.03)),
        ]
    # Two plates held apart by posts, with the wheels still between them.
    plate = common(box((0.27, 0.23, 0.011), round=0.004), ball((0.42, 0.34, 3.0)))
    lower, upper = moved(plate, (0, 0, 0.045)), cut(moved(plate, (0, 0, 0.245)), moved(ball((0.13, 0.11, 1)), (0.10, 0.03, 0)), moved(ball((0.07, 0.07, 1)), (-0.14, -0.10, 0)))
    posts = [rod((x, y, 0.02), (x, y, 0.27), 0.017) for x, y in ((-0.22, -0.16), (0.21, -0.17), (-0.2, 0.17), (0.2, 0.17))]
    inside = [
        moved(wheel(0.185, 0.014, 26, 5), (0.055, 0.01, 0.115)), moved(wheel(0.115, 0.014, 17, 4), (-0.14, -0.06, 0.155), degrees=8),
        moved(wheel(0.075, 0.016, 11, 3, tooth=0.14, hub=0.36), (0.055, 0.01, 0.185)), moved(wheel(0.09, 0.013, 14, 4), (-0.06, 0.14, 0.195), degrees=5),
        rod((0.055, 0.01, 0.03), (0.055, 0.01, 0.315), 0.014), rod((-0.14, -0.06, 0.03), (-0.14, -0.06, 0.26), 0.012), rod((-0.06, 0.14, 0.03), (-0.06, 0.14, 0.26), 0.011),
        # The square end where a key once turned.
        moved(box((0.020, 0.020, 0.030), round=0.003), (0.055, 0.01, 0.335), degrees=20),
    ]
    whole = join(lower, upper, *posts, *inside)
    tilted = moved(whole, (0, 0.0, -0.035), (0.35, 1, 0), -19)
    loose = moved(moved(wheel(0.13, 0.020, 14, 4, hub=0.3), axis=(1, 0, 0), degrees=62), (0.27, -0.20, 0.075), (0, 0, 1), 30)
    return [tilted, loose]


def detailed(look, shape, draft):
    solid = join(*parts(shape))
    seed = 1100 + 20 * ["standing", "sunken", "works"].index(shape)
    obj, p, out = carve(solid, (-0.42, -0.36, -0.10), (0.43, 0.36, 0.68), 0.0031, 1, draft)
    up = out[:, 2]
    # Edges are where a small step outwards leaves the metal quickly on every side.
    inside = np.clip(-solid(p - out * 0.010) / 0.010, 0, 1)
    edge = 1 - inside
    broad, worn, grain = fractal(p * 5, seed, 3), fractal(p * 18, seed + 1, 4), fractal(p * 75, seed + 2, 3)
    pits = smoothstep(0.35, 0.62, fractal(p * 44, seed + 3, 2))
    runs = fractal(p * np.array([30, 30, 5]), seed + 4, 3)

    dark, light = linear("#3d3222"), linear("#8d7244")
    tone = 0.45 + worn * 0.4 + grain * 0.25 + edge * 0.35 - pits * 0.4
    colour = dark + (light - dark) * np.clip(tone, 0, 1)[:, None]
    # Verdigris runs down from joints and stays out of the places that are rubbed.
    green = np.clip(smoothstep(-0.12, 0.42, broad * 0.6 + worn * 0.5 + runs * 0.35 + 0.10) * (1 - edge * 0.45), 0, 1) * 0.88
    tint = np.clip(0.5 + grain * 0.5 + runs * 0.35, 0, 1)[:, None]
    colour += (linear("#2f6a5c") + (linear("#7fb5a0") - linear("#2f6a5c")) * tint - colour) * green[:, None]
    moss = smoothstep(0.52, 0.80, fractal(p * 10, seed + 5, 4) * 0.9 + up * 0.35 + smoothstep(0.16, 0.0, p[:, 2]) * 0.35)
    tufts = fractal(p * 135, seed + 6, 2) * 0.5 + 0.5
    colour += (linear("#26351a") + (linear("#6b8443") - linear("#26351a")) * tufts[:, None] - colour) * moss[:, None]
    stain = smoothstep(0.045, -0.03, p[:, 2] + worn * 0.03)[:, None] * 0.65
    colour += (linear("#4b3526") - colour) * stain
    relief = worn * 0.0010 + grain * 0.0006 - pits * 0.0018 + green * grain * 0.0006 + moss * (0.002 + tufts * 0.004)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.1)
