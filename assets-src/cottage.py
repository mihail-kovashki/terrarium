"""
Two tiny cottages that somebody lives in.

  python3 assets-src/build.py ornament-cottage

Put together from parts, in the way garden.py explains. The thatch is laid in
bundles, course over course, and moss sits on it in cushions where rain gathers.
"""
import os
import sys

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402
from garden import (  # noqa: E402
    BROWN, DOOR, GRIT, X, Y, Z, Part, ashlar, assemble, bark, beam, block, clay, hoop, log, mix, plaster, rope, slab, together, turned_stuff, wood,
)
from kit import linear, only, run, smoothstep  # noqa: E402
from solids import ball, box, cut, rod, turned  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "cottage", "label": "Tiny cottage", "shapes": ["thatched", "stump"], "triangles": 3490, "cage": 0.011, "shine": 512, "quality": 74},
]


def fractal(p, seed, octaves, **how):
    """As in kit.py, and also for places on a flat surface."""
    return kit.fractal(p if p.shape[1] == 3 else np.c_[p, np.zeros(len(p))], seed, octaves, **how)


# Triangles and room on the texture go where they are looked at


def cared(care, *parts):
    """How closely these parts are looked at, from 0 (never) to 1. It may also be a function of their points."""
    for part in parts:
        part.care = care
    return list(parts)


def simplified(high, name, triangles):
    """As in kit.py, but parts with more `care` keep more of their shape, and get more of the texture."""
    low = high.copy()
    low.data = high.data.copy()
    low.name = low.data.name = name
    bpy.context.collection.objects.link(low)
    only(low)
    modifier = low.modifiers.new("fewer", "DECIMATE")
    low.data.calc_loop_triangles()
    modifier.ratio = triangles / len(low.data.loop_triangles)
    modifier.vertex_group, modifier.vertex_group_factor = "fewer", 6.0
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    mesh = low.data
    mesh.color_attributes.remove(mesh.color_attributes["colour"])
    care = np.array([(1 - (v.groups[0].weight if v.groups else 1.0)) / 0.8 for v in mesh.vertices])
    low.vertex_groups.clear()
    if "reach" in high:
        fitted(low)
        for key in ("reach", "height", "deep"):
            del low[key]
    mesh.shade_smooth()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=np.radians(70), island_margin=0.012)
    bpy.ops.object.mode_set(mode="OBJECT")
    layer = mesh.uv_layers.active.data
    places = np.empty(len(mesh.loops) * 2)
    layer.foreach_get("uv", places)
    places = places.reshape(-1, 2)
    for island in islands(mesh, places):
        faces = [mesh.polygons[k] for k in island]
        area = np.array([face.area for face in faces]) + 1e-9
        size = np.interp(np.average([care[list(face.vertices)].mean() for face in faces], weights=area), [0, 0.2, 0.4, 0.6, 0.8, 1], [0.42, 0.62, 1.0, 1.25, 1.65, 2.3])
        # Nobody sees what faces the ground.
        if np.average([face.normal.z for face in faces], weights=area) < -0.45:
            size = min(size, 0.4)
        places[[loop for face in faces for loop in face.loop_indices]] *= size
    layer.foreach_set("uv", places.ravel())
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")
    return low


def fitted(obj, reach=None, height=None, deep=9.0):
    """
    Eases the outermost corners of a model in or out, until it takes exactly the
    room given: how far it reaches in twenty directions, and how high. It is done
    to the detailed model, and once more when that has been simplified. `deep` is
    the most it may reach to the front and back where it stands on the ground.
    """
    if reach is None:
        reach, height, deep = obj["reach"], obj["height"], obj["deep"]
    obj["reach"], obj["height"], obj["deep"] = [float(far) for far in reach], float(height), float(deep)
    p = np.empty(len(obj.data.vertices) * 3)
    obj.data.vertices.foreach_get("co", p)
    p = p.reshape(-1, 3)
    turns = np.arange(20) * np.pi / 10
    ways = np.stack([np.cos(turns), -np.sin(turns), turns * 0], -1)
    for _ in range(6):
        # Where it falls short it is drawn out a little, together with what is around that corner.
        for far, way in zip(reach, ways):
            along = p @ way
            most = along.max()
            if most < far:
                level = np.exp(-(((p[:, 2] - p[along.argmax(), 2]) / 0.05) ** 2))
                p += np.outer((far - most) * smoothstep(most - 0.036, most, along) * level, way)
        # And what then sticks out anywhere is pressed flat.
        for _ in range(3):
            for far, way in zip(reach, ways):
                p -= np.outer(np.maximum(p @ way - far, 0), way)
    low = p[:, 2] < 0.0105
    p[low, 1] = np.clip(p[low, 1], -deep, deep)
    top = p[:, 2].max()
    p[:, 2] += (height - top) * smoothstep(top - 0.05, top, p[:, 2])
    obj.data.vertices.foreach_set("co", p.ravel())
    obj.data.update()
    return obj


def islands(mesh, places):
    """The pieces of the unwrapped surface, as lists of faces."""
    parent = list(range(len(mesh.polygons)))

    def root(k):
        while parent[k] != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    seen = {}
    for face in mesh.polygons:
        for loop in face.loop_indices:
            corner = (mesh.loops[loop].vertex_index, *np.round(places[loop], 6))
            if corner in seen:
                parent[root(face.index)] = root(seen[corner])
            seen[corner] = face.index
    found = {}
    for k in range(len(parent)):
        found.setdefault(root(k), []).append(k)
    return found.values()


# Thatch


def chance(a, b, seed=0.0):
    return np.sin(a * 12.9898 + b * 78.233 + seed * 37.719) * 43758.5453 % 1.0


COURSE = 0.054


