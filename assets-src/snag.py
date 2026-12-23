"""
A bare dead tree, silver where the bark has gone. Grown from numbers, limb by limb.

  python3 assets-src/build.py wood-snag
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, grown, mix, ramp, reach, soiled, wrapped  # noqa: E402
from solids import carve, finish  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "snag", "label": "Dead tree", "shapes": ["upright", "windswept", "twin"], "triangles": 3400, "cage": 0.012, "quality": 80},
]

PLANS = {
    # Height, thickness at the foot, how far the wind pushes it, how it forks, seed.
    "upright": dict(high=1.36, thick=0.076, wind=(0.03, 0.02), first=0.36, limbs=9, seed=907),
    "windswept": dict(high=1.02, thick=0.074, wind=(0.30, 0.05), first=0.34, limbs=8, seed=923),
    "twin": dict(high=1.18, thick=0.066, wind=(-0.05, 0.03), first=0.30, limbs=7, seed=941, second=0.16),
}


def crooked(random, start, toward, length, thick, thin, steps, wander, lift, wind):
    """A limb that changes its mind at every step."""
    at, way = np.array(start, float), np.array(toward, float)
    way /= np.linalg.norm(way)
    points = [(*at, thick)]
    for k in range(steps):
        way = way + random.normal(size=3) * wander + np.array([wind[0], wind[1], lift])
        way /= np.linalg.norm(way)
        at = at + way * length / steps
        t = (k + 1) / steps
        points.append((*at, thick + (thin - thick) * t**0.85))
    return points


def tree(plan):
    random = np.random.default_rng(plan["seed"])
    wx, wy = plan["wind"]
    limbs = []

    def trunk(start, toward, high, thick):
        line = crooked(random, start, toward, high, thick, 0.009, 9, 0.105, 0.16, (wx * 0.35, wy * 0.35))
        limbs.append(line)
        turn = random.uniform(0, 6.28)
        count = plan["limbs"]
        for k in range(count):
            t = plan["first"] + (0.93 - plan["first"]) * (k + random.uniform(-0.2, 0.2)) / (count - 1)
            f = np.clip(t, 0, 0.97) * (len(line) - 1)
            i = int(f)
            a, b = np.array(line[i]), np.array(line[i + 1])
            base = a + (b - a) * (f - i)
            turn += 2.4 + random.uniform(-0.5, 0.5)
            out = np.array([np.cos(turn), np.sin(turn) * 0.8, random.uniform(0.25, 0.8)]) + np.array([wx, wy, 0]) * 2.6
            long = (0.46 * (1 - t) + 0.13) * random.uniform(0.75, 1.15) * high / 1.3
            # Some were snapped off long ago.
            snapped = random.random() < 0.22
            branch = crooked(random, base[:3], out, long * (0.35 if snapped else 1), base[3] * 0.62, base[3] * 0.42 if snapped else 0.0046, 5, 0.20, 0.10, (wx * 0.5, wy * 0.5))
            limbs.append(branch)
            if snapped:
                continue
            for j in range(2 if t < 0.75 else 1):
                m = np.array(branch[2 + j])
                side = np.array(branch[3 + j][:3]) - m[:3]
                side = side / np.linalg.norm(side) + random.normal(size=3) * 0.65 + np.array([wx, wy, 0.35])
                limbs.append(crooked(random, m[:3], side, long * random.uniform(0.32, 0.52), max(m[3] * 0.62, 0.0055), 0.0040, 3, 0.18, 0.08, (wx * 0.4, wy * 0.4)))

    trunk((0, 0, -0.09), (wx * 0.2, wy * 0.2, 1), plan["high"] + 0.09, plan["thick"])
    if "second" in plan:
        trunk((plan["second"] * 0.35, 0.02, -0.06), (0.42, 0.05, 1), plan["high"] * 0.72, plan["thick"] * 0.72)
    for k in range(5):
        turn = k * 1.257 + random.uniform(-0.3, 0.3)
        out = np.array([np.cos(turn), np.sin(turn), 0])
        r = plan["thick"]
        limbs.append([
            (*(out * r * 0.25 + [0, 0, 0.13]), r * 0.55), (*(out * r * 1.15 + [0, 0, 0.055]), r * 0.46),
            (*(out * r * 2.1 + [0, 0, 0.012]), r * 0.32), (*(out * r * random.uniform(2.9, 3.6) + [0, 0, -0.045]), r * 0.14),
        ])
    return [Limb(points, steps=90) for points in limbs]


def detailed(look, shape, draft):
    plan = PLANS[shape]
    limbs, seed = tree(plan), plan["seed"]
    low, high = reach(limbs)
    low[2] = -0.10
    obj, p, out = carve(grown(limbs, 0.016), low, high, 0.0042, 1, draft)

    def wood(k, m, p, out):
        here = seed + 40 * k
        fine = np.clip(m["radius"] / 0.05, 0.25, 1)
        grain = fractal(wrapped(m, 2.6, 8, 0.3) * 75, here, 3)
        lines = fractal(wrapped(m, 2.6, 13, 0.3) * 160, here + 1, 2)
        crack = smoothstep(0.70, 0.92, fractal(wrapped(m, 2.6, 7, 0.3) * 30, here + 2, 2, ridged=True)) * smoothstep(0.012, 0.03, m["radius"])
        tone = 0.60 + grain * 0.38 + lines * 0.22 - crack * 0.75
        colour = ramp(tone, "#4b463f", "#8e877b", "#cfc9bb")
        relief = (grain * 0.0026 + lines * 0.0006 - crack * 0.0075) * fine
        # Old bark still holds on low down, on one side.
        bark = smoothstep(0.42, 0.60, fractal(p * np.array([9, 9, 4]), seed + 7, 3) * 0.9 + 0.62 - p[:, 2] * 1.35) * smoothstep(0.022, 0.034, m["radius"])
        plate = fractal(wrapped(m, 0.5, 3.5, 0.2) * 38, here + 3, 3, ridged=True)
        rough = ramp(0.62 - smoothstep(0.1, 0.6, plate) * 0.6 + grain * 0.2, "#231b15", "#4a3a2e", "#77634f")
        return relief * (1 - bark) + bark * (0.0065 - smoothstep(0.1, 0.6, plate) * 0.0085), mix(colour, rough, bark)

    relief, colour, _ = dressed(limbs, p, out, wood, 0.005)
    lichen = smoothstep(0.32, 0.45, fractal(p * 24, seed + 20, 3) + out[:, 2] * 0.06 - p[:, 2] * 0.12) * 0.55
    colour = mix(colour, linear("#a5ab86"), lichen)
    colour = soiled(colour, p, seed + 21)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=3.6)
