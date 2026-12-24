"""
Old garden things: pots, stacked stones, ruins, bridges, gates, cottages and wells.

  python3 assets-src/build.py ornament-pot

Each is put together from parts, such as one stone or one plank. A part is a
solid (see solids.py) in its own place and turn, with a stuff it is made of.
The stuff gives relief and colour that follow the part, so that every stone
differs a little and grain runs along its plank. Moss, dirt in the corners and
the stain at the foot are laid over everything at the end.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, roughened, run, smoothstep  # noqa: E402
from solids import ball, box, carve, cut, finish, join, rod, tube, turned, turning  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "pot", "label": "Clay pot", "shapes": ["up", "tipped", "broken"], "triangles": 2600, "cage": 0.01},
    {"kind": "ornament", "look": "step", "label": "Stepping stone", "shapes": ["a", "b", "c"], "triangles": 1000, "cage": 0.012},
    {"kind": "ornament", "look": "arch", "label": "Broken arch", "shapes": ["broken"], "triangles": 3400, "cage": 0.02},
    {"kind": "ornament", "look": "wall", "label": "Old wall", "shapes": ["long", "corner"], "triangles": 3400, "cage": 0.02},
    {"kind": "ornament", "look": "block", "label": "Fallen block", "shapes": ["a", "b"], "triangles": 1800, "cage": 0.015},
    {"kind": "ornament", "look": "column", "label": "Broken column", "shapes": ["standing", "fallen"], "triangles": 3400, "cage": 0.015},
    {"kind": "ornament", "look": "cairn", "label": "Stacked stones", "shapes": ["tall", "balanced", "heap"], "triangles": 3200, "cage": 0.011},
    {"kind": "ornament", "look": "bridge", "label": "Little bridge", "shapes": ["stone", "planks"], "triangles": 3400, "cage": 0.014},
    {"kind": "ornament", "look": "gate", "label": "Garden gate", "shapes": ["red", "moon"], "triangles": 3400, "cage": 0.014},
    {"kind": "ornament", "look": "cottage", "label": "Tiny cottage", "shapes": ["thatched", "stump"], "triangles": 3400, "cage": 0.012},
    {"kind": "ornament", "look": "well", "label": "Old well", "shapes": ["roofed", "open"], "triangles": 3400, "cage": 0.012},
    {"kind": "ornament", "look": "boat", "label": "Old rowing boat", "shapes": ["beached", "wreck"], "triangles": 3400, "cage": 0.010},
]
FAR = 0.02  # Beyond this from a part, its distance no longer matters.


# Parts


class Part:
    """A solid in its own place. `reach` is half the size of a box around it, `middle` the centre of that box."""

    def __init__(self, solid, reach, stuff, by=(0, 0, 0), turns=(), middle=(0, 0, 0), tint=0.0):
        self.solid, self.stuff, self.tint = solid, stuff, tint
        self.reach, self.middle = np.broadcast_to(np.array(reach, float), 3), np.array(middle, float)
        self.by, self.turn = np.array(by, float), np.eye(3)
        for axis, degrees in turns:
            self.turn = turning(axis, degrees) @ self.turn

    def inside(self, p):
        """Where the points are, seen from the part."""
        return (p - self.by) @ self.turn

    def __call__(self, p):
        d = np.full(len(p), FAR)
        centre = self.by + self.turn @ self.middle
        spread = np.abs(self.turn) @ self.reach + FAR
        if len(p) and (p[:, 0].min() > centre[0] + spread[0] or p[:, 0].max() < centre[0] - spread[0]):
            return d
        near = np.all(np.abs(p - centre) < spread, axis=1)
        if near.any():
            d[near] = np.minimum(self.solid(self.inside(p[near])), FAR)
        return d

    def shifted(self, by=(0, 0, 0), axis=(0, 0, 1), degrees=0.0, about=(0, 0, 0)):
        """Moves a part that is already in its place, such as with the rest of a leaning post."""
        m, about = turning(axis, degrees), np.array(about, float)
        self.by, self.turn = m @ (self.by - about) + about + np.array(by, float), m @ self.turn
        return self


X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def flats(half, normals, depths, hard, round=True):
    """A stone with rounded faces: one for each normal, at a part of the half sizes."""
    half = np.array(half, float)
    n = np.array(normals, float)
    n = n / np.linalg.norm(n, axis=1, keepdims=True) / np.array(depths)[:, None]

    def value(p):
        s = p / half
        a = np.maximum(s @ n.T, 1e-9)
        if round:
            a = np.c_[a, np.maximum(np.linalg.norm(s, axis=1), 1e-9)]
        most = a.max(1)
        w = (a / most[:, None]) ** hard
        return most * w.sum(1) ** (1 / hard), a, most, w, s

    def field(p):
        v, a, most, w, s = value(p)
        # The slope of v, to turn it into a distance.
        g = w / a * (most * w.sum(1) ** (1 / hard) / w.sum(1))[:, None]
        slope = g[:, : len(n)] @ (n / half)
        if round:
            slope = slope + (g[:, -1] / a[:, -1])[:, None] * s / half
        return (v - 1) / np.maximum(np.linalg.norm(slope, axis=1), 1e-6)

    def skin(directions):
        p = directions * half
        return p / value(p)[0][:, None]

    field.skin = skin
    return field


def pebble(half, seed, planes=10, hard=9, near=0.74):
    random = np.random.default_rng(seed)
    return flats(half, random.normal(size=(planes, 3)), near + random.random(planes) * 0.3, hard)


def block(half, seed, rough=0.07, hard=22, corners=0.8):
    """A squared stone, not quite true, with some of its corners knocked off."""
    random = np.random.default_rng(seed)
    faces = np.vstack([np.eye(3), -np.eye(3)]) + random.normal(size=(6, 3)) * rough
    tips = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) + random.normal(size=(8, 3)) * 0.35
    depths = np.r_[1 - random.random(6) * rough, corners * 1.73 * (0.82 + random.random(8) * 0.25)]
    return flats(half, np.vstack([faces, tips]), depths, hard, round=False)


def directions(count=1500):
    k = np.arange(count) + 0.5
    z, a = 1 - 2 * k / count, k * 2.399963
    r = np.sqrt(1 - z * z)
    return np.stack([r * np.cos(a), r * np.sin(a), z], -1)


def drop(part, parts, sink=0.003, ground=None, top=0.6):
    """Lets a stone down until it rests on the others. `ground` is the height it stops at if it misses them."""
    skin = part.solid.skin(directions()) @ part.turn.T
    low, high = -skin[:, 2].max() if ground is None else ground - skin[:, 2].min(), top

    def touches(z):
        p = skin + [part.by[0], part.by[1], z]
        return any((other(p) < -sink).any() for other in parts)

    z = high
    while z > low and not touches(z):
        z -= 0.004
    part.by[2] = max(z, low)
    return part


# Stuffs. Each gives the relief and the colour of its points.


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def stone(dark="#55564f", light="#a3a196", lichen=0.5, warm=0.12, rough=1.0, streaks=0.0):
    dark, light = linear(dark), linear(light)

    def stuff(c):
        q = c["q"] + c["part"][:, None] * 1.37
        worn, grain = fractal(q * 22, 11, 4), fractal(q * 95, 12, 3)
        speck = fractal(q * 210, 13, 1)
        pits = smoothstep(0.3, 0.6, fractal(q * 46, 14, 3))
        tone = 0.52 + worn * 0.38 + grain * 0.26 + speck * 0.14 - pits * 0.26 + c["tint"] * 0.3 + c["edge"] * 0.35 - c["hollow"] * 0.3
        colour = mix(dark, light, tone) * (1 + (c["tint"] * warm + fractal(q * 7, 15, 2) * 0.1)[:, None] * np.array([1.0, 0.15, -0.9]))
        # Rain leaves dark runs down the sides.
        runs = smoothstep(0.0, 0.5, fractal(c["p"] * np.array([34, 34, 4]), 17, 3) + 0.1) * (1 - np.abs(c["up"])) * streaks
        colour = mix(colour, dark * 0.55, runs)
        spots = smoothstep(0.30, 0.42, fractal(c["p"] * 24, 16, 3) + c["up"] * 0.1) * lichen
        colour = mix(colour, linear("#b7b69c"), spots)
        return (worn * 0.0024 + grain * 0.0009 - pits * 0.002) * rough + spots * 0.0006, colour

    stuff.mossy = 1.0
    return stuff


def clay(c):
    """Terracotta, with lime that has come out of it in pale tide marks."""
    q = c["q"]
    r = np.hypot(q[:, 0], q[:, 1])
    grain, blotch = fractal(q * 120, 21, 2), fractal(q * 11, 22, 4)
    turning_marks = fractal(np.stack([q[:, 2] * 260, r * 20, q[:, 2] * 0], -1), 23, 2)
    colour = mix(linear("#6f4837"), linear("#a97a60"), 0.5 + blotch * 0.45 + grain * 0.22 + turning_marks * 0.12 + c["edge"] * 0.4 - c["hollow"] * 0.4)
    band = fractal(q * np.array([9, 9, 15]), 24, 4)
    lime = smoothstep(0.02, 0.42, band + 0.1 + 0.12 * np.sin(q[:, 2] * 40 + blotch * 2)) * (0.55 + 0.45 * smoothstep(-0.3, 0.3, fractal(q * 60, 25, 3)))
    colour = mix(colour, linear("#c9bca8"), lime * 0.8)
    damp = smoothstep(0.1, 0.5, fractal(q * np.array([13, 13, 5]), 26, 3))
    colour = mix(colour, linear("#54402f"), damp * 0.5)
    chip = smoothstep(0.35, 0.6, fractal(q * 34, 27, 3))
    return grain * 0.0006 + blotch * 0.0010 + turning_marks * 0.0005 - chip * 0.0012 + lime * 0.0005, colour


clay.mossy = 0.7


def soil(c):
    p = c["p"]
    lumps, grain = fractal(p * 45, 31, 3), fractal(p * 150, 32, 2)
    crumbs = smoothstep(0.35, 0.6, fractal(p * 110, 33, 1))
    colour = mix(linear("#231a14"), linear("#5a4433"), 0.4 + lumps * 0.5 + grain * 0.4)
    return lumps * 0.006 + grain * 0.0025 + crumbs * 0.002, mix(colour, linear("#8d7a63"), crumbs * 0.35)


soil.mossy = 0.8


# Putting it together


def assemble(parts, draft, soft=0.003, fine=0.0034, moss=0.0, stain=0.5, shift=None, seed=7, wet=0.03, size=1.0):
    """
    `moss` from -0.5 (none) to 0.5 (much). `shift` moves the points before measuring, to bend the whole.

    A stuff may say how rough it is, by putting "rough" into what it is given, for families with "shine".
    A part may have `care` from 0 to 1, or a function of its points that gives it, for scripts that share out the triangles by it (see hearth.py).
    """
    warp = lambda p: (shift(p) if shift else p) / size
    joined = join(*parts, soft=soft)
    whole = lambda p: joined(warp(p)) * size
    corners = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)])
    around = np.vstack([part.by + (part.middle + corners * part.reach) @ part.turn.T for part in parts])
    around *= size
    low, high = np.maximum(around.min(0) - 0.01, (-0.42, -0.42, -0.06)), np.minimum(around.max(0) + 0.01, (0.42, 0.42, 1.0))
    obj, p, out = carve(whole, low, high, fine, 1, draft)
    at = warp(p)

    # Which part each point belongs to, and how near the next one is.
    first, second, owner = np.full(len(p), FAR), np.full(len(p), FAR), np.zeros(len(p), int)
    for k, part in enumerate(parts):
        d = part(at) * size
        closer = d < first
        second = np.where(closer, first, np.minimum(second, d))
        first, owner = np.where(closer, d, first), np.where(closer, k, owner)
    joint = smoothstep(0.007, 0.0, second)
    step = 0.006
    edge = np.clip((whole(p - out * step) + step) / step, 0, 1) * (1 - joint)
    hollow = np.maximum(np.clip((step - whole(p + out * step)) / step, 0, 1), joint)

    relief, colour, mossy, rough = np.zeros(len(p)), np.zeros((len(p), 3)), np.zeros(len(p)), np.full(len(p), 0.88)
    q, inward = np.empty_like(p), np.empty_like(p)
    for k, part in enumerate(parts):
        mine = owner == k
        q[mine], inward[mine] = part.inside(at[mine]), out[mine] @ part.turn
    tint = np.array([part.tint for part in parts])[owner]
    kinds = {id(part.stuff): part.stuff for part in parts}
    stuffs = np.array([id(part.stuff) for part in parts])[owner]
    for name, stuff in kinds.items():
        m = stuffs == name
        if m.any():
            c = dict(p=p[m], q=q[m], n=inward[m], up=out[m, 2], edge=edge[m], hollow=hollow[m], tint=tint[m], part=owner[m])
            relief[m], colour[m] = stuff(c)
            mossy[m] = getattr(stuff, "mossy", 0.5)
            rough[m] = c.get("rough", 0.88)

    colour *= (1 - 0.35 * hollow * (1 - np.clip(relief * 100, 0, 1)))[:, None]
    # Moss sits on what faces up and creeps along the joints.
    up = out[:, 2]
    where = fractal(p * 9, seed + 5, 4) * 1.2 + up * 0.42 + hollow * 0.22 + smoothstep(0.10, 0.0, p[:, 2]) * 0.16 + moss - (1 - mossy) * 0.4
    cover = smoothstep(0.52, 0.72, where) * (mossy > 0)
    tufts, cushion = fractal(p * 130, seed + 6, 2) * 0.5 + 0.5, fractal(p * 38, seed + 7, 2) * 0.5 + 0.5
    green = mix(linear("#212c17"), linear("#606e42"), tufts * 0.7 + cushion * 0.6 - 0.2)
    colour += (green - colour) * cover[:, None]
    relief = relief * (1 - cover * 0.6) + cover * (0.002 + tufts * 0.003 + cushion * 0.004)
    dirt = smoothstep(wet + 0.03, wet - 0.05, p[:, 2] + fractal(p * 14, seed + 8, 3) * 0.035) * stain
    colour = mix(colour, linear("#3f2f24"), dirt)
    obj = finish(obj, p + out * relief[:, None], colour)
    roughened(obj.data, np.clip(rough + (0.95 - rough) * np.maximum(cover, dirt * 0.8), 0.06, 1))
    if any(hasattr(part, "care") for part in parts):
        care, group = np.empty(len(p)), obj.vertex_groups.new(name="fewer")
        for k, part in enumerate(parts):
            much = getattr(part, "care", 0.4)
            care[owner == k] = much(q[owner == k]) if callable(much) else much
        care = np.round(care, 1)
        for value in np.unique(care):
            group.add(np.flatnonzero(care == value).tolist(), float(1 - 0.8 * value), "REPLACE")
    return obj


# Pots


def pot_wall():
    outer = turned([(0.094, 0.0), (0.134, 0.200), (0.151, 0.206), (0.158, 0.262), (0.158, 0.268)], 0.004)
    inner = turned([(0.080, 0.014), (0.121, 0.205), (0.138, 0.235), (0.142, 0.30)])
    return cut(outer, inner, soft=0.005)


def crack(p, seed, size=0.02):
    return fractal(p * 16, seed, 3) * size


def upright():
    def solid(p):
        # A bite out of the rim.
        bite = np.linalg.norm((p - [0.13, -0.10, 0.285]) / [1, 1, 0.8], axis=1) - 0.042 + crack(p, 41, 0.014)
        return np.maximum(pot_wall()(p), -bite)

    tilt = [(X, 3.5), (Y, -4)]
    pot = Part(solid, (0.17, 0.17, 0.14), clay, (0, 0, -0.022), tilt, (0, 0, 0.135))
    fill = Part(ball((0.137, 0.137, 0.03), (0, 0, 0.205)), (0.14, 0.14, 0.04), soil, (0, 0, -0.022), tilt, (0, 0, 0.205))
    chip = Part(block((0.030, 0.019, 0.006), 5), 0.04, clay, (0.155, -0.145, 0.004), [(X, 12), (Z, 35)])
    return dict(parts=[pot, fill, chip], size=0.76, moss=0.05, wet=0.045)


def tipped():
    lie = [(X, 98), (Z, -28)]
    by = np.array([0.05, 0.115, 0.128])
    pot = Part(pot_wall(), (0.17, 0.17, 0.14), clay, by, lie, (0, 0, 0.135))
    out = turning(Z, -28) @ [0, -1, 0]
    mouth = by + out * 0.25
    # The soil has run out over the lip and lies in a fan.
    heap = Part(ball((0.125, 0.12, 0.062)), (0.13, 0.13, 0.07), soil, mouth * [1, 1, 0] + out * 0.005 + [0, 0, -0.006])
    inner = Part(ball((0.11, 0.17, 0.05)), (0.12, 0.18, 0.06), soil, (by + out * 0.13) * [1, 1, 0] + [0, 0, 0.028], [(Z, -28)])
    clods = [Part(pebble((s, s * 0.9, s * 0.7), k), 0.03, soil, (x, y, 0.002)) for k, (x, y, s) in enumerate([(-0.19, -0.13, 0.014), (0.05, -0.19, 0.017), (-0.06, -0.20, 0.010)])]
    return dict(parts=[pot, inner, heap, *clods], size=0.74, moss=0.02, wet=0.035)


def shard(seed, at, height, size, by, turns, tint=0.0):
    """A piece of the wall, taken from around the angle `at` and laid down with its outer face up."""
    a = np.radians(at)
    r = 0.099 + height * 0.2 + (0.018 if height > 0.2 else 0)
    centre = np.array([r * np.cos(a), r * np.sin(a), height])
    wall = pot_wall()
    random = np.random.default_rng(seed)
    n = 5
    angles = np.sort(np.arange(n) * 2 * np.pi / n + random.random(n) * 0.8)
    reach = size * (0.75 + random.random(n) * 0.4)
    side = np.array([-np.sin(a), np.cos(a), 0])
    face = np.array([np.cos(a), np.sin(a), -0.1])

    def solid(p):
        p = p + centre
        q = np.stack([(p - centre) @ side, p[:, 2] - height], -1)
        flat = np.max(q @ np.stack([np.cos(angles), np.sin(angles)]) - reach, axis=1) + crack(p, seed, 0.008)
        behind = -(p - centre) @ face - 0.05
        return np.maximum.reduce([wall(p), flat, behind])

    lay = [(Z, -at), (Y, -90)]
    return Part(solid, size * 1.5, clay, by, lay + list(turns), tint=tint)


def broken():
    def solid(p):
        a = np.arctan2(p[:, 1], p[:, 0])
        # The wall has gone from the front, low in the middle of the gap.
        away = np.abs((a + np.radians(62) + np.pi) % (2 * np.pi) - np.pi)
        line = 0.045 + 0.26 * smoothstep(0.15, 1.35, away) ** 1.1 + 0.022 * np.sign(np.sin(a * 5 + 1)) * smoothstep(1.4, 0.9, away) + crack(p, 44, 0.022)
        return np.maximum(pot_wall()(p), (p[:, 2] - line) * 0.7)

    tilt = [(X, 7), (Y, 6)]
    pot = Part(solid, (0.17, 0.17, 0.14), clay, (-0.02, 0.045, -0.026), tilt, (0, 0, 0.135))
    fill = Part(ball((0.115, 0.115, 0.075), (0, 0.02, 0.05)), (0.12, 0.12, 0.08), soil, (-0.02, 0.045, -0.02), tilt, (0, 0.02, 0.05))
    spill = Part(ball((0.10, 0.075, 0.028)), (0.11, 0.09, 0.035), soil, (0.04, -0.085, -0.004), [(Z, 25)])
    shards = [
        shard(3, -60, 0.225, 0.058, (0.115, -0.130, 0.018), [(X, 14), (Z, 20)]),
        shard(4, 20, 0.12, 0.046, (-0.085, -0.150, 0.012), [(Y, -16), (Z, 60)]),
        shard(6, 90, 0.10, 0.036, (0.015, -0.168, 0.016), [(X, 28), (Z, -35)]),
    ]
    return dict(parts=[pot, fill, spill, *shards], size=0.74, moss=0.06, wet=0.035)


# Worn limestone

LIME = stone("#837b69", "#d2c9b4", 0.35, 0.05, 1.25, 0.5)
CORE = stone("#453f35", "#7a7161", 0.0)


def ashlar(size, seed, by, turns=(), rough=0.03, corners=0.92, stuff=LIME, hard=48):
    """One squared block. `size` is its whole size."""
    random = np.random.default_rng(seed)
    half = np.array(size) / 2
    wobble = [(X, random.uniform(-1.3, 1.3)), (Y, random.uniform(-1.3, 1.3)), (Z, random.uniform(-2, 2))]
    return Part(block(half, seed, rough * 0.6, hard, corners), half * 1.12, stuff, by, wobble + list(turns), tint=random.uniform(-0.9, 0.9))


def slab(half, seed, sides, hard=20, turns=(), by=(0, 0, 0), stuff=None, tint=0.0):
    """A flat stone with a level top."""
    random = np.random.default_rng(seed)
    a = (np.arange(sides) + random.uniform(-0.28, 0.28, sides)) * 2 * np.pi / sides
    normals = np.vstack([np.stack([np.cos(a), np.sin(a), random.uniform(-0.15, 0.05, sides)], -1), [Z, (0, 0, -1)]])
    return Part(flats(half, normals, np.r_[random.uniform(0.80, 0.97, sides), 1, 1], hard, round=False), np.array(half) * [1.2, 1.2, 1.1], stuff or PAVING, by, turns, tint=tint)


PAVING = stone("#5b5a52", "#a8a294", 0.45, 0.12, 0.9)


def step_a():
    return dict(parts=[slab((0.128, 0.100, 0.036), 3, 7, 13, by=(0, 0, 0.004))], moss=-0.07, wet=0.01, seed=9)


def step_b():
    """A cut slab, broken across, with moss in the break."""
    whole = block((0.124, 0.092, 0.035), 14, 0.05, 20, 0.86)
    line = lambda p: p[:, 0] * 0.86 + p[:, 1] * 0.5 - 0.034 + fractal(p * [22, 22, 6], 61, 3) * 0.018
    left = Part(lambda p: np.maximum(whole(p), line(p) + 0.003), (0.14, 0.11, 0.045), PAVING, (0, 0, 0.004), [(Z, 6)], tint=0.3)
    right = Part(lambda p: np.maximum(whole(p), 0.003 - line(p)), (0.14, 0.11, 0.045), PAVING, (0.004, 0.001, 0.0015), [(Y, 1.5), (Z, 4)], tint=0.1)
    return dict(parts=[left, right], moss=-0.05, wet=0.01, seed=23, soft=0.001)


def step_c():
    """A long one with a small one beside it."""
    parts = [slab((0.106, 0.084, 0.034), 27, 6, 15, [(Z, 20)], (-0.026, 0.012, 0.005)), slab((0.046, 0.036, 0.030), 8, 5, 13, [(Z, 70)], (0.092, -0.058, -0.001), tint=0.8)]
    return dict(parts=parts, moss=-0.06, wet=0.01, seed=31)


def arch():
    random, parts = np.random.default_rng(12), []
    spring, inner, thick, deep = 0.47, 0.215, 0.135, 0.19
    left, right = -inner - thick / 2 - 0.012, inner + thick / 2 + 0.012

    def pier(x, heights, seed):
        z = -0.05
        for k, tall in enumerate(heights):
            wide = 0.158 + (0.028 if k == 0 else random.uniform(-0.008, 0.008))
            by = (x + random.uniform(-0.005, 0.005), random.uniform(-0.006, 0.006), z + tall / 2)
            if k % 2 and k != len(heights) - 1:
                # Every other course is of two stones.
                part = random.uniform(0.42, 0.58)
                for side, share in ((-1, part), (1, 1 - part)):
                    middle = by[0] + side * wide / 2 * (1 - share)
                    parts.append(ashlar((wide * share, deep, tall), seed + k * 2 + (side > 0), (middle, by[1] + side * 0.003, by[2])))
            else:
                parts.append(ashlar((wide, deep + (0.03 if k == 0 else 0), tall), seed + k * 2, by))
            z += tall
        return z

    top = pier(left, [0.12, 0.10, 0.115, 0.09, 0.105], 400)
    parts.append(ashlar((0.198, deep + 0.035, 0.042), 431, (left + 0.004, 0, top + 0.02)))  # the ledge it springs from
    pier(right, [0.115, 0.105, 0.09], 440)
    parts.append(ashlar((0.10, 0.13, 0.07), 463, (right + 0.018, 0.02, 0.288), [(Y, 9), (Z, 14)], 0.12, 0.7))
    # The ring still stands to a little past its top.
    count, r = 11, inner + thick / 2
    base = top + 0.042
    for k in range(7):
        a = np.pi * (1 - (k + 0.5) / count)
        long = np.pi * (r + 0.02) / count
        grow = 0.012 if k == 5 else random.uniform(-0.005, 0.005)
        by = np.array([(r + grow / 2) * np.cos(a), random.uniform(-0.005, 0.005), base + (r + grow / 2) * np.sin(a)])
        parts.append(ashlar((thick + grow, deep - 0.006, long), 480 + k, by, [(Y, -np.degrees(a) + (2.5 if k == 6 else 0))], 0.03, 0.94 if k < 6 else 0.84))
    # What is left of the wall above the ring holds it up.
    for k, (x, z, wide, tall) in enumerate([(-0.352, 0.580, 0.10, 0.10), (-0.342, 0.675, 0.115, 0.09), (-0.318, 0.762, 0.13, 0.085), (-0.262, 0.842, 0.15, 0.07), (-0.10, 0.893, 0.13, 0.055)]):
        parts.append(ashlar((wide, deep - 0.02, tall), 500 + k, (x, 0.004, z), (), 0.06, 0.88))
    # Two that fell.
    parts.append(ashlar((0.13, 0.115, 0.10), 520, (0.075, -0.045, 0.022), [(X, 17), (Y, 12), (Z, 32)], 0.08, 0.76))
    parts.append(ashlar((0.075, 0.065, 0.055), 527, (-0.09, 0.05, 0.004), [(X, -14), (Z, -25)], 0.14, 0.68))
    return dict(parts=parts, moss=0.05, soft=0.002, fine=0.0046, wet=0.05)


def courses(random, long, deep, height, seed, place, z=-0.05):
    """A stretch of wall. `height(u)` is how high it still stands at u along it, and `place(u, z)` where that is."""
    parts, row = [], 0
    while z < 0.5:
        tall = random.uniform(0.058, 0.082)
        u = -long / 2
        while u < long / 2 - 0.02:
            # Every other row begins with a short stone, so that the joints do not line up.
            wide = random.uniform(0.052, 0.07) if row % 2 and u == -long / 2 else random.uniform(0.085, 0.155)
            if long / 2 - u - wide < 0.05:
                wide = long / 2 - u
            middle = u + wide / 2
            if z + tall * 0.6 < height(middle):
                by, turn = place(middle + random.uniform(-0.002, 0.002), z + tall / 2, random.uniform(-0.006, 0.006))
                open_top = z + tall * 1.6 > height(middle)
                turns = [(Y, random.uniform(-5, 5) * open_top), (Z, turn + random.uniform(-4, 4) * open_top)]
                parts.append(ashlar((wide, deep * random.uniform(0.92, 1.06), tall), seed + len(parts), by, turns, 0.06, 0.93))
            u += wide
        z += tall
        row += 1
    return parts


def wall_long():
    random = np.random.default_rng(5)
    height = lambda u: 0.335 - 0.20 * smoothstep(-0.02, 0.36, u) - 0.05 * smoothstep(-0.28, -0.40, u) + 0.03 * np.sin(u * 23)
    parts = courses(random, 0.76, 0.15, height, 600, lambda u, z, out: ((u, 0.02 + out, z), 0))
    parts.append(Part(box((0.36, 0.055, 0.055), round=0.01), (0.37, 0.06, 0.06), CORE, (0, 0.02, 0.02)))
    parts.append(Part(box((0.20, 0.052, 0.12), round=0.01), (0.21, 0.06, 0.13), CORE, (-0.15, 0.02, 0.10)))
    parts.append(ashlar((0.11, 0.085, 0.07), 690, (0.285, -0.105, 0.012), [(X, 16), (Z, 24)], 0.12, 0.74))
    parts.append(ashlar((0.065, 0.055, 0.045), 694, (0.16, -0.10, 0.004), [(Y, 14), (Z, -30)], 0.14, 0.7))
    return dict(parts=parts, moss=0.08, soft=0.002, fine=0.0044, wet=0.05)


def wall_corner():
    random = np.random.default_rng(8)
    back = lambda u: 0.42 - 0.26 * smoothstep(-0.12, 0.30, u) + 0.03 * np.sin(u * 27)
    side = lambda u: 0.40 - 0.27 * smoothstep(0.12, -0.14, u) + 0.02 * np.sin(u * 31)
    parts = courses(random, 0.60, 0.13, back, 700, lambda u, z, out: ((u, 0.155 + out, z), 0))
    parts += courses(random, 0.31, 0.13, side, 760, lambda u, z, out: ((-0.235 + out, u - 0.065, z), 90), z=-0.045)
    parts.append(Part(box((0.27, 0.045, 0.06), round=0.01), (0.28, 0.05, 0.07), CORE, (0, 0.155, 0.03)))
    parts.append(Part(box((0.045, 0.14, 0.06), round=0.01), (0.05, 0.15, 0.07), CORE, (-0.235, -0.04, 0.03)))
    parts.append(Part(box((0.10, 0.045, 0.14), round=0.01), (0.11, 0.05, 0.15), CORE, (-0.16, 0.155, 0.16)))
    parts.append(ashlar((0.12, 0.09, 0.075), 795, (0.02, -0.02, 0.014), [(X, -15), (Y, 10), (Z, 38)], 0.12, 0.74))
    parts.append(ashlar((0.06, 0.05, 0.045), 799, (0.16, 0.015, 0.002), [(Y, -12), (Z, 10)], 0.14, 0.7))
    return dict(parts=parts, moss=0.08, soft=0.002, fine=0.0044, wet=0.05)


def block_a():
    """One big block, half sunk, with the slot it was once lifted by."""
    body = block((0.125, 0.085, 0.080), 41, 0.06, 26, 0.84)
    slot = box((0.024, 0.009, 0.03), (0.01, 0.0, 0.082), 0.003)
    broken_off = lambda p: 0.115 - p @ np.array([0.72, -0.45, 0.53]) + fractal(p * 18, 71, 3) * 0.022
    part = Part(lambda p: np.maximum(cut(body, slot, soft=0.004)(p), -broken_off(p)), (0.14, 0.10, 0.09), LIME, (0, 0, 0.052), [(X, 7), (Y, -11), (Z, 18)])
    chip = Part(pebble((0.034, 0.026, 0.018), 72, 12, 24, 0.62), 0.036, LIME, (0.115, -0.105, 0.004), [(Z, 30)], tint=0.5)
    return dict(parts=[part, chip], moss=0.02, wet=0.03)


def block_b():
    """Two pieces of a cornice, one fallen against the other."""

    def moulded(half, seed):
        plain = block(half, seed, 0.03, 44, 0.93)
        w, h = half[1], half[2]
        hollow = lambda p: 0.026 - np.hypot(p[:, 1] + w, p[:, 2] + h * 0.35)
        notch = lambda p: np.minimum(-w + 0.012 - p[:, 1], 0.010 - np.abs(p[:, 2] - h * 0.42))
        end = lambda p: p[:, 0] - half[0] * 0.8 + fractal(p * 12, seed, 3) * 0.026
        return lambda p: np.maximum.reduce([plain(p), hollow(p), notch(p), end(p)])

    low = Part(moulded((0.115, 0.066, 0.056), 81), (0.13, 0.08, 0.07), LIME, (-0.01, 0.045, 0.034), [(X, -6), (Y, 4), (Z, -10)])
    plain = block((0.088, 0.058, 0.050), 86, 0.03, 44, 0.92)
    broken_end = lambda p: p @ np.array([0.93, 0.2, 0.3]) - 0.066 + fractal(p * 13, 87, 3) * 0.024
    up = Part(lambda p: np.maximum(plain(p), broken_end(p)), (0.10, 0.07, 0.06), LIME, (0.045, -0.055, 0.052), [(X, 30), (Y, -9), (Z, 24)], tint=0.5)
    return dict(parts=[low, up], moss=0.02, wet=0.035)


def drum(radius, narrow, half, flutes=16):
    """A fluted piece of a column around the upright axis."""

    def field(p):
        a = np.arctan2(p[:, 1], p[:, 0])
        r = np.hypot(p[:, 0], p[:, 1])
        size = radius + (narrow - radius) * (p[:, 2] + half) / (2 * half)
        side = (r - size + 0.0115 * np.abs(np.cos(a * flutes / 2)) ** 0.8) * 0.85
        ends = np.abs(p[:, 2]) - half
        return np.maximum(side, ends) + 0.004 * smoothstep(-0.010, 0.0, side) * smoothstep(-0.010, 0.0, ends)

    return field


def gash(solid, *cuts):
    """Broken faces: each is the way it faces, how far out it is, and a seed."""

    def field(p):
        d = solid(p)
        for way, depth, seed in cuts:
            way = np.array(way, float) / np.linalg.norm(way)
            d = np.maximum(d, (p @ way - depth + fractal(p * 11, seed, 3) * 0.030) * 0.85)
        return d

    return field


def column_standing():
    foot = [
        Part(block((0.142, 0.142, 0.036), 91, 0.03, 26, 0.9), 0.16, LIME, (0, 0, -0.012), [(Z, 3)], tint=-0.3),
        Part(turned([(0.112, 0.0), (0.124, 0.010), (0.124, 0.022), (0.112, 0.032), (0.102, 0.036), (0.100, 0.046), (0.110, 0.052), (0.110, 0.064), (0.098, 0.072)], 0.002), (0.13, 0.13, 0.05), LIME, (0, 0, 0.020), (), (0, 0, 0.036), 0.1),
    ]
    shaft = [
        Part(drum(0.098, 0.095, 0.115), (0.11, 0.11, 0.12), LIME, (0, 0, 0.205), (), tint=0.2),
        Part(drum(0.095, 0.092, 0.110), (0.11, 0.11, 0.12), LIME, (0.004, -0.002, 0.430), [(Z, 4)], tint=-0.5),
        Part(gash(drum(0.092, 0.089, 0.15), ((0.62, -0.25, 0.75), 0.045, 93), ((0.9, 0.5, 0.2), 0.082, 94)), (0.11, 0.11, 0.16), LIME, (-0.002, 0.002, 0.690), [(Z, -3)], tint=0.4),
    ]
    for part in foot + shaft:
        part.shifted(axis=(0.4, 1, 0), degrees=-2.2)
    fallen = Part(gash(drum(0.09, 0.09, 0.05), ((1, 0.2, 0.3), 0.012, 95)), 0.1, LIME, (0.165, -0.130, 0.012), [(X, 76), (Y, 40), (Z, 40)], tint=0.2)
    chip = ashlar((0.06, 0.045, 0.04), 97, (-0.13, -0.15, 0.0), [(X, 12), (Z, 40)], 0.14, 0.7)
    return dict(parts=foot + shaft + [fallen, chip], moss=0.03, soft=0.002, fine=0.0042, wet=0.05)


def column_fallen():
    lay = lambda turn, roll: [(Z, roll), (Y, 90), (Z, turn)]
    parts = [
        Part(drum(0.094, 0.091, 0.105), (0.10, 0.10, 0.11), LIME, (-0.235, 0.035, 0.062), lay(7, 10), tint=0.2),
        Part(gash(drum(0.092, 0.089, 0.12), ((0.3, 0.3, 1), 0.075, 103)), (0.10, 0.10, 0.13), LIME, (0.015, 0.045, 0.055), lay(-9, 33), tint=-0.5),
        # The head of the column, thrown clear and half sunk.
        *together(
            [
                Part(turned([(0.080, -0.075), (0.083, -0.03), (0.090, -0.026), (0.090, -0.018), (0.086, -0.014), (0.118, 0.018)], 0.002), (0.13, 0.13, 0.08), LIME, tint=0.3),
                Part(block((0.127, 0.127, 0.021), 104, 0.02, 44, 0.93), 0.15, LIME, (0, 0, 0.038), tint=0.1),
            ],
            (0.258, -0.045, 0.062), (Y, 14), (X, -27), (Z, 16),
        ),
        ashlar((0.075, 0.06, 0.05), 105, (0.10, -0.105, 0.004), [(X, 14), (Z, 30)], 0.14, 0.7),
        Part(pebble((0.035, 0.028, 0.02), 106, 12, 24, 0.62), 0.036, LIME, (-0.09, -0.095, 0.0), tint=-0.4),
    ]
    return dict(parts=parts, moss=0.04, soft=0.002, fine=0.0042, wet=0.05)


# Stacked stones

FIELD = stone("#56554e", "#a5a093", 0.55)


def pile(stones, seed, stuff=FIELD, sink=0.004):
    random, parts = np.random.default_rng(seed), []
    for k, (half, x, y, lean, turn) in enumerate(stones):
        solid = pebble(half, seed + k * 13, 11, 9, 0.78)
        part = Part(solid, np.array(half) * 1.05, stuff, (x, y, 0), [(X, lean), (Z, turn)], tint=random.uniform(-0.8, 0.8))
        parts.append(drop(part, parts, sink, ground=-0.035 if k == 0 else 0.0))
    return parts


def tall():
    stones = [
        ((0.165, 0.140, 0.062), 0, 0, 2, 15), ((0.118, 0.108, 0.046), 0.018, 0.0, -4, 60), ((0.098, 0.080, 0.050), -0.012, 0.008, 6, -20),
        ((0.082, 0.070, 0.032), 0.010, -0.004, -5, 40), ((0.058, 0.052, 0.034), -0.004, 0.004, 6, 100), ((0.046, 0.036, 0.021), 0.006, 0.0, -8, 10),
        ((0.024, 0.021, 0.018), 0.0, 0.0, 5, 0),
    ]
    return dict(parts=pile(stones, 101), moss=-0.02, soft=0.002)


def balanced():
    """A long stone on its end on a boulder, with a tilted one on top."""
    stones = [
        ((0.170, 0.145, 0.088), 0, 0, 3, 30), ((0.076, 0.060, 0.125), 0.020, 0.0, 9, 70), ((0.088, 0.074, 0.050), 0.004, 0.0, -13, 80),
        ((0.052, 0.044, 0.026), -0.006, 0.004, 9, 50), ((0.026, 0.024, 0.020), -0.002, 0.0, 0, 20),
    ]
    return dict(parts=pile(stones, 211), moss=-0.02, soft=0.002)


def heap():
    """The broad kind that walkers add a stone to."""
    random, parts = np.random.default_rng(31), []
    for k in range(30):
        size = 0.074 - 0.034 * (k / 29) ** 0.8
        half = size * np.array([1.12, 0.92, 0.62]) * random.uniform(0.82, 1.12, 3)
        solid, tint = pebble(half, 300 + k, 14, 20, 0.66), random.uniform(-1, 1)
        best = None
        # Of a few places, it takes the one where it comes to lie lowest for how far in that is.
        for attempt in range(16):
            a, r = random.uniform(0, 2 * np.pi), 0.165 * np.sqrt(random.random()) * (1 - 0.62 * max(k - 9, 0) / 21)
            if k < 9:
                a, r = k * 2 * np.pi / 8, 0.140 * (k < 8)
            part = Part(solid, half, FIELD, (r * np.cos(a), r * np.sin(a), 0), [(X, random.uniform(-12, 12)), (Y, random.uniform(0, 18)), (Z, np.degrees(a))], tint=tint)
            drop(part, parts, 0.009, ground=-0.03, top=0.5) if k >= 9 else part.by.__setitem__(2, 0.006)
            cost = part.by[2] + 0.30 * r
            if best is None or cost < best[0]:
                best = cost, part
        parts.append(best[1])
    return dict(parts=parts, moss=0.04, soft=0.001)


# Wood, straw, plaster and what is seen through a window


def wood(dark="#4a3f34", light="#9c8d78", paint=None, worn=0.0):
    """Old wood with its grain along x. `paint` is what is left of a colour on it, less for a higher `worn`."""
    dark, light = linear(dark), linear(light)

    def stuff(c):
        q = c["q"] + c["part"][:, None] * 0.731
        sway = fractal(q * np.array([6, 14, 14]), 51, 2)[:, None] * np.array([0, 0.007, 0.007])
        grain = fractal((q + sway) * np.array([7, 85, 85]), 52, 3)
        lines = fractal((q + sway) * np.array([5, 210, 210]), 53, 1)
        crack = smoothstep(0.80, 0.95, fractal((q + sway) * np.array([4, 30, 30]), 54, 2, ridged=True))
        end = smoothstep(0.6, 0.85, np.abs(c["n"][:, 0]))
        blotch = fractal(c["p"] * 14, 55, 3)
        tone = 0.5 + grain * 0.5 + lines * 0.22 + blotch * 0.2 + c["tint"] * 0.25 + c["edge"] * 0.3 - crack * 0.6 - end * 0.25 - c["hollow"] * 0.25
        colour = mix(dark, light, tone)
        relief = grain * 0.0016 + lines * 0.0005 - crack * 0.0030 * (1 - end)
        if paint is not None:
            left = smoothstep(-0.10, 0.10, fractal(c["p"] * np.array([26, 26, 15]), 56, 4) * 0.9 + 0.30 - worn - c["edge"] * 0.65 - grain * 0.35 - crack * 0.5 - end * 0.3)
            coat = linear(paint) * (1 + blotch * 0.35 + grain * 0.25 + c["tint"] * 0.12)[:, None]
            coat = mix(coat, linear("#b9a99a"), smoothstep(0.1, 0.7, fractal(c["p"] * 9, 57, 3)) * 0.22)
            colour, relief = mix(colour, coat, left), relief * (1 - left * 0.5) + left * 0.0009
        return relief, colour

    stuff.mossy = 0.72
    return stuff


GREY, BROWN = wood("#4d473f", "#a39a8b"), wood("#3a2c21", "#80684f")


def beam(a, b, wide, thick, seed, stuff=GREY, bow=0.0, roll=0.0, round=0.005, taper=1.0):
    """A sawn piece from a to b, `wide` sideways and `thick` upwards, seldom quite true."""
    a, b = np.array(a, float), np.array(b, float)
    long = np.linalg.norm(b - a)
    random = np.random.default_rng(seed)
    twist, phase = random.uniform(-0.3, 0.3), random.uniform(0, 6)
    half = np.array([long / 2, wide / 2, thick / 2])

    def solid(p):
        u = p[:, 0] / (long / 2)
        q = p.copy()
        q[:, 2] += bow * (u * u - 0.4) + twist * p[:, 1] * u * 0.3
        q[:, 1] += np.sin(u * 2.1 + phase) * wide * 0.035
        narrow = 1 - (1 - taper) * (u + 1) / 2
        q[:, 1:] /= narrow[:, None]
        return box(half, round=min(round, thick * 0.45))(q) * 0.92

    part = Part(solid, half + [0.002, wide * 0.06, abs(bow) * 0.7 + wide * 0.06], stuff, (a + b) / 2, tint=random.uniform(-0.9, 0.9))
    x = (b - a) / long
    y = np.cross(Z if abs(x[2]) < 0.9 else Y, x)
    y /= np.linalg.norm(y)
    part.turn = np.stack([x, y, np.cross(x, y)], -1) @ turning(X, roll)
    return part


def log(a, b, start, end, seed, stuff=GREY, bow=0.0):
    """A pole or trunk from a to b, a little crooked."""
    long = np.linalg.norm(np.array(b, float) - a)
    part = beam(a, b, 0.02, 0.02, seed, stuff)
    phase = seed * 1.7

    def solid(p):
        u = p[:, 0] / (long / 2)
        y = p[:, 1] + np.sin(u * 2.4 + phase) * bow
        z = p[:, 2] + np.cos(u * 1.9 + phase) * bow
        size = start + (end - start) * (u + 1) / 2
        angle = np.arctan2(z, y)
        size = size * (1 + 0.05 * np.cos(2 * angle + phase + u) + 0.03 * np.sin(5 * angle + u * 3))
        side, ends = np.hypot(y, z) - size, np.abs(p[:, 0]) - long / 2
        return np.maximum(side, ends) + 0.003 * smoothstep(-0.006, 0, side) * smoothstep(-0.006, 0, ends)

    most = max(start, end) * 1.1 + bow
    part.solid, part.reach = solid, np.array([long / 2, most, most])
    return part


def straw(cone=False):
    """Old thatch. Its stalks run down the slope: along y, or outwards from the middle of a cone."""

    def stuff(c):
        q = c["q"]
        if cone:
            a = np.arctan2(q[:, 1], q[:, 0])
            across, down = np.stack([np.cos(a), np.sin(a)], -1) * 0.13, np.hypot(q[:, 0], q[:, 1]) * 0.8 - q[:, 2]
        else:
            across, down = np.stack([q[:, 0], np.sign(q[:, 1]) * 0.3], -1), np.abs(q[:, 1]) - q[:, 2]
        ragged = fractal(np.c_[across * 60, down * 5], 62, 3) * 0.022 + fractal(np.c_[across * 14, down * 3], 67, 2) * 0.030
        layer = ((down + ragged) / 0.098) % 1.0
        stalks = fractal(np.c_[across * 150, down * 9], 63, 3)
        fine = fractal(np.c_[across * 330, down * 22], 64, 1)
        clumps = fractal(np.c_[across * 38, down * 9], 65, 2)
        lip = smoothstep(0.80, 1.0, layer) - smoothstep(0.22, 0.0, layer) * 0.7
        tone = 0.46 + stalks * 0.62 + fine * 0.32 + clumps * 0.32 + lip * 0.10 + c["edge"] * 0.15 - c["hollow"] * 0.3
        colour = mix(linear("#4b4030"), linear("#ab9871"), tone)
        colour = mix(colour, linear("#8b8778"), smoothstep(0.0, 0.5, fractal(c["p"] * 8, 66, 3)) * 0.55)
        return stalks * 0.0036 + fine * 0.0012 + clumps * 0.0045 + (layer - 0.5) * 0.0042 * smoothstep(1.0, 0.84, layer), colour

    stuff.mossy = 1.0
    return stuff


def plaster(c):
    p = c["p"]
    trowel, grain = fractal(p * np.array([26, 26, 34]), 71, 3), fractal(p * 130, 72, 2)
    gone = smoothstep(0.30, 0.38, fractal(p * 13, 73, 3) + 0.06 * c["edge"])
    colour = mix(linear("#a3967e"), linear("#d3c8b0"), 0.62 + trowel * 0.4 + grain * 0.2 - c["hollow"] * 0.5)
    runs = smoothstep(0.05, 0.5, fractal(p * np.array([42, 42, 5]), 74, 3) + 0.05)
    colour = mix(colour, linear("#7f7461"), runs * 0.5)
    under = mix(linear("#75614a"), linear("#9b8566"), 0.5 + trowel * 0.6)
    return trowel * 0.0018 + grain * 0.0004 - gone * 0.0022, mix(colour, under, gone)


plaster.mossy = 0.45


def lamplight(c):
    """Old glass with a little warm light behind it."""
    near = np.exp(-((np.hypot(c["q"][:, 0] - 0.002, c["q"][:, 2] + 0.004) / 0.022) ** 2))
    return np.zeros(len(near)), mix(linear("#4a3a26"), linear("#cf9f57"), 0.25 + near * 0.7 + fractal(c["p"] * 60, 75, 2) * 0.15)


def darkness(c):
    return np.zeros(len(c["p"])), np.tile(linear("#1d1b18"), (len(c["p"]), 1))


def iron(c):
    rust = fractal(c["p"] * 70, 76, 3)
    return rust * 0.0004, mix(linear("#2f2b28"), linear("#6a4a36"), 0.35 + rust * 0.8)


def bark(c):
    q = c["q"] + fractal(c["q"] * 15, 81, 2)[:, None] * 0.012
    plates = smoothstep(0.05, 0.6, fractal(q * np.array([24, 24, 7]), 82, 3, ridged=True))
    flake, broad = fractal(q * np.array([70, 70, 40]), 83, 3), fractal(q * 8, 84, 2)
    tone = 0.62 - plates * 0.55 + flake * 0.4 + broad * 0.25 + c["edge"] * 0.2 - c["hollow"] * 0.2
    return -plates * 0.0075 + flake * 0.0018, mix(linear("#3d3026"), linear("#97826a"), tone)


bark.mossy = 1.0
lamplight.mossy = darkness.mossy = iron.mossy = 0.0


def rainwater(c):
    """Dark, still water with a skin of dust."""
    dust = fractal(c["p"] * np.array([16, 34, 10]), 91, 3)
    return np.zeros(len(dust)), mix(linear("#26251f"), linear("#4d4a3c"), 0.25 + dust * 0.6)


def dead_leaf(c):
    vein = np.exp(-((c["q"][:, 1] / 0.0012) ** 2))
    tone = 0.5 + c["tint"] * 0.4 + fractal(c["p"] * 90, 92, 2) * 0.4 - vein * 0.3
    return -vein * 0.0004, mix(linear("#4a3424"), linear("#94704a"), tone)


rainwater.mossy = dead_leaf.mossy = 0.0


def together(parts, by=(0, 0, 0), *turns):
    """Moves a group as one."""
    for part in parts:
        for axis, degrees in turns:
            part.shifted(axis=axis, degrees=degrees)
        part.shifted(by)
    return parts


# Bridges

GRIT = stone("#54534c", "#a09b8c", 0.5, 0.13, 1.1, 0.35)


def bridge_stone():
    random, parts = np.random.default_rng(3), []
    deck = lambda x: 0.070 + 0.200 * (0.5 + 0.5 * np.cos(np.pi * x / 0.42))
    slope = lambda x: np.degrees(np.arctan(0.100 * np.pi / 0.42 * np.sin(np.pi * x / 0.42)))
    middle, inner, thick, half = -0.03, 0.178, 0.052, 0.128
    count = 13
    for k in range(count):
        a = np.pi * (k + 0.5) / count
        grow = 0.008 if k == 6 else random.uniform(-0.004, 0.005)
        r = inner + (thick + grow) / 2
        by = (r * np.cos(a), random.uniform(-0.004, 0.004), middle + r * np.sin(a))
        parts.append(ashlar((thick + grow, half * 2 + 0.010, np.pi * (inner + thick / 2) / count), 30 + k, by, [(Y, -np.degrees(a))], 0.05, 0.84, GRIT))
    hump = lambda p: (p[:, 2] - deck(p[:, 0]) + 0.012) * 0.8
    arch_way = lambda p: np.hypot(p[:, 0], p[:, 2] - middle)
    core = lambda p: np.maximum.reduce([hump(p) + 0.006, inner + 0.012 - arch_way(p), np.abs(p[:, 1]) - half + 0.012, np.abs(p[:, 0]) - 0.385])
    parts.append(Part(core, (0.39, half, 0.16), CORE, middle=(0, 0, 0.11)))
    # The stones between the ring and the way across, cut to fit both.
    for face in (-1, 1):
        z = -0.05
        while z < 0.24:
            tall, x = random.uniform(0.044, 0.058), -0.395 + random.uniform(-0.03, 0.0)
            while x < 0.39:
                wide = random.uniform(0.06, 0.105)
                at = np.array([x + wide / 2, face * (half - 0.026), z + tall / 2])
                reach = np.hypot(max(abs(at[0]) - wide / 2, 0), at[2] - middle)
                if at[2] - tall * 0.3 < deck(at[0]) and np.hypot(abs(at[0]) + wide / 2, at[2] + tall / 2 - middle) > inner + thick + 0.012 and abs(at[0]) < 0.38:
                    part = ashlar((wide, 0.056, tall), 100 + len(parts), at, (), 0.09, 0.82, GRIT)
                    if reach < inner + thick + 0.02 or at[2] + tall / 2 > deck(abs(at[0]) + wide / 2) - 0.02:
                        plain, by, turn = part.solid, part.by, part.turn

                        def fitted(p, plain=plain, by=by, turn=turn):
                            w = p @ turn.T + by
                            return np.maximum.reduce([plain(p), inner + thick + 0.003 - arch_way(w), hump(w)])

                        part.solid = fitted
                    parts.append(part)
                x += wide
            z += tall
        # A low kerb along the edge, with two stones gone.
        x, k = -0.375, 0
        while x < 0.36:
            wide = random.uniform(0.062, 0.09)
            m = x + wide / 2
            if not (face == -1 and k == 7) and not (face == 1 and k == 2):
                parts.append(ashlar((wide * 1.04, 0.044, 0.056 + random.uniform(-0.006, 0.006)), 300 + len(parts), (m, face * (half - 0.018), deck(m) + 0.012), [(Y, slope(m) + random.uniform(-3, 3)), (Z, random.uniform(-3, 3))], 0.09, 0.8, GRIT))
            x, k = x + wide, k + 1
    # Worn cobbles to walk on.
    x = -0.385
    while x < 0.38:
        wide = random.uniform(0.044, 0.058)
        m, shift = x + wide / 2, random.uniform(-0.02, 0.02)
        for y in (-0.064, 0.0, 0.064):
            solid = block((wide * 0.52, 0.034, 0.018), 500 + len(parts), 0.12, 9, 0.8)
            parts.append(Part(solid, (0.034, 0.04, 0.022), GRIT, (m + random.uniform(-0.004, 0.004), y + shift * 0.5, deck(m) - 0.012), [(Y, slope(m))], tint=random.uniform(-0.9, 0.9)))
        x += wide
    return dict(parts=parts, moss=0.05, soft=0.002, fine=0.0044, wet=0.04, size=0.965)


def bridge_planks():
    """Two logs with boards across them, and a rail of poles on one side."""
    random = np.random.default_rng(6)
    rise = lambda x: 0.112 - 0.10 * x * x + 0.006 * np.sin(x * 9)
    parts = [log((-0.40, y, 0.066), (0.40, y * 1.05, 0.060), 0.030, 0.026, 11 + k, BROWN, 0.004) for k, y in enumerate((-0.075, 0.08))]
    x, k = -0.375, 0
    while x < 0.36:
        wide = random.uniform(0.046, 0.064)
        m = x + wide / 2
        long, turn = random.uniform(0.118, 0.135), np.radians(random.uniform(-4, 4))
        y = random.uniform(-0.008, 0.008)
        way = np.array([np.sin(turn), np.cos(turn), random.uniform(-0.03, 0.03)])
        a, b = np.array([m, y, rise(m)]) - way * long, np.array([m, y, rise(m)]) + way * long
        if k == 8:
            b = a + (b - a) * 0.62  # one has broken off
        parts.append(beam(a, b, wide - 0.006, 0.017, 20 + k, GREY, random.uniform(-0.004, 0.004), random.uniform(-4, 4), 0.004))
        x, k = x + wide, k + 1
    posts = [(-0.30, 0.255), (0.02, 0.29), (0.31, 0.262)]
    for k, (x, tall) in enumerate(posts):
        parts.append(log((x, 0.122, -0.05), (x + (0.012, -0.010, 0.022)[k], 0.130, tall), 0.0135, 0.0115, 50 + k, BROWN, 0.003))
    parts.append(log((-0.37, 0.128, 0.226), (0.045, 0.127, 0.268), 0.0115, 0.010, 60, BROWN, 0.006))
    parts.append(log((-0.01, 0.140, 0.262), (0.375, 0.127, 0.232), 0.0110, 0.009, 63, BROWN, 0.006))
    for k, (x, y, half, turn) in enumerate([(-0.352, -0.07, (0.062, 0.058, 0.045), 20), (-0.355, 0.075, (0.055, 0.052, 0.045), 70), (0.350, -0.065, (0.058, 0.060, 0.044), -20), (0.352, 0.075, (0.060, 0.05, 0.043), 40)]):
        parts.append(Part(pebble(half, 70 + k, 12, 14, 0.7), half, GRIT, (x, y, 0.004), [(Z, turn)], tint=random.uniform(-0.8, 0.8)))
    return dict(parts=parts, moss=0.0, soft=0.002, fine=0.0040, wet=0.03)


# Gates

RED = wood("#4b4038", "#94877a", "#6b3c33", 0.10)


def gate_red():
    parts = []
    for side, lean in ((-1, 0.020), (1, 0.034)):
        foot, head = np.array([side * 0.262, 0, 0.0]), np.array([side * 0.236 + lean * 0.5, 0.004 * side, 0.80])
        parts.append(log(foot, head, 0.032, 0.026, 5 + side, RED, 0.003))
        parts.append(Part(pebble((0.062, 0.058, 0.040), 20 + side, 12, 12, 0.74), 0.065, GRIT, (side * 0.264, 0, 0.004), [(Z, side * 40)], tint=side * 0.4))
    tilt = 0.010
    parts.append(beam((-0.325, 0, 0.622 - tilt * 0.7), (0.345, 0, 0.622 + tilt), 0.034, 0.046, 31, RED))
    parts.append(beam((-0.385, 0, 0.800 - tilt), (0.405, 0, 0.800 + tilt), 0.046, 0.044, 32, RED, -0.030, 0, 0.006))
    # A weathered board keeps the rain off the top one.
    parts.append(beam((-0.400, 0, 0.834 - tilt), (0.415, 0, 0.834 + tilt), 0.078, 0.022, 33, GREY, -0.032, 0, 0.005))
    parts.append(beam((0.012, 0, 0.632), (0.014, 0, 0.790), 0.040, 0.026, 34, RED))
    for x, z in ((-0.292, 0.628), (0.300, 0.636)):
        parts.append(beam((x, -0.030, z + 0.022), (x + 0.003, 0.030, z + 0.026), 0.022, 0.012, 35 + int(x > 0), GREY))
    return dict(parts=parts, moss=0.02, soft=0.002, fine=0.0040, wet=0.05)


def gate_moon():
    random, parts = np.random.default_rng(9), []
    middle, inner, thick, deep = 0.335, 0.232, 0.058, 0.135
    count = 19
    for k in range(count):
        a = 2 * np.pi * (k + 0.5) / count - np.pi / 2
        r = inner + thick / 2 + random.uniform(-0.002, 0.003)
        by = (r * np.cos(a), random.uniform(-0.004, 0.004), middle + r * np.sin(a))
        parts.append(ashlar((thick, deep + 0.022, 2 * np.pi * (inner + thick * 0.55) / count), 40 + k, by, [(Y, -np.degrees(a))], 0.045, 0.86, GRIT))
    hole = lambda p: np.hypot(p[:, 0], p[:, 2] - middle)
    height = lambda u: 0.70 - 0.20 * smoothstep(0.17, 0.40, u) - 0.10 * smoothstep(-0.24, -0.40, u) + 0.012 * np.sin(u * 30)
    core = lambda p: np.maximum.reduce([inner + 0.02 - hole(p), np.abs(p[:, 1]) - deep / 2 + 0.007, np.abs(p[:, 0]) - 0.36, (p[:, 2] - height(p[:, 0]) + 0.075) * 0.7])
    parts.append(Part(core, (0.37, 0.07, 0.36), CORE, middle=(0, 0, 0.30)))
    z, row = -0.05, 0
    while z < 0.75:
        tall, x = random.uniform(0.050, 0.075), -0.392 - random.uniform(0.0, 0.05) * (row % 2)
        while x < 0.36:
            wide = random.uniform(0.07, 0.125)
            left, right = max(x, -0.395), min(x + wide, 0.395)
            m, w = (left + right) / 2, right - left
            far = np.hypot(max(abs(left), abs(right)), abs(z + tall / 2 - middle) + tall / 2)
            if w > 0.03 and z + tall * 0.55 < height(m) and far > inner + thick + 0.012:
                last = z + tall * 1.6 > height(m)
                part = ashlar((w, deep * random.uniform(0.92, 1.04), tall), 100 + len(parts), (m, random.uniform(-0.005, 0.005), z + tall / 2), [(Y, random.uniform(-4, 4) * last), (Z, random.uniform(-4, 4) * last)], 0.09, 0.80, GRIT)
                plain, by, turn = part.solid, part.by, part.turn
                part.solid = lambda p, plain=plain, by=by, turn=turn: np.maximum(plain(p), inner + thick + 0.002 - hole(p @ turn.T + by))
                parts.append(part)
            x += wide
        z, row = z + tall, row + 1
    parts.append(ashlar((0.24, 0.20, 0.055), 400, (0.0, -0.02, 0.012), (), 0.06, 0.8, GRIT))
    parts.append(ashlar((0.085, 0.07, 0.055), 401, (0.27, -0.115, 0.006), [(X, 14), (Z, 30)], 0.13, 0.74, GRIT))
    return dict(parts=parts, moss=0.13, soft=0.002, fine=0.0046, wet=0.05)


# Cottages


def window(x, y, z, wide, tall, seed):
    """Looks towards -y."""
    parts = [Part(box((wide / 2, 0.006, tall / 2)), (wide / 2, 0.006, tall / 2), lamplight, (x, y + 0.004, z))]
    w, h, bar = wide / 2 + 0.004, tall / 2 + 0.004, 0.011
    parts += [
        beam((x - w - 0.008, y - 0.004, z + h), (x + w + 0.008, y - 0.004, z + h + 0.003), 0.018, bar, seed, BROWN),
        beam((x - w - 0.010, y - 0.007, z - h), (x + w + 0.010, y - 0.007, z - h - 0.001), 0.024, bar, seed + 1, BROWN),
        beam((x - w, y - 0.003, z - h), (x - w, y - 0.003, z + h), bar, 0.016, seed + 2, BROWN, round=0.003),
        beam((x + w, y - 0.003, z - h), (x + w, y - 0.003, z + h), bar, 0.016, seed + 3, BROWN, round=0.003),
        beam((x, y - 0.002, z - h), (x, y - 0.002, z + h), 0.006, 0.012, seed + 4, BROWN, round=0.002),
        beam((x - w, y - 0.002, z + 0.002), (x + w, y - 0.002, z + 0.002), 0.012, 0.006, seed + 5, BROWN, round=0.002),
    ]
    return parts


def cottage_thatched():
    random, parts = np.random.default_rng(4), []
    long, deep, wall = 0.185, 0.125, 0.205
    parts.append(Part(box((long, deep, 0.13), round=0.012), (long, deep, 0.13), plaster, (0, 0, 0.085)))
    gable = lambda p: np.maximum.reduce([np.abs(p[:, 0]) - long + 0.002, np.abs(p[:, 1]) - deep + 0.002, (np.abs(p[:, 1]) * 1.25 + p[:, 2] - 0.36) * 0.62, 0.15 - p[:, 2]])
    parts.append(Part(gable, (long, deep, 0.11), plaster, middle=(0, 0, 0.255)))
    # A footing of field stones, all the way round.
    for (ax, ay), (bx, by) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
        a, b = np.array([ax * long, ay * deep]), np.array([bx * long, by * deep])
        run_, u = np.linalg.norm(b - a), 0.0
        while u < run_ - 0.01:
            wide = min(random.uniform(0.045, 0.075), run_ - u + 0.01)
            m = a + (b - a) * (u + wide / 2) / run_
            tall = random.uniform(0.042, 0.062)
            solid = block((wide * 0.54, 0.026, tall), 60 + len(parts), 0.12, 10, 0.8)
            parts.append(Part(solid, (wide * 0.6, 0.03, tall * 1.1), GRIT, (*m, 0.0), [(Z, np.degrees(np.arctan2(*(b - a)[::-1])))], tint=random.uniform(-1, 1)))
            u += wide
    front = -deep - 0.001
    # Timbers in the plaster.
    for k, x in enumerate((-long + 0.007, long - 0.007)):
        for y in (-deep + 0.005, deep - 0.005):
            parts.append(beam((x, y, 0.03), (x, y, wall + 0.005), 0.024, 0.024, 200 + k * 3 + int(y > 0), BROWN))
    parts += [
        beam((-long, front, wall - 0.010), (long, front, wall - 0.004), 0.014, 0.020, 210, BROWN),
        beam((-0.020, front, 0.045), (-0.017, front, wall), 0.018, 0.013, 211, BROWN),
        beam((-0.018, front, 0.055), (0.052, front, 0.10), 0.013, 0.016, 219, BROWN),
    ]
    for side in (-1, 1):
        x = side * long
        parts += [
            beam((x, -deep, wall), (x, deep, wall + 0.004), 0.013, 0.020, 212 + side, BROWN),
            beam((x, 0.0, wall), (x, 0.003, 0.35), 0.018, 0.013, 215 + side, BROWN),
            beam((x, -0.005, 0.06), (x, deep - 0.02, wall - 0.01), 0.013, 0.018, 218 + side, BROWN),
        ]
    # The door, under a crooked lintel, with a step.
    door = -0.100
    for k in range(4):
        x = door - 0.030 + k * 0.020
        parts.append(beam((x, front - 0.002, 0.012), (x + 0.001, front - 0.002, 0.140 + 0.010 * (k in (1, 2))), 0.0205, 0.012, 230 + k, wood("#3f4a44", "#8b8f80", "#5d6a5c", 0.05), round=0.002))
    parts += [
        beam((door - 0.048, front - 0.003, 0.005), (door - 0.046, front - 0.003, 0.155), 0.017, 0.022, 236, BROWN),
        beam((door + 0.047, front - 0.003, 0.005), (door + 0.046, front - 0.003, 0.152), 0.017, 0.022, 237, BROWN),
        beam((door - 0.064, front - 0.004, 0.158), (door + 0.062, front - 0.004, 0.162), 0.026, 0.021, 238, BROWN, -0.006),
        Part(ball(0.0055), 0.006, iron, (door + 0.022, front - 0.011, 0.080)),
        Part(slab((0.060, 0.034, 0.020), 5, 6, 12), (0.07, 0.04, 0.022), GRIT, (door, front - 0.030, 0.002)),
    ]
    parts += window(0.088, front, 0.128, 0.066, 0.056, 240)
    side = window(0.0, 0.0, 0.0, 0.048, 0.050, 250)
    parts += together(side, (long + 0.001, -0.052, 0.140), (Z, 90))

    # The roof hangs low, sags along its ridge and lifts over the window.
    def roof(p):
        x, y, z = p.T
        ridge = 0.425 - 0.018 * np.cos(x * 9) - 0.42 * np.maximum(np.abs(x) - 0.14, 0) ** 1.15
        brow = 0.040 * np.exp(-(((x - 0.088) / 0.058) ** 2)) * smoothstep(-0.03, -0.15, y)
        brow += 0.034 * np.exp(-(((x + 0.100) / 0.062) ** 2)) * smoothstep(-0.03, -0.15, y)
        top = ridge - 1.32 * (np.sqrt(y * y + 0.0009) - 0.03) + brow + 0.004 * np.sin(x * 40)
        over = np.maximum(np.abs(x) - 0.232 + 0.08 * np.abs(y), np.abs(y) - 0.180 + 0.022 * (y < 0) + 0.006 * np.sin(x * 31 + 1))
        shell_ = np.maximum((z - top) * 0.6, (top - 0.082 - z) * 0.6)
        h = np.maximum(0.03 - np.abs(shell_ - over), 0) / 0.03
        return np.maximum(shell_, over) + h * h * 0.0075

    parts.append(Part(roof, (0.24, 0.20, 0.17), straw(), middle=(0, 0, 0.29)))
    # A roll of straw along the ridge, pegged with hazel.
    parts.append(Part(lambda p: (np.hypot(p[:, 1] * 0.75, (p[:, 2] - 0.424 + 0.018 * np.cos(p[:, 0] * 9) + 0.42 * np.maximum(np.abs(p[:, 0]) - 0.14, 0) ** 1.15)) - 0.021 + 0.10 * np.maximum(np.abs(p[:, 0]) - 0.17, 0)) * 0.9, (0.225, 0.032, 0.05), straw(), middle=(0, 0, 0.42)))
    z = 0.30
    for row in range(5):
        for k, (x, y) in enumerate(((-0.017, -0.016), (0.017, -0.016), (-0.017, 0.016), (0.017, 0.016))):
            parts.append(ashlar((0.036, 0.034, 0.040), 270 + row * 4 + k, (0.135 + x, 0.052 + y, z + 0.02), [(Z, row * 3)], 0.13, 0.78, GRIT))
        z += 0.039
    parts.append(ashlar((0.092, 0.088, 0.016), 295, (0.135, 0.052, z + 0.007), [(Y, 3)], 0.06, 0.8, GRIT))
    parts.append(Part(cut(turned([(0.021, 0), (0.018, 0.045)], 0.002), turned([(0.012, 0.02), (0.012, 0.06)])), (0.024, 0.024, 0.026), clay, (0.137, 0.052, z + 0.012), [(X, 5)], (0, 0, 0.023)))

    def crooked(p):
        q = p.copy()
        q[:, 0] += 0.13 * p[:, 2] + 0.10 * p[:, 2] ** 2 - 0.018
        q[:, 2] += 0.05 * p[:, 0] + 0.006 * np.sin(p[:, 0] * 14)
        q[:, 1] += 0.035 * p[:, 2] * np.sin(p[:, 0] * 8)
        return q

    return dict(parts=parts, moss=0.10, soft=0.002, fine=0.0036, wet=0.03, size=1.12, shift=crooked)


def cottage_stump():
    parts = []

    def trunk(p):
        a, r, z = np.arctan2(p[:, 1], p[:, 0]), np.hypot(p[:, 0], p[:, 1]), p[:, 2]
        # Roots run out from it, but not in front of the door.
        root = np.maximum(np.cos(a * 2.5 + 0.7 + 0.5 * np.sin(a)), 0) ** 2 * (1 - 0.9 * np.exp(-(((a + np.pi / 2) / 0.5) ** 2)))
        size = 0.142 + 0.016 * np.exp(-((z - 0.02) / 0.09) ** 1.0 * (z > 0.02)) + 0.105 * root * np.exp(-np.maximum(z + 0.03, 0) / 0.055)
        size += 0.007 * np.cos(3 * a + 1) + 0.006 * np.sin(7 * a + z * 9) + 0.02 * smoothstep(0.2, 0.32, z)
        return np.maximum((r - size) * 0.7, z - 0.315)

    parts.append(Part(trunk, (0.27, 0.27, 0.19), bark, middle=(0, 0, 0.13)))
    limb = log((0.12, 0.03, 0.17), (0.235, 0.055, 0.275), 0.036, 0.026, 7, turned_stuff(bark, lambda q: q[:, [1, 2, 0]]), 0.004)
    parts.append(limb)
    front = -0.150
    # A round door of boards in a round frame.
    x0, z0, r = -0.018, 0.098, 0.066
    round_ = lambda p: np.hypot(p[:, 0], p[:, 2])
    for k in range(5):
        x = (k - 2) * 0.0262
        solid = lambda p, x=x: np.maximum.reduce([round_(p + [x, 0, 0]) - r, np.abs(p[:, 0]) - 0.0122, np.abs(p[:, 1]) - 0.012])
        part = Part(solid, (0.013, 0.012, r), DOOR, (x0 + x, front - 0.010, z0), tint=(-1) ** k * 0.6)
        parts.append(upright_grain(part))
    ring_ = lambda p: np.maximum(np.abs(round_(p) - r - 0.009) - 0.0105, np.abs(p[:, 1]) - 0.023)
    parts.append(Part(ring_, (0.09, 0.024, 0.09), hoop(BROWN), (x0, front - 0.006, z0)))
    parts.append(Part(ball(0.0062), 0.007, iron, (x0 + 0.036, front - 0.026, z0 - 0.002)))
    for z in (0.034, -0.034):
        parts.append(beam((x0 - 0.058, front - 0.0225, z0 + z), (x0 + 0.018, front - 0.0225, z0 + z), 0.004, 0.008, 3, iron, round=0.0015))
    parts.append(Part(slab((0.075, 0.045, 0.026), 15, 7, 12), (0.09, 0.05, 0.03), GRIT, (x0, front - 0.052, 0.002)))
    parts.append(Part(slab((0.046, 0.036, 0.018), 17, 6, 12), (0.05, 0.04, 0.02), GRIT, (x0 + 0.03, front - 0.140 + 0.03, -0.004), tint=0.7))
    # A little round window to its right, higher up.
    pane = Part(lambda p: np.maximum(round_(p) - 0.026, np.abs(p[:, 1]) - 0.008), (0.028, 0.009, 0.028), lamplight)
    frame = Part(lambda p: np.maximum(np.abs(round_(p) - 0.029) - 0.006, np.abs(p[:, 1]) - 0.015), (0.036, 0.016, 0.036), hoop(BROWN))
    bars = [beam((-0.028, -0.008, 0), (0.028, -0.008, 0.001), 0.007, 0.005, 1, BROWN, round=0.002), beam((0, -0.008, -0.028), (0.001, -0.008, 0.028), 0.005, 0.007, 2, BROWN, round=0.002)]
    parts += together([pane, frame, *bars], np.array([np.sin(np.radians(48)), -np.cos(np.radians(48)), 0]) * 0.150 + [0, 0, 0.198], (Z, 48))

    # A tall straw hat for a roof, bent at the tip.
    def roof(p):
        z = p[:, 2]
        high = np.clip((z - 0.27) / 0.318, 0, 1.2)
        q = p[:, :2] - np.stack([0.075 * high**2.2, 0.01 * high], -1)
        a, r = np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1])
        eave = 0.272 + 0.022 * np.sin(a * 2 + 0.6) + 0.008 * np.sin(a * 5)
        lift = 0.030 * np.exp(-(((a + np.pi / 2) / 0.55) ** 2))
        size = 0.232 * np.clip(1 - high, 0, 1) ** 0.86 + 0.007 + 0.006 * np.sin(a * 5 + 2) * (1 - np.clip(high, 0, 1))
        outer = (r - size) * 0.72
        under = (eave + lift - z + 0.16 * (r - 0.21)) * 0.9
        h = np.maximum(0.03 - np.abs(outer - under), 0) / 0.03
        return np.maximum.reduce([outer, under, z - 0.592]) + h * h * 0.0075

    parts.append(Part(roof, (0.26, 0.26, 0.19), straw(True), middle=(0.02, 0, 0.43)))
    z = 0.38
    for row in range(5):
        for k, (x, y) in enumerate(((-0.014, -0.013), (0.014, -0.013), (-0.014, 0.013), (0.014, 0.013))):
            parts.append(ashlar((0.030, 0.028, 0.034), 370 + row * 4 + k, (-0.112 + x - row * 0.002, 0.03 + y, z), [(Z, row * 4)], 0.13, 0.78, GRIT))
        z += 0.033
    parts.append(ashlar((0.072, 0.068, 0.013), 395, (-0.122, 0.03, z - 0.010), [(Y, -4)], 0.06, 0.8, GRIT))
    return dict(parts=parts, moss=0.12, soft=0.003, fine=0.0040, wet=0.03, size=1.0)


DOOR = wood("#4a3a2c", "#95795a", "#70503a", 0.12)


def turned_stuff(stuff, change):
    """The same stuff with its grain another way."""

    def other(c):
        return stuff({**c, "q": change(c["q"]), "n": change(c["n"])})

    other.mossy = stuff.mossy
    return other


STANDING_DOOR = turned_stuff(DOOR, lambda q: q[:, [2, 1, 0]])


def upright_grain(part):
    part.stuff = STANDING_DOOR
    return part


def hoop(stuff):
    """Grain that runs round a ring in the x-z plane."""

    def other(c):
        q = c["q"]
        a, r = np.arctan2(q[:, 2], q[:, 0]), np.hypot(q[:, 0], q[:, 2])
        return stuff({**c, "q": np.stack([a * 0.07, q[:, 1], r], -1), "n": np.stack([c["n"][:, 0] * 0, c["n"][:, 1], c["n"][:, 2]], -1)})

    other.mossy = stuff.mossy
    return other


# Wells


def well_ring(random, radius, thick, rows, seed, gaps=()):
    parts, z = [], -0.05
    for row, tall in enumerate(rows):
        count = int(round(2 * np.pi * radius / random.uniform(0.072, 0.082)))
        start = random.uniform(0, 1)
        for k in range(count):
            if (row, k) in gaps:
                continue
            a = 2 * np.pi * (k + start) / count
            top = row == len(rows) - 1
            wide = thick + (0.022 if top else random.uniform(-0.008, 0.006))
            r = radius + random.uniform(-0.004, 0.004)
            long = 2 * np.pi * (radius + thick * 0.35) / count
            parts.append(ashlar((wide, long, tall), seed + len(parts), (r * np.cos(a), r * np.sin(a), z + tall / 2), [(X, random.uniform(-2, 2)), (Y, random.uniform(-3, 3)), (Z, np.degrees(a))], 0.10, 0.80, GRIT))
        z += tall
    height = z - 0.03
    pipe = lambda p: np.maximum(np.abs(np.hypot(p[:, 0], p[:, 1]) - radius) - thick / 2 + 0.014, np.abs(p[:, 2]) - height / 2 - 0.02)
    parts.append(Part(pipe, (radius + thick, radius + thick, height / 2 + 0.025), CORE, (0, 0, height / 2 - 0.03)))
    parts.append(Part(lambda p: np.maximum(np.hypot(p[:, 0], p[:, 1]) - radius, np.abs(p[:, 2]) - 0.02), (radius, radius, 0.02), darkness, (0, 0, 0.0)))
    return parts, z


def bucket(by, turns, seed):
    """Staves held by two hoops."""

    def staves(p):
        a, r, z = np.arctan2(p[:, 1], p[:, 0]), np.hypot(p[:, 0], p[:, 1]), p[:, 2]
        size = 0.034 + 0.16 * z
        gap = 0.0016 * smoothstep(0.88, 1.0, np.abs(np.cos(a * 5)))
        return np.maximum.reduce([r - size + gap, np.abs(z - 0.034) - 0.036, -np.maximum(r - size + 0.007, 0.010 - z)])

    band = lambda p: np.maximum(np.abs(np.hypot(p[:, 0], p[:, 1]) - 0.0355 - 0.16 * p[:, 2]) - 0.0022, np.minimum(np.abs(p[:, 2] - 0.016), np.abs(p[:, 2] - 0.054)) - 0.004)
    tall = turned_stuff(BROWN, lambda q: q[:, [2, 1, 0]])
    bow = lambda p: np.hypot(np.hypot(p[:, 0], (p[:, 2] - 0.066) * 0.85) - 0.044, p[:, 1]) - 0.0036
    handle = lambda p: np.maximum(bow(p), 0.064 - p[:, 2])
    return [
        Part(staves, (0.047, 0.047, 0.037), tall, by, turns, (0, 0, 0.034), tint=0.3),
        Part(band, (0.05, 0.05, 0.03), iron, by, turns, (0, 0, 0.034)),
        Part(handle, (0.05, 0.005, 0.03), iron, by, turns, (0, 0, 0.09)),
    ]


def well_roofed():
    random = np.random.default_rng(14)
    parts, top = well_ring(random, 0.142, 0.056, [0.066, 0.060, 0.064, 0.058, 0.036], 30)
    for side in (-1, 1):
        parts.append(log((side * 0.150, 0, 0.10), (side * 0.146 + 0.006, 0.003, 0.485), 0.0165, 0.015, 9 + side, BROWN, 0.002))
    # The roller, with rope on it and the bucket below.
    parts.append(log((-0.185, 0, 0.372), (0.205, 0, 0.378), 0.0135, 0.0135, 13, GREY, 0.001))
    parts.append(beam((0.200, 0, 0.378), (0.204, -0.052, 0.352), 0.015, 0.015, 14, BROWN))
    parts.append(beam((0.192, -0.050, 0.354), (0.238, -0.052, 0.354), 0.016, 0.016, 15, BROWN))
    coil = lambda p: np.hypot(p[:, 1], p[:, 2]) - 0.0205 + 0.0022 * np.cos(p[:, 0] * 2 * np.pi / 0.0085) + 40 * np.maximum(np.abs(p[:, 0]) - 0.034, 0) ** 1.6
    parts.append(Part(coil, (0.045, 0.024, 0.024), rope, (-0.005, 0, 0.3745)))
    parts.append(Part(rod((0, 0, -0.060), (0, 0, 0.030), 0.0042), (0.005, 0.005, 0.07), rope, (0.008, -0.020, 0.335), middle=(0, 0, -0.015)))
    parts += bucket((0.008, -0.020, 0.170), [(Z, 25), (X, 3)], 1)
    # Split shingles on two slopes, on a frame.
    pitch, ridge = 41.0, 0.578
    down = np.array([0, np.cos(np.radians(pitch)), -np.sin(np.radians(pitch))])
    for face in (-1, 1):
        way = down * [1, face, 1]
        for x in (-0.150, 0.152):
            parts.append(beam((x, 0, ridge - 0.028), np.array([x, 0, ridge - 0.028]) + way * 0.195, 0.016, 0.016, 50 + face, BROWN))
        board = beam(np.array([-0.195, 0, ridge - 0.012]) + way * 0.098, np.array([0.197, 0, ridge - 0.012]) + way * 0.098, 0.19, 0.008, 52 + face, BROWN)
        board.turn = np.stack([[1, 0, 0], way, np.cross([1, 0, 0], way)], -1)
        parts.append(board)
        for row in range(5):
            x = -0.212 - 0.025 * (row % 2)
            while x < 0.20:
                wide = random.uniform(0.036, 0.056)
                left, right = max(x, -0.208), min(x + wide, 0.210)
                if right - left > 0.014:
                    at = 0.026 + row * 0.042 + random.uniform(-0.005, 0.005)
                    out_ = np.cross([1, 0, 0], way) * -face * -1
                    out_ = out_ if out_[2] > 0 else -out_
                    centre = np.array([(left + right) / 2, 0, ridge]) + way * at + out_ * 0.001
                    lean = way + out_ * 0.13
                    part = beam(centre - lean * 0.031, centre + lean * 0.031, right - left - 0.002, 0.0095, 60 + len(parts), SHINGLE, random.uniform(-0.002, 0.002), random.uniform(-4, 4), 0.003)
                    parts.append(part)
                x += wide
        parts.append(beam(np.array([-0.214, 0, ridge + 0.010]) + way * 0.016, np.array([0.216, 0, ridge + 0.010]) + way * 0.016, 0.042, 0.010, 58 + face, GREY, 0.006, -face * pitch))

    def crooked(p):
        q = p.copy()
        up = np.maximum(p[:, 2] - 0.2, 0)
        q[:, 0] += 0.09 * up
        q[:, 2] += 0.05 * p[:, 0] * smoothstep(0.2, 0.5, p[:, 2])
        return q

    return dict(parts=parts, moss=0.08, soft=0.002, fine=0.0036, wet=0.04, shift=crooked)


SHINGLE = wood("#37312a", "#8b8070")


def rope(c):
    strand = np.sin(c["q"] @ np.array([420.0, 300.0, 520.0]))
    return strand * 0.0005, mix(linear("#6d5a40"), linear("#b09a74"), 0.5 + strand * 0.35)


rope.mossy = 0.0


def well_open():
    """A low, wide one with a few old boards across it."""
    random = np.random.default_rng(22)
    parts, top = well_ring(random, 0.172, 0.066, [0.066, 0.062, 0.058, 0.042], 30, gaps={(3, 11), (3, 12), (2, 12)})
    for k, (y, long, turn) in enumerate([(0.098, 0.175, 4), (0.048, 0.205, -2), (-0.006, 0.200, 3)]):
        a = np.radians(turn)
        way = np.array([np.cos(a), np.sin(a), 0.012 * (k - 1)])
        middle = np.array([-0.006 * k, y, top + 0.008])
        parts.append(beam(middle - way * long, middle + way * long, 0.050, 0.015, 40 + k, GREY, 0.003 * (k - 1), 2 * (k - 1), 0.004))
    parts.append(beam((-0.115, 0.115, top + 0.022), (-0.105, -0.028, top + 0.021), 0.030, 0.013, 45, BROWN, round=0.004))
    parts += bucket((0.050, 0.045, top + 0.017), [(Z, 40), (X, 2)], 2)
    parts.append(ashlar((0.085, 0.066, 0.05), 90, (0.175, -0.170, 0.008), [(X, 16), (Z, 40)], 0.12, 0.76, GRIT))
    parts.append(ashlar((0.055, 0.05, 0.04), 91, (0.075, -0.232, 0.002), [(Y, 14), (Z, -20)], 0.14, 0.72, GRIT))
    return dict(parts=parts, moss=0.12, soft=0.002, fine=0.0038, wet=0.04)


# Boats

HULL = wood("#574c40", "#a3967f", "#5f7370", 0.06)
INSIDE = wood("#5a4e40", "#ad9d83")


def hull(x, z, inset=0.0):
    """Half the width of the boat at x and height z, with the overlap of its planks. The bow is at +x."""
    u = np.clip(x / 0.39, -1, 1)
    half = 0.150 * np.clip(1 - np.abs(np.clip((u + 0.12) / 1.12, -0.80, 1)) ** 2.5, 0, 1) ** 0.75 - inset
    keel, rail = 0.055 * np.abs(u) ** 3 + inset, 0.140 + 0.050 * u * u + 0.022 * np.maximum(u, 0) ** 2
    t = np.clip((z - keel) / (rail - keel), 0, 1.2)
    planks = 5
    step = t * planks % 1.0
    lap = 0.0050 * (1 - step) * (inset == 0)
    return np.maximum(half, 0) * t**0.42 + lap, keel, rail


def boat_parts(broken_side=False):
    def shape_(p, inset):
        x, y, z = p.T
        wide, keel, rail = hull(x, z, inset)
        ends = np.maximum(x - 0.386 + 0.10 * np.maximum(0.19 - z, 0) + inset, -0.330 + inset - x)
        return np.maximum.reduce([(np.abs(y) - wide) * 0.72, (keel - z) * 0.8, ends]), rail

    def skin(p):
        out_, rail = shape_(p, 0.0)
        in_, _ = shape_(p, 0.0115)
        d = np.maximum.reduce([out_, -in_, p[:, 2] - rail])
        if broken_side:
            # Boards have gone from one side towards the bow.
            hole = np.maximum(np.abs(p[:, 0] - 0.13 - 0.3 * (p[:, 2] - 0.1)) - 0.115 + fractal(p * [14, 14, 60], 5, 3) * 0.05, np.maximum(p[:, 1] + 0.02, 0.055 - p[:, 2]))
            stern = np.maximum(p[:, 0] + 0.24 + fractal(p * [12, 12, 55], 6, 3) * 0.05, np.maximum(-0.03 - p[:, 1], 0.09 - p[:, 2]))
            d = np.maximum(d, -np.minimum(hole, stern))
        return d

    inner = lambda p: shape_(p, 0.0115)[0]

    def coat(c):
        relief, colour = HULL(c)
        bare, colour_in = INSIDE(c)
        q, n = c["q"], c["n"]
        outward = np.sign(q[:, 1]) * n[:, 1] - n[:, 2] * 0.8 - n[:, 0] * (q[:, 0] < -0.3)
        within = smoothstep(0.1, -0.1, outward)
        return relief * (1 - within) + bare * within, mix(colour, colour_in, within)

    coat.mossy = 0.3
    parts = [Part(skin, (0.40, 0.17, 0.12), coat, middle=(0, 0, 0.11))]
    # Ribs, rails, seats, the keel and the post at the bow.
    for k, x in enumerate(np.linspace(-0.27, 0.30, 8)):
        rib = lambda p, x=x: np.maximum.reduce([inner(p), -(inner(p) + 0.011), np.abs(p[:, 0] - x) - 0.0065, p[:, 2] - hull(p[:, 0], p[:, 2])[2] + 0.002])
        parts.append(Part(rib, (0.40, 0.16, 0.12), turned_stuff(INSIDE, lambda q: q[:, [1, 0, 2]]), middle=(0, 0, 0.11), tint=(-1) ** k * 0.5))
    for side in (-1, 1):
        def rail_(p, side=side):
            u = np.clip(p[:, 0] / 0.39, -1, 1)
            top = 0.140 + 0.050 * u * u + 0.022 * np.maximum(u, 0) ** 2
            wide = hull(p[:, 0], top)[0]
            q = np.stack([(p[:, 1] - side * (wide - 0.004)), p[:, 2] - top], -1)
            d = np.maximum(np.abs(q[:, 0]) - 0.0105, np.abs(q[:, 1]) - 0.0075)
            d = np.maximum(d, np.maximum(p[:, 0] - 0.375, -0.332 - p[:, 0]))
            if broken_side and side == -1:
                d = np.maximum(d, 0.075 - np.abs(p[:, 0] - 0.17) + fractal(p * 30, 7, 2) * 0.02)
            return d * 0.8
        parts.append(Part(rail_, (0.40, 0.17, 0.06), INSIDE, middle=(0, 0, 0.17), tint=side * 0.4))
    for k, x in enumerate((-0.235, -0.03) if broken_side else (-0.235, -0.03, 0.17)):
        wide = float(hull(np.array([x]), np.array([0.118]))[0][0])
        parts.append(beam((x, -wide + 0.006, 0.112), (x + 0.004, wide - 0.006, 0.112), 0.050, 0.013, 20 + k, INSIDE, 0.002, round=0.004))
    keel = [(x, 0, 0.055 * abs(x / 0.39) ** 3 - 0.004) for x in np.linspace(-0.33, 0.36, 9)]
    parts.append(Part(tube(keel, [0.0095] * 9), (0.36, 0.012, 0.05), INSIDE, middle=(0, 0, 0.02)))
    parts.append(beam((0.355, 0, 0.040), (0.392, 0, 0.226), 0.018, 0.024, 27, INSIDE, 0.006, round=0.005))
    # Loose boards to stand on.
    for k, (y, start, end) in enumerate([(-0.041, -0.235, 0.150), (0.001, -0.262, 0.205), (0.043, -0.225, 0.165)]):
        parts.append(beam((start, y, 0.034 + 0.001 * k), (end, y * 0.92, 0.036), 0.036, 0.010, 34 + k, INSIDE, 0.003, (k - 1) * 3, 0.003))
    parts[0].inner = inner
    return parts


def rained_in(hull_part, depth, leaves, seed):
    """Rain that has gathered at the lowest place in the boat, as deep as `depth`, with a few leaves in and around it."""
    random = np.random.default_rng(seed)
    x, y, z = np.meshgrid(np.linspace(-0.32, 0.34, 80), np.linspace(-0.14, 0.14, 50), np.linspace(0, 0.10, 50), indexing="ij")
    p = np.stack([x, y, z], -1).reshape(-1, 3)
    p = p[hull_part.inner(p) < 0]
    level = (p @ hull_part.turn.T + hull_part.by)[:, 2].min() + depth
    height = lambda p: (p @ hull_part.turn.T + hull_part.by)[:, 2]
    water = Part(lambda p: np.maximum(hull_part.inner(p) - 0.003, height(p) - level), (0.36, 0.15, 0.07), rainwater, middle=(0, 0, 0.06))
    water.by, water.turn = hull_part.by, hull_part.turn
    parts = [water]
    wet = p[np.abs(height(p) - level) < 0.004]
    for k in range(leaves):
        x, y, _ = wet[random.integers(len(wet))] @ hull_part.turn.T + hull_part.by
        size = random.uniform(0.011, 0.016)
        leaf = lambda p, size=size: np.maximum(np.hypot(p[:, 0] / size, p[:, 1] / (size * 0.52)) - 1, 0) * size * 0.5 + np.abs(p[:, 2] - 9 * p[:, 1] ** 2) - 0.0028
        parts.append(Part(leaf, (size * 1.1, size * 0.7, 0.006), dead_leaf, (x, y, level + 0.002), [(X, random.uniform(-9, 9)), (Z, random.uniform(0, 180))], tint=random.uniform(-1, 1)))
    return parts


def boat_beached():
    parts = together(boat_parts(), (0.0, 0.02, -0.018), (Y, -5), (X, -17), (Z, 14))
    parts += rained_in(parts[0], 0.027, 6, 3)
    # An oar left leaning on the side.
    oar = [log((-0.16, -0.165, 0.004), (0.205, -0.085, 0.176), 0.0085, 0.0075, 31, INSIDE, 0.001)]
    a, b = np.array([-0.16, -0.165, 0.004]), np.array([0.205, -0.085, 0.176])
    oar.append(beam(a - (b - a) * 0.24, a + (b - a) * 0.08, 0.044, 0.010, 32, INSIDE, round=0.004))
    return dict(parts=parts + oar, moss=-0.5, soft=0.002, fine=0.0036, wet=-0.02, stain=0.0)


def boat_wreck():
    parts = together(boat_parts(True), (0.0, 0.02, -0.040), (Y, 4), (X, 13), (Z, -12))
    parts += rained_in(parts[0], 0.026, 7, 5)
    parts.append(beam((0.02, -0.205, 0.004), (0.24, -0.165, 0.008), 0.036, 0.010, 40, HULL, 0.006, 8, 0.003))
    parts.append(beam((-0.24, -0.150, 0.004), (-0.10, -0.205, 0.014), 0.032, 0.010, 41, INSIDE, 0.004, -8, 0.003))
    return dict(parts=parts, moss=-0.5, soft=0.002, fine=0.0036, wet=-0.02, stain=0.0)


SHAPES = {
    "pot": dict(up=upright, tipped=tipped, broken=broken),
    "step": dict(a=step_a, b=step_b, c=step_c),
    "arch": dict(broken=arch),
    "wall": dict(long=wall_long, corner=wall_corner),
    "block": dict(a=block_a, b=block_b),
    "column": dict(standing=column_standing, fallen=column_fallen),
    "cairn": dict(tall=tall, balanced=balanced, heap=heap),
    "bridge": dict(stone=bridge_stone, planks=bridge_planks),
    "gate": dict(red=gate_red, moon=gate_moon),
    "cottage": dict(thatched=cottage_thatched, stump=cottage_stump),
    "well": dict(roofed=well_roofed, open=well_open),
    "boat": dict(beached=boat_beached, wreck=boat_wreck),
}


def detailed(look, shape, draft):
    return assemble(draft=draft, **SHAPES[look][shape]())


AWAY = {"arch": 3.0, "wall": 2.4, "column": 2.9, "step": 0.9, "block": 1.0, "pot": 1.15, "gate": 2.8, "bridge": 2.2, "cottage": 2.1, "well": 2.2, "boat": 2.2}
if __name__ == "__main__":
    run(FAMILIES, detailed, away=next((far for look, far in AWAY.items() if look in sys.argv), 1.9))
