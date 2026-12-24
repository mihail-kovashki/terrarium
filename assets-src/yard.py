"""
What stands outside a tiny house: beehives, a wheelbarrow and little tents.

  python3 assets-src/build.py ornament-beehive

Put together from parts in the way of garden.py, and made to stand beside a mouse 0.3 high.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from garden import BROWN, FIELD, GREY, X, Y, Z, Part, assemble, bark, beam, darkness, dead_leaf, hoop, log, mix, pebble, rope, soil, together, turned_stuff  # noqa: E402
from hearth import cared, curve, cushion  # noqa: E402
from kit import fractal, linear, noise, run, smoothstep  # noqa: E402
from solids import ball, box, cut, join, tube, turning  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "beehive", "label": "Beehive", "shapes": ["straw", "log"], "triangles": 3400, "cage": 0.01},
    {"kind": "ornament", "look": "barrow", "label": "Wheelbarrow", "shapes": ["flowers", "tipped"], "triangles": 3490, "cage": 0.005, "shine": 512, "quality": 72},
    {"kind": "ornament", "look": "tent", "label": "Little tent", "shapes": ["cloth", "leaf"], "triangles": 3400, "cage": 0.01},
]
STANDING = lambda q: q[:, [2, 1, 0]]


def plain(dark, light, scale=40, rough=0.0008, mossy=0.0):
    """Something of one colour, a little uneven."""

    def stuff(c):
        cloud, grain = fractal(c["q"] * scale + c["part"][:, None] * 1.3, 201, 3), fractal(c["q"] * scale * 3.4, 202, 2)
        return cloud * rough, mix(linear(dark), linear(light), 0.5 + cloud * 0.5 + grain * 0.2 + c["tint"] * 0.25 + c["edge"] * 0.3 - c["hollow"] * 0.4)

    stuff.mossy = mossy
    return stuff


# Beehives

WIDE, TALL, COIL = 0.108, 0.196, 0.0205


def dome(angle):
    """How far the wall of the straw hive is from the middle of its floor, by the angle upward."""
    return ((np.cos(angle) / WIDE) ** 2.5 + (np.maximum(np.sin(angle), 1e-9) / TALL) ** 2.5) ** (-1 / 2.5)


ANGLES = np.linspace(0, np.pi / 2, 200)
LINE = dome(ANGLES)[:, None] * np.stack([np.cos(ANGLES), np.sin(ANGLES)], -1)
ALONG = np.r_[0, np.cumsum(np.linalg.norm(np.diff(LINE, axis=0), axis=1))]


def coils(p):
    """Which turn of the straw rope each point is at, how far it is through it, and the angle around."""
    around = np.arctan2(p[:, 1], p[:, 0])
    s = np.interp(np.arctan2(np.maximum(p[:, 2], 0), np.hypot(p[:, 0], p[:, 1])), ANGLES, ALONG)
    turn = s / COIL + 0.10 * np.sin(around * 2 + 1)
    return np.floor(turn), turn - np.floor(turn), around


def skep(p):
    r = np.linalg.norm(p, axis=1)
    up = np.arctan2(np.maximum(p[:, 2], 0), np.hypot(p[:, 0], p[:, 1]))
    _, through, _ = coils(p)
    round_ = np.sqrt(np.maximum(1 - (2 * through - 1) ** 2, 0))
    return np.maximum((r - dome(up) - 0.0065 * round_ + 0.004) * 0.8, -p[:, 2])


def coiled(c):
    q = c["q"]
    row, through, around = coils(q)
    r = np.hypot(q[:, 0], q[:, 1])
    # Straw runs along the rope, and a strip of bramble binds it at every few straws.
    stalks = fractal(np.stack([np.cos(around) * 5 + row, np.sin(around) * 5, through * 7 + row * 3.3], -1), 211, 3)
    fine = fractal(np.stack([np.cos(around) * 9 + row, np.sin(around) * 9, through * 16 + row * 5.1], -1), 212, 2)
    count = np.maximum(np.round(r * 2 * np.pi / 0.021), 5)
    step = (around / (2 * np.pi) * count + row * 0.5 + (through - 0.5) * 0.35) % 1.0
    strip = smoothstep(0.17, 0.11, np.abs(step - 0.5))
    seam = smoothstep(0.30, 0.5, np.abs(through - 0.5))
    tone = 0.56 + stalks * 0.42 + fine * 0.3 - seam * 0.55 + fractal(c["p"] * 12, 213, 3) * 0.3
    colour = mix(linear("#6b5231"), linear("#cbab70"), tone)
    colour = mix(colour, linear("#8a6a43") * (1 + fine * 0.4)[:, None], strip * 0.75)
    colour = mix(colour, linear("#857d68"), smoothstep(0.05, 0.5, fractal(c["p"] * 9, 214, 3)) * 0.4)
    return stalks * 0.0016 + fine * 0.0007 - strip * 0.0014 - seam * 0.0012, colour


coiled.mossy = 0.5


def striped(c):
    x = c["q"][:, 0]
    dark = smoothstep(-0.2, 0.2, np.sin(x * 620 + 0.6))
    return np.zeros(len(x)), mix(linear("#d29a3f"), linear("#33261d"), np.maximum(dark, smoothstep(0.006, 0.008, x)))


striped.mossy = 0.0
WING = plain("#b9b3a4", "#e2dccc")


def bee(at, heading, climb=0.0):
    turns = [(Y, climb), (Z, heading)]
    wings = join(*[lambda p, k=k: ball((0.0062, 0.0045, 0.0022))((p - [-0.002, k * 0.0052, 0.0082]) @ turning(X, k * -24)) for k in (-1, 1)])
    return [Part(ball((0.0112, 0.0076, 0.0074)), 0.012, striped, at, turns), Part(wings, 0.014, WING, at, turns)]


def beehive_straw():
    top = 0.098
    seat = lambda p: np.maximum(np.hypot(p[:, 0], p[:, 1]) - 0.136 * (1 + 0.018 * np.sin(3 * np.arctan2(p[:, 1], p[:, 0]))), np.abs(p[:, 2]) - 0.010) - 0.002
    parts = [Part(seat, (0.142, 0.142, 0.014), GREY, (0, 0, top - 0.012), [(X, 1.5), (Y, -2)], tint=0.2)]
    for k, a in enumerate(np.radians((-128, -40, 92))):
        parts.append(log((0.142 * np.cos(a), 0.142 * np.sin(a), -0.04), (0.082 * np.cos(a), 0.082 * np.sin(a), top - 0.014), 0.0125, 0.0155, 20 + k, BROWN, 0.002))
    lean = [(X, -2), (Y, 3)]
    at = np.array([0, 0.006, top])
    door = ball((0.027, 0.060, 0.034), (0, -0.108, 0.010))
    parts.append(Part(cut(skep, door, soft=0.004), (0.125, 0.125, 0.105), coiled, at, lean, (0, 0, 0.10)))
    parts.append(Part(ball((0.032, 0.040, 0.038), (0, -0.066, 0.012)), 0.055, darkness, at, lean, (0, -0.066, 0.012)))
    # The straw ends in a loop at the top.
    loop = lambda p: np.hypot(np.hypot(p[:, 0], p[:, 2] - TALL - 0.009) - 0.0125, p[:, 1]) - 0.0056
    parts.append(Part(loop, (0.020, 0.007, 0.020), rope, at, lean, (0, 0, TALL + 0.009)))
    parts += bee(at + [0.052, -0.100, 0.066], 40, -60) + bee(at + [-0.046, -0.128, 0.006], 70) + bee(at + [-0.070, -0.066, 0.118], 200, -40)
    return dict(parts=parts, moss=-0.05, soft=0.001, fine=0.0032, wet=0.01, stain=0.4)


CELL = 0.0118


def comb(c):
    """Six-sided cells of wax, some full of honey and some open."""
    u, v = c["q"][:, 0] / CELL, c["q"][:, 2] / CELL
    best, where = np.full(len(u), 9.0), np.zeros((len(u), 3))
    row = np.round(v / 0.866)
    for k in (-1, 0, 1):
        r = row + k
        shift = (r % 2) * 0.5
        x = np.round(u - shift) + shift
        a, b = np.abs(u - x), np.abs(v - r * 0.866)
        d = np.maximum(a, a * 0.5 + b * 0.866)
        closer = d < best
        best[closer] = d[closer]
        where[closer] = np.stack([x, r, r * 0], -1)[closer]
    wall = smoothstep(0.33, 0.43, best)
    full = noise(where * 0.61 + 0.37, 221) + noise(where * 0.23 + 3.1, 222) * 0.7
    honey = mix(linear("#a7661f"), linear("#dc9c3d"), 0.5 + full * 0.8)
    inside = mix(linear("#4d2f17"), honey, smoothstep(-0.18, -0.02, full))
    colour = mix(inside, linear("#d9b672"), wall)
    return (wall - 1) * 0.0034, colour


def honey(c):
    return np.zeros(len(c["p"])), mix(linear("#b06c20"), linear("#e2a647"), 0.5 + fractal(c["p"] * 50, 223, 2) + c["edge"] * 0.3)


comb.mossy = honey.mossy = 0.0


def rings(c):
    """The sawn or broken end of a trunk."""
    r = np.hypot(c["q"][:, 0], c["q"][:, 1]) + fractal(c["q"] * 18, 224, 2) * 0.006
    line = np.sin(r * 640) * 0.5 + 0.5
    return line * -0.0004, mix(linear("#6a5138"), linear("#b1946d"), 0.65 - line * 0.35 + fractal(c["q"] * 50, 225, 3) * 0.5 - c["hollow"] * 0.3)


rings.mossy = 0.5


def trunk_stuff(c):
    """Bark outside, bare wood where it is cut."""
    r, z = np.hypot(c["q"][:, 0], c["q"][:, 1]), c["n"][:, 2]
    relief, colour = bark(c)
    inner, wood_ = turned_stuff(BROWN, STANDING)(c)
    bare = np.maximum(smoothstep(0.077, 0.072, r), smoothstep(0.6, 0.85, np.abs(z)))
    return relief * (1 - bare) + inner * bare, mix(colour, wood_ * 1.25, bare)


trunk_stuff.mossy = 1.0


def beehive_log():
    lean = [(Y, -3), (X, 1)]
    at = np.array([0, 0.010, 0.022])
    high = 0.218
    window = np.radians(-60)
    face = np.array([np.cos(window), np.sin(window), 0])

    def trunk(p):
        a, z = np.arctan2(p[:, 1], p[:, 0]), p[:, 2]
        size = 0.086 * (1 + 0.035 * np.cos(2 * a + 0.7) + 0.025 * np.cos(5 * a + z * 6)) + 0.016 * smoothstep(0.05, -0.02, z)
        return np.maximum(np.hypot(p[:, 0], p[:, 1]) - size, np.abs(z - high / 2) - high / 2) * 0.9

    side = np.array([-face[1], face[0], 0])
    across = lambda p: p @ side
    ragged = lambda p: fractal(p * 30, 231, 2) * 0.006
    gap = lambda p: np.maximum.reduce([np.hypot(across(p) / 0.040, (p[:, 2] - 0.128) / 0.066) * 0.040 - 0.040 + ragged(p), 0.052 - p @ face])
    hole = ball((0.0165, 0.05, 0.0165), (-0.030, -0.088, 0.060))
    parts = [
        Part(cut(trunk, gap, hole, soft=0.003), (0.108, 0.108, high / 2 + 0.01), trunk_stuff, at, lean, (0, 0, high / 2)),
        Part(ball(0.020, (-0.027, -0.064, 0.060)), 0.022, darkness, at, lean, (-0.027, -0.064, 0.060)),
    ]
    # The comb hangs just inside the gap, in three sheets that bulge a little.
    turn = np.degrees(window) + 90
    slab = lambda half, by: box(half, by, 0.005)
    sheets = join(slab((0.044, 0.008, 0.062), (0, 0, 0)), slab((0.022, 0.008, 0.050), (-0.010, -0.0075, 0.010)))
    parts.append(Part(sheets, (0.046, 0.018, 0.064), comb, at + face * 0.053 + [0, 0, 0.128], [(Z, turn), *lean]))
    # A little honey has run down the bark.
    drip = join(tube([(0.006, 0.004, 0.006), (0.007, -0.007, -0.002), (0.008, -0.011, -0.020), (0.007, -0.012, -0.036)], [0.0085, 0.0075, 0.0055, 0.0068]), tube([(-0.010, 0.004, 0.006), (-0.011, -0.006, 0.0), (-0.012, -0.009, -0.014)], [0.0075, 0.0062, 0.0058]), soft=0.010)
    parts.append(Part(drip, (0.026, 0.028, 0.050), honey, at + face * 0.074 + [0, 0, 0.068], [(Z, turn), *lean], (0, -0.006, -0.016)))
    # A roof of odd planks, and a flat stone below.
    ridge = np.array([-0.012, 0.010, 0.300])
    for k in range(4):
        y = -0.092 + k * 0.062
        for s in (-1, 1):
            wobble = np.sin(k * 2.3 + s) * 0.008
            parts.append(beam(ridge + [s * -0.004, y, 0.004 * (s > 0)], ridge + [s * (0.134 + wobble), y + wobble * 0.4, -0.074 + wobble * 0.3], 0.060, 0.013, 240 + k * 2 + (s > 0), GREY, 0.002, wobble * 200, 0.004))
    parts.append(log(ridge + [0, -0.130, 0.004], ridge + [0.004, 0.128, 0.008], 0.0095, 0.0085, 250, BROWN, 0.002))
    parts.append(Part(pebble((0.150, 0.138, 0.036), 251, 12, 18, 0.72), (0.15, 0.138, 0.036), FIELD, (0, 0.004, -0.004)))
    parts += bee(at + [-0.066, -0.076, 0.094], 120, -70) + bee(np.array([0.094, -0.078, 0.036]), 150)
    return dict(parts=parts, moss=0.02, soft=0.001, fine=0.0032, wet=0.01, stain=0.45)


# The wheelbarrow

TIMBER = BROWN


def tray_inside(p):
    z = p[:, 2] - 0.094
    return np.maximum.reduce([np.abs(p[:, 1]) - 0.058 - z * 0.40, p[:, 0] - 0.090 - z * 0.62, -0.110 - z * 0.28 - p[:, 0]]) * 0.85


def barrow_parts():
    parts = []
    floor, rim = 0.090, 0.166
    # The sides are of two planks each, and the ends of one broad one.
    for s in (-1, 1):
        for k, (low, high) in enumerate(((floor, 0.127), (0.130, rim))):
            mid = (low + high) / 2
            y = 0.065 + (mid - 0.094) * 0.40
            back, front = -0.120 - (mid - 0.094) * 0.28, 0.100 + (mid - 0.094) * 0.62
            tilt = np.array([0, s * 0.004, 0.0035 * np.sin(k * 3 + s)])
            parts.append(beam(np.array([back, s * y, mid]) - tilt, np.array([front, s * y, mid]) + tilt, 0.013, high - low, 300 + k + (s > 0) * 2, TIMBER, 0.0, -s * 21, 0.004))
    for x, slope, seed in ((-0.118, 0.28, 305), (0.098, -0.62, 306)):
        z = (floor + rim) / 2
        x = x - slope * (z - 0.094)
        board = beam((x, -0.072, z), (x, 0.072, z), 0.013, rim - floor, seed, TIMBER, 0.0, 0.0, 0.004)
        parts.append(board.shifted(axis=Y, degrees=-np.degrees(np.arctan(slope)), about=(x, 0, z)))
    parts.append(Part(box((0.108, 0.062, 0.007), round=0.003), (0.108, 0.062, 0.007), TIMBER, (-0.010, 0, floor)))
    # Two poles run from the wheel under the tray and end as handles.
    for s in (-1, 1):
        parts.append(log((0.178, s * 0.026, 0.056), (-0.088, s * 0.056, 0.084), 0.0095, 0.0105, 310 + s, GREY, 0.0015))
        parts.append(log((-0.080, s * 0.055, 0.083), (-0.216, s * 0.072, 0.122), 0.0105, 0.0085, 314 + s, GREY, 0.0015))
        parts.append(log((-0.070, s * 0.054, 0.092), (-0.092, s * 0.066, -0.012), 0.0100, 0.0085, 318 + s, GREY, 0.001))
    parts.append(log((-0.082, -0.064, 0.040), (-0.082, 0.064, 0.044), 0.0065, 0.0065, 322, GREY))

    def wheel(p):
        r = np.hypot(p[:, 0], p[:, 2])
        tyre = np.maximum(np.abs(r - 0.048) - 0.0085, np.abs(p[:, 1]) - 0.0100)
        hub = np.maximum(r - 0.0150, np.abs(p[:, 1]) - 0.0150)
        spokes = np.full(len(p), 9.0)
        for a in np.radians((18, 78, 138)):
            across = -p[:, 0] * np.sin(a) + p[:, 2] * np.cos(a)
            spokes = np.minimum(spokes, np.maximum.reduce([np.abs(across) - 0.0052, np.abs(p[:, 1]) - 0.0060, r - 0.048]))
        return np.minimum.reduce([tyre, hub, spokes]) - 0.0012

    parts.append(Part(wheel, (0.060, 0.018, 0.060), hoop(GREY), (0.176, 0, 0.056), [(X, 5), (Z, 3)], tint=0.4))
    parts.append(log((0.176, -0.034, 0.056), (0.176, 0.034, 0.057), 0.0068, 0.0068, 323, BROWN))
    return parts


def petals(dark, light, throat=None):
    """Thin petals of felted clay: deeper toward the middle, with fine lines that run outward."""

    def stuff(c):
        q = c["q"]
        a, r = np.arctan2(q[:, 1], q[:, 0]), np.linalg.norm(q, axis=1)
        lines = fractal(np.stack([np.cos(a) * 13, np.sin(a) * 13, r * 30], -1), 261, 2)
        colour = mix(linear(dark), linear(light), 0.10 + smoothstep(0.003, 0.017, r) * 0.85 + lines * 0.30 + c["tint"] * 0.12 + c["edge"] * 0.22 - c["hollow"] * 0.45)
        if throat:
            colour = mix(colour, linear(throat), smoothstep(0.0095, 0.0050, r) * 0.7)
        c["rough"] = 0.70 + lines * 0.08
        return lines * 0.0003, colour

    stuff.mossy = 0.0
    return stuff


def pollen(c):
    q = c["q"]
    grains = fractal(q * 420, 262, 1)
    c["rough"] = np.full(len(q), 0.80)
    return grains * 0.0005, mix(linear("#8d5f2a"), linear("#d9ab58"), 0.60 + grains * 0.6 - c["hollow"] * 0.5)


def stalk(c):
    """Stalks and leaves, with a pale rib along each leaf."""
    cloud, up = fractal(c["q"] * 40 + c["part"][:, None] * 1.3, 201, 3), np.clip(c["n"][:, 2], 0, 1)
    c["rough"] = 0.58 + cloud * 0.08
    return cloud * 0.0004, mix(linear("#3c4a28"), linear("#7f8d56"), 0.42 + cloud * 0.4 + up * 0.18 + c["tint"] * 0.2 + c["edge"] * 0.35 - c["hollow"] * 0.4)


pollen.mossy = stalk.mossy = 0.0
ROSE, CREAM, LILAC = petals("#8c4a4c", "#cf8c88"), petals("#b09c6c", "#e6dcc0", "#c3a75f"), petals("#736391", "#ad9ebd")


def petal(long, wide, thick, turn, rise, out, up=0.0):
    """One rounded petal, a little hollow like a spoon, that starts `out` from the middle."""
    m = turning(Z, turn) @ turning(Y, -rise)
    at = turning(Z, turn) @ np.array([out, 0, up])

    def field(p):
        q = (p - at) @ m
        t = q[:, 0] / long
        # Narrow where it is held and widest beyond the middle.
        half = wide * (0.86 + 0.26 * np.clip(t, -1, 1))
        dish = q[:, 2] - 13.0 * (q[:, 1] ** 2 + 0.35 * q[:, 0] ** 2)
        flat = (np.hypot(t, q[:, 1] / half) - 1) * wide * 0.8
        k = np.stack([flat + thick, np.abs(dish) - thick * 0.2], -1)
        return np.linalg.norm(np.maximum(k, 0), axis=-1) + np.minimum(k.max(-1), 0) - thick * 0.8

    return field


def open_head(size, seed):
    """Five broad petals around a yellow button."""
    crown = [petal(size * 0.52, size * 0.515, 0.0024, k * 72 + seed * 25, 20 + 6 * np.sin(k * 2.3 + seed), size * 0.53, 0.0016 * (k % 2)) for k in range(5)]
    return join(*crown, soft=0.0012), ball((0.0056, 0.0056, 0.0048), (0, 0, 0.0034))


def bell_head(size, seed):
    """A cup with a softly waved rim that opens upward."""
    deep = size * 0.95

    def cup(p):
        a, r, z = np.arctan2(p[:, 1], p[:, 0]), np.hypot(p[:, 0], p[:, 1]), p[:, 2] + 0.002
        t = np.clip(z / deep, 0, 1.2)
        lobes = np.abs(np.cos(a * 2.5 + seed))
        wall = size * (0.18 + 0.72 * t ** 0.55 + 0.10 * lobes * t**2)
        top = z - deep * (0.76 + 0.17 * lobes)
        k = np.stack([(np.abs(r - wall) - 0.0024) * 0.75, top, -z], -1) + 0.0014
        return np.linalg.norm(np.maximum(k, 0), axis=-1) + np.minimum(k.max(-1), 0) - 0.0014

    foot = ball((size * 0.26, size * 0.26, 0.0045), (0, 0, 0.0005))
    return join(cup, foot, soft=0.002), tube([(0, 0, 0.002), (0, 0, deep * 0.50)], [0.0032, 0.0048])


def full_head(size, seed):
    """A double flower: a ring of petals, and a smaller ring that stands up inside it."""
    crown = [petal(size * 0.46, size * 0.52, 0.0025, k * 60 + seed * 31, 12 + 4 * np.sin(k * 1.9 + seed), size * 0.58) for k in range(6)]
    inner = [petal(size * 0.33, size * 0.46, 0.0025, k * 90 + seed * 31 + 30, 46, size * 0.33, 0.0034) for k in range(4)]
    return join(*crown, *inner, soft=0.0012), ball((0.0040, 0.0040, 0.0044), (0, 0, 0.0050))


def blade(long, wide, turn, rise):
    """A leaf that rises, bends over and is folded a little along its rib."""
    m = turning(Z, turn)

    def field(p):
        q = p @ m
        t = np.clip(q[:, 0] / long, 0, 1)
        half = wide * np.sin(np.pi * np.clip(t, 0.02, 1) ** 0.75) ** 0.8
        height = rise * long * (1.55 * t - 1.25 * t**2) + 0.42 * np.abs(q[:, 1])
        side = np.hypot(np.maximum(np.abs(q[:, 1]) - half, 0), q[:, 0] - t * long)
        return np.hypot(side, np.maximum(np.abs(q[:, 2] - height) * 0.85 - 0.0006, 0)) - 0.0017

    return field


def flower(at, high, size, lean, heading, stuff, seed, head):
    """A stalk with its head and three leaves, all thick enough to last."""
    turns = [(X, lean), (Z, heading)]
    at = np.array(at, float)
    crown, heart = head(size, seed)
    stem = curve([(0, 0, -0.012), (0.0022, 0.0012, high * 0.45), (0, 0, high)], [0.0040, 0.0033, 0.0032], 10)
    leaves = [blade(0.0245 - 0.003 * (k % 2), 0.0078, seed * 47 + k * 124, 0.62 + 0.2 * (k % 2)) for k in range(3)]
    facing = [(X, 16), *turns]
    top = Part(crown, 1, stuff, at, turns).turn @ [0, 0, high]
    return [
        *cared(0.6, Part(join(stem, *leaves, soft=0.0015), (0.028, 0.028, high / 2 + 0.014), stalk, at, turns, (0, 0, high / 2), tint=np.sin(seed * 1.3))),
        *cared(1.0, Part(crown, (size * 1.15, size * 1.15, size * 0.95 + 0.004), stuff, at + top, facing, (0, 0, size * 0.45), tint=np.sin(seed * 2.1))),
        *cared(1.0, Part(heart, (0.0075, 0.0075, 0.0120), pollen, at + top, facing, (0, 0, 0.004))),
    ]


def barrow_flowers():
    parts = cared(0.22, *barrow_parts())

    def earth(p):
        top = p[:, 2] - 0.158 - 0.024 * np.clip(1 - (p[:, 0] / 0.12) ** 2 - (p[:, 1] / 0.09) ** 2, 0, 1)
        return np.maximum(tray_inside(p) - 0.004, top)

    parts += cared(0.05, Part(earth, (0.16, 0.10, 0.052), soil, middle=(0, 0, 0.140)))
    beds = ((-0.070, -0.020, 0.030), (0.030, 0.030, 0.034), (0.070, -0.034, 0.028), (-0.024, 0.046, 0.026))
    parts += cared(0.12, *[Part(ball((s, s * 0.85, s * 0.6)), s, cushion, (x, y, 0.168)) for x, y, s in beds])
    planted = (
        (-0.098, -0.040, 0.050, 0.0190, 14, -10, ROSE), (-0.064, 0.030, 0.078, 0.0205, 5, 20, CREAM), (-0.052, -0.050, 0.044, 0.0180, 20, 6, CREAM),
        (-0.018, -0.006, 0.086, 0.0215, 8, 10, ROSE), (0.004, -0.058, 0.044, 0.0185, 24, 14, LILAC), (0.032, 0.044, 0.083, 0.0195, 2, -30, LILAC),
        (0.046, -0.020, 0.062, 0.0205, 14, 30, CREAM), (0.088, -0.048, 0.046, 0.0190, 20, 44, ROSE), (0.094, 0.022, 0.066, 0.0195, 12, 60, LILAC),
    )
    heads = {id(ROSE): full_head, id(CREAM): open_head, id(LILAC): bell_head}
    for k, (x, y, high, size, lean, heading, stuff) in enumerate(planted):
        parts += flower((x, y, 0.166), high, size, lean, heading, stuff, k, heads[id(stuff)])
    return dict(parts=together(parts, (-0.012, 0, 0), (Z, 14)), moss=-0.16, soft=0.001, fine=0.0024, wet=-0.01, stain=0.4)


def pumpkin_skin(dark, light):
    def stuff(c):
        a = np.arctan2(c["q"][:, 1], c["q"][:, 0])
        ribs = np.abs(np.cos(a * 4.5))
        cloud = fractal(c["q"] * 30 + c["part"][:, None], 271, 3)
        colour = mix(linear(dark), linear(light), 0.25 + ribs * 0.6 + cloud * 0.4 + c["tint"] * 0.2 - c["hollow"] * 0.4)
        green = smoothstep(0.1, 0.6, cloud + smoothstep(0.0, 0.03, -c["q"][:, 2]) * 0.4)
        return cloud * 0.0006, mix(colour, linear("#7c7a48"), green * 0.45)

    stuff.mossy = 0.0
    return stuff


GOURD, PALE = pumpkin_skin("#74442d", "#a86f48"), pumpkin_skin("#8f7f5c", "#cfc19a")
STEM = plain("#4c4a2c", "#8b8357")


def pumpkin(at, size, turns, stuff, tint=0.0):
    def flesh(p):
        a, r = np.arctan2(p[:, 1], p[:, 0]), np.hypot(p[:, 0], p[:, 1])
        rib = 1 - 0.11 * (1 - np.abs(np.cos(a * 4.5))) ** 1.5
        dip = 0.30 * np.exp(-((r / (size * 0.34)) ** 2))
        return (np.linalg.norm(p / [1, 1, 0.74], axis=1) / rib + dip * size - size) * 0.72

    stem = tube([(0, 0, size * 0.40), (size * 0.05, 0, size * 0.80), (size * 0.28, 0, size * 1.02)], [size * 0.20, size * 0.13, size * 0.15])
    at = np.array(at, float)
    return [Part(flesh, (size, size, size * 0.8), stuff, at, turns, tint=tint), Part(stem, (size * 0.5, size * 0.3, size * 0.5), STEM, at, turns, (size * 0.1, 0, size * 0.7))]


def barrow_tipped():
    # On its side, with the open tray to the front.
    parts = together(barrow_parts(), (-0.010, 0.170, 0.096), (X, 99), (Z, -12))
    parts += pumpkin((-0.075, -0.118, 0.030), 0.048, [(X, 24), (Z, 20)], GOURD, 0.3)
    parts += pumpkin((0.052, -0.168, 0.020), 0.036, [(X, 72), (Z, -40)], GOURD, -0.4)
    parts += pumpkin((0.140, -0.100, 0.020), 0.031, [(Y, 20), (Z, 80)], PALE, 0.2)
    parts += pumpkin((0.012, -0.030, 0.034), 0.042, [(X, -30), (Z, 130)], PALE, -0.2)
    parts += pumpkin((-0.172, -0.190, 0.014), 0.027, [(X, 55), (Z, 70)], GOURD)
    # Some of the straw they lay on.
    random = np.random.default_rng(12)
    for k in range(7):
        x, y, a = random.uniform(-0.12, 0.12), random.uniform(-0.09, 0.0), random.uniform(0, np.pi)
        half = np.array([np.cos(a), np.sin(a), 0.05]) * random.uniform(0.022, 0.034)
        parts.append(log(np.array([x, y, 0.004]) - half, np.array([x, y, 0.006]) + half, 0.0034, 0.0030, 280 + k, rope, 0.001))
    return dict(parts=parts, moss=-0.14, soft=0.001, fine=0.0034, wet=-0.01, stain=0.35)


# Tents


def slope_of(p, high, wide, sag):
    """Outside a ridge tent along y: how far, with the cloth hanging in a little between the ridge and the ground."""
    t = np.clip(p[:, 2] / high, 0, 1)
    along = 1 - (p[:, 1] / 0.17) ** 2
    half = wide * (1 - t) - sag * np.sin(np.pi * t) * (0.5 + 0.5 * np.clip(along, 0, 1)) + 0.006
    return (np.abs(p[:, 0]) - half) * high / np.hypot(high, wide)


HIGH, HALF = 0.295, 0.178
PATCHES = (
    (1, -0.075, 0.105, 0.040, 0.034, 12, "#6f7f86"), (1, 0.070, 0.185, 0.034, 0.030, -8, "#a0644c"), (1, 0.085, 0.060, 0.030, 0.026, 18, "#7d8058"),
    (-1, 0.040, 0.120, 0.044, 0.036, -14, "#a0644c"), (-1, -0.085, 0.200, 0.028, 0.030, 9, "#6f7f86"),
)


def canvas(patched=True):
    def stuff(c):
        q = c["q"]
        weave = np.sin(q[:, 1] * 1500) * np.sin((q[:, 2] + q[:, 0] * 0.3) * 1500)
        cloud, folds = fractal(q * 11, 291, 3), fractal(q * np.array([10, 34, 5]), 292, 3)
        colour = mix(linear("#8c7c60"), linear("#d2c4a3"), 0.62 + cloud * 0.45 + folds * 0.35 + weave * 0.05 + c["edge"] * 0.2 - c["hollow"] * 0.35)
        colour = mix(colour, linear("#74654c"), smoothstep(0.075, -0.01, q[:, 2] + cloud * 0.05) * 0.55)
        relief = folds * 0.0022 + weave * 0.0002
        if patched:
            for side, y, z, wide, tall, turn, code in PATCHES:
                a = np.radians(turn)
                u, v = q[:, 1] - y, (q[:, 2] - z) * 1.16
                u, v = u * np.cos(a) + v * np.sin(a), v * np.cos(a) - u * np.sin(a)
                d = np.maximum(np.abs(u) - wide, np.abs(v) - tall) + noise(q * 40, 293) * 0.002
                here = (q[:, 0] * side > 0.004) & (c["n"][:, 0] * side > 0)
                on = smoothstep(0.0012, -0.0012, d) * here
                own = linear(code) * (1 + cloud * 0.5 + folds * 0.3 + weave * 0.08)[:, None]
                colour = mix(colour, own, on * 0.92)
                stitch = smoothstep(0.0020, 0.0010, np.abs(d + 0.005)) * (np.sin(np.where(np.abs(u) - wide > np.abs(v) - tall, v, u) * 520) > -0.1) * here
                colour = mix(colour, linear("#e0d6bd"), stitch * 0.85)
                relief = relief + on * 0.0016
        return relief, colour

    stuff.mossy = 0.35
    return stuff


def blanket(c):
    q = c["q"]
    bands = np.sin(q[:, 1] * 150 + 0.5)
    wool, cloud = fractal(q * 130, 294, 2), fractal(q * 20, 295, 3)
    colour = mix(linear("#83483f"), linear("#a9695a"), 0.5 + cloud * 0.6 + wool * 0.4)
    colour = mix(colour, linear("#cdbd98"), smoothstep(0.62, 0.78, bands) * 0.85)
    colour = mix(colour, linear("#5b6d74"), smoothstep(-0.70, -0.86, bands) * 0.8)
    return wool * 0.0012 + cloud * 0.0014, colour


blanket.mossy = 0.0
PILLOW = plain("#a5997f", "#dcd2b8", 22, 0.0022)


def tent_cloth():
    long, thick = 0.165, 0.0062

    def cloth(p):
        d = slope_of(p, HIGH, HALF, 0.020)
        wave = 0.006 * np.sin(p[:, 1] * 38 + 1) * smoothstep(0.10, 0.0, p[:, 2])
        hem = np.abs(p[:, 1] + 0.010 * np.sin(p[:, 2] * 14)) - long
        walls = np.maximum(np.abs(d + thick + wave) - thick, hem)
        # The back is closed, and so is the left half of the front.
        back = np.maximum(d, np.abs(p[:, 1] - long + 0.010) - thick)
        return np.maximum(np.minimum(walls, back), -0.03 - p[:, 2]) * 0.9

    def flap(p):
        # It hangs a little outward at the foot.
        y = p[:, 1] + long - 0.008 + 0.030 * smoothstep(0.20, 0.0, p[:, 2]) + 0.007 * np.sin(p[:, 0] * 60) * smoothstep(0.2, 0.0, p[:, 2])
        edge = p[:, 0] - 0.012 + 0.035 * smoothstep(0.24, 0.0, p[:, 2])
        return np.maximum.reduce([slope_of(p, HIGH, HALF, 0.020), np.abs(y) - thick, edge, 0.004 - p[:, 2]]) * 0.85

    linen = canvas()
    parts = [
        Part(cloth, (0.196, 0.18, 0.17), linen, middle=(0, 0, 0.14)),
        Part(flap, (0.19, 0.05, 0.16), canvas(False), middle=(0, -long - 0.01, 0.15)),
        # The other flap is rolled up and tied back along the edge.
        Part(tube([(0.150, -long - 0.012, 0.022), (0.118, -long - 0.016, 0.085), (0.066, -long - 0.014, 0.170), (0.016, -long - 0.010, 0.258)], [0.0165, 0.0175, 0.0145, 0.0085]), (0.17, 0.20, 0.28), canvas(False), tint=0.3),
        Part(lambda p: np.hypot(np.hypot((p[:, 0]), (p[:, 1])) - 0.0165, p[:, 2]) - 0.0042, (0.022, 0.022, 0.006), rope, (0.094, -long - 0.015, 0.126), [(Y, -31)]),
        # Bedding.
        Part(box((0.074, 0.120, 0.017), round=0.014), (0.078, 0.124, 0.02), blanket, (0.036, -0.010, 0.012), [(Z, -5), (X, 1)]),
        Part(lambda p: box((0.040, 0.026, 0.016), round=0.015)(p), (0.043, 0.029, 0.018), PILLOW, (0.030, 0.092, 0.042), [(X, 12), (Z, 6)]),
        Part(tube([(-0.036, -0.128, 0.030), (0.030, -0.124, 0.034), (0.098, -0.128, 0.028)], [0.0130, 0.0145, 0.0125]), (0.12, 0.15, 0.06), blanket),
    ]
    # Crossed sticks at both ends and one along the ridge.
    for y, seed in ((-long + 0.004, 330), (long + 0.004, 334)):
        for s in (-1, 1):
            foot, top = np.array([s * 0.168, y, -0.02]), np.array([0, y + s * 0.007, HIGH - 0.004])
            way = (top - foot) / np.linalg.norm(top - foot)
            parts.append(log(foot, top + way * (0.050 + 0.012 * s), 0.0085, 0.0070, seed + s, BROWN, 0.002))
    parts.append(log((0.0, -long - 0.030, HIGH - 0.002), (0.002, long + 0.030, HIGH + 0.004), 0.0080, 0.0070, 338, BROWN, 0.002))
    for x, y in ((0.232, -0.120), (0.236, 0.110), (-0.232, -0.110), (-0.236, 0.120)):
        s = np.sign(x)
        parts.append(log((s * 0.140, y * 0.92, 0.070), (x, y, 0.014), 0.0040, 0.0040, 340, rope))
        parts.append(log((x - s * 0.006, y, -0.03), (x + s * 0.010, y, 0.030), 0.0068, 0.0062, 341, GREY))
    return dict(parts=together(parts, (0, 0.010, 0), (Z, -5)), moss=-0.22, soft=0.001, fine=0.0036, wet=0.0, stain=0.4)


STEEP = 1.22


def leaf_shape(p):
    """How far in from the midrib along the leaf, half its width there, and the height of its surface."""
    t = np.clip((p[:, 1] + 0.225) / 0.40, 0, 1)
    wide = 0.345 * np.sin(np.pi * t ** 0.72) ** 0.72
    ridge = 0.312 - 7.0 * np.maximum(-p[:, 1] - 0.120, 0) ** 2 - 0.7 * np.maximum(p[:, 1] - 0.07, 0) ** 1.6
    u = np.abs(p[:, 0])
    out = u * np.hypot(1, STEEP)
    drop = STEEP * (np.sqrt(u * u + 0.018**2) - 0.018)
    vein = (p[:, 1] + out * 0.55) / 0.052
    puff = np.sqrt(np.abs(np.sin(vein * np.pi)) + 0.02) * 0.0060 * smoothstep(0.0, 0.05, out)
    curl = 0.05 * smoothstep(0.75, 1.15, out / np.maximum(wide, 0.02)) * (p[:, 1] < 0.1)
    return out, wide, ridge - drop + puff + curl * 0.5, vein


def big_leaf(p):
    out, wide, height, _ = leaf_shape(p)
    ragged = 0.007 * np.sin(p[:, 1] * 95 + np.sign(p[:, 0])) + noise(p * 26, 351) * 0.010
    bites = np.minimum(np.linalg.norm((p - [0.165, -0.030, 0.10]) * [1, 1, 0.8], axis=1) - 0.024, np.linalg.norm((p - [-0.100, 0.030, 0.190]) * [1, 1, 0.8], axis=1) - 0.015)
    sheet = np.abs(p[:, 2] - height) / np.hypot(1, STEEP) - 0.0056
    return np.maximum.reduce([sheet, (out - wide + ragged) * 0.6, -bites - noise(p * 60, 352) * 0.004, np.abs(p[:, 1] + 0.025) - 0.2]) * 0.8


def leafy(c):
    q = c["q"]
    out, wide, _, vein = leaf_shape(q)
    cloud, grain = fractal(q * 9, 353, 3), fractal(q * 80, 354, 3)
    beside = np.abs(vein - np.round(vein)) * 0.052
    side = smoothstep(0.0042, 0.0018, beside) * smoothstep(1.0, 0.7, out / np.maximum(wide, 0.02))
    rib = smoothstep(0.0095, 0.0055, out)
    under = c["n"][:, 2] < 0
    net = smoothstep(0.80, 0.97, 1 - np.abs(noise(q * 62, 355)))
    colour = mix(linear("#3f4f2a"), linear("#7f8d52"), 0.45 + cloud * 0.5 + grain * 0.25 + c["edge"] * 0.2 - c["hollow"] * 0.3 - net * 0.12)
    colour = np.where(under[:, None], mix(colour, linear("#98a072"), np.full(len(q), 0.45)), colour)
    # It has begun to turn yellow and brown at its edge.
    old = smoothstep(0.72, 1.02, out / np.maximum(wide, 0.02) + cloud * 0.22)
    colour = mix(colour, linear("#ab9450"), old * 0.75)
    colour = mix(colour, linear("#755234"), np.maximum(smoothstep(0.92, 1.06, out / np.maximum(wide, 0.02) + cloud * 0.2), smoothstep(0.42, 0.52, fractal(q * 24, 356, 2))) * 0.75)
    colour = mix(colour, linear("#a9ad78"), np.maximum(side * 0.7, rib))
    return (rib * 0.0026 + side * 0.0010) * np.where(under, 1, 0.6) + grain * 0.0004, colour


leafy.mossy = 0.0


def forked(foot, top, split, thick, seed):
    """A twig that ends in a fork."""
    foot, top = np.array(foot, float), np.array(top, float)
    way = np.array([split, 0, 0.030])
    return [log(foot, top, thick, thick * 0.85, seed, BROWN, 0.002), log(top - [0, 0, 0.004], top + way, thick * 0.8, thick * 0.6, seed + 1, BROWN), log(top - [0, 0, 0.004], top + way * [-1, 1, 1], thick * 0.8, thick * 0.6, seed + 2, BROWN)]


def tent_leaf():
    parts = [Part(big_leaf, (0.24, 0.24, 0.20), leafy, middle=(0, -0.02, 0.17))]
    # Its stalk sticks out behind.
    parts.append(Part(tube([(0, 0.130, 0.296), (0.004, 0.185, 0.275), (0.012, 0.235, 0.285)], [0.0085, 0.0078, 0.0095]), (0.03, 0.26, 0.31), plain("#66683c", "#a19c62")))
    parts += forked((-0.012, -0.112, -0.04), (0.0, -0.106, 0.262), 0.020, 0.0092, 360)
    parts += forked((0.014, 0.118, -0.04), (0.0, 0.112, 0.250), 0.020, 0.0088, 364)
    parts.append(log((0.002, -0.150, 0.284), (0.0, 0.150, 0.268), 0.0078, 0.0070, 368, BROWN, 0.002))
    # Two more prop up the front, where the leaf spreads.
    parts.append(log((0.176, -0.092, -0.03), (0.010, -0.084, 0.268), 0.0078, 0.0065, 370, BROWN, 0.003))
    parts.append(log((-0.170, -0.100, -0.03), (-0.010, -0.094, 0.268), 0.0078, 0.0065, 371, BROWN, 0.003))
    # A bed of moss with a dead leaf for a cover, and an acorn to sit on.
    parts.append(Part(box((0.078, 0.110, 0.022), round=0.021), (0.08, 0.112, 0.024), cushion, (0.066, 0.012, 0.004), [(Z, 6)]))
    cover = lambda p: np.maximum((np.hypot(p[:, 0] / 0.070, p[:, 1] / 0.062) - 1) * 0.055 + noise(p * 45, 372) * 0.004, np.abs(p[:, 2] + 3.0 * p[:, 0] ** 2 - 0.004 * np.sin(p[:, 1] * 60)) - 0.0042) * 0.8
    parts.append(Part(cover, (0.075, 0.066, 0.026), dead_leaf, (0.066, -0.026, 0.037), [(Z, 10)], tint=0.6))
    parts.append(Part(ball((0.027, 0.027, 0.030)), 0.031, plain("#6d4a2a", "#a67c48", 26), (-0.088, -0.160, 0.014), [(X, 8)]))
    parts.append(Part(lambda p: np.maximum(ball((0.032, 0.032, 0.022))(p), -p[:, 2] - 0.004), 0.034, plain("#4d3d2b", "#8f7a58", 90, 0.0030), (-0.088, -0.157, 0.030), [(X, 8)]))
    parts.append(Part(tube([(0, 0, 0.018), (0.004, 0, 0.034)], [0.0052, 0.0046]), (0.012, 0.008, 0.042), BROWN, (-0.088, -0.157, 0.030), [(X, 8)]))
    return dict(parts=together(parts, (0, 0.012, 0), (Z, -5)), moss=-0.22, soft=0.001, fine=0.0036, wet=0.0, stain=0.4)


SHAPES = {
    "beehive": dict(straw=beehive_straw, log=beehive_log),
    "barrow": dict(flowers=barrow_flowers, tipped=barrow_tipped),
    "tent": dict(cloth=tent_cloth, leaf=tent_leaf),
}


def detailed(look, shape, draft):
    return assemble(draft=draft, **SHAPES[look][shape]())


if __name__ == "__main__":
    run(FAMILIES, detailed, away=1.45)
