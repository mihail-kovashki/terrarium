"""
Roots of a giant tree: one that arches out of the ground, and one like a tall fin.

  python3 assets-src/build.py wood-rootarch
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, grown, mix, ramp, reach, soiled, wrapped  # noqa: E402
from solids import carve, finish, join, tube  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "rootarch", "label": "Giant root", "shapes": ["arch", "buttress"], "triangles": 3400, "cage": 0.020, "quality": 80},
]

ARCH = [
    # The great root, and a thinner one that grew along it.
    [(-0.49, 0.03, -0.09, 0.115), (-0.445, 0.02, 0.10, 0.100), (-0.375, 0.0, 0.33, 0.086), (-0.225, -0.02, 0.565, 0.079), (0.0, -0.015, 0.685, 0.076), (0.205, 0.01, 0.610, 0.071), (0.345, 0.03, 0.40, 0.070), (0.405, 0.02, 0.17, 0.076), (0.455, 0.0, -0.09, 0.090)],
    [(-0.40, -0.13, -0.08, 0.052), (-0.375, -0.085, 0.13, 0.046), (-0.33, -0.055, 0.35, 0.042), (-0.23, -0.03, 0.515, 0.040), (-0.08, 0.050, 0.665, 0.036), (0.06, 0.055, 0.695, 0.030), (0.18, 0.045, 0.655, 0.018)],
    # Smaller roots that leave it, and go down.
    [(0.17, 0.0, 0.62, 0.044), (0.245, -0.075, 0.55, 0.034), (0.265, -0.140, 0.37, 0.028), (0.235, -0.170, 0.17, 0.027), (0.250, -0.195, -0.08, 0.030)],
    [(-0.33, 0.0, 0.42, 0.044), (-0.285, 0.105, 0.38, 0.033), (-0.255, 0.175, 0.23, 0.028), (-0.285, 0.205, 0.06, 0.027), (-0.280, 0.235, -0.08, 0.030)],
    [(0.245, -0.075, 0.545, 0.020), (0.165, -0.130, 0.44, 0.015), (0.130, -0.140, 0.24, 0.013), (0.150, -0.155, 0.06, 0.012), (0.145, -0.160, -0.07, 0.013)],
    [(0.36, 0.03, 0.34, 0.034), (0.375, 0.115, 0.26, 0.027), (0.350, 0.170, 0.11, 0.024), (0.375, 0.200, -0.08, 0.026)],
    # The feet spread out.
    [(-0.45, 0.0, 0.10, 0.066), (-0.515, -0.10, 0.045, 0.044), (-0.505, -0.21, -0.005, 0.029), (-0.545, -0.29, -0.05, 0.014)],
    [(-0.45, 0.03, 0.09, 0.064), (-0.40, 0.14, 0.035, 0.042), (-0.445, 0.25, -0.05, 0.018)],
    [(-0.42, 0.0, 0.07, 0.060), (-0.29, -0.05, 0.035, 0.040), (-0.19, -0.025, 0.010, 0.028), (-0.105, -0.075, -0.045, 0.013)],
    [(0.42, 0.0, 0.10, 0.056), (0.40, -0.11, 0.050, 0.038), (0.445, -0.20, 0.010, 0.027), (0.42, -0.30, -0.05, 0.013)],
    [(0.42, 0.0, 0.08, 0.054), (0.30, 0.055, 0.030, 0.034), (0.21, 0.035, 0.004, 0.023), (0.15, 0.080, -0.045, 0.012)],
    [(0.43, 0.0, 0.07, 0.054), (0.51, 0.07, 0.022, 0.034), (0.545, 0.17, -0.05, 0.014)],
]
# Each fin: points of x, depth, height, and half its thickness at the foot and at the top.
FINS = [
    [(-0.57, 0.10, -0.06, 0.050, 0.016), (-0.49, 0.075, 0.13, 0.068, 0.019), (-0.37, 0.020, 0.345, 0.082, 0.021), (-0.22, -0.030, 0.415, 0.084, 0.019), (-0.06, -0.015, 0.325, 0.076, 0.018), (0.10, 0.045, 0.225, 0.066, 0.018), (0.26, 0.070, 0.150, 0.054, 0.018), (0.42, 0.025, 0.085, 0.040, 0.016), (0.57, 0.050, -0.05, 0.020, 0.010)],
    [(-0.10, -0.015, 0.29, 0.060, 0.018), (0.02, -0.085, 0.215, 0.058, 0.017), (0.13, -0.185, 0.135, 0.048, 0.016), (0.27, -0.215, 0.075, 0.034, 0.014), (0.40, -0.290, -0.05, 0.018, 0.010)],
    [(-0.33, 0.01, 0.30, 0.060, 0.018), (-0.335, -0.09, 0.190, 0.056, 0.017), (-0.40, -0.19, 0.100, 0.042, 0.015), (-0.40, -0.30, -0.05, 0.020, 0.010)],
    [(-0.24, -0.02, 0.29, 0.056, 0.018), (-0.20, 0.09, 0.185, 0.052, 0.016), (-0.11, 0.18, 0.105, 0.040, 0.015), (-0.09, 0.31, -0.05, 0.018, 0.010)],
]


class Fin:
    """A wall that follows a path on the ground: broad at its foot, thin at the top."""

    def __init__(self, points):
        points = np.array(points)
        # The same smooth path as a limb has, twice, to carry all five numbers.
        flat = Limb(np.c_[points[:, :2], points[:, 2] * 0, points[:, 3]], 140)
        at = np.linspace(0, 1, len(points))
        t = np.linspace(0, 1, 140)
        smooth = np.ones(17) / 17
        ease = lambda v: np.convolve(np.pad(np.interp(t, at, v), 8, "edge"), smooth, "valid")
        self.path, self.along = flat.centre[:, :2], flat.along
        self.high, self.foot, self.top = ease(points[:, 2]), ease(points[:, 3]), ease(points[:, 4])

    def measure(self, p):
        nearest, apart = np.empty(len(p), int), np.empty(len(p))
        for start in range(0, len(p), 20000):
            gap = np.linalg.norm(p[start : start + 20000, None, :2] - self.path[None], axis=2)
            i = np.argmin(gap, 1)
            nearest[start : start + 20000], apart[start : start + 20000] = i, gap[np.arange(len(i)), i]
        return nearest, apart

    def solid(self, p):
        i, apart = self.measure(p)
        high, foot, top = self.high[i], self.foot[i], self.top[i]
        up = np.clip((p[:, 2] + 0.05) / np.maximum(high + 0.05, 0.02), 0, 1)
        # A thicker lip runs along the top.
        lip = 0.45 * top * np.exp(-(((p[:, 2] - high + 0.022) / 0.022) ** 2))
        side = apart - (top + (foot - top) * (1 - up) ** 2.3 + lip)
        over = p[:, 2] - high
        a, b = side + 0.016, over + 0.016
        return (np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - 0.016) * 0.85


def damp(tone, wet):
    return mix(ramp(tone, "#261f1a", "#4d4136", "#776856", "#998a75"), ramp(tone, "#211b17", "#463d35", "#6d6257", "#8c8275"), wet)


def arch(draft, seed):
    limbs = [Limb(points, 150) for points in ARCH]
    # Thin roots and tufts of moss that hang from the arch.
    random = np.random.default_rng(seed)
    threads, tufts = [], []
    for along in np.arange(0.42, 1.36, 0.062):
        (x, y, z), *_ = limbs[0].place(along + random.normal() * 0.01, 0)
        y += random.normal() * 0.022
        long = 0.05 + 0.11 * random.random() ** 1.5
        sway = random.normal(size=2) * 0.010
        if random.random() < 0.35:
            long *= 2.0
            threads.append(tube([(x, y, z + 0.03), (x + sway[0], y + sway[1], z - long * 0.55), (x - sway[0], y + sway[1] * 2, z - long)], [0.009, 0.0062, 0.0035]))
        else:
            tufts.append(tube([(x, y, z + 0.015), (x + sway[0] * 0.5, y, z - long * 0.45), (x + sway[0], y + sway[1], z - long)], [0.012, 0.0085, 0.0045]))
    low, high = reach(limbs, 0.02)
    low[2] = -0.065
    tuft = join(*tufts)

    def near_tufts(p):
        # They are many and small, so they are only measured where they can be.
        found = np.full(len(p), 0.05)
        near = p[:, 2] > 0.12
        if near.any():
            found[near] = np.minimum(tuft(p[near]), 0.05)
        return found

    obj, p, out = carve(join(grown(limbs, 0.045, 0.9), *threads, near_tufts, soft=0.012), low, high, 0.0048, 1 if draft else 2, draft)

    def bark(k, m, p, out):
        here = seed + k * 31
        q = wrapped(m, 1.6, 1, 0.2)
        cord = fractal(np.c_[q[:, :2] * 15, q[:, 2] * 2.2] + fractal(q * 6, here + 1, 2)[:, None] * 0.3, here + 2, 3, ridged=True)
        ring = fractal(np.c_[q[:, :2] * 9, q[:, 2] * 44] + fractal(q * 12, here + 3, 2)[:, None] * 0.5, here + 4, 3)
        grain = fractal(q * 60, here + 5, 3)
        crack = smoothstep(0.66, 0.9, fractal(np.c_[q[:, :2] * 26, q[:, 2] * 6], here + 6, 2, ridged=True))
        size = np.clip(m["radius"] / 0.075, 0.2, 1.2)
        relief = (cord * 0.0095 + ring * 0.0045 + fractal(q * 8, here + 7, 2) * 0.011 - crack * 0.006) * size + grain * 0.0012
        tone = 0.50 + cord * 0.20 + ring * 0.26 + grain * 0.24 - crack * 0.45
        return relief, damp(tone, smoothstep(-0.2, 0.35, fractal(q * 6, here + 8, 3)))

    relief, colour, _ = dressed(limbs, p, out, bark, 0.012)
    hang = smoothstep(0.006, 0.001, near_tufts(p)) * smoothstep(-0.004, 0.003, np.min([limb.solid(p) for limb in limbs[:4]], 0))
    return obj, p, out, relief, colour, hang


def buttress(draft, seed):
    fins = [Fin(points) for points in FINS]
    wave = lambda p: np.c_[fractal(p * 5, seed + 1, 2) * 0.012, fractal(p * np.array([7, 7, 3]), seed + 2, 2) * 0.022, p[:, 0] * 0]
    thin = [Limb(points, 90) for points in (
        [(0.10, 0.10, 0.03, 0.036), (0.20, 0.19, 0.022, 0.026), (0.19, 0.29, 0.004, 0.019), (0.26, 0.37, -0.04, 0.010)],
        [(-0.46, 0.13, 0.03, 0.034), (-0.42, 0.22, 0.018, 0.025), (-0.47, 0.31, -0.04, 0.011)],
        [(-0.02, -0.12, 0.03, 0.032), (-0.09, -0.22, 0.018, 0.024), (-0.06, -0.33, -0.04, 0.010)],
    )]
    solid = join(*[lambda p, fin=fin: fin.solid(p + wave(p)) for fin in fins], grown(thin, 0.02), soft=0.05)
    obj, p, out = carve(solid, (-0.60, -0.36, -0.045), (0.60, 0.40, 0.44), 0.0050, 1 if draft else 2, draft)
    moved = p + wave(p)
    all_ = np.array([fin.solid(moved) for fin in fins])
    weights = np.exp(-np.clip(all_, -0.03, 0.2) / 0.012) + 1e-12
    weights /= weights.sum(0)
    relief, tone = np.zeros(len(p)), np.zeros(len(p))
    for k, fin in enumerate(fins):
        i, _ = fin.measure(moved)
        # Lines that keep the shape of the top edge, as the wood grew upwards.
        up = (p[:, 2] + 0.05) / np.maximum(fin.high[i] + 0.05, 0.05)
        q = np.c_[fin.along[i] * 3.2, up * 7.5 + p[:, 1] * 3, p[:, 1] * 5]
        here = seed + 40 * k
        cord = fractal(q + fractal(p * 6, here + 1, 2)[:, None] * 0.35, here + 2, 3, ridged=True)
        fold = fractal(np.c_[fin.along[i] * 11, up * 1.1, p[:, 1] * 2], here + 3, 2)
        relief += weights[k] * (cord * 0.0080 + fold * 0.0100 * np.clip(1.2 - up, 0.2, 1))
        tone += weights[k] * (cord * 0.24 + fold * 0.18)
    ring = fractal(np.c_[p[:, 0] * 42, p[:, 1] * 30, p[:, 2] * 12], seed + 4, 3)
    grain = fractal(p * 58, seed + 5, 3)
    crack = smoothstep(0.68, 0.92, fractal(np.c_[p[:, 0] * 8, p[:, 1] * 18, p[:, 2] * 24], seed + 6, 2, ridged=True))
    relief += ring * 0.0022 + grain * 0.0012 - crack * 0.005
    tone += 0.48 + ring * 0.18 + grain * 0.24 - crack * 0.4
    return obj, p, out, relief, damp(tone, smoothstep(-0.2, 0.35, fractal(p * 6, seed + 8, 3))), np.zeros(len(p))


def detailed(look, shape, draft):
    seed = 903 if shape == "arch" else 942
    obj, p, out, relief, colour, hang = (arch if shape == "arch" else buttress)(draft, seed)
    pore = smoothstep(0.34, 0.46, fractal(p * np.array([60, 60, 85]), seed + 50, 2))
    colour = mix(colour, linear("#a99b84"), pore * 0.45)
    lichen = smoothstep(0.26, 0.38, fractal(p * 15, seed + 51, 4)) * smoothstep(-0.5, 0.2, out[:, 2])
    colour = mix(colour, ramp(0.5 + fractal(p * 80, seed + 52, 2) * 0.7, "#7f8a72", "#aeb59d"), lichen * 0.55)

    # Moss lies thick along the top, and thins out down the sides.
    ridge = 0.10 * smoothstep(0.1, 0.4, p[:, 2]) if shape == "buttress" else 0.0
    patch = fractal(p * 6.5, seed + 60, 4) * 1.2 + out[:, 2] * 0.80 + ridge + 0.16 * smoothstep(0.12, 0.0, p[:, 2]) + 0.17
    moss = np.maximum(smoothstep(0.44, 0.68, patch), hang)
    clumps = np.clip(np.abs(fractal(p * 42 + fractal(p * 26, seed + 61, 2)[:, None] * 0.4, seed + 62, 2)) * 2.6, 0, 1)
    clumps = np.where(hang > 0.5, 0.35 + fractal(p * np.array([100, 100, 15]), seed + 67, 2) * 0.8, clumps)
    tufts = fractal(p * 120, seed + 63, 2)
    cushion = fractal(p * 17, seed + 64, 2) * 0.5 + 0.5
    green = ramp(0.08 + clumps * 0.38 + cushion * 0.24 + tufts * 0.42 + out[:, 2] * 0.10, "#1b2812", "#3d5428", "#688442", "#8fa35a")
    raised = moss * (0.004 + cushion * 0.012 + clumps * 0.007 + tufts * 0.003) * np.where(hang > 0.5, 0.3, 1)
    # A thin green film on damp bark.
    film = smoothstep(-0.05, 0.4, fractal(p * 8, seed + 65, 3) + out[:, 2] * 0.2)
    colour = mix(colour, linear("#56603a"), film * 0.35)
    colour, relief = mix(colour, green, moss), relief * (1 - moss * 0.6) + raised
    drift = fractal(p * 4, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.08, 0.03, -0.06])
    colour = soiled(colour, p, seed + 90, 0.015, 0.55)
    # Drawn in a little, to keep to its room.
    return finish(obj, (p + out * relief[:, None]) * [0.945, 1, 1], colour)


run(FAMILIES, detailed, away=2.6)
