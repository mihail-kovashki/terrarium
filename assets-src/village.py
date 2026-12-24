"""
Small storybook things to go with the tiny cottage: doors, signposts, a washing line and windmills.

  python3 assets-src/build.py ornament-door

Put together from parts, in the way garden.py explains. The front is towards -y.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402
from cottage import OAK, STONE, cared, crisp, fitted, lit_pane, pillow, satin, simplified, trodden, wrought  # noqa: E402
from garden import (  # noqa: E402
    BROWN, CORE, DOOR, GREY, GRIT, SHINGLE, X, Y, Z, Part, ashlar, assemble, bark, beam, bucket, clay, darkness, hoop, iron,
    lamplight, log, mix, pebble, rope, slab, together, turned_stuff, upright_grain, window, wood,
)
from kit import fractal, linear, run, smoothstep, with_turning  # noqa: E402
from solids import ball, box, cut, join, rod, surface, tube, turned, turning  # noqa: E402
from works import whitewash  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "door", "label": "Tiny door", "shapes": ["round", "tall"], "triangles": 3000, "cage": 0.010},
    {"kind": "ornament", "look": "signpost", "label": "Signpost", "shapes": ["arrows", "postbox"], "triangles": 2600, "cage": 0.010},
    {"kind": "ornament", "look": "washing", "label": "Washing line", "shapes": ["line"], "triangles": 3200, "cage": 0.008},
    {"kind": "ornament", "look": "windmill", "label": "Little windmill", "shapes": ["wooden", "stone"], "triangles": 3400, "cage": 0.010},
]


# Stuffs


def twig(c):
    """Bark for something so thin that its furrows must stay shallow. Its grain runs along x."""
    relief, colour = bark({**c, "q": c["q"][:, [1, 2, 0]] * 1.6})
    return relief * 0.22, colour


twig.mossy = 0.8


def cushions(count=46, seed=8):
    """Where the round cushions on the bank are, and how broad each is."""
    random = np.random.default_rng(seed)
    k = np.arange(count) + 0.5
    high, a = 1 - 0.98 * k / count, k * 2.399963
    way = np.stack([np.sqrt(1 - high**2) * np.cos(a), np.sqrt(1 - high**2) * np.sin(a), high], -1) + random.normal(size=(count, 3)) * 0.07
    way /= np.linalg.norm(way, axis=1, keepdims=True)
    return np.array([0.012, 0.035, -0.02]) + way * [0.205, 0.178, 0.262], random.uniform(0.026, 0.058, count)


def bank_moss(c):
    """A bank grown over with moss in cushions, with earth in some of the clefts between them."""
    p = c["p"]
    wander = p + np.stack([fractal(p * 26 + 7 * k, 15 + k, 3) for k in range(3)], -1) * 0.013
    swell, each = np.zeros(len(p)), np.zeros(len(p))
    for k, (middle, broad) in enumerate(zip(*cushions())):
        d = np.linalg.norm(wander - middle, axis=1) / broad
        rise = np.sqrt(np.clip(1 - d * d, 0, 1)) * (0.55 + broad * 9)
        higher = rise > swell
        swell, each = np.where(higher, rise, swell), np.where(higher, (k * 0.618) % 1.0, each)
    cleft = swell * 0.5
    tufts, lumps = fractal(p * 160, 12, 2), fractal(p * 58, 13, 2)
    tone = 0.02 + swell * 0.52 + c["up"] * 0.16 + (each - 0.5) * 0.16 + lumps * 0.30 + tufts * 0.34
    green = mix(linear("#1f2716"), linear("#626f41"), tone)
    green = mix(green, linear("#8d8a50"), smoothstep(0.35, 0.95, tone + fractal(p * 9, 14, 2) * 0.35) * 0.55)
    earth = smoothstep(0.16, 0.02, cleft) * smoothstep(-0.05, 0.25, fractal(p * 9, 16, 2) - c["up"] * 0.15)
    # The bank stays out of the window's light.
    near = smoothstep(0.075, 0.045, np.linalg.norm(p - np.array(WINDOW_AT), axis=1))
    c["rough"] = np.full(len(p), 0.96)
    relief = (swell - 0.65) * 0.0150 * (1 - near) + tufts * 0.0016 + lumps * 0.0026 * (1 - near)
    return relief, mix(green, mix(linear("#2c211a"), linear("#66503c"), 0.4 + tufts * 0.6), earth * 0.8)


bank_moss.mossy = 0.0


def blade(c):
    tone = 0.25 + c["q"][:, 0] * 16 + c["tint"] * 0.25 + fractal(c["p"] * 60, 17, 2) * 0.3
    c["rough"] = np.full(len(tone), 0.78)
    return np.zeros(len(tone)), mix(linear("#36441f"), linear("#9aa05a"), tone)


def round_cap(spots):
    """A toadstool's cap, dull red and a little moist, with pale warts at the `spots`."""

    def stuff(c):
        q = c["q"]
        way = q / np.maximum(np.linalg.norm(q, axis=1), 1e-9)[:, None]
        wart = smoothstep(0.215, 0.160, np.min(np.stack([np.linalg.norm(way - spot, axis=1) for spot in spots]), 0))
        under = smoothstep(0.1, -0.3, c["n"][:, 2])
        around = np.arctan2(q[:, 1], q[:, 0])
        cap = mix(linear("#5a2a24"), linear("#8f4c3d"), 0.62 + fractal(q * 60, 18, 2) * 0.35 - np.abs(q[:, 2]) * 4)
        cap = mix(cap, linear("#ddd3bb"), wart)
        gills = mix(linear("#8f8066"), linear("#cfc3a6"), 0.5 + 0.5 * np.sin(around * 30))
        c["rough"] = 0.42 + wart * 0.35 + under * 0.4
        return wart * 0.0009 * (1 - under), mix(cap, gills, under)

    stuff.mossy = 0.0
    return stuff


blade.mossy = 0.0


def cloth(dark, light, patches=(), stripes=0.0):
    """
    Washed-out cloth in the x-z plane. A patch is the middle, half the size and the colour of a
    piece sewn on. `stripes` is how far apart faint bands are.
    """
    dark, light = linear(dark), linear(light)

    def stuff(c):
        q = c["q"]
        weave = fractal(q * np.array([170, 30, 170]), 21, 2)
        worn, broad = fractal(q * 24, 22, 3), fractal(q * 9 + c["part"][:, None], 23, 2)
        colour = mix(dark, light, 0.58 + worn * 0.4 + broad * 0.3 + weave * 0.2 + c["edge"] * 0.12 - c["hollow"] * 0.3)
        relief = weave * 0.0004 + worn * 0.0008
        if stripes:
            band = smoothstep(0.25, 0.6, np.cos(q[:, 2] * 2 * np.pi / stripes))
            colour = mix(colour, dark * 0.8, band * 0.6)
        for (x, z), (w, h), shade in patches:
            skew = q[:, 0] - x + (q[:, 2] - z) * 0.12
            inside = np.maximum(np.abs(skew) - w, np.abs(q[:, 2] - z) - h)
            on = smoothstep(0.0008, -0.0008, inside)
            seam = smoothstep(0.0028, 0.0010, np.abs(inside + 0.0035)) * smoothstep(-0.2, 0.3, np.sin((skew + q[:, 2]) * 700))
            colour = mix(colour, linear(shade) * (0.85 + worn * 0.4 + weave * 0.3)[:, None], on)
            colour = mix(colour, linear("#4a4034"), seam * 0.7)
            relief = relief + on * 0.0012 - seam * 0.0006
        return relief, colour

    stuff.mossy = 0.0
    return stuff


