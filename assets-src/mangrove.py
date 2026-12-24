"""
Mangroves: a trunk held up by arching roots, wet and dark below, dry and pale above.

  python3 assets-src/build.py wood-mangrove
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, fractal, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, face, grown, mix, ramp, reach, wrapped  # noqa: E402
from solids import carve, finish  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "mangrove", "label": "Mangrove roots", "shapes": ["tall", "leaning"], "triangles": 3400, "cage": 0.013, "quality": 80},
]
# The trunk and its branches, and then each root: where it leaves the trunk, the angle it goes to, how far, how high it arches, its thickness.
SHAPES = {
    "tall": dict(
        seed=701,
        limbs=[
            [(0.0, 0.0, 0.385, 0.030), (0.0, 0.0, 0.43, 0.050), (0.012, 0.0, 0.50, 0.052), (-0.012, 0.0, 0.66, 0.045), (0.015, 0.0, 0.80, 0.040), (0.05, 0.0, 0.93, 0.027), (0.035, 0.0, 1.03, 0.018)],
            [(0.0, 0.0, 0.67, 0.032), (-0.075, 0.02, 0.75, 0.026), (-0.12, 0.03, 0.85, 0.018), (-0.175, 0.035, 0.93, 0.010)],
            [(0.005, 0.0, 0.54, 0.027), (0.075, -0.03, 0.60, 0.021), (0.115, -0.04, 0.665, 0.014), (0.17, -0.055, 0.71, 0.008)],
        ],
        roots=[
            (0.44, 6, 0.34, 0.06, 0.026), (0.40, 50, 0.36, 0.03, 0.021), (0.47, 100, 0.25, 0.05, 0.023), (0.40, 148, 0.38, 0.04, 0.022), (0.49, 188, 0.36, 0.06, 0.026),
            (0.39, 230, 0.33, 0.02, 0.020), (0.46, 272, 0.24, 0.05, 0.023), (0.40, 322, 0.40, 0.04, 0.023), (0.39, 292, 0.13, 0.0, 0.015), (0.39, 170, 0.12, 0.0, 0.015), (0.39, 70, 0.13, 0.0, 0.014),
        ],
    ),
    "leaning": dict(
        seed=733,
        limbs=[
            [(-0.515, 0.02, -0.06, 0.021), (-0.465, 0.015, 0.09, 0.024), (-0.36, 0.0, 0.215, 0.031), (-0.21, 0.0, 0.275, 0.043), (-0.06, 0.01, 0.335, 0.055), (0.08, 0.0, 0.43, 0.051), (0.18, -0.01, 0.56, 0.044), (0.235, 0.0, 0.70, 0.038), (0.32, 0.01, 0.82, 0.026), (0.345, 0.01, 0.93, 0.016)],
            [(0.12, 0.0, 0.48, 0.032), (0.085, 0.045, 0.60, 0.026), (0.02, 0.06, 0.70, 0.017), (0.0, 0.05, 0.80, 0.009)],
            [(0.21, 0.0, 0.62, 0.024), (0.295, -0.05, 0.655, 0.018), (0.355, -0.06, 0.72, 0.012), (0.42, -0.08, 0.755, 0.007)],
        ],
        roots=[
            (-0.30, 236, 0.26, 0.05, 0.021), (-0.24, 122, 0.32, 0.07, 0.023), (-0.10, 262, 0.25, 0.06, 0.023), (-0.02, 88, 0.27, 0.05, 0.022),
            (0.06, 312, 0.37, 0.03, 0.024), (0.08, 40, 0.38, 0.03, 0.024), (0.14, 354, 0.33, 0.03, 0.024), (-0.05, 235, 0.10, 0.0, 0.014), (0.02, 330, 0.12, 0.0, 0.014),
        ],
    ),
}


def roots(plan, shape):
    random = np.random.default_rng(plan["seed"])
    trunk = Limb(plan["limbs"][0])
    found = []
    for at, angle, far, arch, thick in plan["roots"]:
        # Along the height of a trunk that stands, and along the length of one that lies.
        i = int(np.argmin(np.abs(trunk.centre[:, 2 if shape == "tall" else 0] - at)))
        start, a = trunk.centre[i], np.radians(angle)
        way, side = np.array([np.cos(a), np.sin(a), 0]), np.array([-np.sin(a), np.cos(a), 0])
        points = []
        for t, up in ((0.0, 1.0), (0.30, 1.0), (0.62, 0.80), (0.86, 0.42), (0.98, 0.10), (1.02, -0.16)):
            sway = side * random.normal() * 0.019 * (t > 0.2)
            high = start[2] * up + arch * np.sin(np.pi * min(t / 0.7, 1)) if up > 0 else -0.055
            points.append((*(start * [1, 1, 0] + way * far * t + sway + [0, 0, high]), thick * (1.05 - 0.38 * t)))
        found.append(points)
        b = np.array(points[2][:3])
        if far < 0.16:
            continue
        if len(found) % 3 == 1:
            # Some send another arch further out.
            turn = way * random.uniform(0.17, 0.20) + side * random.choice([-1, 1]) * random.uniform(0.03, 0.08)
            found.append([(*b, thick * 0.74), (*(b + turn * 0.45 + [0, 0, 0.022]), thick * 0.68), (*(b + turn * 0.85 + [0, 0, -b[2] * 0.42]), thick * 0.60), (*((b + turn) * [1, 1, 0] + [0, 0, -0.055]), thick * 0.52)])
        elif far > 0.33:
            # And some send one straight down before they reach the ground.
            turn = side * random.choice([-1, 1]) * random.uniform(0.09, 0.13) + way * random.uniform(-0.05, 0.02)
            found.append([(*b, thick * 0.72), (*(b + turn * 0.65 + [0, 0, -b[2] * 0.25]), thick * 0.66), (*(b + turn * 1.05 + [0, 0, -b[2] * 0.68]), thick * 0.58), (*((b + turn * 1.1) * [1, 1, 0] + [0, 0, -0.055]), thick * 0.50)])
    return found


def detailed(look, shape, draft):
    plan = SHAPES[shape]
    seed = plan["seed"]
    limbs = [Limb(points, 100) for points in plan["limbs"] + roots(plan, shape)]
    low, high = reach(limbs, 0.012)
    low[2] = -0.045
    obj, p, out = carve(grown(limbs, 0.026, 0.9), low, high, 0.0036, 1, draft)

    def finish_(k, m, p, out):
        here = seed + k * 13
        q = wrapped(m, 1.0, 1, 0.3)
        grain = fractal(np.c_[q[:, :2] * 70, q[:, 2] * 12], here + 1, 3)
        ring = fractal(np.c_[q[:, :2] * 9, q[:, 2] * 55], here + 2, 3)
        cord = fractal(np.c_[q[:, :2] * 26, q[:, 2] * 5], here + 3, 2, ridged=True)
        pore = smoothstep(0.30, 0.45, fractal(np.c_[q[:, :2] * 52, q[:, 2] * 95], here + 4, 2))
        size = np.clip(m["radius"] / 0.04, 0.3, 1.2)
        relief = (cord * 0.0062 + ring * 0.0022 + grain * 0.0014 + fractal(q * 11, here + 5, 2) * 0.006) * size + pore * 0.0012
        tone = 0.52 + grain * 0.22 + ring * 0.10 + cord * 0.24 + fractal(q * 7, here + 6, 2) * 0.28
        colour = mix(ramp(tone, "#4b3e34", "#7e6c5b", "#a69380", "#c9baa5"), linear("#5a4536"), pore * 0.55)
        # Cracks along the trunk, and pale blotches where lichen has settled.
        crack = smoothstep(0.62, 0.90, fractal(np.c_[q[:, :2] * 30, q[:, 2] * 6.5] + fractal(q * 13, here + 8, 2)[:, None] * 0.4, here + 9, 2, ridged=True))
        blotch = smoothstep(0.10, 0.20, fractal(p * 13, seed + 56, 4))
        colour = mix(colour, ramp(0.5 + grain * 0.8, "#a59c8c", "#d3ccbb"), blotch * 0.55)
        colour = mix(colour, linear("#382b22"), crack * 0.70)
        relief -= crack * 0.0055 * size
        end = face(m, out, 0.01)
        return relief * (1 - end), mix(colour, ramp(0.5 + fractal(p * 60, here + 7, 3) * 0.7, "#7a4a34", "#b98862"), end)

    relief, colour, _ = dressed(limbs, p, out, finish_, 0.006)
    # Up to where the tide comes: dark and wet, with a green line, and small pale shells.
    height = p[:, 2] + fractal(p * 8, seed + 50, 3) * 0.045
    wet = smoothstep(0.205, 0.165, height)
    grain = fractal(p * np.array([60, 60, 20]), seed + 51, 3)
    colour = mix(colour, ramp(0.45 + grain * 0.6, "#1c1410", "#3b2a1f", "#5f4633"), wet * 0.92)
    slime = np.exp(-(((height - 0.165) / 0.035) ** 2)) * smoothstep(-0.25, 0.25, fractal(p * 17, seed + 52, 3))
    colour = mix(colour, ramp(0.5 + grain * 0.7, "#2f3a1e", "#66713c"), slime * 0.75)
    _, own, gap = chips(p * 62, seed + 53)
    shell = smoothstep(0.10, 0.26, gap) * (own > 0.60) * smoothstep(0.02, 0.05, p[:, 2]) * smoothstep(0.17, 0.13, height) * smoothstep(0.02, 0.18, fractal(p * 13, seed + 54, 2))
    colour = mix(colour, ramp(0.35 + gap * 1.3, "#8b8372", "#cfc8b6"), shell * 0.85)
    relief += shell * 0.0042
    mud = smoothstep(0.045, -0.01, p[:, 2] + fractal(p * 16, seed + 55, 3) * 0.03)
    colour = mix(colour, linear("#3a2b20"), mud * 0.75)
    drift = fractal(p * 4, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.08, 0.03, -0.06]) + out[:, 2:] * 0.06
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.5)
