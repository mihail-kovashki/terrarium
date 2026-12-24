"""
What somebody small has left behind: a ladder, boots with an umbrella, a bench and a gathering basket.

  python3 assets-src/build.py ornament-ladder

Put together from parts in the way of garden.py, for a mouse 0.3 high. docs/STORYBOOK.md says what each is for.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from garden import BROWN, GREY, GRIT, X, Y, Z, Part, assemble, bark, iron, log, mix, pebble, rope, together  # noqa: E402
from hearth import cushion  # noqa: E402
from kit import fractal, linear, noise, run, smoothstep  # noqa: E402
from solids import ball, box, cut, join, rod, tube, turning  # noqa: E402
from yard import plain  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "ladder", "label": "Stick ladder", "shapes": ["leaning"], "triangles": 3200, "cage": 0.007},
    {"kind": "ornament", "look": "boots", "label": "Boots left behind", "shapes": ["umbrella"], "triangles": 3400, "cage": 0.007},
    {"kind": "ornament", "look": "bench", "label": "Plank bench", "shapes": ["plank"], "triangles": 2000, "cage": 0.010},
    {"kind": "ornament", "look": "basket", "label": "Gathering basket", "shapes": ["empty", "full"], "triangles": 3400, "cage": 0.007},
]


# The ladder. It is made upright and leans back at the end.


def stick(c):
    """Thin bark whose grain runs up, with shallow furrows."""
    relief, colour = bark({**c, "q": c["q"] * 1.6})
    return relief * 0.22, colour


stick.mossy = 0.8
HIGH = 0.54


def rail(side, z):
    """Where the middle of a rail is at some height."""
    return np.array([side * (0.064 - 0.022 * z) + 0.0055 * np.sin(z * 11 + side * 1.3), 0.005 * np.sin(z * 9 + side * 2), z])


def lashing(at, way, out, seed):
    """Two crossed bands of cord round a rail and a rung. `way` is along the rung and `out` towards the viewer."""
    up = np.cross(way, out)
    turn = np.stack([way, out, up], -1)

    def solid(p):
        found = np.full(len(p), 9.0)
        for s in (-1, 1):
            along, off = (p[:, 0] + s * p[:, 2]) / np.sqrt(2), (p[:, 0] - s * p[:, 2]) / np.sqrt(2)
            # Longer from front to back, where it goes round both sticks.
            r = np.hypot(along / 0.0142, p[:, 1] / 0.0186) * 0.0160
            strands = 0.0010 * np.abs(np.cos(off * np.pi / 0.0046))
            found = np.minimum(found, np.maximum(np.abs(r - 0.0160) - 0.0026 - strands, np.abs(off) - 0.0060))
        return found * 0.85

    part = Part(solid, 0.024, rope, at, tint=np.sin(seed))
    part.turn = turn
    return part


def ladder():
    parts = []
    for side in (-1, 1):
        heights = np.linspace(-0.045, HIGH + (0.012 if side > 0 else -0.014), 12)
        points = [rail(side, z) for z in heights]
        radii = [(0.0128 - 0.0038 * k / 11) * (1 + 0.06 * np.sin(k * 2.7 + side)) for k in range(12)]
        parts.append(Part(tube(points, radii), (0.085, 0.022, 0.32), stick, middle=(0, 0, 0.25), tint=side * 0.4))
    # Where twigs have been cut off.
    for side, z, a in ((-1, 0.128, 200), (1, 0.300, -30), (-1, 0.415, 150)):
        foot, a = rail(side, z), np.radians(a)
        parts.append(log(foot, foot + np.array([np.cos(a) * 0.022, np.sin(a) * 0.022, 0.013]), 0.0068, 0.0058, int(z * 100), GREY))
    for k in range(6):
        z = 0.052 + k * 0.084
        slant = (0.004, -0.007, 0.003, 0.010, -0.005, 0.004)[k]
        ends = []
        for side in (-1, 1):
            middle = rail(side, z + side * slant)
            # The rungs are tied to the front of the rails.
            ends.append(middle + [0, -0.0165, 0])
        way = ends[1] - ends[0]
        way /= np.linalg.norm(way)
        over = (0.020, 0.015, 0.023, 0.016, 0.021, 0.014)[k]
        rung = log(ends[0] - way * over, ends[1] + way * (0.036 - over), 0.0096, 0.0088, 20 + k, GREY, 0.0016)
        rung.tint = (0.1, -0.5, 0.3, 1.3, -0.2, 0.4)[k]
        parts.append(rung)
        for side, end in zip((-1, 1), ends):
            parts.append(lashing(end + [0, 0.0085, 0], way, np.array([0.0, -1.0, 0.0]), k * 2 + side))
        if k in (1, 4):
            # A loose end of the cord.
            x, y, z_ = ends[k == 4] + [0, -0.010, -0.010]
            s = 1 if k == 4 else -1
            parts.append(Part(tube([(x, y, z_), (x + s * 0.006, y - 0.007, z_ - 0.014), (x + s * 0.004, y - 0.006, z_ - 0.034)], [0.0036, 0.0034, 0.0032]), (0.09, 0.05, 0.30), rope, middle=(0, 0, 0.25)))
    together(parts, (0, -0.078, 0), (X, -17), (Y, 1.5))
    return dict(parts=parts, moss=-0.02, soft=0.001, fine=0.0032, wet=0.02, stain=0.5)


# The boots. Their toes point to -y.


def mud(c, relief, colour, height):
    """Dried mud up to about that height, with splashes above it."""
    q = c["q"]
    ragged, crumb = fractal(q * 34 + c["part"][:, None], 401, 3), fractal(q * 120, 402, 2)
    on = smoothstep(0.006, -0.004, q[:, 2] - height - ragged * 0.022)
    on = np.maximum(on, smoothstep(0.40, 0.50, fractal(q * 62 + 5, 403, 2)) * smoothstep(height + 0.055, height + 0.01, q[:, 2]))
    earth = mix(linear("#4b3a2b"), linear("#94795c"), 0.5 + ragged * 0.5 + crumb * 0.45)
    return relief + on * (0.0011 + crumb * 0.0010), mix(colour, earth, on)


def rubber(dark, light):
    def stuff(c):
        q = c["q"]
        cloud, fine = fractal(q * 22 + c["part"][:, None], 404, 3), fractal(q * 95, 405, 2)
        crease = np.sin(q[:, 2] * 330 + np.sin(q[:, 0] * 90) * 1.5) * smoothstep(0.022, 0.034, q[:, 2]) * smoothstep(0.060, 0.044, q[:, 2])
        colour = mix(linear(dark), linear(light), 0.52 + cloud * 0.45 + fine * 0.12 + c["edge"] * 0.35 - c["hollow"] * 0.4 + crease * 0.10)
        # Dark inside.
        r = np.hypot(q[:, 0], q[:, 1] - 0.013)
        inside = smoothstep(0.0185, 0.0165, r) * smoothstep(0.040, 0.050, q[:, 2])
        colour = mix(colour, linear("#231d1a"), inside * 0.92)
        return mud(c, cloud * 0.0006 + crease * 0.0008, colour, 0.019)

    stuff.mossy = 0.0
    return stuff


def sole_stuff(c):
    worn = fractal(c["q"] * 60, 406, 3)
    return mud(c, worn * 0.0005, mix(linear("#2e2621"), linear("#6f5f4e"), 0.45 + worn * 0.6), -0.004)


sole_stuff.mossy = 0.0


def boot(stuff, by, turns, slouch=0.0):
    def leaning(solid):
        return lambda p: solid(p - np.stack([slouch * np.maximum(p[:, 2] - 0.03, 0) ** 1.5 * 6, 0 * p[:, 0], 0 * p[:, 0]], -1))

    shaft = rod((0, 0.012, 0.026), (0, 0.014, 0.125), 0.0195, 0.0245)
    toe = ball((0.0225, 0.0405, 0.0225), (0, -0.016, 0.019))
    heel = ball((0.0200, 0.0200, 0.0220), (0, 0.013, 0.020))
    outside = join(shaft, join(toe, heel, soft=0.012), soft=0.020)
    inside = join(rod((0, 0.012, 0.030), (0, 0.014, 0.125), 0.0145, 0.0192), soft=0.0)
    body = lambda p: np.maximum.reduce([outside(p), 0.003 - p[:, 2], p[:, 2] - 0.098 - p[:, 1] * 0.10, -inside(p)])
    lip = lambda p: np.hypot(np.hypot(p[:, 0], p[:, 1] - 0.0136) - 0.0222, p[:, 2] - 0.0975 - p[:, 1] * 0.10) - 0.0036

    def sole(p):
        y = p[:, 1] + 0.012
        wide = 0.0215 - 0.0045 * smoothstep(-0.004, 0.016, y) + 0.0020 * smoothstep(0.018, 0.034, y)
        outline = (np.hypot(p[:, 0] / wide, y / 0.0435) - 1) * 0.019
        arch = 0.0046 * smoothstep(0.002, 0.007, y) * smoothstep(0.022, 0.017, y)
        return np.maximum.reduce([outline, p[:, 2] - 0.0048, arch - 0.0062 - p[:, 2]]) * 0.9

    return [
        Part(leaning(join(body, lip, soft=0.002)), (0.036, 0.062, 0.056), stuff, by, turns, (0, -0.012, 0.050)),
        Part(sole, (0.026, 0.047, 0.008), sole_stuff, by, turns, (0, -0.012, 0)),
    ]


BROAD, DEEP, STALK = 0.142, 0.066, 0.215


def spokes(p):
    """How far round a point is from the nearest of eight ribs, from 0 at a rib to 1 between two, and its radius."""
    a = np.arctan2(p[:, 1], p[:, 0]) * 8 / (2 * np.pi)
    return np.abs(a - np.round(a)) * 2, np.hypot(p[:, 0], p[:, 1])


def canopy_height(p):
    between, r = spokes(p)
    t = r / BROAD
    # The cloth hangs a little lower between the ribs.
    return -DEEP * (0.35 * t + 0.65 * t**2.2) - 0.0085 * np.sin(between * np.pi / 2) ** 2 * t


def canopy(p):
    between, r = spokes(p)
    edge = BROAD * (1 - 0.085 * np.cos((1 - between) * np.pi / 2) ** 1.5)
    return np.maximum((np.abs(p[:, 2] - canopy_height(p)) - 0.0062) * 0.72, r - edge) * 0.92


def umbrella_cloth(c):
    q = c["q"]
    between, r = spokes(q)
    weave, cloud = fractal(q * 150, 411, 2), fractal(q * 15, 412, 3)
    colour = mix(linear("#4f5f66"), linear("#8d9c9e"), 0.52 + cloud * 0.55 + weave * 0.2 + c["edge"] * 0.12 - c["hollow"] * 0.2)
    above = c["n"][:, 2] > 0
    colour = np.where(above[:, None], colour, colour * 0.72)
    off = between * r * np.pi / 8
    rib = smoothstep(0.0042, 0.0018, off) * smoothstep(0.006, 0.014, r)
    hem = smoothstep(0.90, 0.93, r / (BROAD * (1 - 0.085 * np.cos((1 - between) * np.pi / 2) ** 1.5)))
    colour = mix(colour, linear("#c9bfa6") * (1 + weave * 0.3)[:, None], hem * 0.75)
    colour = mix(colour, np.where(above[:, None], linear("#3f4b50"), linear("#8a7050")), rib * np.where(above, 0.45, 0.9))
    # A patch, sewn on with big stitches.
    u, v = (q[:, 0] - 0.018) * 0.94 + (q[:, 1] + 0.083) * 0.34, (q[:, 1] + 0.083) * 0.94 - (q[:, 0] - 0.018) * 0.34
    d = np.maximum(np.abs(u) - 0.023, np.abs(v) - 0.019) + noise(q * 45, 413) * 0.0016
    on = smoothstep(0.001, -0.001, d) * above
    colour = mix(colour, mix(linear("#8c5a42"), linear("#b98866"), 0.5 + cloud * 0.6 + weave * 0.4), on)
    stitch = smoothstep(0.0020, 0.0011, np.abs(d + 0.0038)) * (np.sin(np.where(np.abs(u) - 0.023 > np.abs(v) - 0.019, v, u) * 700) > -0.1) * above
    colour = mix(colour, linear("#ddd2b8"), stitch * 0.85)
    return cloud * 0.0009 + weave * 0.0003 + rib * np.where(above, 0.0010, 0.0026) + on * 0.0011 - hem * 0.0002, colour


umbrella_cloth.mossy = 0.0


def umbrella(by, heading):
    """Open, and lying on its rim and its handle."""
    tilt = np.degrees(np.arctan((STALK - DEEP) / BROAD))
    turns = [(X, tilt), (Z, heading)]
    crook = [(0, 0, -STALK + 0.045), (0, 0, -STALK + 0.014), (0.004, 0, -STALK + 0.003), (0.013, 0, -STALK - 0.002), (0.022, 0, -STALK + 0.004), (0.025, 0, -STALK + 0.015)]
    lift = STALK * np.cos(np.radians(tilt)) + 0.004
    at = np.array([by[0], by[1], lift])
    return [
        Part(canopy, (BROAD * 1.01, BROAD * 1.01, 0.052), umbrella_cloth, at, turns, (0, 0, -0.036)),
        Part(rod((0, 0, 0.006), (0, 0, -STALK + 0.040), 0.0052), (0.007, 0.007, 0.12), plain("#5c4630", "#967651", 60), at, turns, (0, 0, -0.095)),
        Part(tube(crook, [0.0070, 0.0074, 0.0074, 0.0074, 0.0072, 0.0066]), (0.036, 0.009, 0.034), plain("#4a2f20", "#84583a", 60), at, turns, (0.010, 0, -STALK + 0.022)),
        Part(rod((0, 0, 0.002), (0, 0, 0.022), 0.0068, 0.0042), (0.008, 0.008, 0.020), iron, at, turns, (0, 0, 0.012)),
    ]


def boots():
    red = rubber("#61382f", "#976459")
    parts = boot(red, (-0.094, -0.070, 0.004), [(X, 2), (Z, 24)], 0.16)
    # The other one lies on its side.
    parts += boot(red, (-0.012, -0.122, 0.0215), [(Y, 86), (X, -4), (Z, -62)], -0.10)
    parts += umbrella((0.052, 0.072), 26)
    # What has come off the soles.
    for k, (x, y, s) in enumerate(((-0.062, -0.118, 0.0090), (-0.135, -0.108, 0.0070), (-0.040, -0.078, 0.0062))):
        parts.append(Part(pebble((s, s * 0.8, s * 0.5), 420 + k, 9, 8), s * 1.1, plain("#4b3a2b", "#8c7256", 90, 0.0012), (x, y, 0.001)))
    return dict(parts=together(parts, (-0.005, 0.008, 0)), moss=-0.5, soft=0.0008, fine=0.0032, wet=-0.02, stain=0.35)


# The bench


SEAT = 0.092


def plank_seat(p):
    """A split plank with the edge of the trunk still on its front, hollowed where people sit."""
    x, y, z = p.T
    front = -0.056 + 0.0055 * np.sin(x * 17 + 1) + 0.0030 * np.sin(x * 43)
    back = 0.052 + 0.0030 * np.sin(x * 13 + 2)
    # The front edge slopes in towards the bottom, as the trunk did.
    side = np.maximum((front - y) + (z - 0.004) * -0.35, y - back)
    worn = 0.0058 * (np.exp(-(((x + 0.072) / 0.052) ** 2)) + 0.75 * np.exp(-(((x - 0.080) / 0.050) ** 2))) * smoothstep(0.062, 0.02, np.abs(y + 0.006))
    top, under = z - 0.0125 + worn, -0.0125 - z + 0.0015 * np.sin(x * 21)
    ends = np.abs(x + y * 0.05) - 0.186 - 0.004 * np.sin(y * 90)
    split = 0.0026 - np.abs(y - 0.014 - 0.03 * x) - 0.055 * np.maximum(0.118 - x, 0)
    q = np.stack([side, np.maximum(top, under), ends], -1) + 0.0055
    return np.maximum(np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - 0.0055, split) * 0.9


def seat_wood(c):
    q = c["q"]
    relief, colour = BROWN(c)
    pale = GREY(c)[1]
    colour = mix(colour, pale, 0.55 + fractal(q * 12, 431, 3) * 0.4)
    # Polished by those who have sat there.
    sat = np.maximum(np.exp(-(((q[:, 0] + 0.072) / 0.060) ** 2)), 0.8 * np.exp(-(((q[:, 0] - 0.080) / 0.056) ** 2))) * smoothstep(0.5, 0.9, c["n"][:, 2]) * smoothstep(0.066, 0.03, np.abs(q[:, 1] + 0.006))
    colour = mix(colour, linear("#b99a72") * (1 + fractal(q * np.array([7, 90, 90]), 432, 3) * 0.35)[:, None], sat * 0.62)
    # Bark is left along the front.
    skin = smoothstep(-0.35, -0.7, c["n"][:, 1]) * smoothstep(-0.15, 0.15, fractal(q * np.array([16, 30, 30]), 433, 2) + 0.12) * (q[:, 1] < 0)
    rough, dark = stick({**c, "q": q[:, [1, 2, 0]]})
    return relief * (1 - 0.75 * sat) * (1 - skin) + (rough + 0.0012) * skin, mix(colour, dark, skin)


seat_wood.mossy = 0.45


def bench():
    parts = [Part(plank_seat, (0.196, 0.066, 0.020), seat_wood, (0, 0, SEAT), [(Y, -0.8), (Z, 1.5)])]
    left, right = pebble((0.046, 0.054, 0.062), 441, 12, 16, 0.76), pebble((0.050, 0.050, 0.044), 447, 12, 16, 0.76)
    parts.append(Part(left, (0.05, 0.058, 0.066), GRIT, (-0.122, 0.002, 0.026), [(Z, 12)], tint=0.3))
    # The right one is lower, so a flat stone lies on top.
    parts.append(Part(right, (0.054, 0.054, 0.048), GRIT, (0.122, 0.000, 0.016), [(Z, -20)], tint=-0.5))
    parts.append(Part(pebble((0.042, 0.044, 0.014), 453, 12, 18, 0.8), (0.046, 0.048, 0.016), GRIT, (0.120, 0.002, 0.069), [(Z, 40), (Y, 2)], tint=0.8))
    for k, (x, y, s) in enumerate(((-0.172, -0.044, 0.019), (0.070, 0.050, 0.016), (0.178, -0.036, 0.014))):
        parts.append(Part(pebble((s, s * 0.85, s * 0.7), 460 + k, 12, 14, 0.72), s * 1.05, GRIT, (x, y, 0.001), tint=np.sin(k * 2.4)))
    parts.append(Part(ball((0.034, 0.026, 0.017)), (0.036, 0.028, 0.020), cushion, (-0.092, 0.058, 0.000)))
    parts.append(Part(ball((0.024, 0.019, 0.013)), (0.026, 0.021, 0.016), cushion, (0.150, 0.056, 0.000)))
    return dict(parts=parts, moss=-0.02, soft=0.001, fine=0.0033, wet=0.02, stain=0.5)


# The basket

RIM, ROW, STAKES = 0.086, 0.0123, 22


def side_of(z):
    """How wide the basket is at some height."""
    t = np.clip(z / RIM, 0, 1)
    return 0.060 + 0.024 * np.sin(np.pi * (0.08 + 0.62 * t))


def weave(q):
    """The row at each point, how far through it, and how far the willow stands out as it passes a stake."""
    a, row = np.arctan2(q[:, 1], q[:, 0]), np.floor(q[:, 2] / ROW)
    return a, row, q[:, 2] / ROW - row, np.cos(a * STAKES / 2 + np.pi * row)


def basket_wall(p):
    a, row, through, over = weave(p)
    r = np.hypot(p[:, 0], p[:, 1])
    round_ = np.sqrt(np.maximum(1 - (2 * through - 1) ** 2, 0))
    wall = np.abs(r - side_of(p[:, 2]) - 0.0016 * over) - 0.0030 - 0.0026 * round_
    floor = np.maximum(r - side_of(p[:, 2]), np.abs(p[:, 2] - 0.006) - 0.006)
    return np.minimum(np.maximum.reduce([wall, p[:, 2] - RIM, -p[:, 2]]), floor) * 0.72


def willow(c):
    q = c["q"]
    a, row, through, over = weave(q)
    each = np.sin(row * 12.99 + 4.1) * 43758.5453 % 1.0
    side = np.stack([np.cos(a) * 9 + row * 1.7, np.sin(a) * 9, through * 2.2 + row * 3.1], -1)
    grain, cloud = fractal(side * np.array([1, 1, 3]), 471, 3), fractal(q * 17, 472, 3)
    seam = smoothstep(0.30, 0.5, np.abs(through - 0.5))
    flat = np.abs(c["n"][:, 2]) > 0.8
    colour = mix(linear("#6a4d2f"), linear("#c19a66"), 0.50 + over * 0.20 + (each - 0.5) * 0.45 + grain * 0.35 + cloud * 0.25 - seam * 0.6 * ~flat - c["hollow"] * 0.3)
    # Two rows are of unpeeled willow.
    dark = ((row == 2) | (row == 4)) & ~flat
    colour = mix(colour, mix(linear("#46301f"), linear("#80593a"), 0.5 + over * 0.25 + grain * 0.5 - seam * 0.5), dark * 0.9)
    inside = np.hypot(q[:, 0], q[:, 1]) < side_of(q[:, 2]) - 0.001
    colour = np.where(inside[:, None], colour * 0.62, colour)
    return (over * 0.0014 + grain * 0.0005 - seam * 0.0012) * ~flat, colour


willow.mossy = 0.0


def twisted(turns_, dark="#5f452b", light="#b48c5b"):
    """Two or three rods laid round one another. `turns_(q)` counts along them."""

    def stuff(c):
        at = turns_(c["q"]) % 1.0
        ridge = np.sqrt(np.maximum(1 - (2 * at - 1) ** 2, 0))
        grain = fractal(c["q"] * 80, 473, 2)
        return (ridge - 0.7) * 0.0022, mix(linear(dark), linear(light), 0.12 + ridge * 0.62 + grain * 0.4 + c["edge"] * 0.1 - c["hollow"] * 0.2)

    stuff.mossy = 0.0
    return stuff


def round_ring(q):
    """Along the rim, slanting over it."""
    a, r = np.arctan2(q[:, 1], q[:, 0]), np.hypot(q[:, 0], q[:, 1])
    slant = np.arctan2(q[:, 2] - RIM, r - side_of(RIM))
    return a / (2 * np.pi) * 26 + slant / (2 * np.pi)


ARCH = 0.108


def along_handle(q):
    a, r = np.arctan2(q[:, 2] - RIM, q[:, 0] * 1.35), np.hypot(q[:, 0] * 1.35, q[:, 2] - RIM)
    return a / np.pi * 17 + np.arctan2(q[:, 1], r - ARCH) / (2 * np.pi)


def handle_line():
    wide = side_of(RIM)
    turn = np.linspace(0, np.pi, 17)
    line = [(wide * np.cos(a), 0.006 * np.sin(a * 2), RIM + ARCH * np.sin(a) ** 0.85) for a in turn]
    # Its ends go down between the rows.
    return [(wide + 0.004, 0, RIM - 0.034), *line, (-wide - 0.004, 0, RIM - 0.034)]


def basket_parts():
    wide = side_of(RIM)
    line = handle_line()
    rim = lambda p: np.hypot(np.hypot(p[:, 0], p[:, 1]) - wide, p[:, 2] - RIM) - 0.0074
    foot = lambda p: np.hypot(np.hypot(p[:, 0], p[:, 1]) - side_of(0) - 0.001, p[:, 2] - 0.003) - 0.0062
    parts = [
        Part(basket_wall, (0.094, 0.094, 0.048), willow, middle=(0, 0, 0.044)),
        Part(rim, (wide + 0.010, wide + 0.010, 0.010), twisted(round_ring), middle=(0, 0, RIM)),
        Part(foot, (wide, wide, 0.010), twisted(lambda q: np.arctan2(q[:, 1], q[:, 0]) / (2 * np.pi) * 24), middle=(0, 0, 0.003), tint=-0.4),
        Part(tube(line, [0.0066] * len(line)), (wide + 0.014, 0.018, 0.085), twisted(along_handle), middle=(0, 0, RIM + 0.036)),
    ]
    # Where the handle is bound to the rim.
    for s in (-1, 1):
        coil = lambda p: np.maximum(np.hypot(p[:, 0], p[:, 1] * 0.92) - 0.0112 - 0.0012 * np.cos(p[:, 2] * 2 * np.pi / 0.0055), np.abs(p[:, 2]) - 0.0125) * 0.85
        parts.append(Part(coil, (0.014, 0.015, 0.014), plain("#7b603d", "#c7a673", 90), (s * wide, 0, RIM + 0.010), [(Y, s * 4)]))
    return parts


def berry_skin(c):
    cloud = fractal(c["q"] * 60, 481, 2)
    shine = smoothstep(0.55, 0.95, c["up"]) * 0.22
    eye = smoothstep(0.0045, 0.0030, np.hypot(c["q"][:, 0], c["q"][:, 1])) * (c["q"][:, 2] > 0)
    colour = mix(linear("#6b221f"), linear("#aa4636"), 0.45 + cloud * 0.5 + shine - c["hollow"] * 0.3)
    return -eye * 0.0010, mix(colour, linear("#2e1a14"), eye * 0.85)


berry_skin.mossy = 0.0


def cap_skin(c):
    """A bun of a mushroom: brown and matt, paler at its edge, with pores below."""
    q = c["q"]
    cloud, r = fractal(q * 34, 482, 3), np.hypot(q[:, 0], q[:, 1])
    colour = mix(linear("#6a4329"), linear("#a87a4e"), 0.45 + cloud * 0.5 + smoothstep(0.018, 0.034, r) * 0.35)
    return cloud * 0.0006, np.where((c["n"][:, 2] < -0.15)[:, None], mix(linear("#a8946a"), linear("#d6c69c"), 0.5 + fractal(q * 160, 483, 1)), colour)


cap_skin.mossy = 0.0
FLESH = plain("#a99a7a", "#ddd2b5", 60)


def boletus(by, turns):
    cap = lambda p: np.maximum(ball((0.033, 0.033, 0.027), (0, 0, 0.030))(p), 0.024 + 2.0 * np.hypot(p[:, 0], p[:, 1]) ** 2 - p[:, 2]) - 0.0015
    return [
        Part(cap, (0.040, 0.040, 0.020), cap_skin, by, turns, (0, 0, 0.044)),
        Part(rod((0, 0, -0.022), (0.002, 0, 0.030), 0.0165, 0.0115), (0.019, 0.019, 0.045), FLESH, by, turns),
    ]


def acorn(by, turns):
    nut = join(ball((0.0190, 0.0190, 0.0245)), rod((0, 0, -0.020), (0, 0, -0.0285), 0.0040, 0.0022), soft=0.006)
    cup = lambda p: np.maximum(ball((0.0232, 0.0232, 0.0200), (0, 0, 0.0050))(p), 0.0045 - p[:, 2])
    scales = plain("#4d3d2b", "#8f7a58", 110, 0.0026)
    return [
        Part(nut, (0.020, 0.020, 0.033), plain("#74502b", "#b3874f", 24), by, turns),
        Part(cup, (0.024, 0.024, 0.026), scales, by, turns),
        Part(tube([(0, 0, 0.022), (0.003, 0, 0.034)], [0.0040, 0.0036]), (0.009, 0.006, 0.040), BROWN, by, turns),
    ]


def basket_empty():
    # It stands a little askew.
    parts = together(basket_parts(), (0, 0, -0.003), (X, 2), (Z, 28))
    return dict(parts=parts, moss=-0.5, soft=0.0008, fine=0.0030, wet=-0.01, stain=0.35)


def basket_full():
    parts = basket_parts()
    bed = lambda p: ball((0.074, 0.074, 0.030), (0, 0, 0.050))(p) + fractal(p * 24, 491, 2) * 0.004
    parts.append(Part(bed, (0.076, 0.076, 0.034), cushion, middle=(0, 0, 0.050)))
    parts += boletus((-0.012, 0.030, 0.082), [(X, -8), (Y, -14)])
    parts += acorn((0.026, -0.022, 0.096), [(X, 66), (Z, 148)])
    parts += [Part(ball((0.0165, 0.0165, 0.0155)), 0.018, berry_skin, at, turns) for at, turns in (((-0.018, -0.036, 0.089), [(X, 34), (Z, -10)]), ((-0.044, -0.014, 0.087), [(X, 50), (Z, -70)]))]
    parts = together(parts, (0, 0, -0.003), (X, 1), (Z, 28))
    return dict(parts=parts, moss=-0.5, soft=0.0008, fine=0.0030, wet=-0.01, stain=0.35)


SHAPES = {
    "ladder": dict(leaning=ladder),
    "boots": dict(umbrella=boots),
    "bench": dict(plank=bench),
    "basket": dict(empty=basket_empty, full=basket_full),
}


def detailed(look, shape, draft):
    return assemble(draft=draft, **SHAPES[look][shape]())


if __name__ == "__main__":
    run(FAMILIES, detailed, away=next(far for look, far in {"ladder": 1.9, "boots": 1.15, "bench": 1.2, "basket": 0.85}.items() if look in sys.argv))
