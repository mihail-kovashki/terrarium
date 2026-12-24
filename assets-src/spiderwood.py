"""
Twisted, warm brown wood with many thin limbs, as used in planted tanks.

  python3 assets-src/build.py wood-spider
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, grown, mix, ramp, reach, soiled, wrapped  # noqa: E402
from solids import carve, finish  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "spider", "label": "Spider wood", "shapes": ["reaching", "arching"], "triangles": 3400, "cage": 0.011, "quality": 80},
]

# How each piece grows. A main limb: where it goes, its thickness, its length, and how often it forks.
SHAPES = {
    "reaching": dict(
        seed=6, heart=[(-0.07, 0.0, 0.035, 0.040), (0.0, 0.0, 0.070, 0.054), (0.06, 0.01, 0.10, 0.042)], room=(0.42, 0.26, 0.74), lift=0.55,
        mains=[((-0.55, 0.15, 1.0), 0.031, 0.30, 2), ((0.05, -0.2, 1.0), 0.035, 0.34, 2), ((0.65, 0.15, 0.9), 0.030, 0.29, 2), ((-1.0, -0.45, 0.60), 0.023, 0.24, 1), ((0.95, -0.55, 0.50), 0.022, 0.23, 1), ((0.0, 0.9, 0.8), 0.022, 0.26, 1)],
        legs=[(-0.34, -0.10, 0.021), (0.31, -0.17, 0.019), (0.34, 0.12, 0.018), (-0.18, 0.21, 0.019), (0.0, -0.24, 0.015)],
    ),
    "arching": dict(
        seed=3, heart=[(-0.09, 0.0, 0.045, 0.029), (-0.02, 0.01, 0.085, 0.041), (0.06, 0.0, 0.070, 0.031)], room=(0.49, 0.26, 0.52), lift=0.50,
        mains=[((-1.0, 0.2, 0.55), 0.028, 0.33, 2), ((1.0, -0.15, 0.60), 0.029, 0.33, 2), ((0.45, 0.6, 0.9), 0.023, 0.26, 1), ((-0.25, -0.35, 1.0), 0.025, 0.27, 2), ((-0.9, -0.8, 0.35), 0.021, 0.24, 1), ((0.8, -0.9, 0.5), 0.020, 0.22, 1)],
        legs=[(-0.36, -0.17, 0.021), (-0.26, 0.21, 0.018), (0.25, -0.24, 0.020), (0.38, 0.12, 0.020), (0.06, 0.25, 0.015)],
    ),
}


def grow(plan):
    random = np.random.default_rng(plan["seed"])
    unit = lambda v: v / np.linalg.norm(v)
    limbs, room = [plan["heart"]], np.array(plan["room"])

    def limb(at, way, thick, length, forks):
        # Every limb keeps turning about an axis of its own, so that it winds and does not wobble.
        axis, bend = unit(random.normal(size=3)), random.uniform(1.8, 4.6) * (1 if forks else 1.7)
        steps = max(int(length / 0.036), 4)
        end = thick * (0.66 if forks else 0.22)
        points = [(*at, thick)]
        for k in range(steps):
            size = length / steps
            axis = unit(axis + random.normal(size=3) * 0.55)
            way = unit(way + np.cross(axis, way) * bend * size + np.array([0, 0, plan["lift"] * size * 3]))
            # Never into the ground.
            way = unit(way + np.array([0, 0, max(0.10 - at[2], 0) * 8]))
            at = at + way * size
            points.append((*at, thick + (end - thick) * (k + 1) / steps))
        limbs.append(points)
        if not forks:
            return
        spread = unit(np.cross(way, random.normal(size=3)))
        for side, share in ((1, 0.95), (-1, 0.78)):
            limb(at, unit(way + spread * side * random.uniform(0.45, 0.75)), end * share, length * (random.uniform(0.62, 0.85) if forks > 1 else random.uniform(0.85, 1.15)), forks - 1)
        # A thin one from partway along.
        k = steps // 2
        limb(np.array(points[k][:3]), unit(way + unit(np.cross(way, random.normal(size=3))) * 1.1), points[k][3] * 0.52, length * random.uniform(0.65, 0.95), 0)

    heart = np.array(plan["heart"])[:, :3]
    for way, thick, length, forks in plan["mains"]:
        way = unit(np.array(way))
        limb(heart[int(np.argmax(heart @ way))], way, thick, length, forks)
    for x, y, thick in plan["legs"]:
        start = heart[int(np.argmin(np.abs(heart[:, 0] - x)))]
        foot = np.array([x, y, -0.05])
        side = random.normal(size=(2, 3)) * [0.03, 0.03, 0.012]
        limbs.append([
            (*start, thick * 1.1), (*(start + (foot - start) * [0.35, 0.35, 0] + [0, 0, 0.012] + side[0]), thick),
            (*(start + (foot - start) * [0.72, 0.72, 0.55] + side[1]), thick * 0.72), (*foot, thick * 0.42),
        ])
    # Drawn in a little where it would leave its room.
    for points in limbs:
        for k, (x, y, z, thick) in enumerate(points):
            x, y = (np.tanh(v / most * 0.95) * most * 1.12 if abs(v) > most * 0.5 else v for v, most in ((x, room[0]), (y, room[1])))
            points[k] = (x, y, z, thick)
    tallest = max(point[2] for points in limbs for point in points)
    stretch = min((room[2] - 0.1) / (tallest - 0.1), 1.3)
    return [[(x, y, 0.1 + (z - 0.1) * stretch if z > 0.1 else z, thick) for x, y, z, thick in points] for points in limbs]


def detailed(look, shape, draft):
    plan = SHAPES[shape]
    seed = 300 + plan["seed"]
    limbs = [Limb(points, 70) for points in grow(plan)]
    print("limbs", len(limbs))
    low, high = reach(limbs, 0.012)
    low[2] = -0.045
    obj, p, out = carve(grown(limbs, 0.020, 0.55), low, high, 0.0033, 1, draft)

    def finish_(k, m, p, out):
        here = seed + k * 13
        q = wrapped(m, 9.0, 1, 0.3)
        grain = fractal(np.c_[q[:, :2] * 75, q[:, 2] * 8] + fractal(q * 12, here + 1, 2)[:, None] * 0.35, here + 2, 3)
        cords = fractal(np.c_[q[:, :2] * 34, q[:, 2] * 4.5] + fractal(q * 9, here + 3, 2)[:, None] * 0.3, here + 4, 2, ridged=True)
        size = np.clip(m["radius"] / 0.04, 0.12, 1.2)
        knots = smoothstep(0.35, 0.65, fractal(q * 17, here + 5, 2))
        relief = (cords * 0.0080 + grain * 0.0028 + knots * 0.0060 + fractal(q * 14, here + 6, 2) * 0.006) * size
        # The thin ends are paler, where the bark has come off.
        tone = 0.44 + cords * 0.34 + grain * 0.44 + knots * 0.10 + fractal(q * 8, here + 7, 2) * 0.22 + smoothstep(0.022, 0.006, m["radius"]) * 0.20
        return relief, ramp(tone, "#20120e", "#42271e", "#694435", "#97775d")

    relief, colour, _ = dressed(limbs, p, out, finish_, 0.005)
    # Scraps of dark bark are left on the thick parts.
    scrap = smoothstep(0.16, 0.26, fractal(p * 16, seed + 50, 4)) * smoothstep(0.50, 0.10, p[:, 2])
    colour = mix(colour, ramp(0.5 + fractal(p * 70, seed + 51, 3) * 0.7, "#271712", "#513529"), scrap * 0.75)
    relief += scrap * 0.0014
    drift = fractal(p * 5, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.12, 0.02, -0.06]) + out[:, 2:] * 0.06
    colour = soiled(colour, p, seed + 90, 0.025, 0.55)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.4)
