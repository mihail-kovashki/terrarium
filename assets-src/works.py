"""
What people built and left: a narrow railway, a greenhouse frame, a lighthouse.

  python3 assets-src/build.py ornament-rail

Put together from parts, in the way garden.py explains.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from garden import (  # noqa: E402
    BROWN, GRIT, X, Y, Z, Part, ashlar, assemble, beam, darkness, log, mix, pebble, slab, soil, stone, together, wood,
)
from kit import chips, fractal, linear, run, smoothstep  # noqa: E402
from solids import ball, box, rod, tube, turned  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "rail", "label": "Old railway", "shapes": ["straight", "bent", "cart"], "triangles": 3400, "cage": 0.012},
    {"kind": "ornament", "look": "greenhouse", "label": "Greenhouse frame", "shapes": ["gable", "side"], "triangles": 3400, "cage": 0.010},
    {"kind": "ornament", "look": "lighthouse", "label": "Lighthouse", "shapes": ["standing", "ruined"], "triangles": 3400, "cage": 0.012},
]


# Stuffs


def rust(c):
    p, q = c["p"], c["q"] + c["part"][:, None] * 0.37
    flakes, grain, broad = fractal(q * 48, 11, 4), fractal(q * 150, 12, 2), fractal(p * 12, 13, 3)
    scab = smoothstep(0.12, 0.42, fractal(q * 26, 14, 3))
    colour = mix(linear("#3b2b24"), linear("#7b5140"), 0.45 + flakes * 0.5 + grain * 0.25 + broad * 0.35 + c["tint"] * 0.15 - c["hollow"] * 0.3)
    colour = mix(colour, linear("#946549"), scab * 0.45)
    colour = mix(colour, linear("#6d6964"), c["edge"] * smoothstep(-0.2, 0.3, flakes) * 0.45)
    return flakes * 0.0011 + grain * 0.0004 + scab * 0.0008, colour


rust.mossy = 0.45


def gravel(c):
    p = c["p"]
    height, tone, gap = chips(p * np.array([62, 62, 45]), 21)
    small = fractal(p * 120, 22, 2)
    colour = mix(linear("#4d4a44"), linear("#9b9486"), tone * 0.8 + small * 0.25 + 0.1)
    colour = mix(colour, linear("#7d624d"), (tone > 0.72) * 0.5)
    between = smoothstep(0.16, 0.0, gap)
    return height * 0.004 + 0.0025 * smoothstep(0.0, 0.3, gap) + small * 0.0006, mix(colour, linear("#33291f"), between * 0.8)


gravel.mossy = 0.95


def pane_glass(c):
    """Old glass that has gone milky, with green where the damp sits."""
    p = c["p"]
    cloud = fractal(p * np.array([14, 14, 9]), 31, 4)
    runs = fractal(p * np.array([55, 55, 6]), 32, 3)
    colour = mix(linear("#7b8a83"), linear("#b3bfb6"), 0.6 + cloud * 0.6 + runs * 0.25)
    damp = smoothstep(0.0, 0.5, fractal(p * 10, 33, 3) + c["hollow"] * 0.45)
    return cloud * 0.0002, mix(colour, linear("#74805f"), damp * 0.55)


pane_glass.mossy = 0.1


def lamp(c):
    """Warm, and even enough that the game can make it glow."""
    return np.zeros(len(c["p"])), mix(linear("#e0c27a"), linear("#fbe9b2"), 0.65 + fractal(c["p"] * 30, 41, 2) * 0.5 - c["hollow"] * 0.3)


lamp.mossy = 0.0


def whitewash(bare=0.0, top=9.0):
    """Lime over stone courses. `bare` is how much of it has come off, and near the height `top` most has."""

    def stuff(c):
        q = c["q"]
        a, r = np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1])
        row = np.floor(q[:, 2] / 0.042)
        count = 11
        turn = a / (2 * np.pi) * count + (row % 2) * 0.5 + fractal(q * 9, 51, 2) * 0.12
        column = np.floor(turn)
        up, along = q[:, 2] / 0.042 - row, turn - column
        joint = 1 - smoothstep(0.0, 0.13, np.minimum(up, 1 - up)) * smoothstep(0.0, 0.07, np.minimum(along, 1 - along))
        each = np.sin(row * 12.9898 + (column % count) * 78.233) * 43758.5453 % 1.0
        trowel, grain, broad = fractal(q * 30, 52, 3), fractal(q * 110, 53, 2), fractal(q * np.array([9, 9, 7]), 54, 4)
        gone = smoothstep(0.20, 0.27, broad + bare + 0.55 * smoothstep(top - 0.11, top, q[:, 2]) + trowel * 0.08)
        under = mix(linear("#5f5b52"), linear("#a59d8c"), 0.25 + each * 0.5 + grain * 0.35 + trowel * 0.3 - joint * 0.7)
        lime = mix(linear("#a7a294"), linear("#e2ddcf"), 0.72 + trowel * 0.35 + grain * 0.15 - c["hollow"] * 0.4 - joint * 0.12)
        runs = smoothstep(0.0, 0.5, fractal(c["p"] * np.array([44, 44, 4]), 55, 3) + 0.04)
        lime = mix(lime, linear("#8b8370"), runs * 0.42)
        relief = trowel * 0.0012 + grain * 0.0004 - gone * (0.0022 + joint * 0.0035) - (1 - gone) * joint * 0.0009
        return relief, mix(lime, under, gone)

    stuff.mossy = 0.7
    return stuff


SLEEPER = wood("#372c23", "#85745f")
CRAG = stone("#4b4a45", "#8f8d84", 0.6, 0.08, 1.5, 0.3)
DARK_RED = wood("#4a3530", "#8d7a6c", "#6f4439", 0.02)


# The railway

GAUGE, BED = 0.118, 0.030  # From the middle to each rail, and the height the rails stand at.


def swept(points):
    """A rail along a line through the points, standing on it."""
    points = np.array(points, float)

    def field(p):
        d = np.full(len(p), 1.0)
        for a, b in zip(points[:-1], points[1:]):
            long = np.linalg.norm(b - a)
            t = (b - a) / long
            side = np.cross(Z, t)
            side /= np.linalg.norm(side)
            up = np.cross(t, side)
            q = p - a
            s, y, z = np.abs(q @ t - long / 2) - long / 2 - 0.0006, np.abs(q @ side), q @ up
            foot = np.maximum(y - 0.0185, np.abs(z - 0.0035) - 0.0035 - 0.002 * (1 - np.clip(y / 0.0185, 0, 1)))
            web = np.maximum(y - 0.0048, np.abs(z - 0.018) - 0.018)
            head = np.maximum(y - 0.0105, np.abs(z - 0.034) - 0.0065)
            d = np.minimum(d, np.maximum(np.minimum(np.minimum(foot, web), head), s))
        return d - 0.0008

    return field


def rail(points, tint=0.0):
    points = np.array(points, float)
    low, high = points.min(0) - 0.045, points.max(0) + 0.045
    return Part(swept(points), (high - low) / 2, rust, middle=(low + high) / 2, tint=tint)


def spikes(x, side, tilt=0.0):
    """The plate and the two nails that hold a rail to a sleeper."""
    y = side * GAUGE
    parts = [Part(box((0.017, 0.029, 0.0025)), (0.017, 0.029, 0.003), rust, (x, y, BED + 0.001), tint=-0.5)]
    for k in (-1, 1):
        parts.append(Part(box((0.0052, 0.0058, 0.0055), round=0.0015), 0.007, rust, (x + k * 0.006, y + k * 0.0215, BED + 0.008), [(Z, k * 12)], tint=0.5))
    return parts


def track(long, seed, at, half=0.198, loose=26):
    """The bed of gravel, and the sleepers at the places `at`."""
    random = np.random.default_rng(seed)

    def bed(p):
        x, y = np.abs(p[:, 0]) / long, np.abs(p[:, 1]) / (half + 0.004)
        ragged = fractal(p * [11, 11, 2], seed, 3) * 0.10
        out = (x**8 + y**5) ** 0.16 - 1 + ragged
        return np.maximum(p[:, 2] - 0.0115 + 0.03 * np.clip(out + 0.12, 0, 1), out * 0.12) * 0.8

    parts = [Part(bed, (long, half + 0.012, 0.05), gravel)]
    for k, x in enumerate(at):
        lean = np.radians(random.uniform(-2.5, 2.5))
        way = np.array([np.sin(lean), np.cos(lean), random.uniform(-0.012, 0.012)]) * (half - random.uniform(0.004, 0.022))
        middle = np.array([x, random.uniform(-0.004, 0.004), BED - 0.019])
        parts.append(beam(middle - way, middle + way, random.uniform(0.050, 0.060), 0.037, seed + k, SLEEPER, 0.001, random.uniform(-2, 2), 0.006))
    for k in range(loose):
        x, y, s = random.uniform(-long * 0.95, long * 0.95), random.uniform(-half * 0.95, half * 0.95), random.uniform(0.008, 0.015)
        if min(abs(x - a) for a in at) > 0.036 and abs(abs(y) - GAUGE) > 0.024:
            half_ = np.array([s, s * 0.8, s * 0.7])
            parts.append(Part(pebble(half_, seed + 50 + k, 10, 16, 0.68), half_ * 1.05, GRIT, (x, y, 0.013), [(Z, random.uniform(0, 180))], tint=random.uniform(-1, 1)))
    return parts


def rail_straight():
    at = np.array([-0.352, -0.212, -0.070, 0.074, 0.214, 0.354])
    parts = track(0.405, 5, at)
    for side in (-1, 1):
        wave = [(x, side * GAUGE + 0.0022 * np.sin(x * 8 + side), BED + 0.0012 * np.sin(x * 11 + side)) for x in np.linspace(-0.412, 0.412, 7)]
        parts.append(rail(wave, side * 0.4))
        for x in at:
            parts += spikes(x, side)
    # Where two rails meet, plates are bolted over the gap.
    for face in (-1, 1):
        y = -GAUGE + face * 0.0085
        parts.append(Part(box((0.036, 0.0035, 0.0085), round=0.001), (0.036, 0.004, 0.009), rust, (0.002, y, BED + 0.0185), tint=0.7))
        for x in (-0.024, -0.008, 0.012, 0.028):
            parts.append(Part(ball(0.0050), 0.0055, rust, (x, y + face * 0.0035, BED + 0.0185), tint=-0.6))
    return dict(parts=parts, moss=0.0, soft=0.0015, fine=0.0040, wet=0.0, stain=0.35)


def rail_bent():
    at = np.array([-0.355, -0.216, -0.074, 0.066])
    parts = [part for part in track(0.405, 9, at)]
    # The first rail has been torn up and curls into the air.
    turn = np.linspace(0, 1, 11)
    curl = [(0.02 + 0.345 * t - 0.03 * t**3, -GAUGE - 0.045 * t**2, BED + 0.355 * t**2.1) for t in turn]
    parts.append(rail([(-0.412, -GAUGE, BED), (-0.2, -GAUGE + 0.002, BED), *curl], 0.4))
    parts.append(rail([(-0.412, GAUGE, BED), (-0.15, GAUGE - 0.002, BED), (0.09, GAUGE, BED + 0.001), (0.182, GAUGE + 0.008, BED - 0.006)], -0.4))
    for x in at[:3]:
        parts += spikes(x, -1) + spikes(x, 1)
    parts += spikes(at[3], 1)
    # One sleeper lies askew, half out of the bed, and one is only a stump.
    parts.append(beam((0.165, -0.150, 0.020), (0.325, 0.165, 0.052), 0.056, 0.038, 71, SLEEPER, 0.001, 9, 0.006))
    parts.append(beam((0.372, 0.03, -0.004), (0.352, 0.175, 0.016), 0.054, 0.036, 73, SLEEPER, 0.001, -6, 0.006))
    parts.append(Part(ball((0.115, 0.13, 0.046)), (0.12, 0.135, 0.05), soil, (0.300, 0.045, -0.010), [(Z, 20)]))
    for k, (x, y, s) in enumerate([(0.255, -0.115, 0.030), (0.372, -0.050, 0.024), (0.225, 0.185, 0.022)]):
        half = np.array([s, s * 0.8, s * 0.72])
        parts.append(Part(pebble(half, 80 + k, 11, 16, 0.68), half * 1.05, GRIT, (x, y, 0.010), [(Z, k * 50)], tint=k * 0.6 - 0.6))
    return dict(parts=parts, moss=0.02, soft=0.0015, fine=0.0040, wet=0.0, stain=0.35)


def disc(radius, half):
    """A wheel standing upright, with its axle along y."""
    return lambda p: np.maximum(np.hypot(p[:, 0], p[:, 2]) - radius, np.abs(p[:, 1]) - half)


def rail_cart():
    at = np.array([-0.245, -0.085, 0.080, 0.242])
    parts = track(0.305, 13, at, 0.178, 8)
    for side in (-1, 1):
        parts.append(rail([(-0.312, side * GAUGE, BED), (0.0, side * GAUGE + side * 0.001, BED), (0.312, side * GAUGE, BED)], side * 0.4))
        for x in at[[0, 3]]:
            parts += spikes(x, side)
    top = BED + 0.041
    wheel = 0.046
    for x in (-0.098, 0.098):
        parts.append(Part(rod((0, -0.135, 0), (0, 0.135, 0), 0.0085), (0.01, 0.145, 0.01), rust, (x, 0, top + wheel - 0.002), tint=-0.5))
        for side in (-1, 1):
            hub = lambda p: np.minimum(np.minimum(disc(wheel, 0.0105)(p), np.maximum(disc(0.0145, 0.018)(p), -1)), disc(wheel + 0.009, 0.0035)(p + [0, side * 0.0105, 0]))
            dish = lambda p: np.maximum(np.abs(np.hypot(p[:, 0], p[:, 2]) - 0.026) - 0.009, 0.0065 - np.abs(p[:, 1]))
            parts.append(Part(lambda p, hub=hub, dish=dish: np.maximum(hub(p), -dish(p)), (0.058, 0.02, 0.058), rust, (x, side * GAUGE, top + wheel - 0.002), tint=side * 0.4))
    deck = top + wheel + 0.017
    for side in (-1, 1):
        parts.append(beam((-0.168, side * 0.070, deck), (0.168, side * 0.070, deck + 0.001), 0.017, 0.027, 90 + side, rust, round=0.002))
    for x in (-0.160, 0.160):
        parts.append(beam((x, -0.078, deck), (x, 0.078, deck), 0.018, 0.027, 95, rust, round=0.002))
        parts.append(Part(disc(0.017, 0.010), 0.02, rust, (x * 1.13, 0, deck), [(Z, 90)], tint=0.6))
        # The cradle that the tub rolls on when it tips.
        for side in (-1, 1):
            parts.append(beam((x * 0.93, side * 0.074, deck + 0.010), (x * 0.93, side * 0.012, deck + 0.066), 0.012, 0.014, 97, rust, round=0.002))

    # The tub: steep sides, a round bottom, and open at the top.
    long, high = 0.142, 0.165

    def solid(p, inset):
        slope = np.radians(35)
        y, z = np.abs(p[:, 1]), p[:, 2]
        side = y * np.cos(slope) - z * np.sin(slope) - 0.046 + inset
        bottom = np.hypot(y, np.minimum(z - 0.030, 0)) - 0.0565 + inset
        low = np.where(z < 0.03, np.maximum(bottom, side), side)
        ends = np.abs(p[:, 0]) - long - 0.10 * (z - 0.06) * 0.4 + inset
        return np.maximum(low, ends)

    def tub(p):
        dents = fractal(p * 13, 61, 2) * 0.005
        d = np.maximum.reduce([solid(p, 0.0) + dents, -(solid(p, 0.0085) + dents), p[:, 2] - high])
        # Rust has eaten through in one corner.
        eaten = np.linalg.norm((p - [0.088, -0.098, 0.082]) / [1.35, 1, 0.8], axis=1) - 0.022 + fractal(p * 34, 62, 3) * 0.022
        return np.maximum(d, -eaten)

    wide = (0.046 + high * np.sin(np.radians(35))) / np.cos(np.radians(35)) + 0.002
    end = long + 0.04 * (high - 0.06) + 0.002
    lip = tube([(-end, -wide, high), (end, -wide, high), (end, wide, high), (-end, wide, high), (-end, -wide, high)], [0.0068] * 5)
    group = [Part(tub, (0.16, 0.19, 0.115), rust, middle=(0, 0, 0.07), tint=0.3), Part(lip, (end + 0.01, wide + 0.01, 0.008), rust, middle=(0, 0, high), tint=-0.4)]
    for side in (-1, 1):
        for x in (-0.06, 0.06):
            a, b = np.array([x, side * 0.066, 0.012]), np.array([x, side * (wide + 0.003), high - 0.004])
            strap = beam(a, b, 0.017, 0.006, 101, rust, round=0.001)
            group.append(strap)
    group.append(Part(lambda p: np.maximum(solid(p, 0.006), p[:, 2] - 0.066 - fractal(p * 14, 63, 3) * 0.022 - p[:, 0] * 0.10), (0.15, 0.13, 0.07), soil, middle=(0, 0, 0.03)))
    parts += together(group, (0.0, -0.010, deck + 0.048), (X, 9))
    return dict(parts=parts, moss=0.02, soft=0.0015, fine=0.0038, wet=0.0, stain=0.35)


# The greenhouse


def bar(a, b, wide=0.017, thick=0.017, seed=1, bow=0.0):
    return beam(a, b, wide, thick, seed, rust, bow, round=0.003)


def sheet(corners, seed, breaks=()):
    """A pane in the x-z plane between corners given in order. Each break is the way it faces, how far out, and how ragged."""
    line = np.array(corners, float)
    middle = line.mean(0)
    edges = []
    for a, b in zip(line, np.roll(line, -1, 0)):
        out = np.array([(b - a)[1], -(b - a)[0]])
        out /= np.linalg.norm(out)
        if out @ (a - middle) < 0:
            out = -out
        edges.append((out, out @ a))

    def field(p):
        q = p[:, [0, 2]]
        d = np.maximum.reduce([q @ out - depth for out, depth in edges])
        for way, depth, rough in breaks:
            way = np.array(way, float) / np.linalg.norm(way)
            across = (q - middle) @ [-way[1], way[0]]
            # Glass breaks in long straight points.
            point = lambda size, shift, at: np.abs((across / size + shift) % 1.0 - at)
            teeth = (point(0.137, seed * 0.37, 0.36) * 1.0 + point(0.071, seed * 0.61, 0.62) * 0.45 - 0.2) * rough
            d = np.maximum(d, (q - middle) @ way - depth + teeth)
        return np.maximum(d * 0.8, np.abs(p[:, 1]) - 0.0042)

    low, high = line.min(0), line.max(0)
    return Part(field, ((high[0] - low[0]) / 2, 0.006, (high[1] - low[1]) / 2), pane_glass, middle=((low[0] + high[0]) / 2, 0, (low[1] + high[1]) / 2))


BRICK = stone("#5f4035", "#a67a63", 0.35, 0.08, 1.1, 0.2)


def bricks(x0, x1, y, rows, seed, gone=()):
    random, parts = np.random.default_rng(seed), []
    for row in range(rows):
        x, k = x0 - 0.03 * (row % 2), 0
        while x < x1 - 0.012:
            left, right = max(x, x0), min(x + 0.066, x1)
            if right - left > 0.018 and (row, k) not in gone:
                by = ((left + right) / 2, y + random.uniform(-0.003, 0.003), -0.022 + row * 0.032)
                parts.append(ashlar((right - left - 0.002, 0.052, 0.031), seed + row * 20 + k, by, [(Z, random.uniform(-2, 2))], 0.05, 0.88, BRICK))
            x, k = x + 0.068, k + 1
    return parts


def greenhouse_gable():
    """The end wall, with a doorway to look through, and a little of the sides."""
    sill, eaves, ridge, half = 0.040, 0.530, 0.880, 0.372
    y = -0.085
    door = 0.125
    parts = bricks(-half - 0.02, -door - 0.005, y, 2, 10, {(1, 3)}) + bricks(door + 0.005, half + 0.02, y, 2, 40, {(1, 4)})
    at = lambda x, z: (x, y, z)
    slope = (ridge - eaves) / half
    roof = lambda x: ridge - slope * abs(x)
    parts += [
        bar(at(-half, 0.0), at(-half, eaves), 0.022, 0.022, 1), bar(at(half, 0.0), at(half, eaves), 0.022, 0.022, 2),
        bar(at(-door, -0.03), at(-door, roof(door)), 0.018, 0.020, 3), bar(at(door, -0.03), at(door, roof(door)), 0.018, 0.020, 4),
        bar(at(-half, eaves), at(half, eaves), 0.022, 0.020, 5), bar(at(-half, sill + 0.006), at(-door, sill + 0.006), 0.024, 0.014, 6),
        bar(at(door, sill + 0.006), at(half, sill + 0.006), 0.024, 0.014, 7),
        bar(at(-half - 0.022, eaves - 0.018), at(0.006, ridge + 0.004), 0.026, 0.022, 8), bar(at(half + 0.022, eaves - 0.018), at(-0.006, ridge + 0.004), 0.026, 0.022, 9),
        bar(at(-half, 0.290), at(-door, 0.290), 0.015, 0.014, 10), bar(at(door, 0.290), at(half, 0.290), 0.015, 0.014, 11, 0.003),
        bar(at(-0.250, sill), at(-0.250, eaves), 0.013, 0.014, 12), bar(at(0.250, sill), at(0.250, 0.29), 0.013, 0.014, 13),
        bar(at(0.0, eaves), at(0.0, ridge), 0.015, 0.016, 14),
        # Part of a bar has come loose and hangs.
        bar(at(0.250, eaves), at(0.268, 0.375), 0.013, 0.013, 15),
    ]
    # Curved brackets in the doorway, and a knob on the ridge.
    for side in (-1, 1):
        a = np.radians(np.linspace(0, 90, 7))
        arc = [(side * (door - 0.075 * (1 - np.cos(t))), y, eaves - 0.075 * (1 - np.sin(t))) for t in a]
        parts.append(Part(tube(arc, [0.0058] * 7), (0.045, 0.008, 0.045), rust, middle=(side * (door - 0.037), y, eaves - 0.037)))
    parts.append(Part(turned([(0.011, 0.0), (0.008, 0.012), (0.017, 0.026), (0.019, 0.034), (0.012, 0.046), (0.005, 0.056), (0.004, 0.072)], 0.0015), (0.021, 0.021, 0.042), rust, (0, y, ridge + 0.006), (), (0, 0, 0.036)))
    glass = [
        sheet([(-half, sill), (-0.250, sill), (-0.250, 0.29), (-half, 0.29)], 1, [((0.5, 1), 0.012, 0.075)]),
        sheet([(-half, 0.29), (-0.250, 0.29), (-0.250, eaves), (-half, eaves)], 2),
        sheet([(-0.250, 0.29), (-door, 0.29), (-door, eaves), (-0.250, eaves)], 3, [((1, 0.75), 0.050, 0.060)]),
        sheet([(door, sill), (0.250, sill), (0.250, 0.29), (door, 0.29)], 4, [((-0.6, 1), -0.030, 0.090)]),
        sheet([(0.250, sill), (half, sill), (half, 0.29), (0.250, 0.29)], 5),
        sheet([(0.250, 0.29), (half, 0.29), (half, eaves), (0.250, eaves)], 6, [((-1, -0.5), -0.026, 0.080)]),
        sheet([(-half, eaves), (-door, eaves), (-door, roof(door))], 7),
        sheet([(-door, eaves), (0, eaves), (0, ridge), (-door, roof(door))], 8, [((0.35, 1), 0.040, 0.100)]),
        sheet([(door, eaves), (half, eaves), (door, roof(door))], 9, [((-0.3, 1), 0.000, 0.080)]),
    ]
    for part in glass:
        part.shifted((0, y, 0))
    parts += glass
    # The sides: one still stands for a little way, the other has gone but for a stub.
    parts += [
        bar((-half, y, eaves), (-half - 0.002, 0.180, eaves - 0.004), 0.018, 0.018, 20), bar((-half, 0.172, -0.03), (-half - 0.002, 0.172, eaves), 0.019, 0.019, 21),
        bar((-half, y, 0.29), (-half, 0.172, 0.288), 0.013, 0.014, 22), bar((-half, y, sill + 0.006), (-half, 0.172, sill + 0.006), 0.020, 0.014, 23),
        bar((half, y, eaves), (half + 0.004, 0.030, eaves - 0.018), 0.018, 0.018, 24), bar((0, y, ridge - 0.006), (0.004, 0.075, ridge - 0.022), 0.017, 0.018, 25),
        bar((-half, 0.172, eaves), (-0.215, 0.174, roof(0.215) - 0.012), 0.017, 0.018, 26),
    ]
    side = sheet([(-0.120, 0.29), (0.128, 0.29), (0.128, eaves), (-0.120, eaves)], 11, [((1, 0.4), 0.020, 0.09)])
    parts.append(side.shifted(axis=Z, degrees=90).shifted((-half, 0.04, 0)))
    parts += [part.shifted(axis=Z, degrees=90).shifted((-half, 0.050, 0)) for part in bricks(-0.115, 0.130, 0, 2, 70)]
    # Bits on the ground.
    parts.append(ashlar((0.062, 0.05, 0.03), 90, (0.235, -0.175, 0.004), [(X, 14), (Z, 35)], 0.08, 0.82, BRICK))
    parts.append(bar((0.05, -0.19, 0.004), (0.19, -0.135, 0.010), 0.013, 0.013, 91))

    def leaning(p):
        q = p.copy()
        q[:, 0] += 0.020 * p[:, 2] ** 2
        q[:, 1] -= 0.045 * p[:, 2] + 0.02 * p[:, 2] * p[:, 0]
        return q

    return dict(parts=parts, moss=-0.02, soft=0.0015, fine=0.0040, wet=0.02, stain=0.4, shift=leaning)


def greenhouse_side():
    """A side panel that has come away and leans on what is left of its wall."""
    long, high = 0.375, 0.500
    xs, zs = [-long, -0.186, 0.004, 0.190, long], [0.0, 0.255, high]
    panel = [bar((x, 0, -0.012), (x, 0, high + 0.004 * (k % 2)), 0.018 if k in (0, 4) else 0.014, 0.019, 30 + k) for k, x in enumerate(xs) if k != 3]
    panel += [bar((0.190, 0, 0.0), (0.190, 0, 0.255), 0.014, 0.019, 33), bar((0.196, 0, 0.375), (0.190, 0, high), 0.014, 0.019, 34)]
    panel += [bar((-long, 0, z), (long, 0, z), 0.021, 0.018 if k != 1 else 0.014, 40 + k, 0.0) for k, z in enumerate(zs)]
    panel += [
        sheet([(xs[0], 0), (xs[1], 0), (xs[1], zs[1]), (xs[0], zs[1])], 1),
        sheet([(xs[1], 0), (xs[2], 0), (xs[2], zs[1]), (xs[1], zs[1])], 2, [((0.4, 1), 0.000, 0.10)]),
        sheet([(xs[3], 0), (xs[4], 0), (xs[4], zs[1]), (xs[3], zs[1])], 3, [((-1, 0.6), 0.020, 0.09)]),
        sheet([(xs[0], zs[1]), (xs[1], zs[1]), (xs[1], zs[2]), (xs[0], zs[2])], 4, [((1, 0.8), 0.022, 0.08)]),
        sheet([(xs[1], zs[1]), (xs[2], zs[1]), (xs[2], zs[2]), (xs[1], zs[2])], 5),
        sheet([(xs[2], 0), (xs[3], 0), (xs[3], zs[1]), (xs[2], zs[1])], 6, [((-0.5, 1), -0.050, 0.09)]),
        sheet([(xs[3], zs[1]), (xs[4], zs[1]), (xs[4], zs[2]), (xs[3], zs[2])], 7, [((-0.3, -1), 0.0, 0.09)]),
    ]
    together(panel, (0.0, -0.165, 0.012), (Y, -2.0), (X, -41), (Z, 4))
    # The low wall it stood on, stepped where it has fallen.
    wall = bricks(-0.335, 0.330, 0.150, 4, 50) + bricks(-0.335, -0.02, 0.150, 10, 200, {(9, 0), (9, 3), (9, 4), (8, 4), (9, 2)})[-28:]
    wall += bricks(0.12, 0.330, 0.150, 9, 460, {(8, 0), (8, 1), (7, 0)})[-13:]
    bits = [
        ashlar((0.062, 0.05, 0.03), 95, (0.270, -0.215, 0.002), [(X, 12), (Z, 30)], 0.08, 0.82, BRICK),
        ashlar((0.055, 0.045, 0.03), 96, (-0.255, -0.222, 0.0), [(Y, 14), (Z, -20)], 0.08, 0.82, BRICK),
    ]
    return dict(parts=panel + wall + bits, moss=0.03, soft=0.0015, fine=0.0040, wet=0.02, stain=0.4)


# The lighthouse


def crag(stones, seed):
    parts = []
    for k, (x, y, z, a, b, c, turn) in enumerate(stones):
        half = np.array([a, b, c])
        parts.append(Part(pebble(half, seed + k * 7, 15, 26, 0.64), half * 1.05, CRAG, (x, y, z), [(X, (k * 37) % 22 - 11), (Z, turn)], tint=((k * 5) % 7) / 3.5 - 1))
    return parts


ROCKS = [
    (0.0, 0.02, 0.030, 0.205, 0.180, 0.095, 10), (-0.135, -0.045, 0.012, 0.105, 0.090, 0.082, 40), (0.140, 0.055, 0.010, 0.105, 0.095, 0.092, -30),
    (0.115, -0.105, 0.000, 0.090, 0.072, 0.058, 20), (-0.060, 0.135, 0.004, 0.110, 0.085, 0.082, 70), (-0.165, 0.080, -0.004, 0.066, 0.060, 0.056, 0), (-0.055, -0.165, -0.010, 0.062, 0.050, 0.040, 55),
]
FOOT = 0.085  # Where the tower begins.


def tower_size(z):
    """How wide the tower is at each height above its foot."""
    return 0.108 - 0.058 * np.clip(z / 0.55, 0, 1) ** 0.85 + 0.012 * np.exp(-np.maximum(z, 0) / 0.03)


def doorway(z, size=1.0):
    """A small door with stone around it, facing -y at the foot of the tower."""
    y = -float(tower_size(np.array(z - FOOT + 0.025))) - 0.002
    wide, tall = 0.022 * size, 0.078 * size
    parts = []
    for k in range(3):
        x = (k - 1) * wide * 0.66
        parts.append(beam((x, y, z), (x, y, z + tall - 0.006 * (k != 1)), wide * 0.64, 0.012, 300 + k, DARK_RED, round=0.0015))
    for k in range(4):
        for side in (-1, 1):
            if k < 3:
                parts.append(ashlar((0.014, 0.018, tall / 3), 310 + k * 2 + side, (side * (wide + 0.006), y - 0.001, z + tall * (k + 0.5) / 3), (), 0.08, 0.86, GRIT))
    parts.append(ashlar((wide * 2 + 0.034, 0.020, 0.016), 320, (0, y - 0.002, z + tall + 0.007), (), 0.06, 0.88, GRIT))
    parts.append(Part(slab((0.040, 0.024, 0.012), 33, 6, 13), (0.05, 0.03, 0.014), GRIT, (0, y - 0.018, z - 0.008)))
    parts.append(Part(slab((0.046, 0.026, 0.014), 34, 6, 13), (0.055, 0.032, 0.016), GRIT, (0.006, y - 0.042, z - 0.028)))
    return parts


def slit(angle, z, size=1.0):
    """A small dark window with a sill."""
    r = float(tower_size(np.array(z - FOOT)))
    parts = [
        Part(box((0.0105 * size, 0.004, 0.018 * size), round=0.002), (0.012, 0.005, 0.02), darkness, (0, -r - 0.0005, z)),
        ashlar((0.032 * size, 0.014, 0.008), 330, (0, -r - 0.002, z - 0.022 * size), (), 0.06, 0.88, GRIT),
        ashlar((0.030 * size, 0.010, 0.009), 331, (0, -r - 0.001, z + 0.023 * size), (), 0.06, 0.88, GRIT),
    ]
    return together(parts, (0, 0, 0), (Z, angle))


LEAN = 0.018


def lighthouse_standing():
    parts = crag(ROCKS, 500)
    top = FOOT + 0.560

    def tower(p):
        r = np.hypot(p[:, 0], p[:, 1])
        return np.maximum((r - tower_size(p[:, 2]) - fractal(p * 7, 71, 2) * 0.002) * 0.95, np.abs(p[:, 2] - 0.25) - 0.31)

    parts.append(Part(tower, (0.125, 0.125, 0.32), whitewash(-0.03), (0, 0, FOOT), (), (0, 0, 0.25)))
    parts += doorway(FOOT + 0.012) + slit(24, FOOT + 0.225) + slit(-38, FOOT + 0.385, 0.9) + slit(150, FOOT + 0.30)
    # The gallery: a ledge on small brackets, with a rail.
    parts.append(Part(turned([(0.052, -0.030), (0.060, -0.018), (0.078, -0.006), (0.084, 0.0), (0.084, 0.011), (0.05, 0.013)], 0.001), (0.09, 0.09, 0.025), GRIT, (0, 0, top), (), (0, 0, -0.01), 0.6))
    ledge, count = top + 0.011, 9
    for k in range(count):
        a = 2 * np.pi * (k + 0.3) / count
        x, y = 0.077 * np.cos(a), 0.077 * np.sin(a)
        parts.append(Part(rod((0, 0, 0), (0.001 * (k % 3 - 1), 0, 0.044), 0.0043), (0.008, 0.008, 0.052), rust, (x, y, ledge), (), (0, 0, 0.022), (k % 3 - 1) * 0.6))
    for z, thick in ((0.045, 0.0046), (0.024, 0.0036)):
        loop = lambda p, z=z, thick=thick: np.hypot(np.hypot(p[:, 0], p[:, 1]) - 0.077, p[:, 2] - z) - thick
        parts.append(Part(loop, (0.085, 0.085, 0.01), rust, (0, 0, ledge), (), (0, 0, z)))
    # The lamp room: a low wall, eight panes between bars, and the dome.
    parts.append(Part(turned([(0.047, 0.0), (0.047, 0.022), (0.050, 0.025), (0.050, 0.030)], 0.001), (0.052, 0.052, 0.018), whitewash(-0.1), (0, 0, ledge), (), (0, 0, 0.015)))
    low, high = ledge + 0.030, ledge + 0.108
    parts.append(Part(lambda p: np.maximum(np.hypot(p[:, 0], p[:, 1]) - 0.0425, np.abs(p[:, 2]) - 0.040), (0.045, 0.045, 0.042), lamp, (0, 0, (low + high) / 2)))
    for k in range(8):
        a = 2 * np.pi * (k + 0.5) / 8
        x, y = 0.0435 * np.cos(a), 0.0435 * np.sin(a)
        parts.append(Part(rod((0, 0, 0), (0, 0, high - low), 0.0042), (0.006, 0.006, 0.05), rust, (x, y, low), (), (0, 0, 0.04), 0.4))
    parts.append(Part(turned([(0.046, 0.0), (0.058, 0.002), (0.059, 0.008), (0.053, 0.014), (0.050, 0.026), (0.041, 0.042), (0.027, 0.054), (0.012, 0.060), (0.007, 0.066), (0.010, 0.073), (0.010, 0.079), (0.004, 0.086), (0.003, 0.112)], 0.001), (0.062, 0.062, 0.062), copper, (0, 0, high), (), (0, 0, 0.056)))

    def leaning(p):
        q = p.copy()
        q[:, 0] -= LEAN * p[:, 2]
        return q

    return dict(parts=parts, moss=0.02, soft=0.0015, fine=0.0036, wet=0.02, stain=0.4, shift=leaning)


def copper(c):
    """A painted metal dome, dull red under grey, with rust at its seams."""
    q = c["q"]
    a = np.arctan2(q[:, 1], q[:, 0])
    seam = smoothstep(0.93, 1.0, np.abs(np.cos(a * 4)))
    blotch, grain = fractal(c["p"] * 26, 81, 4), fractal(c["p"] * 120, 82, 2)
    colour = mix(linear("#5b3a33"), linear("#8e5f52"), 0.5 + blotch * 0.6 + grain * 0.2 + c["edge"] * 0.3 - c["hollow"] * 0.3)
    colour = mix(colour, linear("#9b9184"), smoothstep(0.15, 0.4, blotch) * 0.5)
    return seam * 0.0012 + grain * 0.0003, colour


copper.mossy = 0.4


def lighthouse_ruined():
    """What the sea has left: the foot of the tower, open to the sky."""
    parts = crag(ROCKS, 540)
    wide = lambda z: 0.142 - 0.040 * np.clip(z / 0.45, 0, 1) + 0.010 * np.exp(-np.maximum(z, 0) / 0.03)

    def edge_(p):
        """How high the wall still stands around the tower, in steps the size of its stones."""
        a = np.arctan2(p[:, 1], p[:, 0])
        away = (a - np.radians(118) + np.pi) % (2 * np.pi) - np.pi
        smooth = 0.455 - 0.285 * smoothstep(0.35, 2.7, np.abs(away)) + 0.045 * np.sin(a * 3 + 1)
        turn = a / (2 * np.pi) * 15
        cell = np.floor(turn)
        jump = (np.sin(cell * 91.7) * 4375.5 % 1.0) * 0.055
        return np.round((smooth + jump) / 0.042) * 0.042 + fractal(p * 26, 91, 2) * 0.008

    def shell_(p):
        r = np.hypot(p[:, 0], p[:, 1])
        out = r - wide(p[:, 2]) - fractal(p * 7, 72, 2) * 0.003
        return np.maximum.reduce([out * 0.95, -(out + 0.036), (p[:, 2] - edge_(p)) * 0.6, -0.06 - p[:, 2]])

    wash = whitewash(0.10, 0.40)
    parts.append(Part(shell_, (0.155, 0.155, 0.29), wash, (0, 0, FOOT - 0.01), (), (0, 0, 0.23)))
    parts.append(Part(ball((0.105, 0.105, 0.055)), (0.11, 0.11, 0.06), soil, (0, 0.01, FOOT + 0.030)))
    # A doorway without a door.
    y = -0.142
    for k in range(3):
        for side in (-1, 1):
            parts.append(ashlar((0.020, 0.030, 0.034), 350 + k * 2 + side, (side * 0.036, y + 0.004, FOOT + 0.022 + k * 0.034), (), 0.07, 0.86, GRIT))
    parts.append(ashlar((0.104, 0.034, 0.022), 360, (0.002, y + 0.008, FOOT + 0.118), [(Y, 3)], 0.06, 0.88, GRIT))
    parts.append(Part(box((0.026, 0.016, 0.050), round=0.003), (0.028, 0.018, 0.052), darkness, (0, y + 0.012, FOOT + 0.052)))
    parts.append(Part(slab((0.052, 0.030, 0.014), 34, 6, 13), (0.06, 0.036, 0.016), GRIT, (0, y - 0.018, FOOT - 0.006)))
    # A bent stair rail, a beam that held a floor, and stones that fell.
    parts.append(log((-0.098, 0.030, FOOT + 0.247), (0.105, 0.075, FOOT + 0.262), 0.0125, 0.0115, 7, BROWN, 0.002))
    parts.append(log((0.035, 0.035, FOOT + 0.05), (0.075, -0.075, FOOT + 0.330), 0.0105, 0.009, 8, BROWN, 0.003))
    random = np.random.default_rng(6)
    for k, (x, y_, z, s) in enumerate([(0.225, -0.060, 0.012, 1.0), (0.185, -0.170, 0.008, 0.8), (-0.205, -0.120, 0.010, 0.9), (0.055, -0.225, 0.0, 0.7), (0.262, 0.045, 0.0, 0.65), (-0.250, 0.0, 0.0, 0.6)]):
        parts.append(ashlar(np.array([0.066, 0.046, 0.042]) * s, 370 + k, (x, y_, z), [(X, random.uniform(-25, 25)), (Y, random.uniform(-20, 20)), (Z, random.uniform(0, 180))], 0.08, 0.84, LIMED if k % 2 else GRIT))
    return dict(parts=parts, moss=0.06, soft=0.0015, fine=0.0040, wet=0.02, stain=0.4)


LIMED = stone("#8a8576", "#d3cdbd", 0.3, 0.05, 1.0, 0.4)

SHAPES = {
    "rail": dict(straight=rail_straight, bent=rail_bent, cart=rail_cart),
    "greenhouse": dict(gable=greenhouse_gable, side=greenhouse_side),
    "lighthouse": dict(standing=lighthouse_standing, ruined=lighthouse_ruined),
}


def detailed(look, shape, draft):
    return assemble(draft=draft, **SHAPES[look][shape]())


AWAY = {"rail": 2.1, "greenhouse": 2.9, "lighthouse": 2.9}
if __name__ == "__main__":
    run(FAMILIES, detailed, away=next(far for look, far in AWAY.items() if look in sys.argv))
