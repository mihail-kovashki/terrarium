"""
Wood after a fire: black, cracked into scales, with grey ash and a little bare brown.

  python3 assets-src/build.py wood-charred
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, hashed, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, grown, mix, mossy, ramp, reach, soiled, wrapped  # noqa: E402
from solids import carve, common, cut, finish, join, tube  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "charred", "label": "Burnt wood", "shapes": ["standing", "fallen"], "triangles": 3480, "cage": 0.0065, "quality": 80},
]
LIMBS = {
    "standing": [
        [(0.0, 0.0, -0.07, 0.120), (0.0, 0.0, 0.05, 0.102), (-0.012, 0.0, 0.25, 0.088), (0.005, 0.0, 0.50, 0.074), (0.04, 0.0, 0.76, 0.050), (0.055, 0.0, 0.95, 0.026)],
        [(-0.01, 0.0, 0.36, 0.046), (-0.095, -0.03, 0.46, 0.036), (-0.13, -0.04, 0.57, 0.026), (-0.175, -0.05, 0.655, 0.008)],
        [(0.02, 0.0, 0.55, 0.034), (0.10, -0.03, 0.605, 0.025), (0.155, -0.05, 0.61, 0.018)],
        [(0.0, 0.0, 0.05, 0.056), (0.11, -0.05, 0.03, 0.038), (0.20, -0.07, -0.04, 0.014)],
        [(0.0, 0.0, 0.05, 0.056), (-0.09, -0.08, 0.02, 0.036), (-0.15, -0.14, -0.045, 0.014)],
        [(0.0, 0.0, 0.05, 0.056), (-0.07, 0.09, 0.02, 0.036), (-0.13, 0.15, -0.045, 0.014)],
    ],
    "fallen": [
        [(-0.58, 0.05, 0.085, 0.076), (-0.38, 0.03, 0.095, 0.098), (-0.15, 0.0, 0.10, 0.110), (0.08, -0.015, 0.085, 0.082), (0.28, 0.0, 0.075, 0.074), (0.58, 0.045, 0.055, 0.048)],
        [(-0.12, 0.0, 0.13, 0.056), (-0.05, -0.01, 0.26, 0.043), (0.015, 0.0, 0.37, 0.034), (0.03, 0.0, 0.50, 0.024)],
        [(0.25, 0.0, 0.10, 0.036), (0.31, -0.05, 0.18, 0.027), (0.33, -0.065, 0.26, 0.018)],
        [(0.02, -0.215, 0.022, 0.026), (0.14, -0.20, 0.026, 0.031), (0.25, -0.215, 0.020, 0.023)],
        [(-0.30, 0.20, 0.020, 0.024), (-0.21, 0.215, 0.024, 0.028), (-0.10, 0.20, 0.020, 0.022)],
    ],
}


def scales(m, here, wide=0.030, long=0.050):
    """
    Blocks between long cracks and short ones across them, as burnt wood breaks into.
    Gives how far in from the cracks each point is, and a number for each block.
    """
    times = max(round(2 * np.pi * np.median(m["radius"]) / wide), 5)
    q = wrapped(m, 0.5)
    turn = np.stack([np.cos(m["angle"]), np.sin(m["angle"]), m["along"] * 3], -1)
    # The long cracks wander, and stand closer together in some places than in others.
    round_ = (m["angle"] / (2 * np.pi) + 0.5) * times + fractal(turn * 1.6, here, 2) * 1.5 + fractal(np.c_[q[:, :2] * 22, q[:, 2] * 9], here + 1, 3) * 0.65
    row = np.floor(round_)
    across = round_ - row
    who = lambda *of: hashed(np.stack([row % times, *of], -1), here + 2)
    nothing = row * 0
    up = m["along"] / (long * (0.55 + 1.1 * who(nothing, nothing))) + who(nothing, nothing + 3) * 9
    up += fractal(q * 11, here + 3, 2) * 0.9 + fractal(q * 40, here + 4, 2) * 0.16 + (across - 0.5) * (who(nothing, nothing + 5) - 0.5) * 0.8
    step = np.floor(up)
    along = up - step
    # Some of the short cracks never opened.
    before, after = who(step, nothing + 7) < 0.35, who(step + 1, nothing + 7) < 0.35
    end = np.where(along < 0.5, along + before * 0.5, 1 - along + after * 0.5) * long * 0.9
    side = (0.5 - np.abs(across - 0.5)) * 2 * np.pi * m["radius"] / times
    return np.minimum(side, end), who(step, nothing + 1)


# Where young shoots come up: x, depth, height of the foot, how tall, and which way they lean (degrees).
SHOOTS = {
    "standing": [(0.075, -0.125, 0.0, 0.165, -40), (0.115, -0.115, 0.0, 0.110, 10), (-0.135, 0.02, 0.0, 0.140, 170), (-0.150, -0.015, 0.0, 0.090, -130), (0.03, 0.135, 0.0, 0.130, 80)],
    "fallen": [(-0.02, -0.135, 0.0, 0.170, -60), (0.030, -0.145, 0.0, 0.115, -10), (0.36, -0.105, 0.0, 0.120, -50), (0.395, -0.085, 0.0, 0.085, 20), (-0.30, 0.15, 0.0, 0.130, 100)],
}


def leaf(foot, way, up, long, wide):
    """A small, pointed leaf, folded a little along its middle."""
    way = np.array([np.cos(way) * np.cos(up), np.sin(way) * np.cos(up), np.sin(up)])
    side = np.cross([0, 0, 1.0], way)
    side /= np.linalg.norm(side)
    top = np.cross(way, side)

    def field(p):
        q = p - foot
        along, across, high = q @ way / long, np.abs(q @ side), q @ top
        within = np.clip(along, 0, 1)
        half = wide * np.sin(np.pi * within**0.72) ** 0.70 + 0.002
        droop = high + 0.30 * long * within**2 - across * 0.22
        return np.maximum.reduce([np.abs(droop) - 0.0042, (across - half) * 0.8, (along - 1) * long, -along * long])

    return field


def shoots(shape, seed):
    random = np.random.default_rng(seed)
    stems, leaves = [], []
    for x, y, z, tall, lean in SHOOTS[shape]:
        lean = np.radians(lean)
        out = np.array([np.cos(lean), np.sin(lean), 0]) * tall * 0.32
        foot = np.array([x, y, z])
        at = lambda t: foot + out * t**1.8 + np.array([0, 0, tall * t])
        stems.append(tube([at(t) - [0, 0, 0.03 * (t == 0)] for t in (0, 0.35, 0.7, 1.0)], [0.0052, 0.0046, 0.0040, 0.0032]))
        turn = random.uniform(0, 6)
        for t in np.linspace(0.45, 1.0, 3 if tall > 0.125 else 2):
            for half in (0, np.pi):
                size = 0.066 * (1.12 - 0.36 * t) * random.uniform(0.85, 1.15) * (0.7 + tall * 2)
                leaves.append((at(t), turn + half + random.normal() * 0.2, 0.25 + 0.75 * t**3, size, size * 0.33))
            turn += np.pi / 2 + random.normal() * 0.15
    blades = [leaf(*one) for one in leaves]
    feet = np.array([one[0] for one in leaves])

    def field(p):
        found = np.full(len(p), 0.05)
        for stem, (x, y, z, tall, _) in zip(stems, SHOOTS[shape]):
            near = np.hypot(p[:, 0] - x, p[:, 1] - y) < tall * 0.4 + 0.02
            if near.any():
                found[near] = np.minimum(found[near], stem(p[near]))
        for blade, foot in zip(blades, feet):
            near = np.all(np.abs(p - foot) < 0.09, 1)
            if near.any():
                found[near] = np.minimum(found[near], blade(p[near]))
        return found

    return field


def detailed(look, shape, draft):
    seed = 601 if shape == "standing" else 633
    limbs = [Limb(points) for points in LIMBS[shape]]
    body = grown(limbs, 0.024)
    if shape == "standing":
        # Burnt through on one side, so that the trunk ends in blades.
        burnt = Limb([(0.075, -0.085, 0.50, 0.012), (0.055, -0.062, 0.62, 0.032), (0.030, -0.045, 0.80, 0.040), (0.03, -0.045, 1.0, 0.048)])
        low_hole = Limb([(-0.03, -0.14, 0.02, 0.040), (-0.025, -0.115, 0.10, 0.044), (-0.015, -0.105, 0.19, 0.030), (-0.01, -0.095, 0.26, 0.008)])
        eaten = [burnt, low_hole]
    else:
        eaten = [Limb([(-0.62, -0.01, 0.12, 0.060), (-0.48, -0.03, 0.135, 0.050), (-0.36, -0.06, 0.150, 0.034), (-0.24, -0.09, 0.150, 0.008)])]
        jagged = lambda p: (np.abs(p[:, 0]) - 0.50 - 0.07 * fractal(np.c_[p[:, 0] * 0, p[:, 1:] * 24], seed + 3, 2)) * 0.6
        body = common(body, jagged)
    rag = lambda p: np.min([e.solid(p) for e in eaten], 0) + fractal(p * np.array([26, 26, 14]), seed + 2, 2) * 0.012
    body = cut(body, rag, soft=0.012)
    if shape == "standing":
        teeth = lambda p: (p[:, 2] - 0.86 - 0.10 * fractal(np.c_[p[:, :2] * 34, p[:, 2] * 0], seed + 3, 2) - 0.5 * (p[:, 0] - 0.05)) * 0.5
        body = common(body, teeth)
    young = shoots(shape, seed + 5)
    body = join(body, young)
    low, high = reach(limbs, 0.05)
    low[2] = -0.055
    obj, p, out = carve(body, low, high, 0.0034, 1, draft)
    hole = smoothstep(0.004, -0.004, rag(p) - 0.004)

    def bark(k, m, p, out):
        here = seed + k * 29
        q = wrapped(m, 0.4, 1, 0.2)
        slim = np.median(m["radius"]) < 0.045
        edge, own = scales(m, here, *((0.018, 0.034) if slim else (0.029, 0.050)))
        crack = smoothstep(0.0036, 0.0006, edge)
        dome = smoothstep(0.0, 0.0050, edge)
        grain = fractal(np.c_[q[:, :2] * 90, q[:, 2] * 14], here + 5, 3)
        # In places the coal has dropped off, and brown wood is left.
        bare = smoothstep(0.20, 0.27, fractal(np.c_[q[:, :2] * 6, q[:, 2] * 3.2], here + 6, 4) + 0.04 * grain)
        relief = (1 - bare) * (dome * 0.0052 - crack * 0.0065 + (own - 0.5) * 0.0060 * dome + grain * 0.0016) + bare * (grain * 0.003 - 0.004) + fractal(q * 8, here + 7, 2) * 0.010
        coal = ramp(0.30 + own * 0.24 + dome * 0.20 + fractal(q * 6, here + 12, 2) * 0.22 + grain * 0.42 - crack * 0.6, "#0b0b0c", "#1d1c1d", "#343335", "#535356")
        # Ash lies on the rims of the scales, and in drifts.
        drift = smoothstep(-0.06, 0.36, fractal(q * 7, here + 8, 3) + out[:, 2] * 0.28)
        rim = np.exp(-(((edge - 0.0052) / 0.0022) ** 2))
        ash = np.clip(rim * 0.38 * drift + drift * (0.25 + 0.5 * own) * smoothstep(-0.1, 0.5, fractal(p * 60, here + 9, 3)), 0, 0.9) * (1 - crack)
        coal = mix(coal, ramp(0.5 + grain * 0.6, "#77757a", "#a9a6a2", "#cbc7be"), ash)
        brown = ramp(0.45 + grain * 0.6 + fractal(q * 12, here + 10, 2) * 0.35, "#271a12", "#5b4230", "#8a6e52")
        border = np.exp(-(((bare - 0.35) / 0.3) ** 2))
        return relief * np.clip(m["radius"] / 0.06, 0.25, 1), mix(mix(coal, brown, bare), linear("#120e0c"), border * bare * 0.7)

    relief, colour, _ = dressed(limbs, p, out, bark, 0.006)
    if shape == "fallen":
        hole = np.maximum(hole, smoothstep(0.55, 0.8, np.abs(out[:, 0])) * smoothstep(0.42, 0.46, np.abs(p[:, 0])))
    grain = fractal(p * (np.array([75, 75, 11]) if shape == "standing" else np.array([11, 75, 75])), seed + 40, 3)
    colour = mix(colour, ramp(0.42 + grain * 0.7, "#0d0b0a", "#30241d", "#5f4938"), hole)
    relief += (grain * 0.005 - relief) * hole
    # A dusting of ash round the foot.
    dust = smoothstep(0.10, -0.02, p[:, 2] + fractal(p * 14, seed + 41, 3) * 0.05)
    colour = mix(colour, ramp(0.5 + grain * 0.4, "#4a4643", "#8b8781"), dust * 0.40)
    # The first moss comes back at the foot, where it is damp.
    low_ = smoothstep(0.16, 0.0, p[:, 2])
    moss, raised, green_ = mossy(p, out, seed + 60, -0.40 + 0.50 * low_, 0.40, 8)
    colour, relief = mix(colour, green_, moss), relief * (1 - moss * 0.5) + raised
    colour = soiled(colour, p, seed + 90, 0.0, 0.5)
    fresh = smoothstep(0.0030, 0.0008, young(p)) * smoothstep(-0.002, 0.002, grown(limbs, 0.024)(p))
    vein = fractal(p * 60, seed + 61, 2)
    colour = mix(colour, ramp(0.35 + vein * 0.4 + p[:, 2] * 2.6, "#47632c", "#728f43", "#9bb161"), fresh)
    relief = relief * (1 - fresh)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.4)