def bundled(s, across, frayed, first=0.0, course=COURSE):
    """
    Bundles of straw laid in courses, each over the one below. `s` is how far
    down the slope the points are, and `across(k)` counts the bundles of course
    k sideways, and `frayed` is how much longer or shorter single straws are. Gives the height of the surface, how far above its lower edge
    each point is, how far below the edge of the course over it, a number for
    each bundle, and the place across it from -1 to 1.
    """
    edge, taken = np.full(len(s), -9.0), np.zeros(len(s), bool)
    lip, under, each, side = (np.zeros(len(s)) for _ in range(4))
    for k in range(int(np.ceil(s.max() / course)) + 2):
        u = across(k)
        cell = np.floor(u)
        f = (u - cell) * 2 - 1
        number = chance(cell, k)
        lower = first + (k + 1) * course + (number - 0.5) * 0.020 - 0.0045 * f * f + frayed * (0.8 + 0.4 * np.cos(k * 2.4))
        now = ~taken & (s < lower)
        lip[now], under[now], each[now], side[now] = (lower - s)[now], (s - edge)[now], number[now], f[now]
        taken |= now
        edge = np.maximum(edge, lower)
    height = 0.0080 * np.clip(1 - lip / (course * 1.1), 0, 1) - 0.0022 * side**4 * smoothstep(0.040, 0.008, lip) + (each - 0.5) * 0.0016
    return height, lip, under, each, side


def fray(x, seed):
    """How far single straws stick out at x."""
    return fractal(np.c_[x * 150, x * 0 + seed], 18, 1) * 0.0075 + fractal(np.c_[x * 60, x * 0 + seed], 19, 1) * 0.0060


def straws(c, s, x, lip, under, each, side):
    """The colour of the bundles, and the single straws in them."""
    p = c["p"]
    sway = fractal(np.c_[x * 26, s * 11], 11, 2) * 0.0060 + (each - 0.5) * lip * 0.22
    stalk = fractal(np.c_[(x + sway) * 135, s * 7, each * 5], 12, 2)
    fine = fractal(np.c_[(x + sway) * 290, s * 12, each * 9], 13, 1)
    bright = smoothstep(0.22, 0.42, fractal(np.c_[(x - sway * 1.5) * 105, s * 11, each * 3 + 9], 14, 1))
    gap = smoothstep(0.30, 0.52, fractal(np.c_[(x + sway) * 118, s * 9, each * 7 + 4], 20, 1))
    tone = 0.47 + stalk * 0.80 + fine * 0.40 + (each - 0.5) * 0.20 - side**6 * 0.22 + smoothstep(0.016, 0.0, lip) * 0.20
    colour = mix(linear("#4b3d28"), linear("#b39b6a"), tone)
    colour = mix(colour, linear("#d3bd87"), bright * 0.62)
    colour = mix(colour, linear("#33281a"), gap * 0.62)
    # Here and there a few have slipped, and lie across the others.
    for way, seed in ((0.55, 26), (-0.42, 27)):
        slipped = smoothstep(0.50, 0.60, fractal(np.c_[(x + s * way) * 92, (s - x * way) * 15], seed, 1)) * smoothstep(0.05, 0.25, fractal(np.c_[x * 15, s * 15], seed + 2, 1))
        colour, bright = mix(colour, linear("#dcc894"), slipped * 0.85), np.maximum(bright, slipped)
    # Grey where the weather has been at it, and dark under every edge.
    colour = mix(colour, linear("#867f6d"), smoothstep(-0.05, 0.45, fractal(p * 8, 15, 3)) * 0.42)
    colour = mix(colour, linear("#33291c"), np.exp(-np.maximum(under, 0) / 0.0085) * 0.72)
    c["rough"] = 0.84 - bright * 0.12
    return stalk * 0.0022 + fine * 0.0006 + bright * 0.0010 - gap * 0.0022, colour


def cut_ends(c, q, along):
    """The edge of a roof, where the straw lies in layers."""
    layers = fractal(np.c_[along * 12, (q @ np.array([0.0, 0.4, 1.0])) * 150], 16, 3)
    return layers * 0.0016, mix(linear("#40341f"), linear("#a48e62"), 0.42 + layers * 0.75 + fractal(q * 130, 17, 1) * 0.3)


# Moss


def cushion(c):
    """A pillow of moss: dark at its foot, and lighter and yellower where it swells."""
    p = c["p"]
    tufts, lumps = fractal(p * 165, 21, 2), fractal(p * 50, 22, 2)
    swell = np.clip(c["up"], 0, 1) * 0.42 + lumps * 0.75 + tufts * 0.40 - c["hollow"] * 0.45
    colour = mix(linear("#1e2616"), linear("#5f6c3f"), 0.30 + swell)
    colour = mix(colour, linear("#8f8c50"), smoothstep(0.42, 0.95, swell + fractal(p * 14, 23, 2) * 0.3) * 0.55)
    c["rough"] = np.full(len(p), 0.96)
    return tufts * 0.0018 + lumps * 0.0042, colour


cushion.mossy = 0.0


def pillow(lobes, normal=(0, 0, 1), flat=0.50, care=0.5):
    """Moss that grew together from a few round lobes, each a place and a size, on a surface that faces `normal`."""
    lobes = np.array(lobes, float)
    n = np.array(normal, float) / np.linalg.norm(normal)

    def solid(p):
        d = np.full(len(p), 9.0)
        wander = 1 + fractal(p * 34, 24, 2) * 0.42 + fractal(p * 85, 25, 1) * 0.16
        for x, y, z, size in lobes:
            v = p - [x, y, z]
            up = v @ n
            r = np.sqrt(np.maximum(np.sum(v * v, 1) - up**2, 0) * wander**2 + (up / flat) ** 2)
            other = (r - size * 1.12) * (flat + 0.2)
            h = np.maximum(0.016 - np.abs(d - other), 0) / 0.016
            d = np.minimum(d, other) - h * h * 0.016 / 4
        return d

    low, high = (lobes[:, :3] - lobes[:, 3:] * 1.6).min(0), (lobes[:, :3] + lobes[:, 3:] * 1.6).max(0)
    return cared(care, Part(solid, (high - low) / 2 + 0.002, cushion, middle=(low + high) / 2))[0]


# What the hand touches, and the light behind the glass


