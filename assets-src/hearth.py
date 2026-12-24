"""
Small signs that somebody lives here: a campfire and things for tea.

  python3 assets-src/build.py ornament-campfire

Put together from parts in the way of garden.py, which has the parts' stuffs too.
"""
import os
import sys

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402
from garden import BROWN, FIELD, X, Y, Z, Part, assemble, log, mix, pebble, rope  # noqa: E402
from kit import fractal, linear, noise, only, run, smoothstep  # noqa: E402
from solids import ball, box, cut, join, tube, turned, turning  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "campfire", "label": "Campfire", "shapes": ["burning", "kettle"], "triangles": 3400, "cage": 0.01},
    {"kind": "ornament", "look": "tea", "label": "Tea things", "shapes": ["table", "cup"], "triangles": 3490, "cage": 0.008, "shine": 512, "quality": 78},
]


# Triangles and room on the texture go where they are seen most.


def cared(care, *parts):
    """Asks for more triangles (1) or fewer (0) on these parts."""
    for part in parts:
        part.care = care
    return list(parts)


simplified_evenly = kit.simplified


def simplified(high, name, triangles):
    """As in kit.py. A model whose parts have `care` keeps more of the shape of some, and paints those larger."""
    if "fewer" not in high.vertex_groups:
        return simplified_evenly(high, name, triangles)
    low = high.copy()
    low.data = high.data.copy()
    low.name = low.data.name = name
    bpy.context.collection.objects.link(low)
    only(low)
    modifier = low.modifiers.new("fewer", "DECIMATE")
    low.data.calc_loop_triangles()
    modifier.ratio = triangles / len(low.data.loop_triangles)
    # Strong enough that a small cup keeps short edges beside a broad table.
    modifier.vertex_group, modifier.vertex_group_factor = "fewer", 6.0
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    mesh = low.data
    mesh.color_attributes.remove(mesh.color_attributes["colour"])
    weight = np.array([v.groups[0].weight if v.groups else 1.0 for v in mesh.vertices])
    low.vertex_groups.clear()
    mesh.shade_smooth()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=np.radians(70), island_margin=0.012)
    bpy.ops.object.mode_set(mode="OBJECT")
    places = np.empty(len(mesh.loops) * 2)
    layer = mesh.uv_layers.active.data
    layer.foreach_get("uv", places)
    places = places.reshape(-1, 2)
    for face in mesh.polygons:
        if weight[list(face.vertices)].mean() < 0.36:
            places[list(face.loop_indices)] *= 1.55
    layer.foreach_set("uv", places.ravel())
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, margin_method="FRACTION", margin=0.004)
    bpy.ops.object.mode_set(mode="OBJECT")
    return low


kit.simplified = simplified


def curve(points, radii, count=26):
    """A rod that bends smoothly through some points."""
    points, radii = np.array(points, float), np.array(radii, float)
    line = np.c_[points, radii]
    line = np.vstack([2 * line[0] - line[1], line, 2 * line[-1] - line[-2]])
    made = []
    for t in np.linspace(0, len(points) - 1, count):
        k = min(int(t), len(points) - 2)
        f, (a, b, c, d) = t - k, line[k : k + 4]
        made.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3))
    made = np.array(made)
    return tube(made[:, :3], made[:, 3])


def rounded(a, b, soft):
    """What is inside both, with the edge between them rounded."""
    h = np.maximum(soft - np.abs(a - b), 0) / soft
    return np.maximum(a, b) + h * h * soft / 4


# Stuffs


def charred(stuff, middle=(0, 0, 0.07), reach=0.105):
    """Wood that has burned black toward the fire, with a grey bloom and a last glow in its cracks."""

    def burned(c):
        relief, colour = stuff(c)
        far = np.linalg.norm((c["p"] - middle) * [1, 1, 0.7], axis=1) + fractal(c["p"] * 26, 101, 3) * 0.022
        burnt = smoothstep(reach, reach * 0.62, far)
        checks = smoothstep(0.55, 0.9, fractal(c["q"] * np.array([60, 45, 45]), 102, 2, ridged=True))
        coal = mix(linear("#1d1917"), linear("#5d5650"), 0.25 + fractal(c["q"] * 60, 103, 3) * 0.6 + c["edge"] * 0.35)
        coal = mix(coal, linear("#d2632a"), checks * smoothstep(reach * 0.75, reach * 0.35, far) * 0.9)
        return relief - checks * burnt * 0.0015, mix(colour, coal, burnt)

    burned.mossy = 0.35
    return burned


def ember(c):
    grain, glow = fractal(c["q"] * 75, 104, 3), smoothstep(-0.25, 0.4, fractal(c["p"] * 34, 105, 3) + c["tint"] * 0.2)
    hot = mix(linear("#a23c1c"), linear("#eb9a45"), glow + c["hollow"] * 0.35)
    ash = smoothstep(0.05, 0.4, fractal(c["p"] * 42, 106, 3) + c["edge"] * 0.35 - 0.1)
    return grain * 0.0016, mix(hot, linear("#3b322d"), ash * 0.85)