def paper(c):
    fold = np.exp(-(((np.abs(c["q"][:, 0]) * 0.75 + c["q"][:, 2] - 0.004) / 0.0013) ** 2))
    return -fold * 0.0004, mix(linear("#b9ae95"), linear("#e4dcc6"), 0.75 + fractal(c["p"] * 40, 31, 3) * 0.5 - fold * 0.5)


def wax(c):
    return np.zeros(len(c["p"])), mix(linear("#55302b"), linear("#774339"), 0.5 + fractal(c["p"] * 80, 32, 2) * 0.6)


def old_clay(c):
    """Terracotta that smoke has darkened."""
    relief, colour = clay(c)
    return relief, colour * 0.52


old_clay.mossy = 0.6


def leather(c):
    worn = fractal(c["p"] * 60, 33, 3)
    return worn * 0.0005, mix(linear("#33241b"), linear("#7d5a40"), 0.42 + worn * 0.5 + c["edge"] * 0.5 - c["hollow"] * 0.4)


def toadstool(c):
    """A dull red cap with pale spots, and a pale stem."""
    spots = smoothstep(0.30, 0.42, fractal(c["q"] * 95 + 3, 34, 1))
    cap = mix(linear("#552d27"), linear("#7d493d"), 0.5 + fractal(c["p"] * 40, 35, 3) * 0.6)
    return spots * 0.0008, mix(cap, linear("#cfc4ac"), spots)


def stem(c):
    return np.zeros(len(c["p"])), mix(linear("#8f8570"), linear("#cdc3ab"), 0.6 + fractal(c["p"] * np.array([90, 90, 20]), 36, 2) * 0.6)


for _stuff in (paper, wax, leather, toadstool, stem):
    _stuff.mossy = 0.0


def shingles(c):
    """Rows of small split boards round a cone."""
    q = c["q"]
    a, r = np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1])
    down = (r - q[:, 2]) / 0.045
    row = np.floor(down)
    count = np.maximum(np.round(np.maximum(row, 1) * 5.0), 6)
    turn = a / (2 * np.pi) * count + (row % 2) * 0.5 + np.sin(row * 7.1)
    each = np.sin(np.floor(turn) % count * 78.233 + row * 12.99) * 43758.5453 % 1.0
    along, below = turn - np.floor(turn), down - row
    gap = 1 - smoothstep(0.02, 0.10, np.minimum(along, 1 - along))
    grain = fractal(np.c_[turn * 14, down * 2.0, row * 3.7], 41, 3)
    tone = 0.35 + (each - 0.5) * 0.5 + grain * 0.5 + below * 0.25 - gap * 0.6 - smoothstep(0.12, 0.0, below) * 0.5
    return (below - 0.5) * 0.007 - gap * 0.003 + (each - 0.5) * 0.002 + grain * 0.0008, mix(linear("#352e27"), linear("#8f8372"), tone)


shingles.mossy = 0.95


# Doors


def round_door(x0, z0, front, r):
    """Five boards in a wooden hoop, with straps and a knob. The board by the knob is worn."""
    across = lambda p: np.hypot(p[:, 0], p[:, 2])
    upright = lambda q: q[:, [2, 1, 0]]
    boards, used = (turned_stuff(crisp(stuff, 0.7, rough, 0.0), upright) for stuff, rough in ((DOOR, 0.66), (wood("#4a3a2c", "#a88a66", "#70503a", 0.34), 0.58)))
    parts, wide = [], r * 0.4
    for k in range(5):
        x = (k - 2) * wide
        solid = lambda p, x=x: np.maximum.reduce([across(p + [x, 0, 0]) - r, np.abs(p[:, 0]) - wide * 0.46, np.abs(p[:, 1]) - 0.012 - 0.0012 * np.cos(x * 90)])
        parts += cared(0.7, Part(solid, (wide / 2, 0.014, r), used if k == 4 else boards, (x0 + x, front, z0), tint=(-1) ** k * 0.3))
    ring = lambda p: np.maximum(np.abs(across(p) - r - 0.009) - 0.0105, np.abs(p[:, 1]) - 0.021)
    parts += cared(0.7, Part(ring, (r + 0.021, 0.022, r + 0.021), hoop(OAK), (x0, front, z0)))
    parts += cared(1.0, Part(ball((0.0078, 0.0070, 0.0078)), 0.0085, satin, (x0 + r * 0.56, front - 0.017, z0 - 0.002)))
    for z in (r * 0.5, -r * 0.5):
        parts += cared(0.7, beam((x0 - r * 0.84, front - 0.0135, z0 + z), (x0 + r * 0.25, front - 0.0135, z0 + z), 0.005, 0.0095, 3, wrought, round=0.0015))
    return parts


def round_window(x, y, z, r):
    across = lambda p: np.hypot(p[:, 0], p[:, 2])
    parts = cared(1.0, Part(lambda p: np.maximum(across(p) - r, np.abs(p[:, 1]) - 0.010), (r, 0.011, r), lit_pane((r, r))))
    parts += cared(
        0.8,
        Part(lambda p: np.maximum(np.abs(across(p) - r - 0.003) - 0.0068, np.abs(p[:, 1]) - 0.019), (r + 0.011, 0.020, r + 0.011), hoop(OAK)),
        beam((-r, -0.011, 0), (r, -0.011, 0.001), 0.007, 0.0058, 1, OAK, round=0.002),
        beam((0, -0.011, -r), (0.001, -0.011, r), 0.0058, 0.007, 2, OAK, round=0.002),
    )
    return together(parts, (x, y, z))


def toadstool_at(x, y, size, lean, turn, seed):
    """Rounder than those by the signpost."""
    k = np.arange(11) + 0.5
    high, a = 1 - 0.95 * k / 11, k * 2.399963 + seed
    spots = np.stack([np.sqrt(1 - high**2) * np.cos(a), np.sqrt(1 - high**2) * np.sin(a), high], -1)
    cap = lambda p: np.maximum((np.linalg.norm(p / [1, 1, 0.86], axis=1) - 0.0195) * 0.9, -0.0035 - p[:, 2] + 0.12 * np.hypot(p[:, 0], p[:, 1]))
    parts = [Part(rod((0, 0, -0.03), (0, 0, 0.030), 0.0068, 0.0050), (0.008, 0.008, 0.04), stem), Part(cap, (0.021, 0.021, 0.019), round_cap(spots), (0, 0, 0.030), middle=(0, 0, 0.006))]
    for part in parts:
        plain = part.solid
        part.solid = lambda p, plain=plain: plain(p / size) * size
        part.reach, part.middle, part.by = part.reach * size, part.middle * size, part.by * size
    cared(0.6, parts[0])
    cared(1.0, parts[1])
    return together(parts, (x, y, 0.0), (X, lean), (Z, turn))