def lit_pane(half, warm=1.0, homely=True):
    """
    Old glass with a lamp behind it. Curtains are drawn aside and a small plant
    stands on the sill, both behind the glass, so that they are only painted.
    """

    def stuff(c):
        x, z = c["q"][:, 0] / half[0], c["q"][:, 2] / half[1]
        lamp = np.exp(-(((x - 0.12) / 0.62) ** 2 + ((z + 0.05) / 0.60) ** 2))
        colour = mix(linear("#3a2212"), linear("#d08a38"), 0.20 + lamp * 1.15 * warm)
        colour = mix(colour, linear("#ffe3a0"), smoothstep(0.45, 0.95, lamp) * 0.95 * warm)
        if homely:
            aside = 0.86 - 0.42 * smoothstep(-0.15, 1.0, z) - 0.05 * np.cos(z * 9)
            folds = 0.5 + 0.5 * np.sin((np.abs(x) + 0.10 * z) * 34)
            curtain = smoothstep(-0.03, 0.03, np.abs(x) - aside)
            linen = mix(linear("#6b3f2c"), linear("#d9b489"), 0.25 + folds * 0.45 + lamp * 0.5)
            colour = mix(colour, linen, curtain * 0.95)
            colour = mix(colour, linear("#4a2a1c"), smoothstep(0.05, 0.0, np.abs(np.abs(x) - aside)) * 0.6)
            # The pot, and three leaves.
            u, v = x - 0.50, z + 1.0
            pot = np.maximum(np.abs(u) - 0.13 - 0.10 * v, np.abs(v - 0.17) - 0.17)
            leaves = np.minimum.reduce([np.hypot((u - a) / 0.11, (v - b) / 0.17) - 1 for a, b in ((-0.15, 0.55), (0.02, 0.66), (0.17, 0.52))]) * 0.11
            colour = mix(colour, linear("#6b3220"), smoothstep(0.02, -0.02, pot))
            colour = mix(colour, linear("#3c4a22"), smoothstep(0.02, -0.02, leaves))
        # The wall is thick, so its shadow lies round the edge.
        deep = smoothstep(0.24, 0.0, 1 - (np.hypot(x, z) if half[0] == half[1] else np.maximum(np.abs(x), np.abs(z))))
        colour = mix(colour, linear("#24150c"), deep * 0.75 + smoothstep(0.5, 1.0, z) * 0.25)
        c["rough"] = np.full(len(x), 0.24)
        return np.zeros(len(x)), colour

    stuff.mossy = 0.0
    return stuff


def satin(c):
    """Brass that hands keep from going dull."""
    worn = fractal(c["p"] * 80, 31, 2)
    c["rough"] = 0.30 + np.clip(worn, 0, 1) * 0.15 + c["hollow"] * 0.3
    return worn * 0.0001, mix(linear("#4a3820"), linear("#b08d4e"), 0.55 + worn * 0.4 - c["hollow"] * 0.5)


def wrought(c):
    rust = fractal(c["p"] * 70, 32, 3)
    c["rough"] = 0.55 + rust * 0.15
    return rust * 0.0004, mix(linear("#262321"), linear("#5a4336"), 0.35 + rust * 0.8 + c["edge"] * 0.3)


satin.mossy = wrought.mossy = 0.0


def crisp(stuff, scale=0.72, rough=0.80, mossy=None):
    """The same stuff drawn a little larger, which stays clear in the texture."""

    def other(c):
        relief, colour = stuff({**c, "q": c["q"] * scale})
        c["rough"] = np.clip(rough - c["edge"] * 0.12, 0, 1)
        return relief * 1.15, colour * (1 - 0.28 * c["hollow"])[:, None]

    other.mossy = getattr(stuff, "mossy", 0.5) if mossy is None else mossy
    return other


OAK, STONE = crisp(BROWN, 0.66, 0.74, 0.3), crisp(GRIT, 0.70, 0.86, 0.75)
PAINT = crisp(wood("#3f4a44", "#8b8f80", "#5d6a5c", 0.05), 0.7, 0.66, 0.0)
RUBBED = crisp(wood("#4d4438", "#a59478", "#5d6a5c", 0.30), 0.7, 0.60, 0.0)
WALL = crisp(plaster, 1.0, 0.92, 0.1)


def trodden(half):
    """A doorstep, hollowed and smoothed in the middle by feet."""

    def stuff(c):
        relief, colour = STONE(c)
        q = c["q"]
        worn = np.exp(-((q[:, 0] / (half[0] * 0.50)) ** 2) - ((q[:, 1] + half[1] * 0.1) / (half[1] * 0.62)) ** 2) * smoothstep(0.5, 0.9, c["n"][:, 2])
        c["rough"] = c["rough"] - 0.34 * worn
        colour = mix(colour, linear("#aaa08d") * (1 + fractal(q * 40, 41, 2) * 0.2)[:, None], worn * 0.75)
        return relief * (1 - worn * 0.7) - worn * 0.0045, colour

    stuff.mossy = 0.15
    return stuff


def pane_window(x, y, z, wide, tall, seed, glass, care):
    """As in garden.py, and in the same place. Looks towards -y."""
    parts = cared(1.0 if care > 0.8 else care, Part(box((wide / 2, 0.006, tall / 2)), (wide / 2, 0.006, tall / 2), glass, (x, y + 0.004, z)))
    w, h, bar = wide / 2 + 0.004, tall / 2 + 0.004, 0.011
    return parts + cared(
        care,
        beam((x - w - 0.008, y - 0.004, z + h), (x + w + 0.008, y - 0.004, z + h + 0.003), 0.018, bar, seed, OAK),
        beam((x - w - 0.010, y - 0.007, z - h), (x + w + 0.010, y - 0.007, z - h - 0.001), 0.024, bar, seed + 1, OAK),
        beam((x - w, y - 0.003, z - h), (x - w, y - 0.003, z + h), bar, 0.016, seed + 2, OAK, round=0.003),
        beam((x + w, y - 0.003, z - h), (x + w, y - 0.003, z + h), bar, 0.016, seed + 3, OAK, round=0.003),
        beam((x, y - 0.002, z - h), (x, y - 0.002, z + h), 0.006, 0.012, seed + 4, OAK, round=0.002),
        beam((x - w, y - 0.002, z + 0.002), (x + w, y - 0.002, z + 0.002), 0.012, 0.006, seed + 5, OAK, round=0.002),
    )