def ash(c):
    grain, soft = fractal(c["p"] * 120, 107, 3), fractal(c["p"] * 22, 108, 3)
    colour = mix(linear("#39332f"), linear("#99928a"), 0.45 + soft * 0.7 + grain * 0.35)
    glow = smoothstep(0.075, 0.02, np.hypot(c["p"][:, 0], c["p"][:, 1])) * smoothstep(0.0, 0.4, soft + 0.1)
    return soft * 0.004 + grain * 0.0012, mix(colour, linear("#c4602c"), glow * 0.75)


def fire(high):
    """Pale and yellow in the heart, deeper toward the tips."""

    def stuff(c):
        t = c["q"][:, 2] / high + fractal(c["p"] * np.array([30, 30, 12]), 109, 2) * 0.16
        colour = mix(linear("#f6cf7c"), linear("#ec9a3f"), smoothstep(0.05, 0.42, t))
        colour = mix(colour, linear("#c4582c"), smoothstep(0.38, 0.95, t))
        return fractal(c["p"] * np.array([42, 42, 12]), 110, 2) * 0.0012, colour

    stuff.mossy = 0.0
    return stuff


ember.mossy = ash.mossy = 0.0


def enamel(dark, light, soot=None):
    """Glazed iron that has been knocked about: chipped to rust, and black where the fire reaches it."""

    def stuff(c):
        cloud, grain = fractal(c["q"] * 28, 111, 3), fractal(c["q"] * 120, 112, 2)
        colour = mix(linear(dark), linear(light), 0.5 + cloud * 0.5 + c["edge"] * 0.25 - c["hollow"] * 0.4)
        chip = smoothstep(0.36, 0.44, fractal(c["q"] * 44, 113, 3) + c["edge"] * 0.22)
        rust = mix(linear("#33261f"), linear("#855537"), 0.5 + grain * 0.8)
        colour = mix(colour, rust, chip)
        if soot is not None:
            colour = mix(colour, linear("#1e1b1a"), smoothstep(soot + 0.030, soot - 0.012, c["p"][:, 2] + cloud * 0.016) * 0.9)
        return cloud * 0.0008 - chip * 0.0009, colour

    stuff.mossy = 0.0
    return stuff


def china(pattern=None, whole=None, crazing=60, rim=None):
    """
    Hand-painted pottery under a soft glaze. `pattern(q, colour)` paints on it, and what is broken inside the
    solid `whole` shows bare clay. At `rim`, a radius and a height, the glaze has worn thin in a line.
    """

    def stuff(c):
        q = c["q"]
        cloud, grain = fractal(q * 16, 121, 3), fractal(q * 130, 122, 2)
        around = np.arctan2(q[:, 1], q[:, 0])
        colour = mix(linear("#a99c82"), linear("#e0d7c2"), 0.70 + cloud * 0.40 + grain * 0.05 + c["edge"] * 0.12 - c["hollow"] * 0.55)
        if pattern is not None:
            colour = pattern(q, colour, cloud)
        lines = smoothstep(0.95, 0.99, 1 - np.abs(noise(q * crazing + cloud[:, None] * 0.6, 123)))
        colour = mix(colour, linear("#857257"), lines * smoothstep(0.0, 0.4, cloud) * 0.32)
        # Glaze runs together in the corners, where it is thicker and a little green.
        colour = mix(colour, linear("#9d9c80"), c["hollow"] * 0.20)
        rough = 0.19 + 0.07 * smoothstep(-0.4, 0.5, fractal(q * 38, 124, 2)) + lines * 0.08
        if rim is not None:
            away = np.hypot(np.hypot(q[:, 0], q[:, 1]) - rim[0], q[:, 2] - rim[1])
            thin = smoothstep(0.0013, 0.0004, away + 0.0003 * np.sin(around * 5 + 2) + 0.0010 * fractal(q * 60, 125, 2))
            colour = mix(colour, linear("#9c7350"), thin * 0.70)
            rough = rough + thin * 0.28
        bare = np.zeros(len(q))
        if whole is not None:
            bare = smoothstep(-0.0012, -0.0032, whole(q))
            colour = mix(colour, mix(linear("#8d6f52"), linear("#c0a37e"), 0.5 + grain + cloud), bare)
        c["rough"] = rough + (0.92 - rough) * bare
        return cloud * 0.0003 + grain * bare * 0.0012, colour

    stuff.mossy = 0.25
    return stuff