def grass(x, y, z, seed, count=4, long=0.044):
    """A tuft of short broad blades."""
    random, parts = np.random.default_rng(seed), []
    for k in range(count):
        size, turn, up = long * random.uniform(0.7, 1.1), k * 360 / count + random.uniform(-20, 20), random.uniform(48, 80)

        def solid(p, size=size):
            u = np.clip(p[:, 0] / size, 0, 1)
            bend = p[:, 2] + 0.30 * p[:, 0] ** 2 / size
            return np.maximum.reduce([(np.abs(p[:, 1]) - 0.0072 * (1 - u) ** 0.6 - 0.0012) * 0.9, np.abs(bend) - 0.0040 * (1 - 0.6 * u), np.abs(p[:, 0] - size / 2) - size / 2]) * 0.9

        parts.append(Part(solid, (size * 0.52, 0.0095, size * 0.36), blade, (x, y, z), [(Y, -up), (Z, turn)], (size / 2, 0, -size * 0.12), random.uniform(-0.9, 0.9)))
    return cared(1.0, *parts)


def mushroom(x, y, size, lean, turn):
    parts = [
        Part(rod((0, 0, -0.03), (0, 0, 0.030), 0.0062, 0.0048), (0.008, 0.008, 0.04), stem),
        Part(lambda p: np.maximum(ball((0.0185, 0.0185, 0.0165), (0, 0, 0.027))(p), 0.0265 + 0.10 * np.hypot(p[:, 0], p[:, 1]) - p[:, 2]), (0.02, 0.02, 0.02), toadstool, middle=(0, 0, 0.034)),
    ]
    for part in parts:
        plain = part.solid
        part.solid = lambda p, plain=plain: plain(p / size) * size
        part.reach, part.middle = part.reach * size, part.middle * size
    return together(parts, (x, y, 0.0), (X, lean), (Z, turn))


WINDOW_AT = (0.102, -0.104, 0.142)


def door_round():
    random = np.random.default_rng(3)
    front = -0.098

    def bank(p):
        lumps = fractal(p * 7, 51, 3) * 0.022
        egg = (np.linalg.norm((p - [0.012, 0.035, -0.02]) / [0.205, 0.178, 0.262], axis=1) - 1) * 0.17 + lumps
        # Its face is cut back for the door, and it swells a little round the window.
        face = front + 0.004 - p[:, 1] - 0.10 * np.maximum(p[:, 2] - 0.17, 0)
        h = np.maximum(0.045 - np.abs(egg - face), 0) / 0.045
        body = np.maximum(egg, face) + h * h * 0.011
        brow = ball((0.052, 0.062, 0.052), (WINDOW_AT[0], WINDOW_AT[1] + 0.055, WINDOW_AT[2] + 0.002))(p) + lumps * 0.3
        h = np.maximum(0.05 - np.abs(body - brow), 0) / 0.05
        return np.minimum(body, brow) - h * h * 0.0125

    parts = cared(lambda q: np.where(q[:, 1] < 0.05, 0.5, 0.25), Part(bank, (0.235, 0.21, 0.29), bank_moss, middle=(0.012, 0.035, 0.0)))
    x0, z0, r = -0.036, 0.090, 0.070
    parts += round_door(x0, z0, front - 0.008, r)
    # Stones set round the hoop.
    for k in range(13):
        a = np.radians(-24 + 228 * k / 12)
        far = r + 0.034 + random.uniform(-0.001, 0.003)
        half = np.array([0.0185, 0.024, 0.0225]) * random.uniform(0.92, 1.12, 3)
        parts += cared(0.5, Part(pebble(half, 60 + k, 14, 26, 0.74), half * 1.05, STONE, (x0 + far * np.cos(a), front + 0.006, z0 + far * np.sin(a)), [(Y, -np.degrees(a))], tint=random.uniform(-0.9, 0.9)))
    # A few stones show through the bank.
    for k, (x, y, z, size) in enumerate([(0.175, -0.050, 0.030, 0.040), (0.130, -0.090, 0.012, 0.030), (-0.165, 0.020, 0.060, 0.038), (0.120, 0.120, 0.105, 0.044), (-0.080, 0.150, 0.090, 0.040), (-0.100, -0.010, 0.185, 0.030)]):
        half = np.array([size, size * 0.85, size * 0.75])
        parts += cared(0.4, Part(pebble(half, 90 + k, 13, 20, 0.7), half * 1.05, STONE, (x, y, z), [(Z, k * 70)], tint=np.sin(k * 2.1)))
    x, y, z = WINDOW_AT
    parts += round_window(x, y, z, 0.0245)
    parts += cared(0.6, Part(slab((0.076, 0.044, 0.024), 15, 7, 12), (0.09, 0.05, 0.028), trodden((0.076, 0.044)), (x0, front - 0.050, 0.000)))
    parts += cared(0.5, Part(slab((0.0475, 0.0355, 0.016), 17, 6, 12), (0.057, 0.043, 0.02), trodden((0.045, 0.033)), (x0 + 0.028, front - 0.108, -0.006), tint=0.7))
    # A crooked chimney pot out of the top.
    pot = cut(turned([(0.022, -0.04), (0.0185, 0.040), (0.0235, 0.042), (0.0235, 0.052)], 0.0015), turned([(0.0135, 0.0), (0.0145, 0.06)]))
    parts += cared(0.9, Part(pot, (0.026, 0.026, 0.05), old_clay, (0.052, 0.062, 0.240), [(Y, 9), (X, -4)], (0, 0, 0.006)))
    parts += toadstool_at(0.118, -0.140, 1.15, 7, 30, 1) + toadstool_at(0.152, -0.122, 0.8, -9, 70, 4)

    def ground(x, y):
        """Where the bank is at x and y."""
        low, high = 0.0, 0.30
        for _ in range(24):
            middle = (low + high) / 2
            low, high = (middle, high) if bank(np.array([[x, y, middle]]))[0] < 0 else (low, middle)
        return low

    for k, (x, y, count, long) in enumerate([(-0.086, 0.004, 4, 0.044), (0.130, 0.012, 4, 0.042), (0.020, -0.046, 3, 0.032)]):
        parts += grass(x, y, ground(x, y) - 0.004, 20 + k, count, long)
    parts += grass(0.074, -0.120, -0.006, 31, 4, 0.042) + grass(-0.143, -0.094, -0.004, 32, 4, 0.038)
    parts.append(pillow([(-0.104, -0.150, 0.008, 0.016), (-0.094, -0.164, 0.004, 0.012)], (-0.3, 0, 1), care=0.4))
    return dict(parts=parts, moss=-0.10, soft=0.002, fine=0.0034, wet=0.0, stain=0.35)


def boot(x, y, turn, tilt=0.0):
    solid = join(rod((0, 0.004, 0.016), (0, 0.008, 0.044), 0.0100, 0.0112), rod((0, 0.004, 0.009), (0, -0.020, 0.0075), 0.0098, 0.0092), soft=0.008)
    top = lambda p: np.maximum.reduce([solid(p), -p[:, 2] - 0.0005, p[:, 2] - 0.046, -(np.hypot(p[:, 0], p[:, 1] - 0.008) - 0.0072 + 60 * np.maximum(0.036 - p[:, 2], 0) ** 1.5)])
    sole = lambda p: np.maximum(np.hypot(p[:, 0] / 0.0115, (p[:, 1] + 0.008) / 0.0235) - 1, 0) * 0.011 + np.abs(p[:, 2] - 0.001) - 0.0028
    return together([Part(top, (0.013, 0.033, 0.026), leather, middle=(0, -0.006, 0.022)), Part(sole, (0.013, 0.026, 0.005), leather, middle=(0, -0.008, 0), tint=-0.6)], (x, y, 0.026), (X, tilt), (Z, turn))