# The thatched cottage


def ridge_at(x):
    return 0.425 - 0.018 * np.cos(x * 9) - 0.42 * np.maximum(np.abs(x) - 0.14, 0) ** 1.15


def slope_at(x, y):
    """How high the roof is, which hangs low, sags along its ridge and lifts over the window and the door."""
    brow = 0.040 * np.exp(-(((x - 0.088) / 0.058) ** 2)) * smoothstep(-0.03, -0.15, y)
    brow = brow + 0.034 * np.exp(-(((x + 0.100) / 0.062) ** 2)) * smoothstep(-0.03, -0.15, y)
    return ridge_at(x) - 1.32 * (np.sqrt(y * y + 0.0009) - 0.03) + brow + 0.004 * np.sin(x * 40)


BUNDLE = 0.0235


def thatch(c):
    q = c["q"]
    x, y = q[:, 0], q[:, 1]
    s = np.abs(y) * 1.62 + 0.004 * np.sin(x * 23) + (y > 0) * 0.02
    count = lambda k: x / BUNDLE + 0.5 * (k % 2) + 0.35 * np.sin(k * 5.1) + fractal(np.c_[x * 17, s * 5 + k * 3], 51, 1) * 0.75
    height, lip, under, each, side = bundled(s, count, fray(x, 1.0), 0.044, 0.041)
    relief, colour = straws(c, s, x, lip, under, each, side)
    # The capping over the ridge: its edge is cut to points, and split hazel holds it down.
    saw = lambda size, shift=0.0: np.abs((x / size + shift) % 1.0 - 0.5) * 2
    cap = 0.082 + 0.013 * saw(0.048) - s
    on = smoothstep(0.0, 0.0022, cap)
    capped = fractal(np.c_[x * 165, s * 9], 52, 2)
    fresh = mix(linear("#5a4a31"), linear("#c0a876"), 0.55 + capped * 0.6 + fractal(np.c_[x * 40, s * 5], 53, 2) * 0.35)
    hazel = np.minimum.reduce([np.abs(s - 0.052), np.abs(s - 0.074), np.abs(s - 0.063 + 0.011 * (2 * saw(0.036, 0.2) - 1)) * 0.72])
    rod_ = smoothstep(0.0025, 0.0012, hazel) * on
    colour = mix(colour, linear("#30261a"), np.exp(-np.maximum(-cap, 0) / 0.005) * (1 - on) * 0.8)
    colour = mix(mix(colour, fresh, on), linear("#5b4029"), rod_ * 0.95)
    colour = mix(colour, linear("#33281a"), smoothstep(0.0050, 0.0026, hazel) * (1 - rod_) * on * 0.45)
    height = height * (1 - on) + on * 0.0088 + rod_ * 0.0022
    relief = relief * (1 - on) + capped * 0.0014 * on * (1 - rod_)
    # At the gables, and below, only the ends of the straw show.
    end = np.maximum(smoothstep(0.55, 0.8, np.abs(c["n"][:, 0])), smoothstep(0.05, -0.35, c["n"][:, 2]))
    ends, dull = cut_ends(c, np.c_[x, -np.abs(y) * 1.32 * 2.5, q[:, 2]], np.abs(y))
    return (height - 0.0040 + relief) * (1 - end) + ends * end, mix(colour, dull, end)


thatch.mossy = 0.55


def rolled(c):
    """Straw bent over the ridge."""
    q = c["q"]
    around = np.arctan2(q[:, 1], q[:, 2] - ridge_at(q[:, 0]) + 0.004) * 0.025
    stalk, broad = fractal(np.c_[q[:, 0] * 165, around * 10], 54, 2), fractal(np.c_[q[:, 0] * 36, around * 6], 55, 2)
    end = smoothstep(0.6, 0.85, np.abs(c["n"][:, 0]))
    rings = np.cos(np.hypot(q[:, 1] * 0.75, q[:, 2] - ridge_at(q[:, 0])) * 900)
    tone = 0.52 + stalk * 0.55 + broad * 0.4 - c["hollow"] * 0.6
    return stalk * 0.0015 + broad * 0.0016, mix(linear("#54462f"), linear("#bda673"), tone * (1 - end) + (0.4 + rings * 0.2) * end)


rolled.mossy = 0.6