def tea(c):
    r = np.hypot(c["q"][:, 0], c["q"][:, 1])
    c["rough"] = np.full(len(r), 0.08)
    return np.zeros(len(r)), mix(linear("#7d4a25"), linear("#4a2a17"), smoothstep(0.013, 0.021, r) * 0.7 + fractal(c["p"] * 40, 125, 2) * 0.25)


tea.mossy = 0.0


def cushion(c):
    tufts, lumps = fractal(c["p"] * 130, 126, 2) * 0.5 + 0.5, fractal(c["p"] * 34, 127, 2) * 0.5 + 0.5
    c["rough"] = np.full(len(tufts), 0.90)
    return tufts * 0.004 + lumps * 0.007, mix(linear("#232f17"), linear("#6d7c48"), tufts * 0.75 + lumps * 0.6 - 0.2)


cushion.mossy = 0.0


def flesh(c):
    """The stem of a mushroom, with fibres that run up it."""
    q = c["q"]
    a = np.arctan2(q[:, 1], q[:, 0])
    fibres = fractal(np.stack([np.cos(a) * 9, np.sin(a) * 9, q[:, 2] * 9], -1), 128, 3)
    colour = mix(linear("#8c7a60"), linear("#d2c5a8"), 0.62 + fibres * 0.6 + c["edge"] * 0.2 - c["hollow"] * 0.55)
    c["rough"] = 0.68 + fibres * 0.1
    return fibres * 0.0018, mix(colour, linear("#6f5a41"), smoothstep(0.05, -0.02, c["p"][:, 2]) * 0.6)


flesh.mossy = 0.6


def scattered(seed, count, near, far, small, large, keep_off=()):
    """Places for warts on a cap: (x, y, size), larger toward the middle, never on one another nor on what stands there."""
    random, found = np.random.default_rng(seed), []
    for _ in range(4000):
        r, a = np.sqrt(random.uniform((near / far) ** 2, 1)) * far, random.uniform(0, 2 * np.pi)
        x, y = r * np.cos(a), r * np.sin(a)
        size = (large + (small - large) * (r - near) / (far - near)) * random.uniform(0.70, 1.15)
        if all(np.hypot(x - u, y - v) > s + size for u, v, s in keep_off) and all(np.hypot(x - u, y - v) > (s + size) * 1.35 for u, v, s in found):
            found.append((x, y, size))
            if len(found) == count:
                break
    return found


def cap(dark, light, radius, gills_below, warts=(), high=0.30, size=1.0):
    """The top of a mushroom with raised, soft warts, each `high` for its size. Below `gills_below` it is the underside."""

    def stuff(c):
        q = c["q"]
        a, r = np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1])
        streaks = fractal(np.stack([np.cos(a) * 12, np.sin(a) * 12, r * 10], -1), 129, 3)
        blotch = fractal(q * 13, 130, 3)
        under = smoothstep(-0.25, -0.6, c["n"][:, 2]) * (q[:, 2] < gills_below)
        colour = mix(linear(dark), linear(light), 0.45 + streaks * 0.35 + blotch * 0.55 + c["edge"] * 0.2 - c["hollow"] * 0.3)
        colour = mix(colour, linear("#c3a583"), smoothstep(0.86, 1.0, r / radius) * 0.35)
        raised, pale, foot = np.zeros(len(r)), np.zeros(len(r)), np.zeros(len(r))
        facing = smoothstep(0.05, 0.35, c["n"][:, 2])
        for k, (x, y, s) in enumerate(warts):
            u, v = q[:, 0] - x, q[:, 1] - y
            near = np.hypot(u, v) < s * 1.8
            if not near.any():
                continue
            b = np.arctan2(v[near], u[near])
            d = np.hypot(u[near], v[near]) / (s * (1 + 0.10 * np.sin(2 * b + k) + 0.07 * np.sin(3 * b + k * 2.3)))
            raised[near] = np.maximum(raised[near], smoothstep(1.12, 0.35, d) * s * high)
            pale[near] = np.maximum(pale[near], smoothstep(1.06, 0.82, d))
            foot[near] = np.maximum(foot[near], np.exp(-(((d - 1.12) / 0.16) ** 2)))
        crumb = fractal(q * 120 / size, 131, 2)
        colour = mix(colour, linear(dark) * 0.7, foot * (1 - pale) * facing * 0.45)
        colour = mix(colour, mix(linear("#b9a583"), linear("#e2d6bb"), 0.62 + crumb * 0.5 + pale * 0.1), pale * facing * 0.94)
        gills = np.cos(a * 46) * 0.5 + 0.5
        colour = mix(colour, mix(linear("#6e5a43"), linear("#c8b796"), 0.15 + gills * 0.8), under)
        # Satin skin, dry warts and gills.
        c["rough"] = 0.40 + blotch * 0.10 + (0.78 - 0.40) * np.maximum(pale * facing, under)
        return (streaks * 0.0008 + (raised + crumb * pale * 0.0003) * facing) * (1 - under) + gills * 0.0014 * under, colour

    stuff.mossy = 0.45
    return stuff


