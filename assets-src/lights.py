"""
Small lights to hang outside a tiny house. They are unlit here, and the game makes them glow at night.

  python3 assets-src/build.py ornament-lights

Put together from parts in the way of garden.py. PAPERS and HUNG say where each light is.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from garden import BROWN, FIELD, X, Y, Z, Part, assemble, mix, pebble, rope, turned_stuff  # noqa: E402
from hearth import cared, curve  # noqa: E402
from kit import fractal, linear, noise, run, smoothstep  # noqa: E402
from solids import ball, cut, join, tube, turned  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "lights", "label": "String of lanterns", "shapes": ["posts", "jars"], "triangles": 3490, "cage": 0.006, "roughness": 0.8, "shine": 512, "quality": 78},
]
UPRIGHT = turned_stuff(BROWN, lambda q: q[:, [2, 1, 0]])


def paper(dark, light, seed, patch=None):
    """Thin paper over hoops: a little brighter in the middle, stained and creased, with a mended place on some."""

    def stuff(c):
        q, r = c["q"], c["size"]
        around = np.arctan2(q[:, 1], q[:, 0])
        hoops = np.cos(q[:, 2] / r * np.pi * 4.5)
        line = smoothstep(-0.70, -0.97, hoops)
        fibre = fractal(q * np.array([60, 60, 150]) + seed, 401, 3)
        cloud = fractal(q * 24 + seed * 1.7, 402, 3)
        crease = smoothstep(0.80, 0.96, 1 - np.abs(noise(np.stack([np.cos(around) * 3, np.sin(around) * 3, q[:, 2] * 12], -1) + seed, 403)))
        belly = 1 - (q[:, 2] / r + 0.1) ** 2
        colour = mix(linear(dark), linear(light), 0.34 + belly * 0.5 + cloud * 0.35 + fibre * 0.16 - line * 0.42 - crease * 0.14 - c["hollow"] * 0.25)
        colour = mix(colour, linear("#8d7250"), smoothstep(0.22, 0.55, fractal(q * 19 + seed * 3.1, 404, 3)) * 0.35)
        relief = hoops * 0.0010 - crease * 0.0005 + cloud * 0.0006
        if patch:
            a, z, wide, code = patch
            u, v = ((around - a + np.pi) % (2 * np.pi) - np.pi) * r, q[:, 2] - z * r
            u, v = u * 0.94 + v * 0.34, v * 0.94 - u * 0.34
            d = np.maximum(np.abs(u) - wide, np.abs(v) - wide * 0.8) + cloud * 0.001
            on = smoothstep(0.0008, -0.0008, d)
            colour = mix(colour, linear(code) * (1 + fibre * 0.3 - line * 0.25)[:, None], on * 0.85)
            relief = relief + on * 0.0009
        return relief, colour

    stuff.mossy = 0.0
    return stuff


def sized(stuff, size):
    def other(c):
        return stuff({**c, "size": size})

    other.mossy = stuff.mossy
    return other


CREAM = ("#ab9470", "#ecdcb8")
ROSE = ("#94605a", "#d6a295")
OCHRE = ("#8f682f", "#d8a95e")
GREEN = ("#69774f", "#adb88d")

# The string between the posts, and what hangs on it: how far along, its size, its colours, and a mended place.
ENDS, SAG = (0.366, 0.4490), 0.034
PAPERS = (
    (-0.268, 0.0300, OCHRE, None), (-0.163, 0.0355, CREAM, (-1.25, 0.10, 0.0095, "#c08d7d")), (-0.052, 0.0290, ROSE, None),
    (0.050, 0.0345, GREEN, None), (0.158, 0.0315, CREAM, None), (0.264, 0.0345, ROSE, (-1.9, -0.15, 0.0085, "#d8c69c")),
)


def string_at(x):
    """The height of the string. It dips a little where something hangs."""
    z = ENDS[1] - SAG * (1 - (x / ENDS[0]) ** 2)
    return z - sum(0.0035 * np.exp(-(((x - each[0]) / 0.020) ** 2)) for each in PAPERS)


def paper_middle(x, size):
    return np.array([x, 0.0, string_at(x) - 0.0135 - size * 0.86])


def paper_lantern(x, size, colours, patch, seed):
    at = paper_middle(x, size)
    turns = [(X, 4 * np.sin(seed * 2.4)), (Y, 6 * np.sin(seed * 1.7 + 1)), (Z, 40 * seed)]
    if patch:
        turns = turns[:2]
    body = lambda p: np.maximum(ball((size, size, size * 0.92))(p), np.abs(p[:, 2]) - size * 0.80)
    hoop = lambda p: np.hypot(np.hypot(p[:, 0], p[:, 1]) - size * 0.44, np.abs(p[:, 2]) - size * 0.80) - 0.0032
    knot = tube([(0, 0, size * 0.72), (0, 0, size * 0.86 + 0.0135)], [0.0052, 0.0044])
    return [
        Part(body, size * 1.05, sized(paper(*colours, seed * 7.3, patch), size), at, turns),
        Part(hoop, (size * 0.6, size * 0.6, size * 0.95), BROWN, at, turns),
        Part(knot, (0.007, 0.007, size * 0.9 + 0.016), rope, at),
    ]


def post(side, seed):
    """A crooked twig with a fork at its top, wedged between stones."""
    m = lambda points: [(side * x, y, z) for x, y, z in points]
    trunk = tube(m([(0.352, 0.004, -0.05), (0.368, -0.004, 0.09), (0.356, 0.006, 0.21), (0.374, 0.002, 0.33), (0.370, 0.0, 0.424)]), [0.0165, 0.0145, 0.0130, 0.0118, 0.0112])
    fork = join(tube(m([(0.370, 0, 0.418), (0.385, 0.002, 0.447), (0.400, 0.004, 0.487)]), [0.0105, 0.0090, 0.0068]), tube(m([(0.370, 0, 0.418), (0.354, -0.002, 0.446), (0.349, -0.004, 0.476)]), [0.0100, 0.0085, 0.0064]))
    stub = tube(m([(0.360, 0.004, 0.225), (0.383, 0.010, 0.250), (0.394, 0.012, 0.268)]), [0.0085, 0.0070, 0.0058])
    parts = [Part(join(trunk, fork, stub, soft=0.008), (0.42, 0.03, 0.50), UPRIGHT, tint=side * 0.3)]
    # The string goes twice round below the fork, and its end hangs down.
    turn = lambda p: np.minimum(*[np.hypot(np.hypot(p[:, 0], p[:, 1]) - 0.0125, p[:, 2] - z - p[:, 0] * 0.2) - 0.0044 for z in (-0.0045, 0.0045)])
    parts.append(Part(turn, (0.019, 0.019, 0.013), rope, (side * 0.3705, 0, 0.421)))
    parts.append(Part(tube([(side * 0.372, -0.013, 0.420), (side * 0.377, -0.018, 0.395), (side * 0.373, -0.017, 0.366)], [0.0044, 0.0040, 0.0050]), (0.39, 0.025, 0.43), rope))
    random = np.random.default_rng(seed)
    for k in range(4):
        a = k * 1.7 + seed
        half = np.array([0.034, 0.028, 0.022]) * random.uniform(0.75, 1.1, 3)
        by = (side * 0.358 + 0.026 * np.cos(a), 0.034 * np.sin(a), 0.004)
        parts.append(Part(pebble(half, seed * 10 + k, 11, 16, 0.7), half, FIELD, by, [(Z, np.degrees(a))], tint=random.uniform(-1, 1)))
    return parts


def posts():
    parts = post(-1, 3) + post(1, 8)
    xs = np.linspace(-ENDS[0], ENDS[0], 57)
    cord = [(x, 0.0, string_at(x)) for x in xs]
    for k in range(0, 56, 8):
        some = cord[k : k + 9]
        middle = np.mean(some, 0)
        line = tube([np.array(p) - middle for p in some], [0.0046] * len(some))
        reach = np.ptp(np.array(some), axis=0) / 2 + 0.010
        parts.append(Part(line, reach, rope, middle))
    # From the fork to the binding below it.
    for side in (-1, 1):
        parts.append(Part(tube([(side * ENDS[0], 0, ENDS[1]), (side * 0.371, -0.002, 0.440), (side * 0.372, -0.012, 0.424)], [0.0046] * 3), (0.39, 0.03, 0.47), rope))
    for k, each in enumerate(PAPERS):
        parts += paper_lantern(*each, k + 1)
    return dict(parts=parts, moss=-0.06, soft=0.001, fine=0.0031, wet=0.01, stain=0.4)


# Jars and acorn cups with a stub of candle, on one bent branch


BRANCH = [(-0.150, 0.0, 0.330), (-0.120, 0.002, 0.420), (-0.055, 0.004, 0.468), (0.030, 0.0, 0.478), (0.110, -0.003, 0.462), (0.170, -0.002, 0.430), (0.200, 0.0, 0.392)]
# Which kind, where it hangs, how far below the branch its rim is, and its size.
HUNG = (("jar", -0.070, 0.066, 1.06), ("acorn", 0.004, 0.146, 1.2), ("jar", 0.066, 0.052, 0.92), ("acorn", 0.127, 0.066, 1.08), ("jar", 0.182, 0.092, 1.0))


def branch_at(x):
    line = np.array(BRANCH)[1:]
    return np.interp(x, line[:, 0], line[:, 1]), np.interp(x, line[:, 0], line[:, 2])


def glass(high, wax, s):
    """
    Old greenish glass, half full of wax. A model has no real glass, so what is inside is painted on
    the outside: the wax, a stub of candle that stands in it, its wick, and the thick bright rim.
    """

    def stuff(c):
        q = c["q"]
        cloud = fractal(q * 34 + c["part"][:, None], 411, 3)
        around, r, z = np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1]), q[:, 2]
        outside = smoothstep(0.0165 * s, 0.0185 * s, r + 0.004 * s * (z > 0.040 * s))
        colour = mix(linear("#5d746c"), linear("#a9bcae"), 0.36 + cloud * 0.25 + c["edge"] * 0.25 - c["hollow"] * 0.25)
        # The candle is seen from three sides, soft at its edges as through thick glass.
        candle, thread = np.zeros(len(q)), np.zeros(len(q))
        for a in np.radians((-90, 30, 150)):
            across = np.abs((around - a + np.pi) % (2 * np.pi) - np.pi) * r
            candle = np.maximum(candle, smoothstep(0.0125 * s, 0.0085 * s, across) * smoothstep(0.0345 * s, 0.0315 * s, z + across * 0.08))
            thread = np.maximum(thread, smoothstep(0.0020, 0.0009, np.abs(across - 0.0004)) * smoothstep(0.0320 * s, 0.0335 * s, z) * smoothstep(0.0415 * s, 0.0400 * s, z))
        full = smoothstep(0.0016, -0.0016, z - wax + 0.0012 * np.sin(around * 2 + 1))
        tallow = mix(linear("#b09a72"), linear("#eadcba"), 0.62 + cloud * 0.5 + 6 * (z - wax))
        colour = mix(colour, tallow, full * 0.84 * outside)
        colour = mix(colour, linear("#f0e4c6"), candle * (0.62 - full * 0.22) * outside)
        colour = mix(colour, linear("#3b3029"), thread * outside * 0.75)
        # A dark line where the wax meets the glass, and light caught in the foot, the shoulder and the rim.
        colour = mix(colour, linear("#8d8a6c"), np.exp(-(((z - wax - 0.0005) / 0.0010) ** 2)) * outside * 0.35)
        colour = mix(colour, linear("#dfeae0"), np.exp(-(((z - 0.0030 * s) / 0.0016) ** 2)) * outside * 0.45)
        for a, wide, much in ((-2.05, 0.10, 0.60), (-0.75, 0.05, 0.40), (1.6, 0.08, 0.50)):
            streak = np.exp(-((((around - a + np.pi) % (2 * np.pi) - np.pi) / wide) ** 2)) * smoothstep(0.10, 0.2, z / high) * smoothstep(0.76, 0.66, z / high)
            colour = mix(colour, linear("#f2f5ea"), streak * much * outside)
        colour = mix(colour, linear("#e3ede4"), smoothstep(0.0500 * s, 0.0525 * s, z) * 0.75)
        c["rough"] = 0.08 + 0.04 * smoothstep(-0.2, 0.5, cloud)
        return np.zeros(len(q)), colour

    stuff.mossy = 0.0
    return stuff


def wax(c):
    """Candle wax: smooth, a little see-through at its edge, and wet-looking where it has melted on top."""
    q = c["q"]
    cloud = fractal(q * 45 + c["part"][:, None], 412, 3)
    melted = smoothstep(0.55, 0.85, c["n"][:, 2])
    colour = mix(linear("#c0a36f"), linear("#f1e6ca"), 0.70 + cloud * 0.35 + c["edge"] * 0.25 - c["hollow"] * 0.30)
    colour = mix(colour, linear("#e9cf98"), melted * 0.45)
    c["rough"] = 0.34 - melted * 0.16 + cloud * 0.05
    return cloud * 0.0003, colour


def wick(c):
    c["rough"] = np.full(len(c["p"]), 0.9)
    return np.zeros(len(c["p"])), np.tile(linear("#2b2420"), (len(c["p"]), 1))


def scaly(c):
    """The cup of an acorn: rows of small scales outside, smooth within."""
    q = c["q"]
    around, r = np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1])
    row = q[:, 2] / 0.0060
    k = np.floor(row)
    u = (around / (2 * np.pi) * 15 + (k % 2) * 0.5) % 1.0
    v = row - k
    scale = np.clip(1 - np.hypot((u - 0.5) * 1.8, (v - 0.4) * 1.25), 0, 1)
    out = smoothstep(-0.2, 0.2, (c["n"][:, 0] * q[:, 0] + c["n"][:, 1] * q[:, 1]) / np.maximum(r, 1e-6) - c["n"][:, 2] * 0.5)
    grain = fractal(q * 90, 413, 2)
    colour = mix(linear("#4a3827"), linear("#a58a60"), 0.18 + scale * 0.85 * out + (1 - out) * 0.45 + grain * 0.3 + c["edge"] * 0.2 - c["hollow"] * 0.2)
    return scale * 0.0018 * out + grain * 0.0003, colour


LEAF_DARK, LEAF_LIGHT = "#46552f", "#8b9860"


def leaf(c):
    vein = np.exp(-((c["q"][:, 1] / 0.0013) ** 2))
    return -vein * 0.0003, mix(linear(LEAF_DARK), linear(LEAF_LIGHT), 0.5 + c["tint"] * 0.35 + fractal(c["p"] * 70, 414, 2) * 0.4 + vein * 0.4)


wax.mossy = wick.mossy = scaly.mossy = leaf.mossy = 0.0


def bow(at, wide, up, long):
    """A loop of string from both sides of the rim to the knot above, and on to the branch."""
    ends = [tube([(s * wide, 0, 0), (s * wide * 0.80, 0, up * 0.45), (0, 0, up)], [0.0038, 0.0036, 0.0038]) for s in (-1, 1)]
    line = tube([(0, 0, up - 0.003), (0, 0, long)], [0.0044, 0.0040])
    return Part(join(*ends, line, ball(0.0062, (0, 0, up))), (wide + 0.006, 0.008, long / 2 + 0.008), rope, at, (), (0, 0, long / 2))


def rim_of(each):
    kind, x, below, size = each
    y, z = branch_at(x)
    return np.array([x, y, z - below])


def hung(each, seed):
    kind, x, below, s = each
    rim = rim_of(each)
    turns = [(Y, 4 * np.sin(seed * 2.1)), (Z, 0)]
    if kind == "jar":
        high = 0.054 * s
        at = rim - [0, 0, high]
        wall = turned([(0.018 * s, 0.0), (0.0230 * s, 0.0025 * s), (0.0255 * s, 0.008 * s), (0.0265 * s, 0.015 * s), (0.0262 * s, 0.032 * s), (0.0245 * s, 0.039 * s), (0.0200 * s, 0.0435 * s), (0.0195 * s, 0.047 * s), (0.0216 * s, 0.0495 * s), (0.0222 * s, 0.0515 * s), (0.0212 * s, high)], 0.0012)
        inner = turned([(0.0205 * s, 0.025 * s), (0.0210 * s, 0.034 * s), (0.0158 * s, 0.044 * s), (0.0162 * s, 0.049 * s), (0.0176 * s, 0.070 * s)])
        band = lambda p: np.hypot(np.hypot(p[:, 0], p[:, 1]) - 0.0218 * s, p[:, 2] - 0.0455 * s) - 0.0034
        return [
            *cared(1.0, Part(cut(wall, inner, soft=0.0018), (0.030 * s, 0.030 * s, high / 2 + 0.003), glass(high, 0.026 * s, s), at, turns, (0, 0, high / 2))),
            *cared(0.3, Part(turned([(0.0212 * s, 0.020 * s), (0.0212 * s, 0.0262 * s)]), (0.022 * s, 0.022 * s, 0.028 * s), wax, at, turns)),
            # The stub inside, with a wick that shows in the mouth of the jar.
            *cared(0.8, Part(turned([(0.0115 * s, 0.022 * s), (0.0112 * s, 0.0325 * s)], 0.0012), (0.014 * s, 0.014 * s, 0.036 * s), wax, at, turns)),
            *cared(0.8, Part(curve([(0, 0, 0.030 * s), (0.0010, 0, 0.041 * s), (0.0035, -0.001, 0.0485 * s)], [0.0028, 0.0026, 0.0028], 8), (0.009, 0.007, 0.053 * s), wick, at, turns)),
            *cared(0.5, Part(band, (0.028 * s, 0.028 * s, 0.052 * s), rope, at, turns), bow(at + [0, 0, 0.046 * s], 0.0235 * s, 0.030, below + high - 0.046 * s)),
        ]
    # An acorn's cup with the candle standing in it.
    deep = 0.026 * s
    at = rim - [0, 0, deep]
    cup = ball((0.0305 * s, 0.0305 * s, 0.0290 * s), (0, 0, deep))
    bowl = lambda p: np.maximum.reduce([cup(p), p[:, 2] - deep, -ball((0.0250 * s, 0.0250 * s, 0.0200 * s), (0, 0, deep))(p)])
    # Its top has sunk in around the wick, and some of it has run down the side.
    stub = cut(turned([(0.0128 * s, 0.006 * s), (0.0122 * s, deep + 0.0085 * s), (0.0112 * s, deep + 0.0125 * s)], 0.0018), ball((0.0092 * s, 0.0092 * s, 0.0042 * s), (0, 0, deep + 0.0150 * s)), soft=0.0022)
    runs = join(curve([(0.0112 * s, -0.004, deep + 0.0110 * s), (0.0130 * s, -0.005, deep + 0.004 * s), (0.0134 * s, -0.005, deep - 0.005 * s)], [0.0030, 0.0027, 0.0038], 8), curve([(-0.006 * s, -0.0095 * s, deep + 0.0110 * s), (-0.0068 * s, -0.0112 * s, deep + 0.003 * s)], [0.0028, 0.0034], 5), soft=0.001)
    candle = join(stub, runs, soft=0.0028)
    # The game puts the flame on its tip, so it stays where it was.
    bent = -0.0015 if seed == 4 else 0.003
    stalk = tube([(0, 0, 0.002), (0.002, 0, -0.008 * s), (0.005, 0, -0.014 * s)], [0.0052, 0.0042, 0.0046])
    return [
        *cared(0.6, Part(join(bowl, stalk, soft=0.004), (0.033 * s, 0.033 * s, 0.026 * s), scaly, at, turns, (0, 0, 0.006 * s))),
        *cared(1.0, Part(candle, (0.022 * s, 0.020 * s, deep), wax, at, turns, (0, 0, deep * 0.8))),
        *cared(1.0, Part(tube([(0, 0, deep + 0.008 * s), (bent * 0.3, 0, deep + 0.020 * s), (bent, 0, deep + 0.0250 * s)], [0.0031, 0.0029, 0.0030]), (0.008, 0.006, deep + 0.03 * s), wick, at, turns)),
        *cared(0.5, bow(at + [0, 0, deep - 0.003], 0.0285 * s, 0.046, below + 0.003)),
    ]


def jars():
    trunk = tube([(-0.172, 0.004, -0.05), (-0.158, -0.004, 0.07), (-0.176, 0.004, 0.19), (-0.158, 0.0, 0.29), BRANCH[0], BRANCH[1]], [0.0230, 0.0190, 0.0170, 0.0160, 0.0155, 0.0135])
    fork = tube([(-0.160, 0.0, 0.300), (-0.186, 0.004, 0.360), (-0.182, 0.006, 0.415), (-0.198, 0.008, 0.455)], [0.0125, 0.0105, 0.0088, 0.0065])
    stub = tube([(-0.170, 0.0, 0.150), (-0.196, -0.008, 0.176), (-0.204, -0.010, 0.196)], [0.0100, 0.0082, 0.0066])
    arm = tube(BRANCH[1:], [0.0135, 0.0125, 0.0112, 0.0098, 0.0082, 0.0060])
    twig = tube([(0.046, 0.0, 0.476), (0.078, 0.010, 0.492), (0.098, 0.014, 0.500)], [0.0072, 0.0058, 0.0048])
    parts = [
        Part(join(trunk, fork, stub, soft=0.010), (0.23, 0.04, 0.47), UPRIGHT),
        Part(join(arm, twig, soft=0.006), (0.215, 0.03, 0.52), BROWN),
    ]
    for k, each in enumerate(HUNG):
        parts += hung(each, k + 1)
        # Each string goes round the branch.
        y, z = branch_at(each[1])
        parts.append(Part(lambda p: np.hypot(np.hypot(p[:, 1], p[:, 2]) - 0.0118, p[:, 0]) - 0.0042, (0.006, 0.018, 0.018), rope, (each[1], y, z)))
    # A few leaves that it still has.
    blade = lambda p: np.maximum(np.hypot(p[:, 0] / 0.0235, p[:, 1] / (0.0110 * (1 - 0.35 * np.clip(p[:, 0] / 0.0235, -1, 1)))) - 1, 0) * 0.008 + np.abs(p[:, 2] - 5 * p[:, 1] ** 2) - 0.0032
    for k, (x, y, z, up, heading) in enumerate(((0.108, 0.016, 0.508, -25, 20), (0.092, 0.002, 0.512, -20, -60), (-0.202, 0.010, 0.474, -55, 200), (-0.182, 0.004, 0.462, -40, 20), (-0.2085, -0.0128, 0.206, -30, 215), (0.212, -0.004, 0.380, 50, -20))):
        parts.append(Part(blade, (0.026, 0.017, 0.007), leaf, (x, y, z), [(Y, up), (Z, heading)], tint=np.sin(k * 2.0)))
    random = np.random.default_rng(5)
    for k in range(5):
        a = k * 1.32 + 0.4
        half = np.array([0.042, 0.034, 0.026]) * random.uniform(0.75, 1.12, 3) * (0.94 if k == 1 else 1)
        parts.append(Part(pebble(half, 460 + k, 11, 16, 0.7), half, FIELD, (-0.166 + 0.040 * np.cos(a), 0.042 * np.sin(a), 0.006), [(Z, np.degrees(a))], tint=random.uniform(-1, 1)))
    for part in parts:
        if not hasattr(part, "care"):
            part.care = 0.30 if part.stuff is FIELD else 0.30
    # It stands in the middle of its own space.
    return dict(parts=[part.shifted((-0.004, 0, 0)) for part in parts], moss=0.0, soft=0.001, fine=0.0025, wet=0.01, stain=0.4)


SHAPES = {"posts": posts, "jars": jars}


def detailed(look, shape, draft):
    return assemble(draft=draft, **SHAPES[shape]())


if __name__ == "__main__":
    run(FAMILIES, detailed, away=1.9)
