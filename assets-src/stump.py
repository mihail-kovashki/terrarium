"""
Old tree stumps with spreading roots. One was sawn, and one broke in a storm.

  python3 assets-src/build.py wood-stump
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, grown, mix, mossy, ramp, soiled, wrapped  # noqa: E402
from solids import ball, carve, common, cut, finish, join  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "stump", "label": "Tree stump", "shapes": ["wide", "broken"], "triangles": 3300, "cage": 0.02, "quality": 78},
]
FOOT = -0.07

# Each root: its angle, how far it goes, its thickness, how much it bends on the way, and its height at the trunk.
ROOTS = {
    "wide": [(12, 0.315, 0.060, 14, 0.06), (68, 0.30, 0.050, -16, 0.045), (118, 0.29, 0.056, 12, 0.06), (170, 0.32, 0.064, -10, 0.065),
             (222, 0.30, 0.054, 18, 0.05), (283, 0.305, 0.058, -20, 0.055), (328, 0.29, 0.046, 10, 0.04)],
    "broken": [(28, 0.31, 0.060, -14, 0.08), (95, 0.28, 0.048, 16, 0.06), (160, 0.315, 0.062, 12, 0.085), (214, 0.29, 0.046, -18, 0.055),
               (300, 0.30, 0.056, 16, 0.07), (345, 0.25, 0.040, 10, 0.04)],
}
# The trunk: x, depth, height and thickness.
TRUNKS = {
    "wide": [(0, 0, FOOT, 0.205), (0.0, 0.0, 0.03, 0.190), (0.004, 0.004, 0.13, 0.172), (0.008, 0.008, 0.27, 0.166)],
    "broken": [(0, 0, FOOT, 0.165), (0.0, 0.0, 0.04, 0.148), (0.006, 0.006, 0.17, 0.128), (0.016, 0.014, 0.43, 0.122)],
}


def ribs(shape):
    """The trunk swells into each of its roots."""
    angles = [np.radians(root[0]) for root in ROOTS[shape]]

    def form(angle, along):
        low = smoothstep(0.30, 0.04, along)
        swell = sum(np.exp(-((np.angle(np.exp(1j * (angle - a))) / 0.26) ** 2)) for a in angles)
        slow = 0.04 * np.sin(angle * 2 + 1.1) + 0.025 * np.sin(angle * 3 + 2.0)
        return 1 + slow + low * (0.20 * swell - 0.05) + 0.035 * swell

    return form


def root(angle, far, thick, bend, high, trunk):
    points = []
    for t, up in ((0.35, 1.0), (0.62, 0.80), (0.80, 0.34), (0.93, 0.02), (1.03, -1.1)):
        a = np.radians(angle + bend * (t - 0.5) * 2 * (1 if t < 0.85 else 0.5))
        r = trunk * 0.35 + (far - trunk * 0.35) * (t - 0.35) / 0.7
        points.append((np.cos(a) * r, np.sin(a) * r, high * up, thick * (1.12 - t * 0.72)))
    return Limb(points, 90)


def broken_top(p):
    """How high the wood still stands: a level middle, and a torn rim that rises behind."""
    angle, r = np.arctan2(p[:, 1], p[:, 0]), np.hypot(p[:, 0], p[:, 1])
    grain = np.stack([p[:, 0] * 46, p[:, 1] * 46, p[:, 0] * 0], -1)
    rough = fractal(grain, 6, 3)
    rise = np.clip(0.5 + 0.62 * np.cos(angle - np.radians(118)), 0, 1) ** 1.5
    teeth = np.abs(((angle * 1.75 + 0.35 + rough * 0.25) % 1) * 2 - 1)
    rim = smoothstep(0.052, 0.088, r + fractal(grain * 0.4, 5, 2) * 0.03 + rise * 0.012)
    level = 0.215 + fractal(grain * 0.7, 7, 2) * 0.012
    return level + rim * rise * (0.075 + 0.125 * teeth + 0.05 * rough)


def sawn_top(p):
    """Two cuts that did not quite meet leave a low step."""
    step = smoothstep(-0.006, 0.006, p[:, 0] * 0.5 + p[:, 1] * 0.87 - 0.055 + fractal(p * 20, 4, 2) * 0.008)
    return 0.200 + 0.013 * step + p[:, 0] * 0.02


def detailed(look, shape, draft):
    seed = 141 if shape == "wide" else 162
    trunk = Limb(TRUNKS[shape], form=ribs(shape))
    limbs = [trunk] + [root(*r, TRUNKS[shape][1][3]) for r in ROOTS[shape]]
    top = sawn_top if shape == "wide" else broken_top
    lid = lambda p: (p[:, 2] - top(p)) * (0.9 if shape == "wide" else 0.45)
    # A hollow low in front, and one that runs down through the broken wood.
    if shape == "wide":
        hollow = join(ball((0.050, 0.13, 0.062), (0.052, -0.17, 0.045)), ball((0.032, 0.09, 0.052), (0.046, -0.16, 0.090)), soft=0.03)
    else:
        hollow = join(ball((0.036, 0.13, 0.080), (-0.034, -0.13, 0.060)), ball((0.022, 0.09, 0.055), (-0.012, -0.12, 0.128)), ball((0.016, 0.09, 0.03), (-0.045, -0.12, 0.118)), soft=0.03)
        whole = hollow
        hollow = lambda p: whole(p) + fractal(p * 26, 9, 2) * 0.012
    solid = cut(common(grown(limbs, 0.035), lid, soft=0.004), hollow, soft=0.012)
    obj, p, out = carve(solid, (-0.35, -0.35, FOOT + 0.004), (0.35, 0.35, 0.44), 0.0045, 2, draft)
    hole = smoothstep(0.004, -0.004, hollow(p) - 0.004)
    thin = smoothstep(0.235, 0.27, p[:, 2]) if shape == "broken" else np.zeros(len(p))
    # Wood shows where it was cut or broken, and bark everywhere else.
    open_ = smoothstep(-0.022, -0.006, p[:, 2] - top(p)) * smoothstep(0.94, 0.90, trunk.measure(p)["across"] + fractal(p * 25, seed, 2) * 0.03)

    def bark(k, m, p, out):
        here = seed + k * 40
        q = wrapped(m, 0.5)
        warp = np.stack([fractal(q * 15 + 7 * j, here + j, 2) for j in range(3)], -1) * 0.014
        long = np.c_[q[:, :2], q[:, 2] / 4.2] + warp
        scale = 1.0 if k == 0 else 1.35
        plates = fractal(long * 21 * scale, here + 3, 3, ridged=True)
        furrow = smoothstep(0.05, 0.62, plates)
        cross = smoothstep(0.45, 0.85, fractal(np.c_[q[:, :2] * 16, q[:, 2] * 38], here + 4, 2, ridged=True)) * (1 - furrow)
        flake = fractal(np.c_[q[:, :2] * 75, q[:, 2] * 36], here + 5, 3)
        deep = 0.014 if k == 0 else 0.007
        relief = -furrow * deep - cross * deep * 0.35 + flake * 0.0022 + fractal(q * 9, here + 6, 2) * 0.008
        tone = 0.70 - furrow * 0.62 - cross * 0.22 + flake * 0.32 + fractal(q * 8, here + 7, 2) * 0.22
        return relief, ramp(tone, "#271c15", "#5d4735", "#8b7259", "#ab967a")

    relief, colour, _ = dressed(limbs, p, out, bark, 0.012)

    relief *= 1 - thin * 0.75

    m = trunk.measure(p)
    far = m["across"] + fractal(np.c_[p[:, :2] * 9, p[:, 2] * 2], seed + 201, 3) * 0.05
    distance = far * 0.17
    rings = np.sin(distance * 640 + fractal(p * 6, seed + 202, 2) * 2.5) * (0.6 + 0.4 * fractal(np.c_[far * 9, far * 0, far * 0], seed + 203, 2))
    turn = m["angle"] + fractal(np.c_[p[:, :2] * 14, p[:, 2] * 0], seed + 204, 2) * 0.22
    split = np.zeros(len(p))
    for at, wide, start in ((0.4, 0.050, 0.05), (1.9, 0.032, 0.25), (3.1, 0.045, 0.1), (4.35, 0.03, 0.35), (5.5, 0.04, 0.2)):
        d = np.abs(np.angle(np.exp(1j * (turn - at)))) * far
        split = np.maximum(split, smoothstep(wide * 0.75, wide * 0.15, d) * smoothstep(start, start + 0.15, far) * smoothstep(1.0, 0.8, far))
    speckle = fractal(p * 70, seed + 205, 3)
    grey = smoothstep(-0.25, 0.4, fractal(p * 9, seed + 206, 3))
    if shape == "wide":
        tone = 0.64 + rings * 0.17 + speckle * 0.22 - smoothstep(0.30, 0.0, far) * 0.30 - smoothstep(0.80, 0.92, far) * 0.22
        wood = mix(ramp(tone, "#5b3f28", "#a37c52", "#cfae7e"), ramp(tone, "#554c42", "#978b7a", "#c0b5a2"), grey * 0.7)
        rough = rings * 0.0009 + speckle * 0.0012 - split * 0.012
        wood = mix(wood, linear("#2a1d15"), split * 0.9)
    else:
        strand = fractal(np.c_[p[:, :2] * 85, p[:, 2] * 9], seed + 207, 3)
        depth = smoothstep(0.21, 0.30, p[:, 2])
        tone = 0.42 + strand * 0.55 + rings * 0.08 + depth * 0.18
        wood = mix(ramp(tone, "#4a2d1c", "#94663f", "#c79c6a"), ramp(tone, "#4b433b", "#8f8476", "#beb4a2"), grey * 0.75)
        rough = strand * 0.0045
    colour, relief = mix(colour, wood, open_), relief + (rough - relief) * open_
    # Inside, the wood is soft, dark and crumbling.
    crumb = fractal(np.c_[p[:, :2] * 60, p[:, 2] * 22], seed + 208, 3)
    colour = mix(colour, ramp(0.35 + crumb * 0.6, "#1b120d", "#4a2f1e", "#7b5434"), hole)
    relief += (crumb * 0.004 - relief) * hole

    # Moss climbs from the roots, and leaves the top mostly clear.
    low = smoothstep(0.19, 0.03, p[:, 2])
    side = np.cos(m["angle"] - np.radians(150)) * 0.22
    moss, raised, green = mossy(p, out, seed + 220, -0.20 + side, 0.45, 7)
    more, raised2, _ = mossy(p, out, seed + 240, 0.22 + side, 0.55, 8)
    moss, raised = moss + (more - moss) * low, raised + (raised2 - raised) * low
    keep = (1 - open_ * 0.75) * (1 - hole)
    colour, relief = mix(colour, green, moss * keep), relief * (1 - moss * keep * 0.5) + raised * keep
    lichen = smoothstep(0.34, 0.44, fractal(p * 19, seed + 230, 3) + 0.05 * out[:, 2]) * (1 - moss) * (1 - open_) * (1 - hole)
    colour = mix(colour, linear("#a9ad93"), lichen * 0.6)
    drift = fractal(p * 4, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.10, 0.03, -0.07])
    colour = soiled(colour, p, seed + 90, 0.03, 0.6)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=1.9)