# The fire


def tongue(at, high, wide, curl, heading):
    """One flame: round below, drawn out to a tip that curls over."""
    a = np.radians(heading)

    def field(p):
        t = np.clip((p[:, 2] - at[2]) / high, -0.3, 1.15)
        s = np.clip(t, 0, 1)
        sway = curl * (np.sin(s * 4.4 - 0.5) + 0.48) * s
        x, y = p[:, 0] - at[0] - np.cos(a) * sway, p[:, 1] - at[1] - np.sin(a) * sway
        size = wide * (0.62 + 1.55 * s) * (1 - s) ** 1.05 * 1.12
        return np.maximum(np.hypot(x, y) - size, (np.abs(t - 0.5) - 0.5) * high) * 0.72

    return field


def flames(tongues, high):
    solid = join(*[tongue(*each) for each in tongues], soft=0.016)
    return Part(solid, (0.085, 0.085, high / 2 + 0.01), fire(high), (0, 0, 0.040), middle=(0, 0, high / 2))


def hearth(seed, wood):
    """The ring of stones with its ash and embers, and the logs laid across."""
    random = np.random.default_rng(seed)
    parts = [Part(ball((0.128, 0.128, 0.030)), (0.13, 0.13, 0.032), ash, (0, 0, 0.004))]
    count = 10
    for k in range(count):
        a = (k + random.uniform(-0.16, 0.16)) * 2 * np.pi / count
        half = np.array([0.036, 0.044, 0.034]) * random.uniform(0.80, 1.16, 3)
        r = 0.142 + random.uniform(-0.006, 0.010)
        by = (r * np.cos(a), r * np.sin(a), 0.010 + random.uniform(-0.006, 0.005))
        parts.append(Part(pebble(half, seed * 20 + k, 11, 16, 0.70), half, FIELD, by, [(X, random.uniform(-14, 14)), (Y, random.uniform(-14, 14)), (Z, np.degrees(a))], tint=random.uniform(-1, 1)))
    for k in range(9):
        a, r = k * 2.4, 0.022 + 0.020 * np.sqrt(k)
        size = random.uniform(0.011, 0.018)
        parts.append(Part(pebble((size, size * 0.85, size * 0.75), seed + 60 + k, 9, 20, 0.7), size, ember, (r * np.cos(a), r * np.sin(a), 0.036), [(X, random.uniform(0, 90))], tint=random.uniform(-1, 1)))
    return parts + [log(a, b, start, end, seed + 30 + k, wood, 0.003) for k, (a, b, start, end) in enumerate((
        ((-0.128, -0.052, 0.058), (0.090, 0.050, 0.046), 0.019, 0.016),
        ((0.112, -0.078, 0.060), (-0.070, 0.066, 0.052), 0.018, 0.014),
        ((0.020, 0.128, 0.064), (-0.012, -0.070, 0.050), 0.017, 0.014),
        ((-0.118, 0.066, 0.062), (0.062, -0.026, 0.066), 0.014, 0.011),
    ))]


def burning():
    logs = charred(BROWN)
    parts = hearth(4, logs)
    parts.append(flames([
        ((0.0, 0.004, 0.0), 0.176, 0.040, 0.020, 15), ((-0.040, -0.012, 0.0), 0.118, 0.028, 0.015, 200), ((0.040, -0.014, 0.0), 0.128, 0.029, 0.016, -25),
        ((0.010, 0.042, 0.0), 0.110, 0.026, 0.013, 80), ((0.004, -0.044, 0.0), 0.080, 0.023, 0.010, 250),
    ], 0.176))
    # Wood kept ready beside the fire.
    parts += [
        log((0.115, -0.205, 0.006), (0.215, -0.120, 0.010), 0.013, 0.011, 71, BROWN, 0.002),
        log((0.150, -0.222, 0.004), (0.232, -0.146, 0.006), 0.011, 0.010, 72, BROWN, 0.002),
        log((0.128, -0.210, 0.026), (0.222, -0.150, 0.026), 0.010, 0.009, 73, BROWN, 0.002),
    ]
    return dict(parts=parts, moss=-0.10, soft=0.001, fine=0.0032, wet=0.012, stain=0.4)