def door_tall():
    """Narrow, in a stone frame that leans back a little, as if against a trunk."""
    random = np.random.default_rng(7)
    parts, half, spring, thick = [], 0.062, 0.215, 0.036
    parts.append(Part(lambda p: np.maximum.reduce([np.where(p[:, 2] > spring, np.hypot(p[:, 0], p[:, 2] - spring), np.abs(p[:, 0])) - half - 0.020, np.abs(p[:, 1] - 0.018) - 0.013, -0.05 - p[:, 2]]), (0.09, 0.035, 0.18), CORE, middle=(0, 0, 0.13)))
    for k in range(4):
        x = (k - 1.5) * half * 0.5
        tall = spring + np.sqrt(max((half + 0.004) ** 2 - (abs(x) + 0.004) ** 2, 0))
        solid = lambda p, x=x: np.maximum(np.maximum(np.abs(p[:, 0]) - half * 0.236, np.abs(p[:, 1]) - 0.0095 - 0.0012 * np.sin(x * 130)), np.where(p[:, 2] > spring, np.hypot(p[:, 0] + x, p[:, 2] - spring) - half, -p[:, 2]))
        parts.append(upright_grain(Part(solid, (0.017, 0.012, 0.15), DOOR, (x, 0.002, 0.0), middle=(0, 0, tall / 2), tint=(-1) ** k * 0.6)))
    for side in (-1, 1):
        z = -0.045
        while z < spring - 0.012:
            tall = min(random.uniform(0.042, 0.062), spring - z)
            if spring - z - tall < 0.022:
                tall = spring - z
            wide = thick + random.uniform(-0.005, 0.009)
            parts.append(ashlar((wide, 0.064 + random.uniform(-0.006, 0.006), tall), 80 + len(parts), (side * (half + wide / 2 - 0.001), 0.0, z + tall / 2), (), 0.10, 0.82, GRIT))
            z += tall
    for k in range(7):
        a = np.pi * (k + 0.5) / 7
        grow = 0.014 if k == 3 else random.uniform(-0.003, 0.004)
        far = half + (thick + grow) / 2
        parts.append(ashlar((thick + grow, 0.066, np.pi * (half + thick * 0.62) / 7), 110 + k, (far * np.cos(a), 0, spring + far * np.sin(a)), [(Y, -np.degrees(a))], 0.07, 0.84, GRIT))
    # Straps, a ring to pull, and a barred spy-hole.
    for z in (0.060, 0.190):
        parts.append(beam((-half + 0.002, -0.0105, z), (half * 0.42, -0.0105, z + 0.001), 0.005, 0.0105, 130, iron, round=0.0015))
        parts.append(Part(ball(0.0075), 0.008, iron, (half * 0.42, -0.010, z)))
    pull = lambda p: np.hypot(np.hypot(p[:, 0], p[:, 2]) - 0.0125, p[:, 1]) - 0.0033
    parts += [Part(pull, (0.017, 0.004, 0.017), iron, (0.038, -0.0145, 0.120)), Part(ball(0.0055), 0.006, iron, (0.038, -0.012, 0.1325))]
    parts.append(Part(box((0.0165, 0.003, 0.0165)), (0.0165, 0.003, 0.0165), darkness, (0, -0.0085, 0.232)))
    for a, b in (((-0.018, 0), (0.018, 0)), ((0, -0.018), (0, 0.018))):
        parts.append(beam((a[0], -0.0125, 0.232 + a[1]), (b[0], -0.0125, 0.2325 + b[1]), 0.005, 0.005, 140, iron, round=0.0015))
    for a, b in (((-0.020, -0.018), (0.020, -0.018)), ((-0.020, 0.018), (0.020, 0.018)), ((-0.018, -0.02), (-0.018, 0.02)), ((0.018, -0.02), (0.018, 0.02))):
        parts.append(beam((a[0], -0.011, 0.232 + a[1]), (b[0], -0.011, 0.2325 + b[1]), 0.009, 0.0085, 141, BROWN, round=0.002))
    together(parts, (0, 0.012, 0), (X, -5), (Y, 1.8))
    parts.append(Part(slab((0.092, 0.050, 0.026), 21, 7, 13), (0.108, 0.058, 0.03), GRIT, (0.004, -0.058, 0.000)))
    parts.append(Part(slab((0.050, 0.034, 0.018), 24, 6, 12), (0.06, 0.04, 0.02), GRIT, (-0.030, -0.122, -0.006), tint=0.7))
    parts += boot(0.052, -0.066, 14) + boot(0.078, -0.058, -9)
    return dict(parts=parts, moss=0.08, soft=0.002, fine=0.0033, wet=0.02, stain=0.4)


# Signposts


def arrow(long, wide, seed, thick=0.016):
    """A blank board from the middle of its post, pointed at one end and split at the other."""

    def solid(p):
        x, z = p[:, 0], p[:, 2] + 0.0025 * np.sin(p[:, 0] * 21 + seed)
        y = p[:, 1] + 0.004 * np.sin(p[:, 0] * 13 + seed * 2)
        tip = (x - long * 0.62) * 0.62 + np.abs(z) * 0.80
        tail = -(x + long * 0.38) + 0.10 * z + 0.006 * np.sign(np.sin(z * 150 + seed))
        split = 0.0022 - np.abs(z - 0.006 - 0.05 * x) - 0.035 * np.maximum(x + long * 0.24, 0)
        return np.maximum.reduce([tip, tail * 0.8, np.abs(z) - wide / 2, np.abs(y) - thick / 2, split]) * 0.95 - 0.0008

    return Part(solid, (long * 0.68, thick, wide * 0.62), GREY, middle=(long * 0.12, 0, 0), tint=np.sin(seed * 3.1) * 0.9)


def foot_stones(spots, seed):
    parts = []
    for k, (x, y, s) in enumerate(spots):
        half = np.array([s, s * 0.85, s * 0.68])
        parts.append(Part(pebble(half, seed + k, 12, 14, 0.7), half * 1.05, GRIT, (x, y, 0.002), [(Z, k * 57)], tint=np.sin(k * 2.3 + seed)))
    return parts