def cottage_thatched():
    random, parts = np.random.default_rng(4), []
    long, deep, wall = 0.185, 0.125, 0.205
    seen = lambda q: np.where(q[:, 1] < 0, 0.4, 0.1)
    parts += cared(seen, Part(box((long, deep, 0.13), round=0.012), (long, deep, 0.13), WALL, (0, 0, 0.085)))
    gable = lambda p: np.maximum.reduce([np.abs(p[:, 0]) - long + 0.002, np.abs(p[:, 1]) - deep + 0.002, (np.abs(p[:, 1]) * 1.25 + p[:, 2] - 0.36) * 0.62, 0.15 - p[:, 2]])
    parts += cared(0.1, Part(gable, (long, deep, 0.11), WALL, middle=(0, 0, 0.255)))
    # A footing of field stones, all the way round, with the shapes they always had.
    seed = 62
    for face, ((ax, ay), (bx, by)) in enumerate((((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1)))):
        a, b = np.array([ax * long, ay * deep]), np.array([bx * long, by * deep])
        run_, u = np.linalg.norm(b - a), 0.0
        while u < run_ - 0.01:
            wide = min(random.uniform(0.045, 0.075), run_ - u + 0.01)
            m = a + (b - a) * (u + wide / 2) / run_
            tall = random.uniform(0.042, 0.062)
            solid = block((wide * 0.54, 0.026, tall), seed, 0.12, 10, 0.8)
            doorway = face == 0 and abs(m[0] + 0.100) < 0.045
            parts += cared((0.6, 0.4, 0.1, 0.2)[face], Part(solid, (wide * 0.6, 0.03, tall * 1.1), trodden((wide * 0.8, 0.04)) if doorway else STONE, (*m, 0.0), [(Z, np.degrees(np.arctan2(*(b - a)[::-1])))], tint=random.uniform(-1, 1)))
            u, seed = u + wide, seed + 1
    front = -deep - 0.001
    # Timbers in the plaster.
    for k, x in enumerate((-long + 0.007, long - 0.007)):
        for y in (-deep + 0.005, deep - 0.005):
            parts += cared(0.6 if y < 0 else 0.1, beam((x, y, 0.03), (x, y, wall + 0.005), 0.024, 0.024, 200 + k * 3 + int(y > 0), OAK))
    parts += cared(
        0.6,
        beam((-long, front, wall - 0.010), (long, front, wall - 0.004), 0.014, 0.020, 210, OAK),
        beam((-0.020, front, 0.045), (-0.017, front, wall), 0.018, 0.013, 211, OAK),
        beam((-0.018, front, 0.055), (0.052, front, 0.10), 0.013, 0.016, 219, OAK),
    )
    for side in (-1, 1):
        x = side * long
        parts += cared(
            0.55,
            beam((x, -deep, wall), (x, deep, wall + 0.004), 0.013, 0.020, 212 + side, OAK),
            beam((x, 0.0, wall), (x, 0.003, 0.35), 0.018, 0.013, 215 + side, OAK),
            beam((x, -0.005, 0.06), (x, deep - 0.02, wall - 0.01), 0.013, 0.018, 218 + side, OAK),
        )
    # The door, under a crooked lintel, with a step. Its edge is bare where hands push it.
    door = -0.100
    for k in range(4):
        x = door - 0.030 + k * 0.020
        parts += cared(0.8, beam((x, front - 0.002, 0.012), (x + 0.001, front - 0.002, 0.140 + 0.010 * (k in (1, 2))), 0.0192, 0.012, 230 + k, RUBBED if k == 3 else PAINT, round=0.0025))
    for z in (0.044, 0.118):
        parts += cared(0.7, beam((door - 0.040, front - 0.0085, z), (door + 0.012, front - 0.0085, z + 0.001), 0.005, 0.0085, 233, wrought, round=0.0015))
    parts += cared(
        0.7,
        beam((door - 0.048, front - 0.003, 0.005), (door - 0.046, front - 0.003, 0.155), 0.017, 0.022, 236, OAK),
        beam((door + 0.047, front - 0.003, 0.005), (door + 0.046, front - 0.003, 0.152), 0.017, 0.022, 237, OAK),
        beam((door - 0.064, front - 0.004, 0.158), (door + 0.062, front - 0.004, 0.162), 0.026, 0.021, 238, OAK, -0.006),
        Part(slab((0.060, 0.034, 0.020), 5, 6, 12), (0.07, 0.04, 0.022), trodden((0.060, 0.034)), (door, front - 0.030, 0.002)),
    )
    parts += cared(1.0, Part(ball((0.0076, 0.0066, 0.0076)), 0.008, satin, (door + 0.026, front - 0.0125, 0.082)), Part(box((0.0052, 0.0014, 0.0120), round=0.001), (0.006, 0.002, 0.012), wrought, (door + 0.026, front - 0.0085, 0.080)))
    parts += pane_window(0.088, front, 0.128, 0.066, 0.056, 240, lit_pane((0.033, 0.028)), 0.85)
    side = pane_window(0.0, 0.0, 0.0, 0.048, 0.050, 250, lit_pane((0.024, 0.025), 0.55, False), 0.7)
    parts += together(side, (long + 0.001, -0.052, 0.140), (Z, 90))

    def roof(p):
        x, y, z = p.T
        top = slope_at(x, y)
        # The lower edge is as ragged as its bundles, and never hangs further out than it did.
        tooth = np.maximum(fractal(np.c_[x * 44, np.sign(y)], 56, 2) * 0.0190 + 0.0010, 0) + fractal(np.c_[x * 120, np.sign(y)], 57, 1) * 0.0016
        over = np.maximum(np.abs(x) - 0.2335 + 0.08 * np.abs(y), np.abs(y) - 0.182 + 0.0195 * (y < 0) + 0.006 * np.sin(x * 31 + 1) + tooth)
        shell_ = np.maximum((z - top) * 0.6, (top - 0.082 - z) * 0.6)
        h = np.maximum(0.018 - np.abs(shell_ - over), 0) / 0.018
        return np.maximum(shell_, over) + h * h * 0.0045

    looked = lambda q: np.where(q[:, 1] < 0.02, np.where(q[:, 1] < -0.138, 0.8, 0.6), 0.3) * np.where(q[:, 2] < slope_at(q[:, 0], q[:, 1]) - 0.03, 0.3, 1)
    parts += cared(looked, Part(roof, (0.24, 0.20, 0.17), thatch, middle=(0, 0, 0.29)))
    # A roll of straw along the ridge, bound with rope.
    roll = lambda p: (np.hypot(p[:, 1] * 0.75, p[:, 2] - ridge_at(p[:, 0]) + 0.001) - 0.0205 + 0.10 * np.maximum(np.abs(p[:, 0]) - 0.17, 0)) * 0.9
    parts += cared(0.5, Part(roll, (0.225, 0.032, 0.05), rolled, middle=(0, 0, 0.42)))
    places = np.array([-0.192, -0.132, -0.070, -0.008, 0.055, 0.118, 0.186])
    bound = lambda p: np.maximum(roll(p) - 0.0032, np.min(np.abs(p[:, 0][:, None] + p[:, 1][:, None] * 0.22 * np.array([1, -1, 1, -1, 1, -1, 1]) - places), 1) - 0.0042)
    parts += cared(0.6, Part(bound, (0.215, 0.036, 0.05), crisp(rope, 0.7), middle=(0, 0, 0.42)))
    z = 0.30
    for row in range(5):
        for k, (x, y) in enumerate(((-0.017, -0.016), (0.017, -0.016), (-0.017, 0.016), (0.017, 0.016))):
            parts += cared(0.45, ashlar((0.036, 0.034, 0.040), 270 + row * 4 + k, (0.135 + x, 0.052 + y, z + 0.02), [(Z, row * 3)], 0.13, 0.78, STONE))
        z += 0.039
    parts += cared(0.65, ashlar((0.092, 0.088, 0.016), 295, (0.135, 0.052, z + 0.007), [(Y, 3)], 0.06, 0.8, STONE))
    parts += cared(0.6, Part(cut(turned([(0.021, 0), (0.018, 0.045)], 0.002), turned([(0.012, 0.02), (0.012, 0.06)])), (0.024, 0.024, 0.026), smoked, (0.137, 0.052, z + 0.012), [(X, 5)], (0, 0, 0.023)))

    # Moss where rain gathers: between the two brows, behind the chimney, along the ridge, and low on the stones.
    def on_roof(*lobes, care=0.5):
        x, y = lobes[0][:2]
        n = (0, np.sign(y) * 0.80, 0.60)
        return pillow([(a, b, slope_at(np.array(a), np.array(b)) + 0.001, size) for a, b, size in lobes], n, 0.54, care)

    parts += [
        on_roof((-0.006, -0.118, 0.024), (0.013, -0.132, 0.019), (-0.024, -0.136, 0.016), (0.002, -0.093, 0.016), (-0.012, -0.076, 0.010)),
        on_roof((-0.166, -0.040, 0.021), (-0.190, -0.050, 0.017), (-0.146, -0.052, 0.014), (-0.176, -0.064, 0.012)),
        on_roof((0.176, -0.088, 0.018), (0.194, -0.099, 0.015), (0.183, -0.112, 0.012)),
        on_roof((0.094, 0.046, 0.021), (0.092, 0.072, 0.019), (0.112, 0.086, 0.020), (0.142, 0.090, 0.018), care=0.3),
        on_roof((-0.060, 0.090, 0.030), (-0.100, 0.100, 0.026), (-0.080, 0.124, 0.022), (-0.030, 0.110, 0.018), care=0.2),
        pillow([(0.094, -0.010, 0.436, 0.021), (0.073, -0.013, 0.437, 0.015), (0.116, -0.014, 0.434, 0.014)], (0, -0.4, 1), 0.52),
        pillow([(-0.098, -0.004, 0.427, 0.018), (-0.118, -0.008, 0.427, 0.013)], (0, -0.2, 1), 0.52),
        pillow([(0.110, 0.030, z + 0.011, 0.013), (0.111, 0.046, z + 0.012, 0.011)], care=0.4),
        pillow([(-0.178, -0.142, 0.046, 0.017), (-0.192, -0.130, 0.040, 0.014)], (0, -0.4, 1)),
        pillow([(-0.147, -0.150, 0.014, 0.016), (-0.136, -0.158, 0.016, 0.011), (-0.158, -0.144, 0.018, 0.012)], (0, -0.3, 1)),
        pillow([(0.018, -0.137, 0.054, 0.014), (0.034, -0.139, 0.052, 0.011)], (0, -0.5, 1)),
        pillow([(0.196, -0.060, 0.046, 0.016), (0.200, -0.040, 0.044, 0.013)], (0.5, 0, 1), care=0.4),
    ]

    def crooked(p):
        q = p.copy()
        q[:, 0] += 0.13 * p[:, 2] + 0.10 * p[:, 2] ** 2 - 0.018
        q[:, 2] += 0.05 * p[:, 0] + 0.006 * np.sin(p[:, 0] * 14)
        q[:, 1] += 0.035 * p[:, 2] * np.sin(p[:, 0] * 8)
        return q

    return dict(parts=parts, moss=-0.07, soft=0.002, fine=0.0034, wet=0.03, size=1.12, shift=crooked)