def kettle():
    logs = charred(BROWN)
    parts = hearth(9, logs)
    parts.append(flames([
        ((0.002, 0.0, 0.0), 0.108, 0.036, 0.013, 30), ((-0.042, -0.010, 0.0), 0.088, 0.026, 0.012, 190), ((0.040, -0.016, 0.0), 0.080, 0.025, 0.011, -20),
        ((0.006, 0.040, 0.0), 0.076, 0.024, 0.010, 90), ((0.002, -0.042, 0.0), 0.058, 0.021, 0.008, 240),
    ], 0.108))
    # Three crooked sticks tied where they cross.
    top = np.array([0.0, 0.0, 0.405])
    for k, (heading, beyond) in enumerate(((100, 0.055), (215, 0.040), (-22, 0.068))):
        a = np.radians(heading)
        foot = np.array([0.205 * np.cos(a), 0.205 * np.sin(a), -0.03])
        way = top - foot
        aside = np.array([np.cos(a + 1.6), np.sin(a + 1.6), 0]) * 0.009
        parts.append(log(foot, top + aside + way / np.linalg.norm(way) * beyond, 0.0125, 0.0085, 80 + k, BROWN, 0.005))
    parts.append(Part(join(*[lambda p, z=z: np.hypot(np.hypot(p[:, 0], p[:, 1]) - 0.0185, p[:, 2] - z - p[:, 0] * 0.25) - 0.0048 for z in (-0.008, 0.0, 0.008)]), (0.026, 0.026, 0.022), rope, (0.001, 0, 0.402)))
    parts.append(log((0.0, 0.0, 0.395), (0.001, 0.0, 0.292), 0.0042, 0.0042, 90, rope, 0.001))

    body = turned([(0.036, 0.0), (0.050, 0.010), (0.056, 0.030), (0.050, 0.050), (0.032, 0.062), (0.030, 0.064)], 0.003)
    dents = [ball(0.030, (0.032, -0.072, 0.036)), ball(0.022, (-0.052, -0.048, 0.016))]
    body = cut(body, *dents, soft=0.008)
    lid = turned([(0.031, 0.064), (0.026, 0.071), (0.010, 0.076), (0.005, 0.080)], 0.002)
    knob = ball(0.0075, (0.002, 0, 0.087))
    spout = tube([(0.046, 0, 0.022), (0.070, 0, 0.034), (0.082, 0, 0.056), (0.092, 0, 0.064)], [0.014, 0.0105, 0.0078, 0.0070])
    lean = [(Y, 5), (Z, 8)]
    hang = np.array([0.0, 0.0, 0.176])
    coat = enamel("#4a5656", "#8f9a92", 0.190)
    parts.append(Part(join(body, spout, soft=0.008), (0.105, 0.066, 0.045), coat, hang, lean, (0.02, 0, 0.034)))
    parts.append(Part(join(lid, knob, soft=0.003), (0.036, 0.036, 0.018), enamel("#4a5656", "#8f9a92"), hang, [(X, 5), *lean], (0, 0, 0.080)))
    bow = lambda p: np.maximum(np.hypot(np.hypot(p[:, 0], (p[:, 2] - 0.052) * 0.80) - 0.050, p[:, 1]) - 0.0042, 0.050 - p[:, 2])
    parts.append(Part(bow, (0.056, 0.006, 0.036), enamel("#2b2724", "#5a4a3e"), hang, lean, (0, 0, 0.086)))
    return dict(parts=parts, moss=-0.10, soft=0.001, fine=0.0034, wet=0.012, stain=0.4)


# Tea


def band(z, low, high, ragged=0.0):
    return smoothstep(low - 0.0012, low + 0.0012, z + ragged) * smoothstep(high + 0.0012, high - 0.0012, z + ragged)


def brush(q, seed, size=1.0):
    """How much paint the brush left: more here, less there, and thin where it ran dry."""
    a = np.arctan2(q[:, 1], q[:, 0])
    along = fractal(np.stack([np.cos(a) * 2.2, np.sin(a) * 2.2, q[:, 2] * 260 / size], -1), seed, 3)
    return np.clip(0.80 + along * 0.55, 0.35, 1)


def dotted(low, high, dots, count):
    """A painted band with a row of dots under it."""

    def pattern(q, colour, cloud):
        a = np.arctan2(q[:, 1], q[:, 0])
        wobble = 0.0005 * np.sin(a * 3 + 1) + 0.0004 * np.sin(a * 7)
        colour = mix(colour, linear("#526b79"), band(q[:, 2], low, high, wobble) * brush(q, 141) * 0.92)
        step = 2 * np.pi / count
        k = np.round(a / step)
        along = (a - step * k) * np.hypot(q[:, 0], q[:, 1])
        far = np.hypot(along - 0.0005 * np.sin(k * 2.1), q[:, 2] - dots - 0.0005 * np.sin(k * 3.7)) - 0.0003 * np.sin(k * 5.1)
        return mix(colour, linear("#a5594e"), smoothstep(0.0042, 0.0030, far) * (0.78 + 0.16 * np.sin(k * 1.7)))

    return pattern


CUP_RIM = (0.0268, 0.0345)


