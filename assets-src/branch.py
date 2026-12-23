"""
Branches that stand up by themselves: one bleached and bare, one dark and mossy.

  python3 assets-src/build.py wood-branch wood-mossbranch
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, face, grown, mix, ramp, reach, soiled, wrapped  # noqa: E402
from solids import ball, carve, cut, finish, join, tube  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "branch", "label": "Standing branch", "shapes": ["forked", "leaning"], "triangles": 3200, "cage": 0.014, "quality": 80},
    {"kind": "wood", "look": "mossbranch", "label": "Mossy branch", "shapes": ["forked", "leaning"], "triangles": 3400, "cage": 0.018, "quality": 78},
]

# Each limb is a list of points: x, depth, height and thickness. The first is the trunk.
LIMBS = {
    ("branch", "forked"): [
        [(-0.03, 0.01, -0.08, 0.078), (-0.03, 0.005, 0.03, 0.066), (0.0, 0.0, 0.17, 0.056), (0.035, 0.0, 0.31, 0.054), (0.02, 0.01, 0.42, 0.044), (-0.05, 0.03, 0.55, 0.034), (-0.10, 0.02, 0.70, 0.026), (-0.075, -0.01, 0.84, 0.017), (-0.10, -0.02, 0.96, 0.008)],
        [(0.03, 0.0, 0.31, 0.042), (0.10, -0.03, 0.42, 0.034), (0.125, -0.06, 0.55, 0.027), (0.19, -0.07, 0.67, 0.018), (0.205, -0.10, 0.80, 0.008)],
        [(-0.09, 0.025, 0.66, 0.018), (-0.155, 0.06, 0.74, 0.013), (-0.19, 0.06, 0.83, 0.006)],
        [(0.13, -0.06, 0.56, 0.018), (0.12, -0.01, 0.65, 0.013), (0.145, 0.03, 0.735, 0.006)],
        [(0.01, 0.0, 0.20, 0.032), (-0.07, -0.05, 0.265, 0.021), (-0.10, -0.075, 0.325, 0.014)],
        [(-0.03, 0.0, 0.075, 0.046), (-0.10, -0.035, 0.040, 0.030), (-0.165, -0.035, 0.018, 0.022), (-0.235, -0.075, -0.035, 0.010)],
        [(-0.02, 0.0, 0.065, 0.044), (0.035, -0.065, 0.028, 0.029), (0.10, -0.095, 0.006, 0.020), (0.14, -0.15, -0.035, 0.010)],
        [(-0.02, 0.01, 0.10, 0.044), (0.06, 0.045, 0.060, 0.030), (0.135, 0.055, 0.022, 0.022), (0.21, 0.10, -0.035, 0.010)],
        [(-0.04, 0.01, 0.05, 0.040), (-0.075, 0.085, 0.012, 0.025), (-0.13, 0.15, -0.04, 0.012)],
    ],
    ("branch", "leaning"): [
        [(-0.13, 0.0, -0.08, 0.080), (-0.125, 0.0, 0.03, 0.068), (-0.10, 0.0, 0.16, 0.058), (-0.03, 0.015, 0.33, 0.049), (0.06, 0.02, 0.47, 0.041), (0.115, 0.0, 0.62, 0.031), (0.19, -0.03, 0.75, 0.020), (0.235, -0.03, 0.875, 0.008)],
        [(-0.05, 0.01, 0.29, 0.036), (-0.105, 0.045, 0.41, 0.028), (-0.10, 0.075, 0.54, 0.020), (-0.15, 0.08, 0.66, 0.008)],
        [(0.05, 0.02, 0.46, 0.028), (0.145, 0.06, 0.505, 0.020), (0.215, 0.10, 0.575, 0.013), (0.235, 0.12, 0.65, 0.006)],
        [(0.11, 0.0, 0.60, 0.020), (0.09, -0.055, 0.70, 0.014), (0.115, -0.08, 0.80, 0.006)],
        [(-0.09, 0.0, 0.19, 0.030), (-0.02, -0.065, 0.225, 0.020), (0.02, -0.095, 0.21, 0.015)],
        [(-0.13, 0.0, 0.055, 0.044), (-0.19, -0.04, 0.025, 0.028), (-0.245, -0.10, -0.035, 0.012)],
        [(-0.12, 0.0, 0.105, 0.046), (-0.03, -0.04, 0.060, 0.034), (0.06, -0.045, 0.026, 0.025), (0.15, -0.10, -0.035, 0.011)],
        [(-0.12, 0.0, 0.065, 0.044), (-0.07, 0.065, 0.030, 0.029), (0.0, 0.10, 0.006, 0.020), (0.05, 0.16, -0.035, 0.010)],
        [(-0.14, 0.0, 0.05, 0.038), (-0.18, 0.08, 0.010, 0.024), (-0.21, 0.14, -0.04, 0.012)],
    ],
    ("mossbranch", "forked"): [
        [(0.05, 0.0, -0.08, 0.098), (0.05, 0.0, 0.03, 0.083), (0.035, 0.0, 0.17, 0.066), (-0.01, 0.0, 0.31, 0.060), (-0.02, 0.0, 0.40, 0.054), (0.03, 0.02, 0.53, 0.042), (0.045, 0.03, 0.67, 0.034), (0.105, 0.02, 0.80, 0.026), (0.12, 0.0, 0.93, 0.018)],
        [(-0.015, 0.0, 0.36, 0.044), (-0.095, -0.02, 0.45, 0.038), (-0.165, -0.04, 0.50, 0.031), (-0.185, -0.035, 0.63, 0.024), (-0.225, -0.03, 0.72, 0.015)],
        [(0.035, 0.02, 0.57, 0.028), (0.125, -0.03, 0.605, 0.021), (0.20, -0.06, 0.675, 0.014)],
        [(0.03, 0.0, 0.20, 0.036), (0.11, -0.055, 0.255, 0.027), (0.145, -0.085, 0.31, 0.022)],
        [(0.05, 0.0, 0.075, 0.050), (0.13, -0.045, 0.042, 0.034), (0.19, -0.05, 0.014, 0.024), (0.245, -0.09, -0.035, 0.012)],
        [(0.04, 0.0, 0.065, 0.050), (-0.02, -0.075, 0.030, 0.033), (-0.085, -0.10, 0.006, 0.023), (-0.13, -0.16, -0.035, 0.012)],
        [(0.04, 0.0, 0.11, 0.050), (-0.05, 0.035, 0.066, 0.036), (-0.14, 0.035, 0.026, 0.026), (-0.225, 0.085, -0.035, 0.012)],
        [(0.06, 0.0, 0.05, 0.044), (0.10, 0.08, 0.014, 0.028), (0.15, 0.15, -0.04, 0.013)],
    ],
    ("mossbranch", "leaning"): [
        [(0.145, 0.0, -0.08, 0.096), (0.14, 0.0, 0.03, 0.082), (0.12, 0.0, 0.17, 0.066), (0.05, 0.0, 0.34, 0.057), (-0.045, 0.0, 0.47, 0.049), (-0.13, -0.01, 0.565, 0.040), (-0.185, -0.02, 0.69, 0.030), (-0.195, -0.01, 0.80, 0.020)],
        [(-0.02, 0.0, 0.44, 0.038), (0.015, 0.045, 0.56, 0.030), (0.0, 0.07, 0.69, 0.023), (0.04, 0.07, 0.80, 0.014)],
        [(0.10, 0.0, 0.22, 0.038), (0.175, -0.045, 0.30, 0.028), (0.205, -0.065, 0.40, 0.021), (0.19, -0.075, 0.47, 0.016)],
        [(-0.12, -0.01, 0.55, 0.026), (-0.19, 0.045, 0.565, 0.019), (-0.235, 0.075, 0.60, 0.013)],
        [(0.14, 0.0, 0.055, 0.048), (0.195, 0.05, 0.026, 0.031), (0.245, 0.12, -0.035, 0.013)],
        [(0.14, 0.0, 0.11, 0.050), (0.045, -0.035, 0.064, 0.037), (-0.05, -0.035, 0.026, 0.027), (-0.14, -0.09, -0.035, 0.012)],
        [(0.13, 0.0, 0.065, 0.048), (0.07, 0.07, 0.030, 0.031), (0.0, 0.10, 0.006, 0.022), (-0.05, 0.16, -0.035, 0.011)],
        [(0.15, 0.0, 0.05, 0.044), (0.19, -0.08, 0.012, 0.027), (0.22, -0.15, -0.04, 0.012)],
    ],
}
SEEDS = {("branch", "forked"): 211, ("branch", "leaning"): 232, ("mossbranch", "forked"): 251, ("mossbranch", "leaning"): 273}


def bleached(seed):
    """Silver grain that runs along each limb, with long dry cracks."""

    def finish_(k, m, p, out):
        here = seed + k * 37
        q = wrapped(m, 5.0, 1, 0.3)
        long = np.c_[q[:, :2], q[:, 2] / 9]
        grain = fractal(long * 66 + fractal(q * 9, here + 1, 2)[:, None] * 0.35, here + 2, 4)
        cords = fractal(np.c_[q[:, :2] * 24, q[:, 2] * 2.6] + fractal(q * 7, here + 3, 2)[:, None] * 0.3, here + 4, 2, ridged=True)
        check = smoothstep(0.74, 0.93, fractal(np.c_[q[:, :2] * 27, q[:, 2] * 3.2], here + 5, 2, ridged=True))
        size = np.clip(m["radius"] / 0.05, 0.25, 1.1)
        relief = (cords * 0.0060 + grain * 0.0026 - check * 0.0075 + fractal(q * 9, here + 6, 2) * 0.009) * size
        tone = 0.66 + grain * 0.36 + cords * 0.20 - check * 0.75 + fractal(q * 7, here + 7, 2) * 0.22
        colour = ramp(tone, "#53493f", "#948978", "#bdb3a1", "#ddd5c5")
        end = face(m, out, 0.01)
        return relief * (1 - end), mix(colour, ramp(0.5 + fractal(p * 80, here + 8, 2) * 0.6, "#6d5a46", "#a8977f"), end)

    return finish_


def barked(seed):
    """Dark bark, cracked along its length."""

    def finish_(k, m, p, out):
        here = seed + k * 37
        q = wrapped(m, 1.0, 1, 0.25)
        warp = np.stack([fractal(q * 16 + 7 * j, here + j, 2) for j in range(3)], -1) * 0.012
        plates = fractal((np.c_[q[:, :2], q[:, 2] / 4.0] + warp) * 32, here + 3, 3, ridged=True)
        furrow = smoothstep(0.05, 0.6, plates)
        flake = fractal(np.c_[q[:, :2] * 70, q[:, 2] * 36], here + 5, 3)
        size = np.clip(m["radius"] / 0.06, 0.3, 1.1)
        relief = (-furrow * 0.011 + flake * 0.0026 + fractal(q * 9, here + 6, 2) * 0.010) * size
        tone = 0.62 - furrow * 0.6 + flake * 0.36 + fractal(q * 7, here + 7, 2) * 0.22
        colour = ramp(tone, "#1f1712", "#463527", "#6f5842", "#8f7a60")
        end = face(m, out, 0.01)
        return relief * (1 - end), mix(colour, ramp(0.5 + fractal(p * 60, here + 8, 3) * 0.7, "#5f4028", "#b48d5f"), end)

    return finish_


def hanging(limbs, seed):
    """Tufts of moss that hang from the undersides of the higher limbs."""
    random = np.random.default_rng(seed)
    strands = []
    for limb in limbs[:4]:
        at = 0.035
        while at < limb.length - 0.02:
            i = int(np.searchsorted(limb.along, at))
            slope = np.hypot(*limb.ahead[i][:2])
            if limb.centre[i][2] > 0.24 and slope > 0.35 and random.random() < 0.95:
                long = (0.03 + 0.085 * random.random() ** 1.5) * min(1, slope + 0.2)
                sway = random.normal(size=2) * 0.006
                x, y, z = limb.centre[i]
                y += random.normal() * limb.radius[i] * 0.4
                foot = z - limb.radius[i] * 0.75
                strands.append(tube([(x, y, foot + 0.008), (x + sway[0], y + sway[1], foot - long * 0.5), (x + sway[0] * 0.4, y + sway[1] * 1.7, foot - long)], [0.013, 0.0080, 0.0022]))
            at += 0.012 + random.random() * 0.024
    return strands


def detailed(look, shape, draft):
    seed = SEEDS[look, shape]
    bent = np.random.default_rng(seed)
    limbs = []
    for k, points in enumerate(LIMBS[look, shape]):
        points = np.array(points)
        # Small bends that nobody would draw by hand.
        points[1:-1, :3] += bent.normal(size=(len(points) - 2, 3)) * 0.006
        limbs.append(Limb(points, 120))
    solid = grown(limbs, 0.028)
    if look == "branch":
        # An old knot hole in the trunk, and where a limb was lost.
        low = limbs[0]
        a, b = low.place(0.30, 2.6 if shape == "forked" else 2.2), low.place(0.47, 1.2)
        holes = [ball((0.017, 0.030, 0.027), a[0]), ball((0.012, 0.018, 0.018), b[0])]
        solid = cut(solid, *holes, soft=0.012)
    strands = hanging(limbs, seed) if look == "mossbranch" else []
    low, high = reach(limbs, 0.02)
    low[2] = -0.075
    if strands:
        solid = join(solid, join(*strands), soft=0.014)
    obj, p, out = carve(solid, low, high, 0.0040, 1 if draft else 2, draft)
    relief, colour, _ = dressed(limbs, p, out, (bleached if look == "branch" else barked)(seed), 0.008)

    up = out[:, 2]
    if look == "branch":
        inside = smoothstep(0.003, -0.003, np.minimum(holes[0](p), holes[1](p)) - 0.003)
        colour = mix(colour, linear("#33271d"), inside * 0.9)
        # Warm where it is sheltered, and pale where the sun reached it.
        colour *= 1 + (up * 0.10 + 0.02)[:, None] * np.array([1.0, 1.0, 1.05])
        green = smoothstep(0.30, 0.5, fractal(p * 13, seed + 51, 3) + 0.25 * smoothstep(0.22, 0.0, p[:, 2]) - 0.12)
        colour = mix(colour, linear("#8c8f6c"), green * 0.4)
        colour = mix(colour, linear("#5b4a3a"), smoothstep(0.17, 0.0, p[:, 2] + fractal(p * 12, seed + 52, 3) * 0.06) * 0.55)
        colour = soiled(colour, p, seed + 90, 0.035, 0.6)
    else:
        hang = np.full(len(p), 1.0)
        for strand in strands:
            hang = np.minimum(hang, strand(p))
        tuft = smoothstep(0.006, 0.001, hang) * smoothstep(-0.004, 0.003, np.min([limb.solid(p) for limb in limbs[:4]], 0))
        # Thickest on top, on the damp side, and round the foot.
        damp = -out[:, 0] * 0.22 + out[:, 1] * 0.12
        patch = fractal(p * 8, seed + 60, 4) * 1.3 + up * 0.55 + damp + 0.26 * smoothstep(0.24, 0.02, p[:, 2]) + 0.19
        moss = np.maximum(smoothstep(0.40, 0.62, patch), tuft)
        clumps = np.clip(np.abs(fractal(p * 48 + fractal(p * 30, seed + 61, 2)[:, None] * 0.4, seed + 62, 2)) * 2.6, 0, 1)
        tufts = fractal(p * np.array([140, 140, 90]), seed + 63, 2)
        cushion = fractal(p * 20, seed + 64, 2) * 0.5 + 0.5
        clumps = np.where(tuft > 0.5, 0.35 + fractal(p * np.array([110, 110, 16]), seed + 67, 2) * 0.8, clumps)
        green = ramp(0.08 + clumps * 0.40 + cushion * 0.22 + tufts * 0.45 + up * 0.10, "#1c2913", "#40552a", "#6d8745", "#93a65c")
        raised = moss * (0.003 + cushion * 0.009 + clumps * 0.006 + tufts * 0.003) * np.where(tuft > 0.5, 0.35, 1)
        lichen = smoothstep(0.30, 0.40, fractal(p * 24, seed + 65, 3)) * (1 - moss)
        colour = mix(colour, ramp(0.5 + fractal(p * 90, seed + 66, 2), "#8c957f", "#b9bfa6"), lichen * 0.6)
        colour, relief = mix(colour, green, moss), relief * (1 - moss * 0.6) + raised
        colour = soiled(colour, p, seed + 90, 0.0, 0.5)
    drift = fractal(p * 4, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.08, 0.03, -0.06])
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.5)
