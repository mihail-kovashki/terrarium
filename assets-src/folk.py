"""
Small folk of the storybook jar: figures as if carved and painted by hand.

  nice -n 10 python3 assets-src/build.py ornament-hedgehog ornament-mouse ornament-frog

They look along -y and stand on z = 0. A figure is a list of parts, each a solid
with its own paint. Every point of the surface takes the paint of the part it is
nearest to, and faces are painted on at the end.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from solids import ball, box, carve, common, cut, finish, join, moved, prism, ring, rod, tube, turned, turning  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "hedgehog", "label": "Hedgehog", "shapes": ["lantern", "asleep"], "triangles": 3480, "cage": 0.008},
    {"kind": "ornament", "look": "mouse", "label": "Mouse", "shapes": ["scarf", "reading", "sipping"], "triangles": 3200, "cage": 0.006},
    {"kind": "ornament", "look": "frog", "label": "Frog", "shapes": ["umbrella", "fishing"], "triangles": 3200, "cage": 0.006},
]
SEED = 607
# Where the flame of the hedgehog's lantern is, with z up. The model is turned by TURN about the upright axis.
FLAME = np.array([0.128, -0.082, 0.166])
TURN = 6


def mix(a, b, t):
    a = linear(a) if isinstance(a, str) else a
    b = linear(b) if isinstance(b, str) else b
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def egg(radii, at, axis=(1, 0, 0), degrees=0.0):
    return moved(ball(radii), at, axis, degrees)


def both(solid):
    """The same on the left and on the right."""
    return lambda p: solid(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1))


def spot(p, at, size, soft=0.3):
    """1 within a painted dot, 0 outside."""
    return smoothstep(1 + soft, 1 - soft, np.linalg.norm((p - np.array(at)) / np.array(size), axis=1))


# Paints. Each gives the colour and the relief.


def brushed(dark, light, stroke=(60, 60, 15), rough=0.0008, seed=0):
    """Paint laid on with a small brush, or short fur, which here look alike."""

    def paint(p, out):
        lines = fractal(p * np.array(stroke) + fractal(p * 14, SEED + seed, 2)[:, None] * 0.5, SEED + seed + 1, 3)
        broad = fractal(p * 11, SEED + seed + 2, 3)
        return mix(dark, light, 0.52 + lines * 0.55 + broad * 0.45 + out[:, 2] * 0.14), lines * rough

    return paint


def cloth(dark, light, seed=20):
    def paint(p, out):
        weave = np.sin(p[:, 0] * 1300) * np.sin(p[:, 2] * 1300 + p[:, 1] * 900)
        fold = fractal(p * np.array([26, 26, 9]), SEED + seed, 3)
        return mix(dark, light, 0.52 + fold * 0.65 + weave * 0.07 + out[:, 2] * 0.16), fold * 0.0018 + weave * 0.0002

    return paint


def plain(code, seed=30, vary=0.16):
    return lambda p, out: (linear(code) * (1 + vary * fractal(p * 40, SEED + seed, 3))[:, None], np.zeros(len(p)))


def wood(dark="#6a4c33", light="#a98458"):
    return brushed(dark, light, (150, 150, 14), 0.0008, 40)


def eye(at, size, light=0.31):
    """A dark bead with one tiny light in it."""
    at = np.array(at, float)

    def paint(p, out):
        side = np.sign(p[:, 0]) if at[0] else np.ones(len(p))
        q = np.stack([p[:, 0] - side * at[0], p[:, 1] - at[1], p[:, 2] - at[2]], -1) / size
        way = np.array([-0.36, -0.70, 0.46])
        glint = smoothstep(light, light * 0.6, np.linalg.norm(q - way / np.linalg.norm(way) * 0.95, axis=1))
        colour = mix("#1a1411", "#3f2d22", smoothstep(0.1, -0.9, q[:, 2]) * 0.8)
        colour = mix(colour, "#f6ecd8", glint * 0.92)
        return colour, np.zeros(len(p))

    return paint


def smooth(points, count):
    """A smooth line through a few points."""
    points = np.array(points, float)
    ends = np.vstack([2 * points[0] - points[1], points, 2 * points[-1] - points[-2]])
    at = np.linspace(0, len(points) - 1, count)
    i = np.minimum(at.astype(int), len(points) - 2)
    t = (at - i)[:, None]
    a, b, c, d = (ends[i + k] for k in range(4))
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)


def bend(points, radii):
    """A rod that bends smoothly, for limbs, tails and twigs."""
    line = smooth(np.c_[np.array(points, float), radii], len(points) * 5)
    return tube(line[:, :3], np.maximum(line[:, 3], 0.002))


class Spikes:
    """Short thick spines, each from a root towards a point."""

    def __init__(self, each, thick, thin):
        self.each, self.thick, self.thin = each, thick, thin

    def measure(self, p):
        best, along, own = np.full(len(p), 0.05), np.zeros(len(p)), np.zeros(len(p))
        for k, (a, b) in enumerate(self.each):
            close = np.flatnonzero(((p - (a + b) / 2) ** 2).sum(-1) < (np.linalg.norm(b - a) / 2 + self.thick + 0.012) ** 2)
            if not len(close):
                continue
            q = p[close]
            t = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
            d = np.linalg.norm(q - a - t[:, None] * (b - a), axis=1) - (self.thick + (self.thin - self.thick) * t)
            wins = d < best[close]
            best[close[wins]], along[close[wins]], own[close[wins]] = d[wins], t[wins], k
        return best, along, own

    def __call__(self, p):
        return self.measure(p)[0]


def spiny(spikes):
    def paint(p, out):
        _, along, own = spikes.measure(p)
        lines = fractal(p * 90, SEED + 50, 2)
        tone = np.sin(own * 12.9) * 0.12
        colour = mix("#3f2d21", "#7c5b40", along * 1.05 + 0.12 + lines * 0.25 + tone)
        return mix(colour, "#d9bf94", smoothstep(0.58, 0.92, along + tone * 0.6)), lines * 0.0004

    return paint


def bristled(half, at, count, long, flow, keep, share=lambda root: 1.0):
    """Spines all over an egg, lying back along `flow`, wherever `keep` allows."""
    half, at = np.array(half, float), np.array(at, float)
    random = np.random.default_rng(SEED + 7)
    each = []
    for k in range(count):
        z = 1 - (2 * k + 1) / count
        a = k * 2.39996
        d = np.array([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z]) + random.normal(size=3) * 0.03
        d /= np.linalg.norm(d)
        root = at + d * half * 0.97
        if not keep(root, d) or not share(root):
            continue
        out = d / half
        way = out / np.linalg.norm(out) * 0.62 + np.array(flow(root, d)) + random.normal(size=3) * 0.08
        each.append((root, root + way / np.linalg.norm(way) * long * share(root) * random.uniform(0.85, 1.15)))
    return Spikes(each, 0.0148, 0.0026)


def figure(parts, low, high, draft, details=None, turn=0.0, fine=0.0025, soil=0.35, floor=-0.016, size=1.0):
    """Carves the parts as one, paints each, and adds the painted details. Nothing is kept below `floor`."""
    solids = [solid for solid, _ in parts]
    whole = join(*solids, soft=0.0035)
    obj, p, out = carve(lambda p: np.maximum(whole(p), floor - p[:, 2]), low, high, fine, 1, draft)
    nearest = np.argmin([solid(p) for solid in solids], 0)
    colour, relief = np.zeros_like(p), np.zeros(len(p))
    for k, (_, paint) in enumerate(parts):
        mine = nearest == k
        if mine.any():
            colour[mine], relief[mine] = paint(p[mine], out[mine])
    if details:
        colour = details(p, out, colour, nearest)
    # A little unevenness, as in paint that was mixed by hand.
    colour = colour * (1 + fractal(p * 7, SEED + 60, 2) * 0.09)[:, None]
    stain = smoothstep(0.022, -0.006, p[:, 2] + fractal(p * 30, SEED + 61, 2) * 0.010)
    colour = mix(colour, "#5a4433", stain * soil)
    return finish(obj, (p + out * relief[:, None]) @ turning((0, 0, 1), turn).T * size, colour)


# The hedgehog


def hedgehog_awake(draft):
    coat_half, coat_at = (0.098, 0.088, 0.138), (0, 0.030, 0.158)
    # The spines leave the face and the front free, like a hood and a cloak.
    front = lambda q, d: d[1] > -0.34 - 0.30 * max(d[2] - 0.55, 0) and q[2] > 0.035
    spines = bristled(coat_half, coat_at, 136, 0.044, lambda q, d: (0, 0.40, -0.18 - 0.35 * (d[2] < 0.3)), front)
    coat = common(ball(coat_half, coat_at), lambda p: -0.052 - p[:, 1] - 0.10 * np.clip(p[:, 2] - 0.20, 0, 1), soft=0.02)
    skin = join(
        egg((0.082, 0.074, 0.100), (0, -0.004, 0.106)), egg((0.066, 0.060, 0.058), (0, -0.030, 0.222)),
        rod((0, -0.066, 0.211), (0, -0.118, 0.205), 0.033, 0.0125), soft=0.022,
    )
    vest = cut(
        lambda p: egg((0.082, 0.074, 0.100), (0, -0.004, 0.106))(p) - 0.0065,
        lambda p: p[:, 2] - 0.052, lambda p: 0.165 - p[:, 2],
        lambda p: np.maximum(np.abs(p[:, 0]) - 0.004 - 0.55 * np.clip(p[:, 2] - 0.112, 0, 1), p[:, 1]), soft=0.004,
    )
    lantern_arm = bend([(0.060, -0.030, 0.158), (0.108, -0.048, 0.172), (0.129, -0.074, 0.220)], [0.023, 0.018, 0.0155])
    other_arm = bend([(-0.062, -0.030, 0.156), (-0.092, -0.058, 0.118), (-0.056, -0.088, 0.106)], [0.023, 0.019, 0.017])
    hands = join(ball(0.0170, (0.128, -0.080, 0.224)), ball(0.0185, (-0.050, -0.090, 0.105)))
    feet = both(egg((0.030, 0.044, 0.020), (0.042, -0.054, 0.006), (0, 0, 1), 12))
    ears = both(egg((0.0215, 0.0100, 0.0215), (0.056, -0.036, 0.270), (0, 1, 0), 24))
    here = lambda solid: lambda p: solid(p - FLAME)
    glass = here(prism(6, 0.0235, -0.025, 0.025, 0.003))
    frame = here(join(
        turned([(0.028, -0.036), (0.031, -0.030), (0.027, -0.024)], 0.002), turned([(0.031, 0.024), (0.028, 0.030), (0.012, 0.043)], 0.002),
        *[rod((np.cos(a) * 0.0255, np.sin(a) * 0.0255, -0.026), (np.cos(a) * 0.0255, np.sin(a) * 0.0255, 0.026), 0.0036) for a in np.arange(6) * np.pi / 3],
        lambda p: np.hypot(np.hypot(p[:, 0], p[:, 2] - 0.050) - 0.0105, p[:, 1]) - 0.0036, soft=0.003,
    ))

    def lit(p, out):
        q = p - FLAME
        glow = np.exp(-((np.hypot(q[:, 0], q[:, 1]) * 0.35 + np.hypot(q[:, 0] * 1.3, (q[:, 2] + 0.003) * 0.8)) / 0.020) ** 2)
        return mix("#e2a24b", "#fff3c4", glow * 1.25), np.zeros(len(p))

    def details(p, out, colour, nearest):
        fur = nearest == 0
        on = lambda at, size, soft=0.3: spot(p, at, size, soft) * fur
        colour = mix(colour, "#8c6a4c", smoothstep(-0.045, 0.0, p[:, 1]) * fur * (p[:, 2] > 0.17) * 0.75)
        colour = mix(colour, "#c98a70", np.maximum(on((0.044, -0.072, 0.200), (0.018, 0.03, 0.014), 0.7), on((-0.044, -0.072, 0.200), (0.018, 0.03, 0.014), 0.7)) * 0.55)
        return colour

    parts = [
        (skin, brushed("#c9ab83", "#ecd9b7", seed=70)), (join(coat, spines, soft=0.004), spiny(spines)),
        (vest, cloth("#4f6257", "#7d907c")), (join(lantern_arm, other_arm), brushed("#a98560", "#cfb088", seed=74)), (hands, brushed("#a67c58", "#c99f77", seed=75)), (feet, brushed("#8f6a4b", "#b98e68", seed=76)),
        (ears, brushed("#8a674a", "#b48a67", seed=77)), (ball(0.0150, (0, -0.127, 0.209)), eye((0, -0.127, 0.209), 0.0150, light=0.22)),
        (both(ball(0.0118, (0.0310, -0.0835, 0.2335))), eye((0.0310, -0.0835, 0.2335), 0.0118)),
        (join(ball(0.0058, (0, -0.0855, 0.108)), ball(0.0058, (0, -0.0790, 0.078))), plain("#c9a35e")),
        (glass, lit), (frame, brushed("#3f3a34", "#6d6253", seed=80)),
    ]
    return figure(parts, (-0.15, -0.16, -0.025), (0.18, 0.17, 0.335), draft, details, TURN)


def hedgehog_asleep(draft):
    half, at = (0.128, 0.108, 0.086), (0.012, 0.018, 0.072)
    face = lambda q, d: not (d[1] < -0.30 and d[2] < 0.22) and q[2] > 0.008
    coat = ball(half, at)
    skin = join(
        egg((0.060, 0.050, 0.050), (-0.050, -0.074, 0.056)), rod((-0.020, -0.100, 0.046), (0.034, -0.124, 0.030), 0.031, 0.0125),
        egg((0.062, 0.030, 0.034), (0.050, -0.076, 0.030)), soft=0.022,
    )
    paws = join(egg((0.026, 0.017, 0.015), (0.022, -0.120, 0.008), (0, 0, 1), -20), egg((0.030, 0.018, 0.017), (0.088, -0.092, 0.012), (0, 0, 1), 30))
    ear = egg((0.020, 0.0095, 0.021), (-0.066, -0.092, 0.106), (0, 1, 0), -18)

    # The leaf lies over the back and bends with it.
    m = turning((0, 0, 1), -24) @ turning((0, 1, 0), 16)
    long = 0.235

    def leaf(p):
        q = (p - np.array([0.044, 0.024, 0.070])) @ m
        s = np.clip(q[:, 0] / long + 0.5, 0, 1)
        wide = 0.074 * np.sin(np.pi * s**0.85) ** 0.72 + 0.0022 * np.cos(q[:, 0] * 260)
        rim = np.maximum(np.abs(q[:, 1]) - wide, np.abs(q[:, 0]) - long / 2)
        height = ball(half, at)(p) - 0.0200 + 0.009 * smoothstep(-0.045, 0.0, rim) - 0.004 * np.cos(q[:, 1] * 40)
        return q, s, rim, height

    # None grow under the leaf, where nobody sees them, or through the face.
    under = lambda root: 0.0 if (leaf(root[None])[2][0] < 0.002 and root[2] > 0.03) or skin(root[None])[0] < 0.016 else 1.0
    spines = bristled(half, at, 190, 0.040, lambda q, d: (0.30, 0.22, -0.10), face, under)

    def blanket(p):
        q, s, rim, height = leaf(p)
        # Filled below, so that no light or stray paint gets under it.
        return np.maximum.reduce([height - 0.0048, -0.040 - height, rim * 0.8, 0.035 - p[:, 2]]) * 0.75

    stem = bend([(-0.046, 0.064, 0.142), (-0.084, 0.084, 0.154), (-0.114, 0.096, 0.174)], [0.0078, 0.0068, 0.0074])

    def leafy(p, out):
        q, s, rim, height = leaf(p)
        middle = np.exp(-((q[:, 1] / 0.0034) ** 2))
        side = (q[:, 0] - np.abs(q[:, 1]) * 0.75) / 0.030
        veins = np.exp(-(((np.abs(side - np.round(side)) * 0.030) / 0.0022) ** 2)) * 0.7
        vein = np.maximum(middle, veins)
        broad = fractal(p * 13, SEED + 90, 3)
        colour = mix("#9a6a34", "#c99a4e", 0.5 + broad * 0.9)
        colour = mix(colour, "#8b4f2e", smoothstep(-0.030, 0.0, rim + broad * 0.015) * 0.65)
        return mix(colour, "#e3c585", vein * 0.75), vein * 0.0012

    def details(p, out, colour, nearest):
        fur = nearest == 0
        colour = mix(colour, "#8c6a4c", smoothstep(-0.072, -0.030, p[:, 1] + 0.25 * (p[:, 2] - 0.06)) * fur * 0.7)
        # Shut eyes: one soft arc that hangs down.
        c = np.array([-0.040, 0.0660])
        r = np.hypot(p[:, 0] - c[0], (p[:, 2] - c[1]) * 1.15)
        arc = smoothstep(0.0036, 0.0016, np.abs(r - 0.0135)) * (p[:, 2] < c[1] + 0.001) * fur * (p[:, 1] < -0.09)
        colour = mix(colour, "#c98a70", spot(p, (-0.036, -0.120, 0.040), (0.017, 0.04, 0.012), 0.7) * fur * 0.55)
        return mix(colour, "#2a1d17", arc)

    parts = [
        (skin, brushed("#c9ab83", "#ecd9b7", seed=70)), (join(coat, spines, soft=0.004), spiny(spines)), (paws, brushed("#a67c58", "#c99f77", seed=75)),
        (ear, brushed("#8a674a", "#b48a67", seed=77)), (ball(0.0145, (0.044, -0.128, 0.032)), eye((0.044, -0.128, 0.032), 0.0145, light=0.22)),
        (join(blanket, stem, soft=0.004), leafy),
    ]
    return figure(parts, (-0.17, -0.155, -0.025), (0.20, 0.175, 0.215), draft, details, -4)


# The mouse


def mouse_head(at, nod=0.0):
    """Gives the parts of the head, and a way to say where something on it is. The head is made around the origin."""
    at, m = np.array(at, float), turning((1, 0, 0), nod)
    put = lambda solid: lambda p: solid((p - at) @ m)
    skull = put(join(egg((0.064, 0.060, 0.056), (0, 0, 0)), rod((0, -0.036, -0.012), (0, -0.088, -0.019), 0.036, 0.0130), soft=0.024))
    # Thin saucers, hollow in front.
    ear = moved(cut(ball((0.045, 0.0165, 0.045)), ball((0.036, 0.0150, 0.036), (0, -0.0150, 0)), soft=0.004), (0.058, 0.014, 0.060), (0, 0, 1), 14)
    ears = put(both(ear))

    def ear_paint(p, out):
        q = (p - at) @ m
        inner = smoothstep(0.041, 0.034, np.linalg.norm(np.stack([np.abs(q[:, 0]) - 0.058, q[:, 2] - 0.060], -1), axis=1)) * (q[:, 1] < 0.0255) * (out @ m[:, 1] < 0.2)
        colour, relief = brushed("#8d7763", "#b59c81", seed=101)(p, out)
        return mix(colour, "#d6a48e", inner * 0.85), relief

    def bead(solid_at, size):
        inner = eye(solid_at, size)
        return lambda p, out: inner((p - at) @ m, out @ m)

    nose, look = (0, -0.098, -0.016), (0.0300, -0.0530, 0.0100)
    parts = [
        (skull, brushed("#927a64", "#bfa688", seed=100)), (ears, ear_paint),
        (put(ball(0.0098, nose)), brushed("#8c544a", "#b2766a", seed=102)), (put(both(ball(0.0118, look))), bead(look, 0.0118)),
    ]

    def paint(p, colour, nearest, index):
        q, fur = (p - at) @ m, nearest == index
        pale = smoothstep(0.004, -0.014, q[:, 2] - 0.25 * (q[:, 1] + 0.06)) * smoothstep(-0.018, -0.040, q[:, 1])
        colour = mix(colour, "#e9dabd", pale * fur * 0.85)
        cheeks = np.maximum(spot(q, (0.041, -0.044, -0.017), (0.015, 0.03, 0.012), 0.7), spot(q, (-0.041, -0.044, -0.017), (0.015, 0.03, 0.012), 0.7))
        return mix(colour, "#cf8d78", cheeks * fur * 0.5)

    return parts, paint


def knitted(centre, stripes):
    """Wool in rows of small v-shaped stitches, about a neck or down a hanging end."""

    def paint(p, out):
        a = np.arctan2(p[:, 0] - centre[0], -(p[:, 1] - centre[1]))
        u = a * 9.5 / np.pi * 2
        row = (p[:, 2] - centre[2]) / 0.0092
        slope = np.abs((u % 1) - 0.5)
        stitch = np.cos(2 * np.pi * (row + slope * 1.1)) * 0.5 + 0.5
        groove = smoothstep(0.10, 0.0, slope)
        band = stripes(p, a)
        colour = mix(mix("#8a4038", "#b8655a", 0.25 + stitch * 0.75), mix("#cbb88f", "#efe2c2", 0.25 + stitch * 0.75), band)
        return mix(colour, "#5b2a28", (1 - stitch) * groove * 0.4), stitch * 0.0022 - groove * 0.0010

    return paint


def mouse_scarf(draft):
    head, face = mouse_head((0, -0.012, 0.220), 0)
    body = join(egg((0.070, 0.064, 0.086), (0, 0.004, 0.090)), egg((0.052, 0.050, 0.060), (0, 0.000, 0.138)), soft=0.02)
    arm = bend([(0.050, -0.020, 0.142), (0.084, -0.042, 0.112), (0.090, -0.070, 0.122)], [0.0195, 0.0165, 0.0150])
    rest = bend([(-0.050, -0.020, 0.142), (-0.080, -0.036, 0.102), (-0.050, -0.066, 0.086)], [0.0195, 0.0165, 0.0150])
    hands = join(ball(0.0170, (0.091, -0.074, 0.124)), ball(0.0160, (-0.045, -0.069, 0.085)))
    feet = both(egg((0.025, 0.044, 0.016), (0.036, -0.046, 0.004), (0, 0, 1), 10))
    tail = bend([(0.0, 0.055, 0.030), (-0.050, 0.086, 0.016), (-0.108, 0.068, 0.016), (-0.134, 0.022, 0.034), (-0.124, -0.010, 0.068), (-0.136, -0.018, 0.094)], [0.013, 0.0110, 0.0096, 0.0086, 0.0076, 0.0066])
    stick = bend([(0.098, -0.092, -0.03), (0.094, -0.084, 0.080), (0.099, -0.086, 0.180)], [0.0066, 0.0070, 0.0074])
    knob = join(ball((0.0125, 0.0125, 0.0105), (0.100, -0.086, 0.186)), ball(0.0062, (0.105, -0.092, 0.060)), soft=0.006)
    wrap = join(ring(0.047, 0.0200, (0, -0.004, 0.168)), ring(0.050, 0.0170, (0, -0.004, 0.150)), soft=0.006)
    end = join(box((0.0185, 0.0080, 0.044), (0, 0, -0.040), 0.007), *[rod((x, 0, -0.082), (x * 1.1, -0.001, -0.095), 0.0052) for x in (-0.0125, 0, 0.0125)], soft=0.003)
    hanging = moved(moved(end, (0, 0, 0), (1, 0, 0), -10), (-0.030, -0.064, 0.158), (0, 1, 0), 8)
    stripes = lambda p, a: np.where(p[:, 2] < 0.135, smoothstep(0.3, 0.5, np.cos(p[:, 2] * 2 * np.pi / 0.032 + 1.2)), smoothstep(0.55, 0.75, np.cos(a * 4 + 0.6)))
    fur = brushed("#927a64", "#bfa688", seed=100)

    def details(p, out, colour, nearest):
        colour = face(p, colour, nearest, 0)
        belly = smoothstep(1.15, 0.75, np.hypot(p[:, 0] / 0.046, (p[:, 2] - 0.080) / 0.070)) * (p[:, 1] < -0.02) * (nearest == 4)
        return mix(colour, "#e9dabd", belly * 0.85)

    parts = head + [
        (body, fur), (join(arm, rest), fur), (hands, brushed("#b98a76", "#d9ae98", seed=104)), (feet, brushed("#b98a76", "#d9ae98", seed=104)), (tail, brushed("#a9806e", "#cda290", seed=105)),
        (join(stick, knob, soft=0.004), wood()), (join(wrap, hanging, soft=0.003), knitted((0, -0.004, 0.150), stripes)),
    ]
    return figure(parts, (-0.155, -0.135, -0.025), (0.125, 0.115, 0.335), draft, details, 5)


def mouse_reading(draft):
    head, face = mouse_head((0, -0.004, 0.238), 13)
    pebble = lambda p: egg((0.104, 0.090, 0.056), (0.004, 0.022, 0.026))(p) + fractal(p * 9, SEED + 110, 2) * 0.008
    body = join(egg((0.068, 0.060, 0.074), (0, 0.022, 0.132)), egg((0.052, 0.048, 0.050), (0, 0.012, 0.172)), soft=0.02)
    # A short shawl in place of a coat.
    shawl = cut(lambda p: join(egg((0.068, 0.060, 0.074), (0, 0.022, 0.132)), egg((0.054, 0.050, 0.052), (0, 0.012, 0.172)), soft=0.02)(p) - 0.0080,
                lambda p: p[:, 2] - 0.128 - 0.018 * np.cos(np.arctan2(p[:, 0], -p[:, 1])), lambda p: 0.206 - p[:, 2], soft=0.005)
    legs = both(bend([(0.036, -0.012, 0.094), (0.052, -0.070, 0.100), (0.046, -0.092, 0.050)], [0.0240, 0.0200, 0.0150]))
    feet = both(egg((0.0190, 0.0330, 0.0150), (0.047, -0.106, 0.036), (1, 0, 0), 28))
    arms = both(bend([(0.054, -0.002, 0.172), (0.082, -0.034, 0.148), (0.066, -0.062, 0.150)], [0.0200, 0.0170, 0.0145]))
    hands = both(ball(0.0150, (0.057, -0.094, 0.143)))
    tail = bend([(0.02, 0.080, 0.085), (0.070, 0.105, 0.050), (0.118, 0.080, 0.012), (0.138, 0.030, 0.008), (0.126, -0.018, 0.014)], [0.013, 0.0110, 0.0096, 0.0084, 0.0068])
    # The open book leans towards the reader. Its two halves meet in a shallow v.
    at, lean = np.array([0, -0.108, 0.140]), turning((1, 0, 0), -38)

    def halves(half, off):
        page = moved(box(half, (half[0] + 0.001, off, 0), 0.0022), (0, 0, 0), (0, 0, 1), 16)
        solid = both(page)
        return lambda p: solid((p - at) @ lean)

    cover, pages = halves((0.0450, 0.0036, 0.0400), -0.0052), halves((0.0410, 0.0046, 0.0360), 0.0022)

    def bound(p, out):
        q = (p - at) @ lean
        colour, relief = cloth("#4d6a5c", "#7b947a", 112)(p, out)
        # A small pale leaf is pressed into the front.
        u, v = q[:, 0] - 0.0235, q[:, 2]
        w = 0.0105 * np.sin(np.pi * np.clip((v + 0.020) / 0.040, 0, 1))
        leaf = smoothstep(0.0012, -0.0012, np.abs(u) - w) * (q[:, 1] < 0) * smoothstep(0.0010, 0.0018, np.abs(u))
        edge = smoothstep(0.0345, 0.0355, np.abs(v)) * smoothstep(0.0390, 0.0375, np.abs(v)) * (q[:, 1] < 0)
        return mix(colour, "#dcc68c", np.maximum(leaf, edge * 0.7)), relief * 0.3

    def written(p, out):
        q = (p - at) @ lean
        lines = smoothstep(0.35, 0.6, np.cos(q[:, 2] * 2 * np.pi / 0.0088)) * (np.abs(np.abs(q[:, 0]) - 0.022) < 0.0145) * (np.abs(q[:, 2]) < 0.029) * (q[:, 1] > 0.002)
        return mix(mix("#d8c8a4", "#f3e8cc", 0.6 + fractal(p * 30, SEED + 113, 2)), "#8d7a63", lines * 0.55), np.zeros(len(p))

    def rock(p, out):
        worn, grain = fractal(p * 16, SEED + 114, 4), fractal(p * 95, SEED + 115, 2)
        colour = mix("#6f6c64", "#a8a294", 0.5 + worn * 0.55 + grain * 0.35)
        moss = smoothstep(0.12, 0.42, fractal(p * 13, SEED + 116, 3) + out[:, 2] * 0.10)
        return mix(colour, mix("#4c5c30", "#7e8f4f", 0.5 + grain), moss * 0.8), worn * 0.002 + grain * 0.0005 + moss * 0.0015

    fur = brushed("#927a64", "#bfa688", seed=100)
    details = lambda p, out, colour, nearest: face(p, colour, nearest, 0)
    parts = head + [
        (body, fur), (join(legs, soft=0.0), fur), (join(hands, feet), brushed("#b98a76", "#d9ae98", seed=104)), (tail, brushed("#a9806e", "#cda290", seed=105)),
        (join(shawl, arms, soft=0.008), cloth("#6b5570", "#9a8296", 117)), (cover, bound), (pages, written), (pebble, rock),
    ]
    return figure(parts, (-0.125, -0.170, -0.035), (0.155, 0.130, 0.350), draft, details, -8)


def mouse_sipping(draft):
    """
    Sits with no seat of its own, for the mushrooms at the tea table. It is flat
    below at height 0. Only the legs go lower, over the edge of what it sits on,
    with the toes up so that they still show when it sits on the ground.
    """
    head, face = mouse_head((0, -0.014, 0.172), 5)
    body = join(egg((0.068, 0.062, 0.074), (0, 0, 0.060)), egg((0.051, 0.047, 0.050), (0, -0.002, 0.102)), soft=0.02)
    seated = lambda solid: lambda p: np.maximum(solid(p), -p[:, 2])
    thighs = both(bend([(0.034, -0.016, 0.028), (0.041, -0.056, 0.031), (0.043, -0.084, 0.022)], [0.0250, 0.0215, 0.0180]))
    shins = both(rod((0.043, -0.085, 0.020), (0.043, -0.098, -0.010), 0.0165, 0.0135))
    feet = both(egg((0.0185, 0.0140, 0.0310), (0.045, -0.110, -0.006), (1, 0, 0), 14))
    arms = both(bend([(0.049, -0.004, 0.114), (0.083, -0.042, 0.1015), (0.045, -0.089, 0.1035)], [0.0190, 0.0155, 0.0140]))
    hands = both(ball(0.0150, (0.0335, -0.099, 0.101)))
    tail = bend([(0.004, 0.050, 0.020), (0.030, 0.082, 0.018), (0.068, 0.088, 0.032), (0.084, 0.078, 0.064), (0.076, 0.076, 0.096), (0.090, 0.074, 0.118)], [0.013, 0.0110, 0.0096, 0.0086, 0.0076, 0.0066])

    # The cup, tipped a little towards the nose.
    at, lean = np.array([0, -0.106, 0.086]), turning((1, 0, 0), -9)
    into = lambda solid: lambda p: solid((p - at) @ lean)
    way = np.radians(-62)
    ear = lambda q: np.hypot(np.hypot(q[:, 0] * np.cos(way) + q[:, 1] * np.sin(way) - 0.0275, q[:, 2] - 0.0190) - 0.0095, -q[:, 0] * np.sin(way) + q[:, 1] * np.cos(way)) - 0.0038
    wall = turned([(0.0120, 0.0), (0.0130, 0.003), (0.0235, 0.013), (0.0270, 0.0350)], 0.0015)
    hollow = turned([(0.0150, 0.016), (0.0212, 0.030), (0.0238, 0.050)])
    cup = into(cut(join(wall, lambda q: np.maximum(ear(q), 0.017 - np.hypot(q[:, 0], q[:, 1])), soft=0.003), hollow))
    tea = into(turned([(0.0190, 0.014), (0.0222, 0.0275)]))

    def china(p, out):
        q = (p - at) @ lean
        round_ = np.hypot(q[:, 0], q[:, 1])
        colour = mix("#ddd2bb", "#f5efe0", 0.6 + fractal(p * 30, SEED + 120, 2))
        outside = (round_ > 0.0225) | (q[:, 2] < 0.020)
        colour = mix(colour, "#56707f", smoothstep(0.0030, 0.0018, np.abs(q[:, 2] - 0.0285)) * outside * 0.9)
        a = np.arctan2(q[:, 1], q[:, 0])
        step = 2 * np.pi / 9
        dots = np.hypot((a - step * np.round(a / step)) * round_, q[:, 2] - 0.0200)
        return mix(colour, "#a5655a", smoothstep(0.0036, 0.0022, dots) * outside * 0.9), np.zeros(len(p))

    # A small apron: a bib and a lap, with a band around the middle and a bow behind.
    middle = 0.078
    bib = lambda p: np.maximum.reduce([body(p) - 0.0065, np.abs(p[:, 0]) - 0.034 - 0.10 * np.clip(0.120 - p[:, 2], 0, 0.05), p[:, 1] + 0.008, p[:, 2] - 0.128, middle - 0.004 - p[:, 2]])
    # The lap is one cloth over both legs, not wrapped around each.
    knees = join(body, egg((0.0735, 0.066, 0.0330), (0, -0.030, 0.0290)), soft=0.022)
    lower = lambda p: 0.0200 + 0.0025 * np.sin(np.arctan2(p[:, 0], -p[:, 1]) * 9)
    lap = lambda p: np.maximum.reduce([knees(p) - 0.0050, -0.006 - knees(p), p[:, 1] + 0.006, p[:, 2] - middle, (lower(p) - p[:, 2]) * 0.9])
    band = lambda p: np.maximum(body(p) - 0.0085, np.abs(p[:, 2] - middle) - 0.0068)
    bow = join(both(moved(ball((0.0185, 0.0080, 0.0115)), (0.0165, 0.070, 0.080), (0, 1, 0), 18)), ball(0.0085, (0, 0.070, 0.078)), both(rod((0.004, 0.070, 0.074), (0.0145, 0.073, 0.046), 0.0062, 0.0078)), soft=0.004)

    def linen(p, out):
        colour, relief = cloth("#5a7080", "#93a7ac", 121)(p, out)
        front = p[:, 1] < -0.01
        hem = np.maximum(smoothstep(0.1235, 0.1245, p[:, 2]), smoothstep(0.0082, 0.0068, p[:, 2] - lower(p))) * front
        tie = smoothstep(0.0078, 0.0066, np.abs(p[:, 2] - middle)) + (p[:, 1] > 0.055)
        return mix(colour, "#e6dcc3", np.maximum(hem, tie) * 0.85), relief * 0.6

    fur, paw = brushed("#927a64", "#bfa688", seed=100), brushed("#b98a76", "#d9ae98", seed=104)
    details = lambda p, out, colour, nearest: face(p, colour, nearest, 0)
    parts = head + [
        (seated(body), fur), (join(seated(thighs), shins, soft=0.004), fur), (arms, fur), (join(hands, feet), paw), (seated(tail), brushed("#a9806e", "#cda290", seed=105)),
        (join(bib, lap, band, bow, soft=0.003), linen), (cup, china), (tea, plain("#7a4a2a")),
    ]
    return figure(parts, (-0.125, -0.150, -0.045), (0.125, 0.115, 0.285), draft, details, 0, soil=0.0, floor=-0.052, size=0.9)


# The frog


GREEN = ("#5c6743", "#8f9767")


def frog_head(at):
    x, y, z = at
    skull = egg((0.082, 0.066, 0.050), at)
    lids = both(ball((0.0265, 0.0255, 0.0255), (x + 0.044, y - 0.012, z + 0.044)))
    look = (0.0480, y - 0.0275, z + 0.0465)
    beads = both(ball(0.0150, look))
    head = join(skull, lids, soft=0.014)

    def paint(p, colour, fur):
        q = p - np.array(at)
        # The mouth is one long calm line, almost level.
        level = -0.0125 - 0.0020 * smoothstep(0.020, 0.044, np.abs(q[:, 0]))
        below = smoothstep(0.002, -0.008, q[:, 2] - level)
        colour = mix(colour, "#dfd7a6", below * smoothstep(0.02, -0.02, q[:, 1]) * fur * 0.90)
        line = smoothstep(0.0030, 0.0014, np.abs(q[:, 2] - level)) * (np.abs(q[:, 0]) < 0.044) * (q[:, 1] < -0.01)
        colour = mix(colour, "#3d4427", line * fur * 0.95)
        cheeks = np.maximum(spot(q, (0.056, -0.042, 0.001), (0.013, 0.03, 0.009), 0.7), spot(q, (-0.056, -0.042, 0.001), (0.013, 0.03, 0.009), 0.7))
        colour = mix(colour, "#c08a66", cheeks * fur * 0.4)
        nostrils = np.maximum(spot(q, (0.0085, -0.064, 0.012), (0.0024, 0.01, 0.0022)), spot(q, (-0.0085, -0.064, 0.012), (0.0024, 0.01, 0.0022)))
        return mix(colour, "#48512f", nostrils * fur * 0.8)

    return head, (beads, eye(look, 0.0150)), paint


def frog_skin(p, out):
    colour, relief = brushed(*GREEN, (34, 34, 26), 0.0006, 130)(p, out)
    spots = smoothstep(0.26, 0.40, fractal(p * 26, SEED + 131, 2)) * smoothstep(-0.1, 0.4, out[:, 2] + out[:, 1])
    return mix(colour, "#4b5c33", spots * 0.6), relief + spots * 0.0010


def webbed(at, turn, size=1.0):
    """A flat foot with three round toes."""
    toes = [rod((0, 0, 0), (np.sin(a) * 0.044, -np.cos(a) * 0.044, -0.002), 0.0110, 0.0095) for a in np.radians((-34, 0, 34))]
    web = lambda p: common(ball((0.036, 0.040, 0.0075), (0, -0.016, 0)))(p)
    return moved(join(*toes, web, soft=0.010), at, (0, 0, 1), turn, size)


def frog_umbrella(draft):
    head, beads, face = frog_head((0, -0.014, 0.166))
    body = egg((0.070, 0.062, 0.074), (0, 0.006, 0.082))
    legs = both(join(egg((0.034, 0.040, 0.030), (0.052, -0.002, 0.034)), soft=0.01))
    feet = join(webbed((0.054, -0.030, 0.008), 24), webbed((-0.054, -0.030, 0.008), -24))
    arms = join(bend([(0.056, -0.018, 0.118), (0.092, -0.044, 0.096), (0.092, -0.068, 0.126)], [0.0185, 0.0150, 0.0135]), bend([(-0.056, -0.018, 0.118), (-0.088, -0.042, 0.088), (-0.054, -0.070, 0.078)], [0.0185, 0.0150, 0.0135]))
    hands = join(ball(0.0165, (0.092, -0.071, 0.131)), ball(0.0155, (-0.049, -0.073, 0.077)))
    # A lily leaf, tipped back so that the face stays in the light.
    top, tip = np.array([0.040, 0.012, 0.304]), turning((1, 0, 0), -17) @ turning((0, 1, 0), 7)
    stalk = bend([(0.094, -0.076, 0.072), (0.092, -0.070, 0.135), (0.078, -0.036, 0.225), tuple(top - np.array([0, 0, 0.004]))], [0.0064, 0.0066, 0.0064, 0.0070])

    def pad(p):
        q = (p - top) @ tip
        r, a = np.hypot(q[:, 0], q[:, 1]), np.arctan2(q[:, 1], q[:, 0])
        edge = 0.142 * (1 + 0.025 * np.sin(a * 5 + 1) + 0.018 * np.sin(a * 11))
        # The cut that every lily leaf has, at the back to one side.
        slit = (np.abs((a - 2.2 + np.pi) % (2 * np.pi) - np.pi) - 0.13) * np.maximum(r, 0.004)
        height = q[:, 2] + 1.55 * r**2 + 0.004 * np.sin(a * 5 + 2) * r / 0.14
        return q, r, a, edge, slit, height

    def canopy(p):
        q, r, a, edge, slit, height = pad(p)
        return np.maximum.reduce([np.abs(height) - 0.0050, r - edge, -slit]) * 0.8

    def leafy(p, out):
        q, r, a, edge, slit, height = pad(p)
        ray = (a / (2 * np.pi) * 13) % 1
        gap = np.abs(ray - np.round(ray)) * 2 * np.pi / 13 * np.maximum(r, 0.008)
        vein = smoothstep(0.0032, 0.0012, gap) * smoothstep(0.004, 0.014, r)
        broad = fractal(p * 14, SEED + 140, 3)
        above = out @ tip[:, 2] > 0
        colour = np.where(above[:, None], mix("#54653f", "#8a9560", 0.5 + broad * 0.8), mix("#7c8a5c", "#a5ad7c", 0.5 + broad * 0.6))
        colour = mix(colour, "#a98d4e", smoothstep(0.84, 1.0, r / edge + broad * 0.12) * 0.55)
        return mix(colour, "#c3cb94", vein * 0.65), vein * 0.0011

    scarf = join(ring(0.054, 0.0125, (0, -0.002, 0.128)), moved(ball((0.017, 0.0085, 0.026)), (-0.020, -0.064, 0.104), (0, 1, 0), 22), moved(ball((0.015, 0.0080, 0.022)), (0.004, -0.066, 0.106), (0, 1, 0), -20), ball(0.0125, (-0.008, -0.064, 0.124)), soft=0.005)

    def details(p, out, colour, nearest):
        colour = face(p, colour, nearest == 0)
        belly = smoothstep(1.15, 0.75, np.hypot(p[:, 0] / 0.050, (p[:, 2] - 0.074) / 0.058)) * (p[:, 1] < -0.02) * (nearest == 2)
        return mix(colour, "#dfd7a6", belly * 0.9)

    parts = [(head, frog_skin), beads, (join(body, legs, soft=0.012), frog_skin), (join(arms, hands, feet, soft=0.006), frog_skin), (scarf, cloth("#8f5640", "#c08562", 141)), (join(canopy, soft=0.0), leafy), (stalk, brushed("#6d7a48", "#9aa46a", seed=142))]
    return figure(parts, (-0.130, -0.165, -0.025), (0.205, 0.170, 0.335), draft, details, 4)


def frog_fishing(draft):
    head, beads, face = frog_head((0, -0.010, 0.212))
    body = egg((0.070, 0.060, 0.074), (0, 0.016, 0.128))
    thighs = both(bend([(0.052, 0.010, 0.082), (0.094, -0.050, 0.098)], [0.0310, 0.0210]))
    shins = both(bend([(0.094, -0.050, 0.098), (0.074, -0.066, 0.022)], [0.0195, 0.0135]))
    feet = join(webbed((0.074, -0.072, 0.010), 16), webbed((-0.074, -0.072, 0.010), -16))
    arms = join(bend([(0.056, -0.008, 0.158), (0.070, -0.056, 0.128), (0.036, -0.086, 0.130)], [0.0185, 0.0150, 0.0135]), bend([(-0.056, -0.008, 0.158), (-0.066, -0.056, 0.124), (-0.008, -0.088, 0.116)], [0.0185, 0.0150, 0.0135]))
    hands = join(ball(0.0160, (0.034, -0.091, 0.131)), ball(0.0155, (-0.002, -0.093, 0.115)))
    # A slice of a fallen branch to sit on.
    seat = turned([(0.074, -0.04), (0.072, 0.010), (0.070, 0.058)], 0.004)
    log = lambda p: seat(p - np.array([0, 0.028, 0])) + fractal(np.stack([np.arctan2(p[:, 1] - 0.028, p[:, 0]) * 1.6, p[:, 2] * 4, p[:, 0] * 0], -1) * 3, SEED + 150, 2) * 0.006
    twig = bend([(-0.036, -0.086, 0.094), (0.040, -0.098, 0.140), (0.100, -0.124, 0.205), (0.142, -0.150, 0.284)], [0.0082, 0.0074, 0.0062, 0.0050])
    knots = join(rod((0.074, -0.112, 0.174), (0.070, -0.116, 0.196), 0.0056, 0.0044), ball(0.0088, (0.040, -0.098, 0.140)))
    line = tube([(0.142, -0.150, 0.284), (0.145, -0.153, 0.150), (0.146, -0.154, 0.016)], [0.0036, 0.0036, 0.0036])
    float_ = ball((0.0125, 0.0125, 0.0150), (0.146, -0.154, 0.012))
    hat = lambda p: moved(join(turned([(0.058, 0.0), (0.060, 0.004)], 0.0032), turned([(0.034, 0.0), (0.032, 0.022), (0.018, 0.031)], 0.003), soft=0.006), (0.0, 0.010, 0.262), (1, 0, 0), -10)(p)

    def straw(p, out):
        q = p - np.array([0, 0.010, 0.262])
        r = np.hypot(q[:, 0], q[:, 1])
        plait = np.sin((r + np.clip(q[:, 2], 0, 1)) * 2 * np.pi / 0.0085) * 0.5 + 0.5
        across = np.sin(np.arctan2(q[:, 1], q[:, 0]) * 38 + np.round((r + q[:, 2]) / 0.0085) * np.pi)
        colour = mix("#a98a52", "#dcc48a", 0.25 + plait * 0.6 + across * 0.15)
        ribbon = smoothstep(0.0035, 0.0055, q[:, 2] + q[:, 1] * 0.17) * smoothstep(0.0150, 0.0130, q[:, 2] + q[:, 1] * 0.17) * (r < 0.041) * (r > 0.030)
        return mix(colour, "#7c4a3c", ribbon), plait * 0.0010 * (1 - ribbon)

    def bark(p, out):
        a, r = np.arctan2(p[:, 1] - 0.028, p[:, 0]), np.hypot(p[:, 0], p[:, 1] - 0.028)
        furrow = fractal(np.stack([np.cos(a) * 3.2, np.sin(a) * 3.2, p[:, 2] * 9], -1) * 2.4, SEED + 151, 3, ridged=True)
        top = smoothstep(0.7, 0.9, out[:, 2]) * (p[:, 2] > 0.045)
        rings = np.sin(r * 620 + fractal(p * 20, SEED + 152, 2) * 3)
        colour = mix("#4d3a2b", "#8d7155", 0.55 - furrow * 0.7 + fractal(p * 60, SEED + 153, 2) * 0.3)
        moss = smoothstep(0.10, 0.35, fractal(p * 12, SEED + 154, 3)) * (1 - top)
        colour = mix(colour, "#6e7f45", moss * 0.75)
        return mix(colour, mix("#a5804f", "#cfae78", 0.5 + rings * 0.35), top), (-furrow * 0.0035 + moss * 0.0015) * (1 - top)

    def painted_float(p, out):
        return mix("#a8483a", "#efe3c8", smoothstep(0.0125, 0.0145, p[:, 2])), np.zeros(len(p))

    jumper = cut(lambda p: egg((0.070, 0.060, 0.074), (0, 0.016, 0.128))(p) - 0.0080, lambda p: p[:, 2] - 0.090, lambda p: 0.180 - p[:, 2], soft=0.005)
    sleeves = join(bend([(0.054, -0.006, 0.160), (0.066, -0.034, 0.142), (0.066, -0.054, 0.130)], [0.0225, 0.0205, 0.0195]), bend([(-0.054, -0.006, 0.160), (-0.066, -0.034, 0.140), (-0.062, -0.056, 0.126)], [0.0225, 0.0205, 0.0195]))

    def wool(p, out):
        a = np.arctan2(p[:, 0], -(p[:, 1] - 0.016))
        slope = np.abs((a * 7.5) % 1 - 0.5)
        stitch = np.cos(2 * np.pi * (p[:, 2] / 0.0092 + slope * 1.1)) * 0.5 + 0.5
        band = smoothstep(0.62, 0.72, np.cos((p[:, 2] - 0.137) * 2 * np.pi / 0.037)) * (np.abs(p[:, 0]) < 0.052)
        colour = mix(mix("#94703a", "#c9a460", 0.2 + stitch * 0.8), mix("#c4b491", "#eadfc2", 0.2 + stitch * 0.8), band)
        return colour, stitch * 0.0020

    def details(p, out, colour, nearest):
        colour = face(p, colour, nearest == 0)
        belly = smoothstep(1.15, 0.75, np.hypot(p[:, 0] / 0.052, (p[:, 2] - 0.100) / 0.050)) * (p[:, 1] < -0.02) * (nearest == 2)
        return mix(colour, "#dfd7a6", belly * 0.9)

    parts = [(head, frog_skin), beads, (body, frog_skin), (join(thighs, shins, feet, arms, hands, soft=0.006), frog_skin), (join(jumper, sleeves, soft=0.006), wool),
             (log, bark), (join(twig, knots, soft=0.003), wood()), (line, plain("#d8cdb4")), (float_, painted_float), (hat, straw)]
    return figure(parts, (-0.150, -0.185, -0.035), (0.175, 0.125, 0.315), draft, details, 2)


def detailed(look, shape, draft):
    return {
        "lantern": hedgehog_awake, "asleep": hedgehog_asleep, "scarf": mouse_scarf, "reading": mouse_reading, "sipping": mouse_sipping, "umbrella": frog_umbrella, "fishing": frog_fishing,
    }[shape](draft)


run(FAMILIES, detailed, away=1.05)