def small_cup(by, turns, tint):
    wall = cut(turned([(0.010, 0.0), (0.012, 0.003), (0.0225, 0.014), (0.0263, 0.033)], 0.0017), turned([(0.015, 0.016), (0.0210, 0.029), (0.0232, 0.047)]), soft=0.0026)
    ear = lambda p: np.hypot(np.hypot(p[:, 0] - 0.0290, (p[:, 2] - 0.019) * 0.94) - 0.0092, p[:, 1]) - 0.0035
    glaze = china(dotted(0.0268, 0.0308, 0.0200, 9), rim=CUP_RIM)
    saucer = turned([(0.019, 0.0), (0.031, 0.0035), (0.0378, 0.0072)], 0.0021)
    return [
        *cared(1.0, Part(join(wall, lambda p: np.maximum(ear(p), 0.0185 - np.hypot(p[:, 0], p[:, 1])), soft=0.004), (0.043, 0.030, 0.021), glaze, np.array(by) + [0, 0, 0.007], turns, (0.006, 0, 0.017), tint=tint)),
        *cared(0.6, Part(turned([(0.0205, 0.016), (0.0218, 0.026)]), (0.022, 0.022, 0.006), tea, np.array(by) + [0, 0, 0.007], turns, (0, 0, 0.0205))),
        *cared(0.7, Part(saucer, (0.042, 0.042, 0.008), china(rim=(0.0385, 0.0089)), by, [(Y, 2.0), (X, -1.5)], (0, 0, 0.004), tint=tint)),
    ]


CUPS_AT = ((-0.088, -0.066), (0.092, -0.070))


def table():
    # A broad mushroom that has grown flat, a little higher on one side.
    level = [(Y, 2.0), (X, -1.5)]
    top = 0.140

    def plate(p):
        a, r = np.arctan2(p[:, 1], p[:, 0]), np.hypot(p[:, 0], p[:, 1])
        size = 0.192 * (1 + 0.035 * np.sin(a * 2 + 0.6) + 0.025 * np.sin(a * 5 + 2) + 0.012 * np.sin(a * 9))
        s = np.clip(r / size, 0, 1.3)
        upper = p[:, 2] - 0.004 * np.cos(s * 3) + 0.030 * np.clip(s - 0.62, 0, 1) ** 1.6 * 2.6
        lower = -0.046 + 0.040 * np.clip(1 - s, 0, 1) ** 0.5 * -0.35 - p[:, 2] + 0.004
        side = (r - size) * 0.8
        return np.maximum(rounded(side, upper * 0.85, 0.016), rounded(side, lower * 0.7, 0.012))

    pot_at = np.array([0.012, 0.052, top + 0.003])
    standing = [(x, y, 0.045) for x, y in CUPS_AT] + [(pot_at[0], pot_at[1], 0.058), (0.085, 0.022, 0.018), (-0.045, 0.076, 0.030)]
    warts = scattered(5, 30, 0.018, 0.176, 0.0052, 0.0102, standing)
    parts = [
        *cared(lambda q: np.where(np.hypot(q[:, 0], q[:, 1]) > 0.160, 0.4, 0.2), Part(lambda p: plate(p) - 0.004, (0.212, 0.212, 0.040), cap("#6f3a2c", "#a8664c", 0.195, -0.022, warts), (0, 0, top), level, (0, 0, -0.026))),
        *cared(0.0, Part(join(tube([(0.014, 0.008, -0.08), (0.004, 0.004, 0.02), (-0.004, 0.0, 0.065), (0.0, 0.0, 0.080)], [0.070, 0.054, 0.046, 0.050]), lambda p: np.hypot(np.hypot(p[:, 0], p[:, 1]) - 0.048, p[:, 2] - 0.066 - 0.004 * np.sin(np.arctan2(p[:, 1], p[:, 0]) * 5)) - 0.009, soft=0.012), (0.09, 0.09, 0.13), flesh, middle=(0, 0, 0.05))),
    ]
    # The pot, whose lid has been put back crooked.
    body = turned([(0.026, 0.0), (0.030, 0.004), (0.044, 0.015), (0.0495, 0.026), (0.0500, 0.036), (0.0465, 0.047), (0.038, 0.057), (0.024, 0.064)], 0.003)
    spout = curve([(0.040, 0, 0.022), (0.064, 0, 0.031), (0.073, 0, 0.050), (0.084, 0, 0.062)], [0.0145, 0.0100, 0.0072, 0.0060], 16)
    ear = curve([(-0.040, 0, 0.051), (-0.058, 0, 0.0585), (-0.0735, 0, 0.047), (-0.071, 0, 0.028), (-0.043, 0, 0.015)], [0.0056, 0.0050, 0.0050, 0.0050, 0.0058])
    turns = [(Y, -2), (Z, -22)]
    parts += cared(lambda q: np.where(np.abs(q[:, 0]) > 0.050, 1.0, 0.6), Part(join(body, spout, ear, soft=0.007), (0.098, 0.058, 0.040), china(dotted(0.049, 0.054, 0.0385, 14)), pot_at, turns, (0.004, 0, 0.034)))
    parts += cared(0.75, Part(join(turned([(0.026, 0.066), (0.0235, 0.070), (0.017, 0.0755), (0.007, 0.078)], 0.002), ball(0.0078, (0, 0, 0.085)), soft=0.004), (0.032, 0.032, 0.018), china(dotted(0.066, 0.069, 0.0, 6)), pot_at, [(X, 6), *turns], (0, 0, 0.078)))
    parts += small_cup((*CUPS_AT[0], top + 0.0055), [(X, 2), (Z, 205)], -0.4)
    parts += small_cup((*CUPS_AT[1], top + 0.004), [(Y, 3), (Z, -40)], 0.4)
    # Two smaller ones to sit on. Their warts stay clear of the middle, where somebody may sit.
    for k, (x, y, z, size) in enumerate(((-0.215, -0.150, 0.040, 1.0), (0.205, -0.180, 0.032, 0.9))):
        seat = lambda p, size=size: rounded(ball((0.060 * size, 0.060 * size, 0.036 * size))(p) * 0.9, (-p[:, 2] - 0.010) * 0.9, 0.008) - 0.002
        few = scattered(11 + k, 11, 0.032 * size, 0.054 * size, 0.0030, 0.0046)
        parts += cared(0.30, Part(seat, (0.066, 0.066, 0.042), cap("#7a5639", "#b28e63", 0.060 * size, -0.004, few, 0.26), (x, y, z), [(X, 5 - 9 * k), (Y, 6 * k)], tint=k - 0.5))
        parts += cared(0.0, Part(tube([(0.004, 0, -0.05), (0, 0, z)], [0.030, 0.021]), (0.036, 0.036, 0.075), flesh, (x, y, 0), middle=(0, 0, 0.02)))
    return dict(parts=parts, moss=-0.16, soft=0.001, fine=0.0026, wet=0.02, stain=0.5)