def signpost_arrows():
    parts = [log((0.0, 0, -0.06), (0.012, 0.004, 0.535), 0.0205, 0.0165, 5, BROWN, 0.007)]
    for k, (z, long, wide, turn, tilt) in enumerate([(0.468, 0.235, 0.060, 14, -5), (0.386, 0.215, 0.055, 197, 4), (0.302, 0.190, 0.056, -32, 7)]):
        board = arrow(long, wide, k + 2)
        a = np.radians(turn)
        out = np.array([np.sin(a), -np.cos(a), 0]) * (0.023 if k != 1 else -0.023)
        nails = [Part(ball(0.0046), 0.005, iron, (x, -0.009 if k != 1 else 0.009, zz)) for x, zz in ((-0.004, 0.012), (0.005, -0.013))]
        parts += together([board, *nails], out + [0.008, 0, z], (Y, tilt), (Z, turn))
    parts += foot_stones([(0.040, -0.020, 0.036), (-0.036, -0.026, 0.032), (0.004, 0.042, 0.034), (0.078, -0.052, 0.018)], 40)
    parts += mushroom(-0.066, -0.052, 0.95, 8, 10)

    def leaning(p):
        q = p.copy()
        q[:, 0] -= 0.09 * p[:, 2] - 0.16 * p[:, 2] ** 2
        return q

    return dict(parts=parts, moss=0.02, soft=0.002, fine=0.0034, wet=0.03, shift=leaning)


FADED_BLUE = wood("#4a443d", "#9a8d7c", "#596469", 0.08)


def signpost_postbox():
    parts = [log((0.0, 0.0, -0.06), (0.004, 0.0, 0.300), 0.0215, 0.0185, 8, BROWN, 0.005)]
    low, wide, deep, high = 0.300, 0.072, 0.086, 0.098
    box_ = [Part(box((wide - 0.006, deep - 0.006, high / 2 + 0.012)), (wide, deep, high), CORE, (0, 0, low + high / 2))]
    box_.append(beam((0, -deep - 0.008, low - 0.004), (0, deep + 0.008, low - 0.004), wide * 2 + 0.020, 0.014, 11, BROWN))
    # Boards at the sides and the front, whose gable stands up under the roof.
    for side in (-1, 1):
        for k in range(3):
            z = low + 0.018 + k * 0.0335
            box_.append(beam((side * wide, -deep, z), (side * wide, deep, z + 0.001), 0.011, 0.0325, 14 + k + side, FADED_BLUE, round=0.002))
    for y in (-deep, deep):
        for k in range(4):
            x = (k - 1.5) * 0.0365
            box_.append(beam((x, y, low), (x, y, low + high + 0.044 - 0.62 * abs(x)), 0.0355, 0.011, 24 + k, FADED_BLUE, round=0.002))
    slot = low + 0.088
    box_.append(Part(box((0.043, 0.003, 0.0085)), (0.043, 0.003, 0.009), darkness, (0, -deep - 0.0055, slot)))
    box_.append(beam((-0.050, -deep - 0.008, slot + 0.013), (0.050, -deep - 0.008, slot + 0.014), 0.012, 0.009, 31, BROWN, round=0.002))
    box_.append(beam((-0.050, -deep - 0.008, slot - 0.013), (0.050, -deep - 0.008, slot - 0.012), 0.013, 0.009, 32, BROWN, round=0.002))
    letter = Part(box((0.034, 0.0042, 0.026), round=0.001), (0.034, 0.005, 0.026), paper)
    seal = Part(ball((0.0072, 0.004, 0.0072)), 0.008, wax, (0, -0.0035, -0.006))
    box_ += together([letter, seal], (0.004, -deep - 0.021, slot + 0.012), (Y, 9), (X, 54), (Z, 5))
    # The roof: two boards to a side, with a lip over the front.
    peak = low + high + 0.058
    for side in (-1, 1):
        for k in range(2):
            a, b = 0.004 + k * 0.044, 0.056 + k * 0.047
            m, drop_ = side * (a + b) / 2, peak - 0.62 * (a + b) / 2 - 0.004 * k
            box_.append(beam((m, -deep - 0.030, drop_), (m + side * 0.002, deep + 0.024, drop_ - 0.002), 0.060, 0.012, 41 + k + side * 3, SHINGLE, 0.002, side * 31.8, 0.003))
    box_.append(beam((0, -deep - 0.034, peak + 0.007), (0, deep + 0.026, peak + 0.005), 0.026, 0.012, 50, GREY, 0.002, 0, 0.004))
    # A little flag at the side says that there is post.
    box_.append(beam((wide + 0.011, 0.012, low + 0.030), (wide + 0.012, 0.004, low + 0.142), 0.010, 0.010, 52, BROWN, round=0.002))
    box_.append(Part(box((0.0048, 0.024, 0.015), round=0.001), (0.005, 0.024, 0.016), wax, (wide + 0.012, -0.020, low + 0.128), [(X, -5)]))
    parts += together(box_, (0.004, 0, 0), (Z, 6)) + [
        beam((0.0, -0.012, 0.205), (0.0, -0.070, low - 0.012), 0.017, 0.017, 60, BROWN),
        beam((0.0, 0.012, 0.205), (0.0, 0.070, low - 0.012), 0.017, 0.017, 61, BROWN),
    ]
    parts += foot_stones([(0.040, -0.022, 0.034), (-0.038, -0.018, 0.035), (0.0, 0.042, 0.032), (-0.072, -0.056, 0.017)], 47)

    def leaning(p):
        q = p.copy()
        q[:, 0] += 0.07 * p[:, 2]
        q[:, 1] -= 0.02 * p[:, 2]
        return q

    return dict(parts=parts, moss=0.05, soft=0.0015, fine=0.0034, wet=0.03, shift=leaning)


# The washing line

LINE_Y = 0.0


def line_height(x):
    return 0.318 + 0.050 * (np.asarray(x) / 0.33) ** 2 + 0.012 * np.asarray(x)


def hung(outline, reach, middle, stuff, by, seed, folds=0.006, tint=0.0, thick=0.0046):
    """Cloth from an outline in the x-z plane, with folds that grow towards its foot. It hangs from z = 0."""

    def field(p):
        down = np.clip(-p[:, 2] / 0.12, 0, 1.3)
        wave = folds * down * np.sin(p[:, 0] * 95 + seed + 2.0 * np.sin(p[:, 0] * 30 + seed)) + 0.010 * down**2 * np.cos(p[:, 0] * 14 + seed)
        return np.maximum(outline(p[:, 0], p[:, 2]) * 0.92, np.abs(p[:, 1] - wave) - thick) * 0.85

    return Part(field, (reach[0], 0.026, reach[1]), stuff, by, middle=(middle[0], 0, middle[1]), tint=tint)