def smoked(c):
    """Terracotta, darker towards the top where the smoke comes out."""
    relief, colour = clay(c)
    return relief, colour * (0.62 - 0.30 * smoothstep(0.020, 0.048, c["q"][:, 2]))[:, None]


smoked.mossy = 0.2


# The stump


HAT_LOW, HAT_TALL, SLOPE = 0.27, 0.318, 0.40


def in_hat(p):
    """Where points are on the bent hat: how high from 0 to 1, the angle round it, and how far from its middle."""
    high = np.clip((p[:, 2] - HAT_LOW) / HAT_TALL, 0, 1.2)
    q = p[:, :2] - np.stack([0.075 * high**2.2, 0.01 * high], -1)
    return high, np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1])


def hat_size(high, a):
    return 0.232 * np.clip(1 - high, 0, 1) ** 0.86 + 0.0095 + 0.006 * np.sin(a * 5 + 2) * (1 - np.clip(high, 0, 1))


def bundles_round(k):
    """How many bundles there are in a course of the hat."""
    return max(int(round(2 * np.pi * 0.232 * min((k + 0.9) * COURSE / SLOPE, 1) ** 0.86 / 0.0255)), 5)


def hat(c):
    q = c["q"]
    high, a, r = in_hat(q)
    s = (1 - high) * SLOPE + 0.004 * np.sin(a * 4 + 1)
    count = lambda k: a / (2 * np.pi) * bundles_round(k) + 0.5 * (k % 2) + 0.4 * np.sin(k * 5.1) + fractal(np.c_[np.cos(a) * 2.6, np.sin(a) * 2.6, s * 5 + k * 3], 62, 1) * 0.75
    height, lip, under, each, side = bundled(s, count, fray(a * 0.16, 2.0))
    # Straws keep their width, so they are counted anew in every course.
    row = np.floor(s / 0.09)
    x = a * 0.232 * np.maximum((row + 0.7) * 0.09 / SLOPE, 0.02) ** 0.86
    relief, colour = straws(c, s, x, lip, under, each, side)
    tip = smoothstep(0.050, 0.030, s)
    colour = mix(colour, mix(linear("#54462f"), linear("#bda673"), 0.5 + fractal(np.c_[a * 9, s * 9], 61, 2) * 0.8), tip)
    end = smoothstep(-0.05, -0.45, c["n"][:, 2])
    ends, dull = cut_ends(c, np.c_[q[:, 0], r * 0.3, q[:, 2]], a * 0.2)
    return ((height - 0.0040) * (1 - tip) + relief) * (1 - end) + ends * end, mix(colour, dull, end)