def painted(q, colour, cloud):
    """Little flowers with leaves around the cup, and two lines under its rim, by an unsteady hand."""
    a, z, r = np.arctan2(q[:, 1], q[:, 0]), q[:, 2], np.hypot(q[:, 0], q[:, 1])
    left = brush(q, 142, 2.0) * smoothstep(0.62, 0.20, cloud)
    wobble = 0.0011 * np.sin(a * 2 + 1) + 0.0007 * np.sin(a * 5)
    outside = smoothstep(-0.002, 0.001, r - 0.0925 - (z - 0.112) * 0.16) * (r < 0.113)
    blue, rose, green = linear("#526b7c"), linear("#a9665c"), linear("#6c7a58")
    colour = mix(colour, blue, np.maximum(band(z, 0.176, 0.184, wobble), band(z, 0.167, 0.1695, wobble * 1.3)) * left * (r < 0.1105))
    count = 6
    step = 2 * np.pi / count
    a = a - step / 2
    k = np.round(a / step)
    u, v = (a - step * k) * r, z - 0.112 - np.sin(k * 2.3) * 0.006
    angle, far = np.arctan2(v, u), np.hypot(u, v)
    for side in (-1, 1):
        x, y = u - side * 0.026, v + 0.012
        x, y = x * 0.88 + side * y * 0.47, y * 0.88 - side * x * 0.47
        leaf = smoothstep(1.12, 0.88, np.hypot(x / 0.015, y / 0.0062))
        colour = mix(colour, green * (1 + 0.30 * np.tanh(y * 900))[:, None], leaf * left * outside)
    petals = 0.0160 * (0.72 + 0.28 * np.abs(np.cos(angle * 2.5 + k)))
    colour = mix(colour, rose * (0.75 + 0.5 * np.clip(far / 0.016, 0, 1))[:, None], smoothstep(1.08, 0.92, far / petals) * left * outside)
    colour = mix(colour, linear("#c19a55"), smoothstep(0.0058, 0.0042, far) * left * outside)
    return mix(colour, blue, band(z, 0.034, 0.0385, wobble) * left)