def flat_rod(a, b, start, end):
    """The outline of a rounded stroke."""
    a, b = np.array(a), np.array(b)

    def outline(x, z):
        q = np.stack([x, z], -1) - a
        t = np.clip(q @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        return np.linalg.norm(q - t[:, None] * (b - a), axis=1) - (start + (end - start) * t)

    return outline


def sock(x, z):
    leg, toe = flat_rod((0, 0.006), (0.001, -0.052), 0.0165, 0.0145), flat_rod((0.002, -0.056), (0.026, -0.064), 0.0150, 0.0125)
    a, b = leg(x, z), toe(x, z)
    h = np.maximum(0.012 - np.abs(a - b), 0) / 0.012
    return np.maximum(np.minimum(a, b) - h * h * 0.003, z)


def shirt(x, z):
    side = np.abs(x)
    body = np.maximum(side - 0.046 - 0.07 * np.maximum(-z, 0), -0.122 + 0.004 * np.sin(x * 70) - z)
    # The sleeves hang down and out.
    q = np.stack([side - 0.040, z + 0.014], -1)
    way = np.array([0.66, -0.75])
    along, across = q @ way, q @ [0.75, 0.66]
    sleeve = np.maximum(np.abs(across) - 0.0185 - 0.05 * along, np.abs(along - 0.030) - 0.036)
    neck = 0.0195 - np.hypot(x, (z - 0.004) * 0.9)
    return np.maximum.reduce([np.minimum(body, sleeve), z + 0.10 * np.maximum(side - 0.03, 0), neck])


def peg(x):
    z = float(line_height(x))
    return [beam((x + k * 0.0035, LINE_Y - 0.001 + k * 0.0045, z + 0.015), (x + k * 0.0055, LINE_Y + k * 0.0065, z - 0.021), 0.0095, 0.0080, 5 + k, GREY, round=0.002) for k in (-1, 1)]


def washing():
    parts = []
    for side in (-1, 1):
        x = side * 0.340
        fork = np.array([x - side * 0.004, 0, 0.292 + side * 0.006])
        parts.append(log((x + side * 0.018, 0.004 * side, -0.05), fork, 0.0155, 0.0135, 4 + side, twig, 0.005))
        parts.append(log(fork - [0, 0, 0.010], fork + [-side * 0.030, -0.006, 0.112], 0.0112, 0.0080, 7 + side, twig, 0.003))
        parts.append(log(fork - [0, 0, 0.010], fork + [side * 0.040, 0.008, 0.095], 0.0110, 0.0080, 11 + side, twig, 0.003))
        parts.append(log(fork - [0, 0, 0.13], fork + [side * 0.038, -0.020, -0.082], 0.0075, 0.0055, 14 + side, twig, 0.001))
    # The string, tied round each fork with its end hanging.
    xs = np.linspace(-0.338, 0.338, 23)
    points = [(x, LINE_Y, float(line_height(x))) for x in xs]
    parts.append(Part(tube(points, [0.0058] * len(points)), (0.345, 0.008, 0.045), rope, middle=(0, LINE_Y, 0.345)))
    for side in (-1, 1):
        x, z = side * 0.338, float(line_height(side * 0.338))
        knot = lambda p: np.hypot(np.hypot(p[:, 0], p[:, 1]) - 0.0125, p[:, 2]) - 0.0062
        parts.append(Part(knot, (0.02, 0.02, 0.007), rope, (x, 0, z), [(Y, side * 18)]))
        parts.append(Part(rod((0, -0.014, 0), (side * 0.007, -0.017, -0.050), 0.0052, 0.0046), (0.014, 0.024, 0.06), rope, (x, 0, z), middle=(0, -0.012, -0.024)))
    wool = cloth("#6e4f45", "#a98371", stripes=0.0135)
    linen = cloth("#8d8472", "#d3cab5", [((0.022, -0.088), (0.0165, 0.0155), "#7f8c8a")])
    green = cloth("#454f38", "#7d8a62", [((-0.026, -0.096), (0.019, 0.016), "#a5906a")])
    at = lambda x: (x, LINE_Y, float(line_height(x)) + 0.004)
    parts += [
        hung(sock, (0.035, 0.045), (0.010, -0.038), wool, at(-0.258), 1, 0.0015, thick=0.0066).shifted(axis=Y, degrees=-4, about=at(-0.258)),
        hung(sock, (0.035, 0.045), (0.010, -0.038), wool, at(-0.190), 2, 0.0015, 0.4, thick=0.0066).shifted(axis=Y, degrees=5, about=at(-0.190)),
        hung(shirt, (0.096, 0.066), (0, -0.062), linen, at(-0.030), 3, 0.0046),
    ]
    towel = lambda x, z: np.maximum.reduce([np.abs(x + 0.03 * z) - 0.062, z + 0.012 * np.cos(x * 24) - 0.008, -0.148 + 0.006 * np.sin(x * 60) + 0.10 * x - z])
    parts.append(hung(towel, (0.072, 0.082), (0, -0.076), green, at(0.180), 5, 0.0060))
    for x in (-0.258, -0.190, -0.072, 0.012, 0.126, 0.236):
        parts += peg(x)
    # The rest of the wash waits in a small pail.
    parts += bucket((0.085, -0.095, -0.004), [(Z, 40), (X, 3)], 1)
    parts.append(Part(lambda p: ball((0.036, 0.034, 0.020))(p) + fractal(p * 34, 61, 3) * 0.009, (0.04, 0.038, 0.028), cloth("#8d8472", "#cfc6b2"), (0.086, -0.095, 0.066)))
    parts += foot_stones([(-0.330, -0.030, 0.028), (-0.385, 0.012, 0.024), (0.330, -0.028, 0.026), (0.384, 0.020, 0.024)], 71)
    return dict(parts=parts, moss=0.03, soft=0.0015, fine=0.0034, wet=0.02)


# Windmills

CANVAS = "#8a806c", "#cdc3aa"


def sail(long, wide, seed, patches, torn):
    """One arm along x from the hub, with a frame and cloth above it. `torn` is how much of the cloth has gone from its end."""
    near = 0.062
    parts = [beam((0.0, 0, 0), (long, 0, 0.001), 0.0145, 0.0145, seed, BROWN, 0.001, round=0.003, taper=0.8)]
    parts.append(beam((near, 0, wide), (long - 0.004, 0, wide + 0.002), 0.0095, 0.0095, seed + 1, BROWN, 0.001, round=0.002))
    for k, x in enumerate(np.linspace(near, long - 0.006, 5)):
        parts.append(beam((x, 0, -0.012), (x + 0.001 * (k % 3 - 1), 0, wide + 0.007), 0.0095, 0.0095, seed + 2 + k, BROWN, round=0.002))
    end = long - 0.010 - torn

    def canvas(p):
        x, z = p[:, 0], p[:, 2]
        u = np.clip((x - near) / (end - near), 0, 1)
        belly = -0.0075 - 0.005 * np.sin(np.pi * np.clip(z / wide, 0, 1)) * (0.5 + 0.5 * np.cos((x - near) / (long - near) * 8 * np.pi + np.pi))
        ragged = x - end + (fractal(np.c_[x * 5, z * 55, z * 0 + seed], 63, 2) * 0.05 if torn else 0.002 * np.sin(z * 90))
        rim = np.maximum(z - wide + 0.001 - 0.005 * np.sin(u * 9 + seed), 0.004 - z)
        hole = 0.011 - np.hypot((x - near - 0.62 * (end - near)) / 1.2, z - wide * 0.45) + fractal(p * [50, 2, 50], seed, 2) * 0.010 if torn else np.full(len(p), -1.0)
        return np.maximum.reduce([ragged * 0.7, near - 0.002 - x, rim, np.abs(p[:, 1] - belly) - 0.0040, hole * 0.7]) * 0.9

    parts.append(Part(canvas, (long / 2, 0.012, wide / 2 + 0.006), cloth(*CANVAS, patches), middle=(long / 2, -0.010, wide / 2), tint=np.sin(seed)))
    return parts


LEAN = 4.0  # How far the shaft of a mill points up, in degrees.


def sails(hub, long, wide, turn, seed):
    """The four sails with their shaft, and where they turn. The game turns them, so they are carved by themselves."""
    looks = [
        ([((0.115, 0.032), (0.020, 0.017), "#8b6a58")], 0.0), ([((0.180, 0.026), (0.018, 0.018), "#6f7d78")], 0.055),
        ([((0.150, 0.040), (0.017, 0.015), "#a08f64"), ((0.095, 0.022), (0.013, 0.012), "#7d8a80")], 0.0), ([((0.105, 0.036), (0.017, 0.016), "#76805c")], 0.095),
    ]
    parts = []
    for k, (patches, torn) in enumerate(looks):
        parts += together(sail(long + 0.004 * (k % 2), wide, seed + k * 10, patches, torn), (0, 0, 0), (Y, -(turn + 90 * k + (1.5 if k == 1 else 0))))
    parts.append(Part(rod((0, -0.020, 0), (0, 0.105, 0), 0.0155), (0.017, 0.08, 0.017), BROWN, middle=(0, 0.0425, 0), tint=-0.3))
    parts.append(Part(ball((0.013, 0.010, 0.013)), 0.014, iron, (0, -0.034, 0)))
    return dict(parts=together(parts, hub, (X, -LEAN)), hub=np.array(hub))


def bearing(hub, back, front):
    """The block the shaft goes into, from `back` to `front` behind the hub."""
    ring = lambda p: np.maximum(np.maximum(np.abs(p[:, 0]), np.abs(p[:, 2])) * 0.8 + np.hypot(p[:, 0], p[:, 2]) * 0.2 - 0.0265, np.abs(p[:, 1] - (back + front) / 2) - (back - front) / 2)
    return Part(ring, (0.030, (back - front) / 2, 0.030), turned_stuff(BROWN, lambda q: q[:, [2, 1, 0]]), hub, [(X, -LEAN)], (0, (back + front) / 2, 0), 0.2)


def unbent(point, shift):
    """Where a point of the straight model is once the model is bent."""
    at = np.array(point, float)
    for _ in range(12):
        at = at - (shift(at[None])[0] - point)
    return at


def clearance(mill, sails_, hub, out):
    """The least room between the mill and its sails, however they are turned, and between them and the ground."""

    def seen(obj):
        p = surface(obj)[0] - hub
        along = p @ out
        return np.linalg.norm(p - along[:, None] * out, axis=1), along

    (far, along), (reach, front) = seen(sails_), seen(mill)
    step, room = 0.004, 9.0
    ring, ring_mill = (far / step).astype(int), (reach / step).astype(int)
    # The shaft itself belongs inside its block, so only what is outside of that counts.
    for k in range(int(0.036 / step), ring.max() + 1):
        near, other = np.abs(ring - k) <= 1, ring_mill == k
        if near.any() and other.any():
            room = min(room, along[near].min() - front[other].max())
    return room, hub[2] - far.max() * np.sqrt(1 - out[2] ** 2)


def windmill_wooden():
    """A house of boards on one great post, which could once be turned to the wind."""
    parts = []
    # Crossed beams on four stones, and the braces that hold the post.
    for k, turn in enumerate((38, 128)):
        a = np.radians(turn)
        way = np.array([np.cos(a), np.sin(a), 0])
        parts.append(beam(-way * 0.175 + [0, 0, 0.046 + k * 0.016], way * 0.175 + [0, 0, 0.047 + k * 0.016], 0.032, 0.032, 10 + k, BROWN))
        for side in (-1, 1):
            parts.append(beam(way * side * 0.152 + [0, 0, 0.066 + k * 0.016], way * side * 0.012 + [0, 0, 0.206], 0.021, 0.021, 14 + k + side, BROWN))
            half = np.array([0.046, 0.040, 0.042])
            parts.append(Part(pebble(half, 20 + k * 2 + side, 12, 16, 0.7), half * 1.05, GRIT, way * side * 0.160 + [0, 0, 0.000 + k * 0.010], [(Z, turn)], tint=side * 0.5 + k * 0.3))
    parts.append(log((0, 0, 0.03), (0.001, 0, 0.262), 0.029, 0.025, 25, BROWN, 0.002))
    low, wide, deep, wall = 0.232, 0.083, 0.092, 0.200
    top, peak = low + wall, low + wall + 0.088
    parts.append(Part(lambda p: np.maximum.reduce([np.abs(p[:, 0]) - wide + 0.004, np.abs(p[:, 1]) - deep + 0.004, low - p[:, 2], p[:, 2] - peak + 0.012 + 1.05 * np.abs(p[:, 0])]), (wide, deep, 0.15), CORE, middle=(0, 0, low + 0.145)))
    for y in (-deep, deep):
        for k in range(5):
            x = (k - 2) * 0.0335
            parts.append(beam((x, y, low - 0.008 + 0.005 * np.sin(k * 4 + y * 30)), (x, y, peak - 0.010 - 1.05 * abs(x)), 0.0325, 0.012, 30 + k + (5 if y > 0 else 0), BOARDS, round=0.002))
    for x in (-wide, wide):
        for k in range(6):
            z = low + 0.012 + k * 0.0345
            parts.append(beam((x, -deep, z), (x, deep, z + 0.001), 0.014, 0.0340, 42 + k + (6 if x > 0 else 0), BOARDS, 0.001, 9 * np.sign(x), 0.002))
    parts.append(beam((-wide - 0.012, 0, low - 0.006), (wide + 0.012, 0, low - 0.005), 0.030, 0.026, 55, BROWN))
    for side in (-1, 1):
        for k in range(3):
            m = 0.020 + k * 0.034
            parts.append(beam((side * m, -deep - 0.014, peak + 0.010 - 1.05 * m - 0.003 * k), (side * m, deep + 0.024, peak + 0.007 - 1.05 * m - 0.003 * k), 0.054, 0.012, 60 + k + side * 4, SHINGLE, 0.003, side * 44, 0.003))
    parts.append(beam((0, -deep - 0.018, peak + 0.022), (0, deep + 0.028, peak + 0.018), 0.028, 0.014, 70, GREY, 0.004))
    # A window at each side, and the ladder to the door behind.
    for side in (-1, 1):
        parts += together(window(0, 0, 0, 0.040, 0.044, 240 + side * 10), (side * (wide + 0.008), 0.006, low + 0.112), (Z, side * 90))
    for x in (-0.030, 0.030):
        parts.append(beam((x, 0.222, -0.03), (x * 0.92, deep + 0.012, low + 0.012), 0.013, 0.015, 80 + int(x > 0), BROWN))
    for k in range(5):
        t = (k + 0.9) / 5.6
        y, z = 0.222 + (deep + 0.012 - 0.222) * t, -0.03 + (low + 0.042) * t
        parts.append(beam((-0.038, y, z), (0.038, y, z + 0.002 * (k % 2)), 0.015, 0.011, 84 + k, GREY, round=0.002))
    parts.append(beam((-0.034, deep + 0.007, low + 0.010), (-0.034, deep + 0.007, low + 0.128), 0.010, 0.012, 90, BROWN))
    parts.append(beam((0.034, deep + 0.007, low + 0.010), (0.034, deep + 0.007, low + 0.128), 0.010, 0.012, 91, BROWN))
    parts.append(beam((-0.042, deep + 0.008, low + 0.132), (0.042, deep + 0.008, low + 0.135), 0.014, 0.013, 92, BROWN))
    hub = np.array([0, -deep - 0.052, low + 0.192])
    parts.append(bearing(hub, 0.056, 0.016))

    def leaning(p):
        q = p.copy()
        up = np.maximum(p[:, 2] - 0.06, 0)
        q[:, 0] += 0.055 * up
        q[:, 2] += 0.03 * p[:, 0] * smoothstep(0.15, 0.4, p[:, 2])
        return q

    turns = sails(unbent(hub, leaning), 0.262, 0.064, 33, 100)
    return dict(parts=parts, turns=turns, moss=0.0, soft=0.0015, fine=0.0037, wet=0.03, shift=leaning)


BOARDS = wood("#4b4138", "#9d8f7a", "#a89f8c", 0.22)


def windmill_stone():
    """A round tower with a shingled hat."""
    parts, high = [], 0.440
    size = lambda z: 0.132 - 0.048 * np.clip(z / 0.44, 0, 1) ** 0.9 + 0.010 * np.exp(-np.maximum(z, 0) / 0.035)

    def tower(p):
        r = np.hypot(p[:, 0], p[:, 1])
        return np.maximum((r - size(p[:, 2]) - fractal(p * 9, 71, 2) * 0.004) * 0.95, np.abs(p[:, 2] - high / 2 + 0.03) - high / 2 - 0.03)

    parts.append(Part(tower, (0.155, 0.155, 0.26), whitewash(0.13), middle=(0, 0, 0.20)))
    random = np.random.default_rng(5)
    for k in range(13):
        a = 2 * np.pi * (k + random.uniform(-0.2, 0.2)) / 13
        if abs((a - 1.5 * np.pi)) > 0.28:
            half = np.array([0.030, 0.026, 0.030]) * random.uniform(0.8, 1.2, 3)
            parts.append(Part(pebble(half, 130 + k, 12, 16, 0.7), half * 1.05, GRIT, (0.140 * np.cos(a), 0.140 * np.sin(a), 0.004), [(Z, np.degrees(a))], tint=random.uniform(-0.9, 0.9)))
    hat = lambda p: np.maximum(np.hypot(p[:, 0], p[:, 1]) - 0.113 * np.clip(1 - p[:, 2] / 0.152, 0, 1) ** 0.88 - 0.004 + 0.003 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 5), np.maximum(0.10 * (np.hypot(p[:, 0], p[:, 1]) - 0.09) - p[:, 2], p[:, 2] - 0.150)) * 0.72
    parts.append(Part(hat, (0.122, 0.122, 0.085), shingles, (0, 0, high - 0.012), [(X, 3)], (0, 0, 0.072)))
    parts.append(Part(turned([(0.010, 0.0), (0.007, 0.018), (0.013, 0.027), (0.011, 0.038), (0.003, 0.046)], 0.001), (0.016, 0.016, 0.03), BROWN, (0, -0.007, high + 0.128), (), (0, 0, 0.022)))
    # A low door with a rounded head, and windows one above another.
    front = -float(size(np.array(0.05))) - 0.003
    for k in range(4):
        x = (k - 1.5) * 0.0165
        tall = 0.092 + np.sqrt(0.034**2 - x**2) * 0.7
        parts.append(beam((x, front, 0.0), (x, front + 0.009, tall), 0.016, 0.016, 150 + k, wood("#3f4a44", "#8b8f80", "#5d6a5c", 0.05), round=0.002))
    for k in range(9):
        a = np.radians(-4 + 188 * k / 8)
        x, z = 0.043 * np.cos(a), 0.088 + 0.036 * np.sin(a)
        parts.append(ashlar((0.021, 0.030, 0.0185), 160 + k, (x, front + 0.007, z), [(Y, -np.degrees(a))], 0.08, 0.84, GRIT))
    for side in (-1, 1):
        for k in range(3):
            parts.append(ashlar((0.021, 0.032, 0.030), 170 + k + side * 4, (side * 0.044, front + 0.004, 0.012 + k * 0.029), (), 0.08, 0.84, GRIT))
    parts.append(Part(ball(0.0055), 0.006, iron, (0.018, front - 0.010, 0.056)))
    parts.append(Part(slab((0.060, 0.034, 0.022), 35, 7, 13), (0.07, 0.04, 0.026), GRIT, (0, front - 0.028, -0.002)))
    parts += together(window(0, 0, 0, 0.036, 0.040, 250), (0, -float(size(np.array(0.215))) - 0.003, 0.215), (Z, 0))
    side = together(window(0, 0, 0, 0.034, 0.038, 260), (0, -float(size(np.array(0.275))) - 0.003, 0.275))
    parts += together(side, (0, 0, 0), (Z, 78))
    hub = np.array([0, -float(size(np.array(0.40))) - 0.066, 0.418])
    parts.append(bearing(hub, 0.080, 0.018))

    def leaning(p):
        q = p.copy()
        q[:, 0] -= 0.035 * p[:, 2] + 0.05 * p[:, 2] ** 2
        return q

    turns = sails(unbent(hub, leaning), 0.272, 0.068, 12, 200)
    return dict(parts=parts, turns=turns, moss=0.03, soft=0.0015, fine=0.0037, wet=0.03, shift=leaning)