hat.mossy = 0.55


def rind(c):
    """Bark in long plates with dark clefts between them."""
    q = c["q"] + fractal(c["q"] * 13, 71, 2)[:, None] * np.array([0.013, 0.013, 0.004])
    cleft = smoothstep(0.02, 0.52, fractal(q * np.array([27, 27, 6]), 72, 3, ridged=True))
    flake, broad = fractal(q * np.array([60, 60, 26]), 74, 3), fractal(q * 8, 75, 2)
    tone = 0.74 - cleft * 0.80 + flake * 0.38 + broad * 0.25 + c["edge"] * 0.25 - c["hollow"] * 0.3
    c["rough"] = 0.86 - 0.08 * (1 - cleft)
    return -cleft * 0.0080 + flake * 0.0016, mix(linear("#3d3025"), linear("#a08b72"), tone)


rind.mossy = 0.75


def cottage_stump():
    parts = []

    def trunk(p):
        a, r, z = np.arctan2(p[:, 1], p[:, 0]), np.hypot(p[:, 0], p[:, 1]), p[:, 2]
        # Roots run out from it, but not in front of the door.
        root = np.maximum(np.cos(a * 2.5 + 0.7 + 0.5 * np.sin(a)), 0) ** 2 * (1 - 0.9 * np.exp(-(((a + np.pi / 2) / 0.5) ** 2)))
        size = 0.142 + 0.016 * np.exp(-((z - 0.02) / 0.09) ** 1.0 * (z > 0.02)) + 0.113 * root * np.exp(-np.maximum(z + 0.03, 0) / 0.055)
        size += 0.007 * np.cos(3 * a + 1) + 0.006 * np.sin(7 * a + z * 9) + 0.02 * smoothstep(0.2, 0.32, z)
        return np.maximum((r - size) * 0.7, z - 0.315)

    parts += cared(lambda q: np.where(q[:, 1] < 0.04, 0.7, 0.3), Part(trunk, (0.27, 0.27, 0.19), rind, middle=(0, 0, 0.13)))
    parts += cared(0.4, log((0.12, 0.03, 0.17), (0.235, 0.055, 0.275), 0.036, 0.026, 7, turned_stuff(rind, lambda q: q[:, [1, 2, 0]]), 0.004))
    front = -0.150
    # A round door of boards in a round frame. The board by the knob is worn.
    x0, z0, r = -0.018, 0.098, 0.066
    round_ = lambda p: np.hypot(p[:, 0], p[:, 2])
    boards, used = (turned_stuff(crisp(stuff, 0.7, rough, 0.0), lambda q: q[:, [2, 1, 0]]) for stuff, rough in ((DOOR, 0.66), (wood("#4a3a2c", "#a88a66", "#70503a", 0.34), 0.58)))
    for k in range(5):
        x = (k - 2) * 0.0262
        solid = lambda p, x=x: np.maximum.reduce([round_(p + [x, 0, 0]) - r, np.abs(p[:, 0]) - 0.0120, np.abs(p[:, 1]) - 0.012])
        parts += cared(0.8, Part(solid, (0.013, 0.012, r), used if k == 4 else boards, (x0 + x, front - 0.010, z0), tint=(-1) ** k * 0.3))
    ring_ = lambda p: np.maximum(np.abs(round_(p) - r - 0.009) - 0.0105, np.abs(p[:, 1]) - 0.023)
    parts += cared(0.75, Part(ring_, (0.09, 0.024, 0.09), hoop(OAK), (x0, front - 0.006, z0)))
    parts += cared(1.0, Part(ball((0.0070, 0.0062, 0.0070)), 0.0075, satin, (x0 + 0.036, front - 0.026, z0 - 0.002)))
    for z in (0.034, -0.034):
        parts += cared(0.75, beam((x0 - 0.058, front - 0.0225, z0 + z), (x0 + 0.018, front - 0.0225, z0 + z), 0.005, 0.0085, 3, wrought, round=0.0015))
    parts += cared(0.8, Part(slab((0.075, 0.045, 0.026), 15, 7, 12), (0.09, 0.05, 0.03), trodden((0.075, 0.045)), (x0, front - 0.052, 0.002)))
    parts += cared(0.85, Part(slab((0.0495, 0.0385, 0.018), 17, 6, 12), (0.05, 0.04, 0.02), trodden((0.046, 0.036)), (x0 + 0.03, front - 0.140 + 0.03, 0.001), tint=0.7))
    # A little round window to its right, higher up.
    pane = cared(1.0, Part(lambda p: np.maximum(round_(p) - 0.026, np.abs(p[:, 1]) - 0.008), (0.028, 0.009, 0.028), lit_pane((0.026, 0.026))))
    frame = cared(
        0.85,
        Part(lambda p: np.maximum(np.abs(round_(p) - 0.029) - 0.006, np.abs(p[:, 1]) - 0.015), (0.036, 0.016, 0.036), hoop(OAK)),
        beam((-0.028, -0.008, 0), (0.028, -0.008, 0.001), 0.007, 0.005, 1, OAK, round=0.002),
        beam((0, -0.008, -0.028), (0.001, -0.008, 0.028), 0.005, 0.007, 2, OAK, round=0.002),
    )
    parts += together([*pane, *frame], np.array([np.sin(np.radians(48)), -np.cos(np.radians(48)), 0]) * 0.150 + [0, 0, 0.198], (Z, 48))

    # A tall straw hat for a roof, bent at the tip.
    def roof(p):
        z = p[:, 2]
        high, a, r = in_hat(p)
        eave = 0.272 + 0.022 * np.sin(a * 2 + 0.6) + 0.008 * np.sin(a * 5)
        lift = 0.030 * np.exp(-(((a + np.pi / 2) / 0.55) ** 2))
        round_ = np.stack([np.cos(a), np.sin(a), a * 0], -1)
        tooth = fractal(round_ * 9.5, 63, 2) * 0.0170 + fractal(round_ * 26, 64, 1) * 0.0025
        outer = (r - hat_size(high, a)) * 0.72
        under = (eave + lift - z + 0.16 * (r - 0.21) + tooth) * 0.9
        h = np.maximum(0.018 - np.abs(outer - under), 0) / 0.018
        return np.maximum.reduce([outer, under, z - 0.592]) + h * h * 0.0045

    looked = lambda q: np.where(q[:, 1] < 0.05, np.where(q[:, 2] < 0.312, 0.8, 0.6), 0.3) * np.where(np.hypot(q[:, 0], q[:, 1]) < hat_size((q[:, 2] - HAT_LOW) / HAT_TALL, 0) - 0.07, 0.3, 1)
    parts += cared(looked, Part(roof, (0.26, 0.26, 0.19), hat, middle=(0.02, 0, 0.43)))

    def bound(p):
        high, a, r = in_hat(p)
        turn = np.minimum(np.abs(high - 0.862 - 0.010 * np.sin(a)), np.abs(high - 0.888 + 0.012 * np.sin(a + 1)))
        return np.hypot(r - hat_size(high, a) - 0.0005, turn * HAT_TALL) - 0.0040

    parts += cared(0.6, Part(bound, (0.075, 0.065, 0.02), crisp(rope, 0.7), middle=(0.055, 0.008, 0.548)))
    z = 0.38
    for row in range(5):
        for k, (x, y) in enumerate(((-0.014, -0.013), (0.014, -0.013), (-0.014, 0.013), (0.014, 0.013))):
            parts += cared(0.45, ashlar((0.030, 0.028, 0.034), 370 + row * 4 + k, (-0.112 + x - row * 0.002, 0.03 + y, z), [(Z, row * 4)], 0.13, 0.78, STONE))
        z += 0.033
    parts += cared(0.65, ashlar((0.072, 0.068, 0.013), 395, (-0.122, 0.03, z - 0.010), [(Y, -4)], 0.06, 0.8, STONE))

    def on_hat(*lobes, care=0.5):
        """Moss at angles round the hat, heights from 0 to 1, and sizes."""
        placed = []
        for degrees, high, size in lobes:
            a = np.radians(degrees)
            r = float(hat_size(np.array(high), a)) + 0.001
            placed.append((0.075 * high**2.2 + r * np.cos(a), 0.01 * high + r * np.sin(a), HAT_LOW + high * HAT_TALL, size))
        a = np.radians(lobes[0][0])
        return pillow(placed, (np.cos(a) * 0.80, np.sin(a) * 0.80, 0.60), 0.54, care)

    parts += [
        on_hat((-122, 0.42, 0.024), (-134, 0.36, 0.021), (-118, 0.31, 0.017), (-130, 0.50, 0.014), (-142, 0.45, 0.012)),
        on_hat((-52, 0.20, 0.021), (-60, 0.15, 0.018), (-50, 0.13, 0.017), (-43, 0.16, 0.013)),
        on_hat((-20, 0.60, 0.018), (-34, 0.55, 0.014), (-8, 0.54, 0.013)),
        on_hat((160, 0.44, 0.022), (172, 0.38, 0.018), (150, 0.40, 0.016), care=0.3),
        on_hat((82, 0.42, 0.026), (95, 0.46, 0.021), (70, 0.38, 0.019), care=0.2),
        pillow([(-0.142, 0.010, z - 0.004, 0.015), (-0.126, 0.012, z - 0.004, 0.012)], care=0.4),
        pillow([(-0.150, -0.105, 0.028, 0.024), (-0.128, -0.124, 0.022, 0.018), (-0.166, -0.086, 0.034, 0.017), (-0.146, -0.128, 0.006, 0.016)], (-0.4, -0.5, 1)),
        pillow([(0.126, -0.118, 0.020, 0.021), (0.143, -0.103, 0.026, 0.017), (0.112, -0.130, 0.012, 0.014)], (0.4, -0.5, 1)),
        pillow([(-0.088, -0.206, 0.014, 0.014), (-0.080, -0.194, 0.018, 0.012)], (-0.3, 0, 1)),
        pillow([(0.196, 0.030, 0.262, 0.016), (0.180, 0.026, 0.248, 0.013)], (-0.5, -0.1, 1), care=0.4),
    ]
    return dict(parts=parts, moss=-0.05, soft=0.0025, fine=0.0036, wet=0.03, size=1.0)


SHAPES = {"cottage": dict(thatched=cottage_thatched, stump=cottage_stump)}


# How far the released models reach in twenty directions around them, and how
# high. Saved jars count on it, so better ones have to fill the same room.
REACH = {
    "thatched": ([0.2628, 0.2909, 0.2939, 0.2778, 0.2395, 0.2149, 0.2382, 0.2886, 0.3107, 0.3037, 0.2956, 0.308, 0.3283, 0.3164, 0.2735, 0.2117, 0.2493, 0.2874, 0.2973, 0.2863], 0.6153),
    "stump": ([0.2581, 0.2657, 0.2521, 0.2638, 0.2868, 0.2985, 0.283, 0.2433, 0.2624, 0.2579, 0.2415, 0.224, 0.2471, 0.2704, 0.2688, 0.2506, 0.2291, 0.227, 0.2342, 0.2531], 0.5939, 0.2945),
}


def detailed(look, shape, draft):
    return fitted(assemble(draft=draft, **SHAPES[look][shape]()), *REACH[shape])


if __name__ == "__main__":
    kit.simplified = simplified
    run(FAMILIES, detailed, away=2.1)