def cup():
    # At half its size, and doubled at the end.
    outer = turned([(0.0428, 0.0008), (0.0456, 0.0036), (0.0434, 0.011), (0.0596, 0.024), (0.0711, 0.038), (0.0836, 0.055), (0.0897, 0.076), (0.096, 0.100), (0.1000, 0.130), (0.103, 0.160), (0.107, 0.197)], 0.0025)
    inner = turned([(0.040, 0.022), (0.060, 0.034), (0.074, 0.054), (0.082, 0.076), (0.087, 0.100), (0.0912, 0.130), (0.0945, 0.160), (0.0985, 0.202), (0.0995, 0.25)])
    bowl = cut(outer, inner, soft=0.0065)
    ear = curve([(0.092, 0, 0.158), (0.128, 0, 0.1665), (0.1532, 0, 0.145), (0.1492, 0, 0.104), (0.121, 0, 0.074), (0.082, 0, 0.066)], [0.0125, 0.0098, 0.0095, 0.0092, 0.0096, 0.0125], 34)
    ear = cut(ear, inner)
    whole = join(bowl, ear, soft=0.010)

    def bites(p):
        far = 9.0
        for at, size in (((0.041, 0.094, 0.203), 0.030), ((0.008, 0.103, 0.207), 0.019), ((-0.087, 0.052, 0.207), 0.013)):
            far = np.minimum(far, np.linalg.norm((p - at) * [1, 1, 0.9], axis=1) - size)
        return far + fractal(p * 36, 131, 3) * 0.007

    solid = lambda p: np.maximum(whole(p), -bites(p))
    # It lies on its side with its mouth to the front, sunk in the soil, and the handle up.
    lie = [(Z, 62), (X, 72), (Z, -24)]
    by = np.array([0.010, 0.095, 0.036])
    glaze = china(painted, whole, 24, (0.1050, 0.1993))
    main = Part(solid, (0.140, 0.112, 0.105), glaze, by, lie, (0.029, 0, 0.099))
    # Most on the handle, then the rim, and least on the wall that the moss covers.
    cared(lambda q: np.where(np.hypot(q[:, 0], q[:, 1]) > 0.109, 1.0, np.where(q[:, 2] > 0.186, 0.7, 0.4)), main)
    into = main.turn @ [0, 0, 1]

    def inside(p):
        """What has gathered in the lower side of the cup."""
        at = p + fill_at
        q = main.inside(at)
        level = at[:, 2] - 0.046 + (at - by) @ into * 0.10 - fractal(at * 20, 132, 3) * 0.016
        return np.maximum.reduce([inner(q) - 0.004, level * 0.85, q[:, 2] - 0.188])

    fill_at = by + into * 0.11
    parts = [main, *cared(0.22, Part(inside, (0.115, 0.115, 0.10), cushion, fill_at))]
    # It has spread out over the rim.
    mouth = by + into * 0.19
    for x, y, size in ((-0.008, -0.010, 0.042), (-0.056, 0.012, 0.030), (0.046, -0.014, 0.026)):
        parts += cared(0.25, Part(ball((size, size * 0.85, size * 0.50)), (size, size, size * 0.52), cushion, (mouth[0] + x, mouth[1] + y, 0.002)))
    # A family of mushrooms has moved in.
    for k, (x, y, z, high, size) in enumerate(((-0.018, 0.040, 0.030, 0.048, 0.021), (0.018, 0.030, 0.026, 0.031, 0.015), (-0.044, 0.026, 0.025, 0.022, 0.011))):
        at = np.array([mouth[0] + x, mouth[1] + y, z])
        tilt = [(X, 6 - 5 * k), (Y, -7 + 8 * k)]
        parts += cared(1.0, Part(tube([(0, 0, -0.02), (0.002, 0, high * 0.5), (0, 0, high)], [size * 0.27, size * 0.20, size * 0.18]), (0.012, 0.012, high), flesh, at, tilt, (0, 0, high * 0.4)))
        bell = lambda p, size=size: rounded(ball((size, size, size * 0.82))(p) * 0.9, (-p[:, 2] - size * 0.10) * 0.9, size * 0.12)
        few = scattered(21 + k, 10 - 2 * k, size * 0.12, size * 0.82, size * 0.09, size * 0.16)
        parts += cared(1.0, Part(bell, (size, size, size), cap("#94503a", "#c5835f", size, -size * 0.02, few, 0.26, 0.5), at + turning(X, 6 - 5 * k) @ [0, 0, high - size * 0.2], tilt))
    # The piece that broke off lies in front.
    centre = np.array([0.041, 0.094, 0.182])
    a = np.arctan2(centre[1], centre[0])

    def piece(p):
        at = p + centre
        return np.maximum.reduce([bowl(at), bites(at) + 0.003, np.linalg.norm(p, axis=1) - 0.026])

    lost = china(painted, None, 24, (0.1050, 0.1993))

    def glazed(c):
        there = {**c, "q": c["q"] + centre}
        made = lost(there)
        c["rough"] = there["rough"]
        return made

    glazed.mossy = 0.25
    parts += cared(0.8, Part(piece, 0.028, glazed, (-0.118, -0.122, 0.006), [(Z, -np.degrees(a)), (Y, -82), (Z, 40)]))
    return dict(parts=parts, moss=-0.12, soft=0.001, fine=0.0040, wet=0.05, stain=0.55, size=2.0)


SHAPES = {"campfire": dict(burning=burning, kettle=kettle), "tea": dict(table=table, cup=cup)}


def detailed(look, shape, draft):
    return assemble(draft=draft, **SHAPES[look][shape]())


if __name__ == "__main__":
    run(FAMILIES, detailed, away=1.5)