SHAPES = {
    "door": dict(round=door_round, tall=door_tall),
    "signpost": dict(arrows=signpost_arrows, postbox=signpost_postbox),
    "washing": dict(line=washing),
    "windmill": dict(wooden=windmill_wooden, stone=windmill_stone),
}


# What the released round door takes up; see cottage.py.
REACH = ([0.218, 0.2111, 0.2051, 0.2063, 0.2254, 0.2416, 0.2343, 0.2086, 0.1865, 0.1844, 0.1931, 0.2083, 0.2173, 0.2173, 0.223, 0.222, 0.2261, 0.2374, 0.2357, 0.2262], 0.297)


def detailed(look, shape, draft):
    model = SHAPES[look][shape]()
    if shape == "round":
        return fitted(assemble(draft=draft, **model), *REACH)
    turns = model.pop("turns", None)
    if not turns:
        return assemble(draft=draft, **model)
    still = assemble(draft=draft, **model)
    moving = assemble(draft=draft, **{**model, "parts": turns["parts"], "shift": None})
    hub, out = turns["hub"], turning(X, -LEAN) @ [0, -1, 0]
    room, ground = clearance(still, moving, hub, out)
    print(f"sails: {room:.4f} from the mill, {ground:.4f} from the ground")
    assert room > 0.004 and ground > 0.03, f"the sails of {shape} would touch: {room:.4f} from the mill, {ground:.4f} from the ground"
    return with_turning(still, moving, hub, out)


AWAY = {"door": 1.45, "signpost": 1.9, "washing": 2.0, "windmill": 2.5}
if __name__ == "__main__":
    if "round" in sys.argv:
        # Newer than the rest here: it shares out its triangles, and some of it shines a little.
        kit.simplified = simplified
        next(family for family in FAMILIES if family["look"] == "door").update(triangles=3490, shine=512, quality=76)
    run(FAMILIES, detailed, away=next(far for look, far in AWAY.items() if look in sys.argv))
