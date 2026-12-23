"""
What the sea leaves on a beach: dead coral, dried starfish and the shells of sea urchins.

  python3 assets-src/build.py ornament-coral ornament-starfish ornament-urchin
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, fractal, hashed, linear, run, smoothstep  # noqa: E402
from solids import ball, below, carve, common, finish, turning  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "coral", "label": "Bleached coral", "shapes": ["branch", "brain", "fan"], "triangles": 3200, "cage": 0.008, "quality": 72},
    {"kind": "ornament", "look": "starfish", "label": "Dried starfish", "shapes": ["flat", "leaning"], "triangles": 2200, "cage": 0.010},
    {"kind": "ornament", "look": "urchin", "label": "Sea urchin shell", "shapes": ["round", "broken"], "triangles": 2400, "cage": 0.006, "roughness": 0.75},
]
SEED = 307


def mix(a, b, t):
    a = linear(a) if isinstance(a, str) else a
    b = linear(b) if isinstance(b, str) else b
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def unit(v):
    v = np.array(v, float)
    return v / np.linalg.norm(v)


def grounded(p, foot):
    low, high = p.min(0), p.max(0)
    return p - np.array([(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2] + foot])


def soiled(colour, p, soil="#7a6653", height=0.03, most=0.5):
    edge = smoothstep(height, height - 0.05, p[:, 2] + fractal(p * 22, SEED + 60, 3) * 0.03)
    return mix(colour, soil, edge * most)


class Limbs:
    """Many tapering rods grown together. Each is (from, to, thickness there, thickness here, a number of its own)."""

    def __init__(self, rods, soft):
        self.rods, self.soft = rods, soft

    def measure(self, p, near=0.03):
        """The distance, and the thickness, the place along and the number of the nearest rod."""
        best, blend = np.full(len(p), 1.0), np.full(len(p), 1.0)
        found = {key: np.zeros(len(p)) for key in ("thick", "along", "own")}
        for a, b, start, end, own in self.rods:
            a, b = np.array(a, float), np.array(b, float)
            reach = np.linalg.norm(b - a) / 2 + max(start, end) + near
            close = np.flatnonzero(((p - (a + b) / 2) ** 2).sum(-1) < reach**2)
            if not len(close):
                continue
            q = p[close]
            t = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
            thick = start + (end - start) * t
            d = np.linalg.norm(q - a - t[:, None] * (b - a), axis=-1) - thick
            before = blend[close]
            h = np.maximum(self.soft - np.abs(before - d), 0) / self.soft
            blend[close] = np.minimum(before, d) - h * h * self.soft / 4
            wins = d < best[close]
            at = close[wins]
            best[at] = d[wins]
            found["thick"][at], found["along"][at], found["own"][at] = thick[wins], t[wins], own
        return blend, found

    def __call__(self, p):
        return self.measure(p)[0]


def bleached(p, out, seed, deep):
    """The colour of old coral. `deep` is how far into a crease a point is, from 0 to 1."""
    worn, grain = fractal(p * 11, seed, 4), fractal(p * 95, seed + 1, 2)
    colour = mix("#c2b8a4", "#ece7da", 0.62 + worn * 0.45 + grain * 0.25)
    colour = mix(colour, "#8d7e69", deep * 0.8)
    colour = mix(colour, "#b9b48f", smoothstep(0.15, 0.55, fractal(p * 7, seed + 2, 3) - out[:, 2] * 0.12) * 0.38)
    return colour


def branch(draft):
    """Antler coral: each limb forks and bends towards the light."""
    random = np.random.default_rng(SEED + 4)
    rods, tips = [], []

    def grow(at, toward, thick, left, level):
        steps = 2 if level else 3
        for step in range(steps):
            toward = unit(toward + random.normal(size=3) * 0.16 + np.array([0, 0, 0.13]))
            length = (0.043 if level else 0.036) * (0.8 + random.random() * 0.45)
            then = at + toward * length
            slim = thick * (0.91 if left else 0.86)
            rods.append((at, then, thick, slim, len(rods)))
            at, thick = then, slim
            # Short side buds, as on the real thing.
            if level > 0 and random.random() < 0.28:
                side = unit(np.cross(toward, random.normal(size=3)))
                rods.append((at, at + unit(side + toward * 0.7) * thick * 2.6, thick * 0.70, thick * 0.56, len(rods)))
        if not left:
            tips.append(at)
            return
        side = unit(np.cross(toward, random.normal(size=3)) * np.array([1, 0.8, 0.45]))
        lean = 0.62 + random.random() * 0.25
        grow(at, unit(toward + side * lean), thick * 0.88, left - 1, level + 1)
        grow(at, unit(toward - side * lean), thick * 0.84, left - 1, level + 1)
        if level == 0:
            grow(at, unit(toward + np.cross(toward, side) * 0.8), thick * 0.8, left - 1, level + 1)

    for toward, thick, left in (((0.10, 0.05, 1), 0.030, 3), ((-0.9, -0.25, 0.9), 0.024, 2), ((0.85, -0.45, 0.8), 0.024, 2)):
        grow(np.array([0, 0, -0.05]), unit(toward), thick, left, 0)
    limbs = Limbs(rods, 0.012)
    spread = np.array([r[1] for r in rods])
    low, high = spread.min(0) - 0.04, spread.max(0) + 0.04
    foot = ball((0.075, 0.068, 0.036), (0, 0, -0.045))

    def solid(p):
        a, b = limbs(p), foot(p) + fractal(p * 20, SEED + 6, 2) * 0.006
        h = np.maximum(0.03 - np.abs(a - b), 0) / 0.03
        return np.minimum(a, b) - h * h * 0.03 / 4

    low[2] = min(low[2], -0.085)
    obj, p, out = carve(solid, low, high, 0.0030, 1, draft)
    _, m = limbs.measure(p)
    warp = np.stack([fractal(p * 30 + 7 * k, SEED + 7 + k, 2) for k in range(3)], -1) * 0.25
    _, _, gap = chips(p * 135 + warp, SEED + 10)
    cup = smoothstep(0.05, 0.30, gap)
    end = smoothstep(0.013, 0.009, m["thick"])
    colour = bleached(p, out, SEED + 11, (1 - cup) * 0.55)
    colour = mix(colour, "#f3efe4", end * 0.6)
    colour = mix(colour, "#a2937b", smoothstep(0.18, -0.02, p[:, 2] + 0.05) * 0.45)
    relief = (cup - 0.5) * 0.0017 + fractal(p * 18, SEED + 12, 3) * 0.0022
    p = p + out * relief[:, None]
    size = min(1, 0.41 / max(np.ptp(p[:, 0]), np.ptp(p[:, 1])))
    p = grounded(p * size, 0.05)
    return finish(obj, p, soiled(colour, p))


def maze(p, size, seed):
    """Winding ridges about `size` apart: many waves of one length, from all sides."""
    random = np.random.default_rng(seed)
    total = np.zeros(len(p))
    warped = p + np.stack([fractal(p * 9 + 5 * k, seed + k, 2) for k in range(3)], -1) * size * 0.35
    for _ in range(26):
        total += np.cos(warped @ (unit(random.normal(size=3)) * 2 * np.pi / size) + random.random() * 2 * np.pi)
    return total / np.sqrt(13)


def brain(draft):
    """Brain coral, a low dome with winding valleys. A piece has broken off its side."""
    dome = ball((0.200, 0.180, 0.165), (0, 0, 0.0))
    cuts = common(dome, below((0, 0, -1), 0.055), below((0.80, -0.62, 0.30), 0.150), below((-0.9, -0.3, -0.1), 0.185), soft=0.045)
    solid = lambda p: cuts(p) + fractal(p * 6, SEED + 20, 3) * 0.024
    obj, p, out = carve(solid, (-0.22, -0.2, -0.07), (0.22, 0.2, 0.185), 0.0030, 1, draft)
    wound = smoothstep(-0.026, -0.016, below((0.80, -0.62, 0.30), 0.150)(p) + fractal(p * 26, SEED + 21, 3) * 0.012) * smoothstep(0.55, 0.80, out @ unit((0.80, -0.62, 0.30)))
    # Broken off along no straight line.
    under = smoothstep(-0.02, -0.05, p[:, 2])
    winding = maze(p, 0.0245, SEED + 22)
    ridge = smoothstep(-0.60, 0.25, winding)
    top = smoothstep(0.7, 1.3, winding)
    live = (1 - wound) * (1 - under)
    ribs = fractal(p * 170, SEED + 25, 2)
    grain = fractal(p * 60, SEED + 26, 3)
    relief = live * ((ridge - 0.5) * 0.0068 - top * 0.0014 + ribs * 0.0008) + wound * (grain * 0.004 - 0.003) + fractal(p * 12, SEED + 27, 3) * 0.003
    colour = bleached(p, out, SEED + 28, (1 - ridge) * 1.05 * live)
    colour = mix(colour, "#f1ede1", ridge * (1 - top) * live * 0.35)
    colour = mix(colour, "#d3c7b0", wound * (0.6 + grain * 0.6))
    colour = mix(colour, "#86795f", smoothstep(0.45, 0.65, fractal(p * 34, SEED + 29, 2)) * wound * 0.6)
    p = grounded((p + out * relief[:, None]) @ turning((0, 0, 1), 20).T, 0.045)
    return finish(obj, p, soiled(colour, p))


def fan(draft):
    """A sea fan: one flat net held up by a few strong ribs."""
    random = np.random.default_rng(SEED + 42)
    rods = []

    def grow(at, angle, thick, left):
        for step in range(2 + (left > 2)):
            angle += random.normal() * 0.10
            length = 0.034 * (0.85 + random.random() * 0.4)
            then = at + np.array([np.sin(angle), 0, np.cos(angle)]) * length
            slim = max(thick * 0.88, 0.0036)
            rods.append((at, then, thick, slim, left))
            at, thick = then, slim
        if left:
            open_ = 0.30 + random.random() * 0.14
            grow(at, angle + open_, thick * 0.86, left - 1)
            grow(at, angle - open_, thick * 0.86, left - 1)

    grow(np.array([0.0, 0, -0.06]), 0.05, 0.0165, 4)
    limbs = Limbs(rods, 0.006)
    ends = np.array([r[1] for r in rods])
    middle = np.array([0.005, 0.165])

    def rim(p):
        """How far outside the outline of the fan."""
        x, z = p[:, 0] - middle[0], p[:, 2] - middle[1]
        angle = np.arctan2(x, z)
        edge = 0.172 + fractal(np.stack([np.sin(angle) * 1.6, np.cos(angle) * 1.6, angle * 0], -1), SEED + 43, 3) * 0.045
        return np.hypot(x / 1.12, z) - edge

    def net(p):
        """The strands between the ribs, longer upwards than across."""
        r, angle = np.hypot(p[:, 0], p[:, 2] + 0.12), np.arctan2(p[:, 0], p[:, 2] + 0.12)
        flat = np.stack([angle * 9.2, r * 23.0, np.full(len(p), 0.5)], -1)
        cell = np.floor(flat)
        first, second = np.full(len(p), 9.0), np.full(len(p), 9.0)
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                at = cell + np.array([i, j, 0])
                point = at + np.stack([0.15 + 0.7 * hashed(at, SEED + 45), 0.15 + 0.7 * hashed(at, SEED + 46), at[:, 0] * 0 + 0.5], -1)
                point[:, 2] = 0.5
                d = np.hypot(point[:, 0] - flat[:, 0], point[:, 1] - flat[:, 1])
                second = np.where(d < first, first, np.minimum(second, d))
                first = np.minimum(first, d)
        return (second - first) * 0.5 / 26

    def solid(p):
        # The whole fan is a little cupped.
        q = p + np.stack([p[:, 0] * 0, p[:, 0] ** 2 * 0.9 + np.sin(p[:, 2] * 11) * 0.008, p[:, 0] * 0], -1)
        strand = np.hypot(np.maximum(net(q) - 0.0008, 0), q[:, 1]) - 0.0036
        strand = np.maximum(strand, rim(q))
        a = limbs(q)
        h = np.maximum(0.005 - np.abs(a - strand), 0) / 0.005
        d = np.minimum(np.maximum(a, rim(q) - 0.006), strand) - h * h * 0.005 / 4
        base = (np.hypot(np.hypot(p[:, 0] / 1.35, p[:, 1]), (p[:, 2] + 0.060) * 1.05) - 0.046 + fractal(p * 22, SEED + 47, 3) * 0.010) * 0.8
        return np.minimum(d, base)

    obj, p, out = carve(solid, (-0.23, -0.06, -0.09), (0.23, 0.06, 0.37), 0.0024, 1, draft)
    q = p + np.stack([p[:, 0] * 0, p[:, 0] ** 2 * 0.9 + np.sin(p[:, 2] * 11) * 0.008, p[:, 0] * 0], -1)
    d, m = limbs.measure(q)
    rib = smoothstep(0.003, -0.001, d)
    grain = fractal(p * 110, SEED + 48, 2)
    broad = fractal(p * 8, SEED + 49, 3)
    colour = mix("#8d7482", "#c4adb4", 0.5 + broad * 0.6 + grain * 0.4)
    colour = mix(colour, "#e2d6ce", smoothstep(0.05, 0.5, fractal(p * 13, SEED + 50, 3) + smoothstep(0.1, 0.35, p[:, 2]) * 0.3) * 0.65)
    colour = mix(colour, "#75606c", rib * 0.45)
    colour = mix(colour, "#a59b8a", smoothstep(-0.005, -0.03, p[:, 2]) * 0.8)
    p = (p + out * (grain * 0.0007)[:, None]) @ (turning((0, 0, 1), 10) @ turning((1, 0, 0), -7)).T
    size = min(1, 0.415 / np.ptp(p[:, 0]))
    p = grounded(p * size, 0.045)
    return finish(obj, p, soiled(colour, p))


def star(draft, bends, lifts, seed):
    """Five arms, each with its own bend and lift, and rows of small knobs."""
    rods, steps, reach = [], 12, 0.205
    paths = []
    for k in range(5):
        angle = np.radians(90 + 72 * k + (3, -4, 5, -2, 1)[k])
        at, path = np.zeros(3), [np.zeros(3)]
        for s in range(steps):
            t = (s + 1) / steps
            angle += np.radians(bends[k]) / steps * (0.4 + 1.2 * t)
            slope = lifts[k] * (t**1.5)
            step = np.array([np.cos(angle) * np.cos(slope), np.sin(angle) * np.cos(slope), np.sin(slope)]) * reach * (1 + (0.04, -0.06, 0.02, 0.07, -0.03)[k]) / steps
            at = at + step
            path.append(at)
        paths.append(np.array(path))
        thick = lambda t: 0.050 * (1 - t) ** 0.85 + 0.0115
        for s in range(steps):
            rods.append((path[s], path[s + 1], thick(s / steps), thick((s + 1) / steps), k * 100 + s))
    squash = np.array([1, 1, 1.5])
    # Lower than wide, and flat beneath.
    flat = [(a * squash, b * squash, s, e, o) for a, b, s, e, o in rods]
    limbs = Limbs(flat, 0.022)
    solid = lambda p: limbs(p * squash) * 0.72
    points = np.vstack(paths)
    low, high = points.min(0) - 0.03, points.max(0) + 0.03
    low[:2] -= 0.03
    high[:2] += 0.03
    obj, p, out = carve(solid, low - 0.015, high + 0.015, 0.0030, 1, draft)
    # Where each point is on its arm: how far along, and how far to the side.
    # Measured to the line and not to the skin, or the steps between rods would show.
    lines = np.array(paths)
    nearest, arm, step, part = np.full(len(p), 9.0), np.zeros(len(p), int), np.zeros(len(p), int), np.zeros(len(p))
    for k in range(5):
        for s in range(steps):
            a, b = lines[k, s], lines[k, s + 1]
            t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1.0)
            gap = np.linalg.norm(p - a - t[:, None] * (b - a), axis=1)
            wins = gap < nearest
            nearest, part = np.where(wins, gap, nearest), np.where(wins, t, part)
            arm[wins], step[wins] = k, s
    a, b = lines[arm, step], lines[arm, step + 1]
    ahead = (b - a) / np.linalg.norm(b - a, axis=1, keepdims=True)
    along = (step + part) * reach / steps
    side = (p - a)[:, 0] * -ahead[:, 1] + (p - a)[:, 1] * ahead[:, 0]
    wide = thick(np.clip(along / reach, 0, 1))
    across = side / np.maximum(wide, 0.004)
    up = smoothstep(-0.1, 0.35, out[:, 2])

    def knobs(row, spacing, size, shift=0.0):
        """A row of rounded knobs `row` of the way to the side."""
        s = (along + shift) / spacing
        ds = (s - np.round(s)) * spacing
        dy = (np.abs(across) - row) * wide
        return np.clip(1 - (ds**2 + dy**2) / size**2, 0, 1)

    middle = knobs(0.0, 0.0165, 0.0072)
    rows = np.maximum(knobs(0.46, 0.0135, 0.0056, 0.006), knobs(0.90, 0.0125, 0.0060))
    _, pick, gap = chips(p * 105, seed + 1)
    small = smoothstep(0.1, 0.4, gap) * (1 - np.clip(middle + rows, 0, 1))
    worn, grain = fractal(p * 10, seed + 2, 4), fractal(p * 100, seed + 3, 2)
    relief = up * (middle**0.7 * 0.0058 + rows**0.7 * 0.0042 + small * 0.0016) + worn * 0.002
    # The seam below each arm, where its feet were.
    seam = smoothstep(0.0, -0.4, out[:, 2]) * smoothstep(0.32, 0.12, np.abs(across))
    relief = relief - seam * 0.007
    colour = mix("#8d5b43", "#c48f6b", 0.45 + worn * 0.6 + grain * 0.3)
    colour = mix(colour, "#6d4436", up * (1 - small) * (1 - np.clip(middle + rows, 0, 1)) * 0.38)
    colour = mix(colour, "#e6d0ae", np.clip(middle * 1.3 + rows * 1.1, 0, 1) * up * 0.85)
    colour = mix(colour, "#d8b893", small * up * 0.35)
    colour = mix(colour, "#dcc2a0", (1 - up) * 0.65)
    colour = mix(colour, "#d9bb95", smoothstep(0.6, 1.0, along / reach) * 0.45)
    colour = mix(colour, "#8a674f", seam * 0.7)
    return obj, p + out * relief[:, None], colour


def starfish(shape, draft):
    if shape == "flat":
        obj, p, colour = star(draft, (18, -26, 14, 30, -12), (0.1, -0.12, 0.30, -0.08, 0.05), SEED + 70)
        p = grounded(p @ (turning((1, 0, 0), 9) @ turning((0, 0, 1), 14)).T, 0.026)
    else:
        obj, p, colour = star(draft, (-14, 34, -12, 10, -30), (0.25, 0.30, -0.2, -0.25, 0.42), SEED + 80)
        p = grounded(p @ (turning((0, 0, 1), -14) @ turning((1, 0, 0), 62) @ turning((0, 0, 1), -8)).T, 0.055)
    size = min(1, 0.415 / max(np.ptp(p[:, 0]), np.ptp(p[:, 1])))
    p = p * size
    return finish(obj, p, soiled(colour, p, height=0.012))


def urchin(shape, draft):
    """A round, hollow shell with rows of knobs where its spines sat."""
    half = np.array([0.150, 0.150, 0.098])
    swell = lambda p: np.cos(np.arctan2(p[:, 1], p[:, 0]) * 5) * 0.0028 * np.hypot(p[:, 0], p[:, 1]) / 0.15
    globe = lambda p: ball(half)(p) - swell(p) + 0.022 * np.exp(-((np.hypot(p[:, 0], p[:, 1]) / 0.045) ** 2)) * (p[:, 2] < 0)
    inner = lambda p: globe(p) + 0.0095
    mouth = lambda p: np.hypot(p[:, 0], p[:, 1]) - (0.017 if shape == "round" else 0.015) - 0.03 * (p[:, 2] < 0)
    parts = [globe, lambda p: -inner(p), lambda p: -mouth(p)]
    if shape == "broken":
        # A piece is gone from the upper side, along the seams of its plates.
        def lost(p):
            q = unit((0.10, -0.90, 0.42))
            d = p @ q
            around = np.arctan2(p[:, 0], p @ np.cross(q, [1, 0, 0]))
            jag = np.abs((around * 7 / (2 * np.pi) * 2) % 2 - 1) * 0.013 + fractal(np.stack([np.sin(around), np.cos(around), around * 0], -1) * 1.4, SEED + 90, 2) * 0.030
            return (0.090 + jag) - d
        parts.append(lambda p: -lost(p) * 0.8)
    solid = common(*parts, soft=0.003)
    obj, p, out = carve(solid, -half - 0.01, half + 0.01, 0.0026, 1, draft)
    outside = smoothstep(-0.0065, -0.0025, globe(p))
    n = p / half
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    longitude, height = np.arctan2(n[:, 1], n[:, 0]), np.arcsin(np.clip(n[:, 2], -1, 1))
    band = np.cos(height)
    arc = height * 0.128

    def knobs(times, shift, spacing, size):
        a = (longitude - shift) * times / (2 * np.pi)
        across = (a - np.round(a)) * 2 * np.pi / times * band * 0.15
        s = arc / spacing + np.round(a) % 2 * 0.5
        size = size * np.clip(band * 1.15, 0.25, 1)
        return np.hypot(across, (s - np.round(s)) * spacing) / size

    step = 2 * np.pi / 5
    wide = np.minimum(knobs(5, step / 2 + 0.215, 0.0165, 0.0068), knobs(5, step / 2 - 0.215, 0.0165, 0.0068))
    slim = np.minimum(knobs(5, 0.135, 0.0135, 0.0050), knobs(5, -0.135, 0.0135, 0.0050))
    tiny = np.minimum(knobs(5, step / 2, 0.0100, 0.0032), knobs(5, step / 2 + 0.36, 0.0100, 0.0030))
    tiny = np.minimum(tiny, knobs(5, step / 2 - 0.36, 0.0100, 0.0030))
    knob = lambda d: np.clip(1 - d * d, 0, 1)
    raised = np.maximum.reduce([knob(wide), knob(slim) * 0.75, knob(tiny) * 0.45])
    halo = np.maximum(np.exp(-(((wide - 1.35) / 0.25) ** 2)), np.exp(-(((slim - 1.35) / 0.25) ** 2)) * 0.6)
    # Double lines of small holes run beside the narrow bands.
    fold = np.abs((longitude + step / 2) % step - step / 2)
    pores = np.exp(-(((fold - 0.235) * band * 0.15 / 0.0024) ** 2)) * smoothstep(0.1, 0.7, np.sin(arc * 2 * np.pi / 0.0062))
    seams = np.exp(-(((fold - step / 2) * band * 0.15 / 0.0012) ** 2)) + np.exp(-((fold * band * 0.15 / 0.0012) ** 2))
    grain, broad = fractal(p * 120, SEED + 92, 2), fractal(p * 8, SEED + 93, 3)
    relief = outside * (raised**0.7 * 0.0021 - halo * 0.0005 - pores * 0.0012 - seams * 0.0008) + broad * 0.0012
    main, pale, knobs_ = ("#8a6f84", "#bfa3ad", "#ecdfd8") if shape == "round" else ("#7e8a72", "#b3b79c", "#ebe6d2")
    colour = mix(main, pale, 0.45 + broad * 0.7 + grain * 0.3)
    colour = mix(colour, pale, smoothstep(0.24, 0.1, fold) * 0.55)
    colour = mix(colour, "#e4d8cc", smoothstep(0.75, 1.35, np.abs(height)) * 0.5)
    colour = mix(colour, knobs_, np.clip(raised * 1.4, 0, 1) * 0.85)
    colour = mix(colour, "#5c4a56" if shape == "round" else "#575e4c", np.clip(pores * 0.75 + seams * 0.3 + halo * 0.18, 0, 1))
    colour = mix(mix("#a99c8c", "#d9cfbf", 0.5 + broad * 0.6 + grain * 0.3), colour, outside)
    turn = turning((0, 0, 1), 15) @ turning((1, 0, 0), 34 if shape == "round" else -4) @ turning((0, 0, 1), 20 if shape == "round" else 0)
    p = grounded((p + out * relief[:, None]) @ turn.T, 0.030)
    return finish(obj, p, soiled(colour, p, height=0.015))


def detailed(look, shape, draft):
    if look == "coral":
        return {"branch": branch, "brain": brain, "fan": fan}[shape](draft)
    return {"starfish": starfish, "urchin": urchin}[look](shape, draft)


run(FAMILIES, detailed, away=1.3 if "urchin" in sys.argv else 1.6)
