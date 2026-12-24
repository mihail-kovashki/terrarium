"""
Things that move in the wind: swings and weathercocks.

  python3 assets-src/build.py ornament-swing --into FOLDER

Put together from parts, in the way garden.py explains. What moves is carved by
itself and goes into the file as a mesh of its own (see `with_turning` in kit.py).
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from garden import (  # noqa: E402
    BROWN, CORE, FAR, GREY, GRIT, SHINGLE, X, Y, Z, Part, assemble, bark, beam, darkness, hoop, log, mix, rope, together, wood,
)
from kit import fractal, linear, run, smoothstep, with_turning  # noqa: E402
from solids import ball, join, rod, surface, turned, turning  # noqa: E402
from village import flat_rod, foot_stones  # noqa: E402
from works import rust  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "swing", "label": "Swing", "shapes": ["branch", "tyre"], "triangles": 3400, "cage": 0.010},
    {"kind": "ornament", "look": "weathercock", "label": "Weathercock", "shapes": ["post", "roof"], "triangles": 3400, "cage": 0.008},
]


# A little tree


class Limb:
    """A smooth path through points of x, depth, height and thickness."""

    def __init__(self, points, steps=14):
        points = np.array(points, float)
        ends = np.vstack([2 * points[0] - points[1], points, 2 * points[-1] - points[-2]])
        at = np.linspace(0, len(points) - 1, steps + 1)
        i = np.minimum(at.astype(int), len(points) - 2)
        t = (at - i)[:, None]
        a, b, c, d = (ends[i + k] for k in range(4))
        path = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
        self.at, self.size = path[:, :3], np.maximum(path[:, 3], 0.004)
        self.along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(self.at, axis=0), axis=1))]
        ahead = np.gradient(self.at, axis=0)
        self.ahead = ahead / np.linalg.norm(ahead, axis=1, keepdims=True)
        up, ups = np.cross(self.ahead[0], [0.0, 1.0, 0.0]), []
        for forward in self.ahead:
            up = up - forward * (up @ forward)
            up /= np.linalg.norm(up)
            ups.append(up)
        self.up = np.array(ups)

    def nearest(self, p):
        """How far outside of the limb the points are, on which stretch of it, and how far along that."""
        best, which, where = np.full(len(p), 9.0), np.zeros(len(p), int), np.zeros(len(p))
        for k in range(len(self.at) - 1):
            a, b = self.at[k], self.at[k + 1]
            t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
            d = np.linalg.norm(p - a - t[:, None] * (b - a), axis=1) - (self.size[k] + (self.size[k + 1] - self.size[k]) * t)
            closer = d < best
            best, which, where = np.where(closer, d, best), np.where(closer, k, which), np.where(closer, t, where)
        return best, which, where

    def at_x(self, x):
        """The middle, the way and the thickness of the limb where it passes x."""
        k = int(np.argmin(np.abs(self.at[:-1, 0] + self.at[1:, 0] - 2 * x)))
        t = np.clip((x - self.at[k, 0]) / (self.at[k + 1, 0] - self.at[k, 0]), 0, 1)
        blend = lambda v: v[k] + (v[k + 1] - v[k]) * t
        way = blend(self.ahead)
        return blend(self.at), way / np.linalg.norm(way), float(blend(self.size))


def tree(limbs, soft=0.022):
    """All the limbs in one skin, with bark that follows each."""

    def solid(p):
        d = limbs[0].nearest(p)[0]
        for limb in limbs[1:]:
            other = limb.nearest(p)[0]
            h = np.maximum(soft - np.abs(d - other), 0) / soft
            d = np.minimum(d, other) - h * h * soft / 4
        return d * 0.95

    def stuff(c):
        p, total = c["q"], np.full(len(c["q"]), 1e-9)
        relief, colour = np.zeros(len(p)), np.zeros((len(p), 3))
        for k, limb in enumerate(limbs):
            d, which, t = limb.nearest(p)
            weight = np.exp(-np.maximum(d, -0.02) / 0.006)
            blend = lambda v: v[which] + (v[which + 1] - v[which]) * (t[:, None] if v.ndim > 1 else t)
            ahead, up = blend(limb.ahead), blend(limb.up)
            out = p - blend(limb.at)
            angle = np.arctan2(np.sum(out * np.cross(ahead, up), 1), np.sum(out * up, 1)) + 1.5 * blend(limb.along)
            size = blend(limb.size)
            around = 0.022 + size * 0.45
            q = np.stack([np.cos(angle) * around, np.sin(angle) * around, blend(limb.along) + k * 0.7], -1)
            r, own = bark({**c, "q": q})
            relief += r * weight * np.clip(size / 0.042, 0.16, 1)
            colour += own * weight[:, None]
            total += weight
        return relief / total, colour / total[:, None]

    stuff.mossy = 1.0
    every = np.vstack([limb.at for limb in limbs])
    most = max(limb.size.max() for limb in limbs) + 0.012
    low, high = every.min(0) - most, every.max(0) + most
    return Part(solid, (high - low) / 2, stuff, middle=(low + high) / 2)


def leaf_green(c):
    q = c["q"]
    middle = np.exp(-((q[:, 1] / 0.0015) ** 2))
    side = np.exp(-((np.sin((q[:, 0] - np.abs(q[:, 1]) * 0.9) * 420) / 0.35) ** 2)) * 0.35
    tone = 0.45 + c["tint"] * 0.35 + fractal(c["p"] * 50, 21, 3) * 0.4 - side * 0.3
    colour = mix(linear("#38462a"), linear("#77854f"), tone)
    colour = mix(colour, linear("#9a8a50"), smoothstep(0.15, 0.5, fractal(c["p"] * 16, 22, 2) + c["edge"] * 0.12) * 0.5)
    return -middle * 0.0007, mix(colour, linear("#8b9465"), middle * 0.5)


leaf_green.mossy = 0.0


def leaf(at, long, turn, droop, seed):
    """A small thick leaf that grows from its point along x."""

    def solid(p):
        u = np.clip(p[:, 0] / long, 0, 1)
        wide = long * 0.30 * np.sin(np.pi * u**0.8) ** 0.8 + 0.0022
        lift = p[:, 2] + 0.9 * p[:, 0] ** 2 / long * 0.35 - 0.35 * np.abs(p[:, 1])
        return np.maximum.reduce([(np.abs(p[:, 1]) - wide) * 0.8, np.abs(lift) - 0.0034, np.abs(p[:, 0] - long / 2) - long / 2]) * 0.9

    return Part(solid, (long * 0.52, long * 0.34, long * 0.30), leaf_green, at, [(X, (seed * 37) % 40 - 20), (Y, droop), (Z, turn)], (long / 2, 0, -long * 0.10), np.sin(seed * 2.7) * 0.9)


def leaves(tip, seed, count=4, long=0.050, way=0.0):
    random = np.random.default_rng(seed)
    parts = []
    for k in range(count):
        turn = way + (k - (count - 1) / 2) * 290 / count + random.uniform(-16, 16)
        # Some stand up, some hang, so that a tuft is round and not a palm.
        droop = (-48, 12, -14, 34)[k % 4] + random.uniform(-9, 9)
        parts.append(leaf(np.array(tip) + random.uniform(-0.005, 0.005, 3), long * random.uniform(0.85, 1.15), turn, droop, seed + k))
    return parts


# Swings


def wound(limb, x, pivot):
    """Rope wound twice round a limb at x, with its end hanging down to the pivot. This part keeps still."""
    middle, way, size = limb.at_x(x)
    side = np.cross(Z, way)
    side /= np.linalg.norm(side)
    parts = []
    for shift, tilt in ((-0.0055, 5), (0.0060, -6)):
        coil = Part(lambda p, size=size: np.hypot(np.hypot(p[:, 0], p[:, 1]) - size - 0.0035, p[:, 2]) - 0.0064, (size + 0.012, size + 0.012, 0.0075), rope, middle + way * shift)
        coil.turn = np.stack([np.cross(way, side) * -1, side, way], -1) @ turning(X, tilt)
        coil.turn[:, 0] = np.cross(coil.turn[:, 1], coil.turn[:, 2])
        parts.append(coil)
    top = middle - [0, 0, size]
    long = top[2] - pivot[2]
    parts.append(Part(rod((0, 0, 0), (0, 0, long), 0.0066), (0.009, 0.009, long / 2 + 0.009), rope, pivot, middle=(0, 0, long / 2)))
    parts.append(Part(ball((0.0105, 0.0105, 0.0095)), 0.012, rope, pivot))
    return parts


def hanging(top, foot):
    """One rope of a swing. It begins in the knot that it swings from."""
    top, foot = np.array(top, float), np.array(foot, float)
    half = np.abs(foot - top) / 2 + 0.012
    return [
        Part(rod(top - (top + foot) / 2, foot - (top + foot) / 2, 0.0062), half, rope, (top + foot) / 2),
        Part(ball((0.0112, 0.0112, 0.0100)), 0.012, rope, top, tint=-0.4),
    ]


SEAT = 0.108  # How high the top of the plank is.


def swing_branch():
    trunk = Limb([(-0.262, 0.020, -0.060, 0.056), (-0.268, 0.010, 0.060, 0.046), (-0.292, -0.004, 0.220, 0.040), (-0.262, 0.004, 0.400, 0.037), (-0.180, 0.0, 0.535, 0.032)])
    bough = Limb([(-0.215, 0.0, 0.490, 0.031), (-0.120, -0.004, 0.572, 0.028), (0.020, 0.004, 0.592, 0.0235), (0.170, 0.0, 0.578, 0.0205), (0.285, -0.008, 0.602, 0.0135), (0.345, -0.014, 0.640, 0.0075)])
    limbs = [
        trunk, bough,
        Limb([(-0.272, 0.0, 0.330, 0.028), (-0.335, 0.020, 0.445, 0.020), (-0.350, 0.030, 0.560, 0.0135), (-0.322, 0.030, 0.640, 0.0075)], 9),
        Limb([(-0.100, 0.0, 0.572, 0.019), (-0.075, 0.018, 0.640, 0.0125), (-0.040, 0.028, 0.695, 0.0070)], 7),
        Limb([(0.215, 0.0, 0.580, 0.0135), (0.285, 0.020, 0.560, 0.0095), (0.335, 0.030, 0.525, 0.0062)], 7),
        Limb([(-0.330, 0.018, 0.440, 0.0125), (-0.364, 0.0, 0.496, 0.0070)], 5),
        # Roots, which keep out of the way of the seat.
        Limb([(-0.262, 0.010, 0.030, 0.036), (-0.325, -0.040, 0.002, 0.026), (-0.385, -0.080, -0.035, 0.013)], 7),
        Limb([(-0.262, 0.010, 0.030, 0.036), (-0.300, 0.085, 0.002, 0.024), (-0.330, 0.150, -0.035, 0.012)], 7),
        Limb([(-0.258, 0.010, 0.030, 0.034), (-0.205, -0.060, -0.002, 0.022), (-0.180, -0.115, -0.035, 0.012)], 7),
    ]
    left, right = -0.052, 0.222
    pivot = min(m[2] - s for m, _, s in (bough.at_x(left), bough.at_x(right))) - 0.022
    still = [tree(limbs), *wound(bough, left, np.array([left, 0, pivot])), *wound(bough, right, np.array([right, 0, pivot]))]
    still += leaves((0.350, -0.014, 0.645), 3, 7, 0.061, 0) + leaves((-0.318, 0.030, 0.646), 11, 7, 0.061, 100) + leaves((-0.038, 0.028, 0.700), 19, 7, 0.059, 60)
    still += leaves((0.338, 0.030, 0.522), 27, 6, 0.055, -20) + leaves((-0.366, 0.0, 0.500), 35, 6, 0.047, 150) + leaves((0.110, 0.006, 0.604), 43, 3, 0.049, 90)
    still += foot_stones([(-0.300, -0.115, 0.026), (-0.215, 0.085, 0.030), (-0.345, 0.045, 0.024)], 12)
    # A plank with a hole near each end, and a knot under it.
    plank = beam((left - 0.024, 0, SEAT - 0.008), (right + 0.024, 0, SEAT - 0.008), 0.128, 0.0165, 7, GREY, 0.002, 0, 0.005)
    moving = [plank]
    for x in (left, right):
        moving += hanging((x, 0, pivot), (x, 0, SEAT - 0.024))
        moving.append(Part(ball((0.0125, 0.0125, 0.0105)), 0.013, rope, (x, 0, SEAT - 0.024), tint=0.4))
    return dict(still=dict(parts=still, moss=0.03, soft=0.0025, fine=0.0038, wet=0.02), moving=moving, hub=((left + right) / 2, 0, pivot), out=(1, 0, 0), swings=25, skip=0.018)


def cart_wheel(radius):
    """A small wheel in the x-z plane with its spokes, one of them broken and one gone."""
    across = lambda p: np.hypot(p[:, 0], p[:, 2])
    old = wood("#40362c", "#93816a")

    def rim(p):
        a = np.arctan2(p[:, 2], p[:, 0])
        gap = 0.0016 * smoothstep(0.985, 1.0, np.abs(np.cos(a * 2 + 0.4)))
        return np.maximum(np.abs(across(p) - radius + 0.016) - 0.0115, np.abs(p[:, 1]) - 0.0125) * 0.95 + gap

    parts = [
        Part(rim, (radius, 0.014, radius), hoop(old)),
        Part(lambda p: np.maximum(np.abs(across(p) - radius + 0.0015) - 0.0042, np.abs(p[:, 1]) - 0.0145), (radius + 0.005, 0.016, radius + 0.005), rust, tint=-0.3),
    ]
    middle = Part(turned([(0.0130, -0.029), (0.0195, -0.024), (0.0245, -0.008), (0.0245, 0.008), (0.0195, 0.024), (0.0130, 0.029)], 0.001), (0.027, 0.027, 0.031), old, turns=[(X, 90)], tint=0.3)
    parts.append(middle)
    for side in (-1, 1):
        band = lambda p: np.maximum(np.abs(np.hypot(p[:, 0], p[:, 1]) - 0.0225) - 0.0028, np.abs(p[:, 2]) - 0.0032)
        parts.append(Part(band, (0.027, 0.027, 0.004), rust, (0, side * 0.0175, 0), [(X, 90)]))
    parts.append(Part(ball(0.0085), 0.009, darkness, (0, -0.026, 0)))
    for k in range(9):
        if k == 6:
            continue
        a = 2 * np.pi * (k + 0.25) / 9
        way = np.array([np.cos(a), 0, np.sin(a)])
        reach = 0.052 if k == 4 else radius - 0.020
        parts.append(beam(way * 0.018, way * reach, 0.0135, 0.0115, 20 + k, old, 0.0006, 0, 0.003, 0.85))
    return parts


def swing_tyre():
    """A bent sapling with a cart wheel on one rope."""
    stem = Limb([(-0.205, 0.0, -0.060, 0.046), (-0.225, 0.006, 0.070, 0.036), (-0.262, 0.004, 0.225, 0.0315), (-0.240, 0.0, 0.390, 0.0285), (-0.135, -0.004, 0.520, 0.0250), (0.010, 0.0, 0.572, 0.0210), (0.140, 0.0, 0.545, 0.0165), (0.232, 0.006, 0.470, 0.0085)], 24)
    limbs = [
        stem,
        Limb([(-0.200, 0.0, 0.455, 0.0195), (-0.225, 0.022, 0.550, 0.0125), (-0.205, 0.034, 0.625, 0.0070)], 7),
        Limb([(-0.030, 0.0, 0.565, 0.0160), (0.020, -0.020, 0.625, 0.0105), (0.085, -0.028, 0.655, 0.0062)], 7),
        Limb([(-0.258, 0.0, 0.280, 0.0140), (-0.310, -0.012, 0.330, 0.0100)], 4),
        Limb([(-0.208, 0.0, 0.030, 0.030), (-0.275, -0.055, 0.002, 0.021), (-0.320, -0.095, -0.035, 0.011)], 7),
        Limb([(-0.208, 0.0, 0.030, 0.030), (-0.235, 0.085, 0.002, 0.020), (-0.215, 0.140, -0.035, 0.011)], 7),
        Limb([(-0.205, 0.0, 0.030, 0.028), (-0.150, -0.055, -0.002, 0.018), (-0.115, -0.095, -0.035, 0.010)], 7),
    ]
    x, radius = 0.082, 0.108
    middle, _, size = stem.at_x(x)
    pivot = np.array([x, 0, middle[2] - size - 0.022])
    still = [tree(limbs, 0.018), *wound(stem, x, pivot)]
    still += leaves((0.236, 0.006, 0.464), 5, 7, 0.061, -10) + leaves((-0.202, 0.034, 0.632), 13, 7, 0.061, 110) + leaves((0.090, -0.028, 0.658), 23, 7, 0.059, 0)
    still += leaves((0.172, 0.002, 0.540), 31, 3, 0.051, 60)
    still += foot_stones([(-0.262, 0.030, 0.026), (-0.150, 0.045, 0.028), (-0.200, -0.070, 0.022)], 5)
    centre = np.array([x, 0, 0.098 + radius])
    wheel = together(cart_wheel(radius), centre, (Z, 11))
    top = centre + [0, 0, radius - 0.016]
    moving = [*wheel, *hanging(pivot, top + [0, 0, 0.018])]
    # The rope goes round the rim twice and ends in a knot.
    for shift, tilt in ((-0.0065, 6), (0.0065, -5)):
        loop = lambda p: np.hypot((np.maximum(np.abs(p[:, 1]) - 0.004, 0) ** 2 + np.maximum(np.abs(p[:, 2]) - 0.005, 0) ** 2) ** 0.5 - 0.0165, p[:, 0]) - 0.0060
        moving.append(Part(loop, (0.0075, 0.028, 0.029), rope, top + [shift, 0, 0], [(Y, tilt), (Z, 11)]))
    moving.append(Part(ball((0.0120, 0.0120, 0.0105)), 0.013, rope, top + [0, 0, 0.026], tint=0.4))
    return dict(still=dict(parts=still, moss=0.03, soft=0.0025, fine=0.0038, wet=0.02), moving=moving, hub=pivot, out=(0, -1, 0), swings=25, skip=0.018)


# Weathercocks


def grown_together(d, other, soft):
    h = np.maximum(soft - np.abs(d - other), 0) / soft
    return np.minimum(d, other) - h * h * soft / 4


FEATHERS = [
    [(-0.030, 0.094), (-0.058, 0.142), (-0.090, 0.170), (-0.126, 0.166)],
    [(-0.034, 0.090), (-0.072, 0.128), (-0.110, 0.140), (-0.140, 0.116)],
    [(-0.036, 0.084), (-0.076, 0.106), (-0.108, 0.106), (-0.130, 0.080)],
    [(-0.036, 0.076), (-0.072, 0.084), (-0.098, 0.076), (-0.112, 0.052)],
]


def cockerel(x, z):
    """The outline of the bird, which looks towards +x and stands at z = 0."""
    body = (np.hypot((x + 0.002) / 0.052, (z - 0.076 - 0.10 * x) / 0.034) - 1) * 0.036
    body = grown_together(body, np.hypot(x - 0.034, z - 0.084) - 0.030, 0.02)
    body = grown_together(body, flat_rod((0.040, 0.092), (0.066, 0.146), 0.0255, 0.0150)(x, z), 0.016)
    body = grown_together(body, np.hypot(x - 0.070, z - 0.155) - 0.0185, 0.008)
    tail = np.full(len(x), 9.0)
    for line in FEATHERS:
        for k, (start, end) in enumerate(((0.0105, 0.0125), (0.0125, 0.0100), (0.0100, 0.0040))):
            tail = np.minimum(tail, flat_rod(line[k], line[k + 1], start, end)(x, z))
    body = grown_together(body, tail, 0.006)
    beak = flat_rod((0.084, 0.154), (0.110, 0.146), 0.0082, 0.0030)(x, z)
    wattle = np.hypot((x - 0.084) / 0.0078, (z - 0.133) / 0.0120) * 0.0078 - 0.0078
    comb = np.minimum.reduce([np.hypot(x - a, z - b) - r for a, b, r in ((0.050, 0.172, 0.0085), (0.060, 0.182, 0.0092), (0.073, 0.185, 0.0092), (0.085, 0.177, 0.0080))])
    legs = np.minimum(flat_rod((0.000, 0.050), (0.006, -0.002), 0.0085, 0.0062)(x, z), flat_rod((0.024, 0.052), (0.034, -0.002), 0.0085, 0.0062)(x, z))
    return np.minimum.reduce([grown_together(body, comb, 0.004), beak, wattle, grown_together(body, legs, 0.010)])


def line_at(x, z, points):
    return np.minimum.reduce([flat_rod(a, b, 0.0, 0.0)(x, z) for a, b in zip(points[:-1], points[1:])])


def patina(marks=False):
    """Beaten copper gone green, brown where it is rubbed. `marks` are the lines cut into the bird."""

    def stuff(c):
        p, q = c["p"], c["q"]
        beaten, grain, broad = fractal(p * 55, 31, 2), fractal(p * 130, 32, 2), fractal(p * 17, 33, 4)
        runs = fractal(p * np.array([60, 60, 9]), 34, 3)
        green = mix(linear("#42544d"), linear("#7f8f82"), 0.5 + broad * 0.45 + runs * 0.45 + grain * 0.2)
        copper = mix(linear("#4a3226"), linear("#8f6148"), 0.5 + grain * 0.4 + beaten * 0.4)
        bare = smoothstep(0.12, 0.42, fractal(p * 26, 35, 4) + c["edge"] * 0.34 + 0.02)
        colour = mix(green, copper, bare * 0.85)
        relief = beaten * 0.0008 + grain * 0.0002
        if marks:
            x, z = q[:, 0], q[:, 2]
            # The wing with three long feathers, the hackles of the neck, a line down each tail feather, and the eye.
            wing = np.minimum.reduce([
                line_at(x, z, [(0.034, 0.090), (0.020, 0.104), (-0.008, 0.102), (-0.036, 0.088), (-0.050, 0.070), (-0.020, 0.062), (0.014, 0.066), (0.034, 0.090)]),
                line_at(x, z, [(0.010, 0.090), (-0.018, 0.086), (-0.044, 0.073)]), line_at(x, z, [(0.012, 0.079), (-0.012, 0.074), (-0.034, 0.066)]),
            ])
            neck = line_at(x, z, [(0.026, 0.116), (0.036, 0.104), (0.041, 0.115), (0.050, 0.102), (0.055, 0.112), (0.064, 0.101)])
            tail = np.minimum.reduce([line_at(x, z, line[1:]) for line in FEATHERS])
            cut = smoothstep(0.0026, 0.0010, np.minimum.reduce([wing, neck, tail + 0.0004])) * (np.abs(c["n"][:, 1]) > 0.6)
            eye = smoothstep(0.0046, 0.0034, np.hypot(x - 0.074, z - 0.159))
            colour = mix(colour, linear("#2b2f2a"), np.maximum(cut * 0.75, eye))
            relief = relief - cut * 0.0016 - eye * 0.0022
        return relief, colour

    stuff.mossy = 0.0
    return stuff


BIRD, METAL = patina(True), patina()


def plate(outline, reach, middle, stuff, thick=0.0056):
    """A flat piece in the x-z plane, a little bent by hand."""

    def field(p):
        bend = 0.0028 * np.sin(p[:, 0] * 24 + 1.0) + 0.02 * p[:, 2] * p[:, 0]
        return np.maximum(outline(p[:, 0], p[:, 2]) * 0.92, np.abs(p[:, 1] - bend) - thick) - 0.0004

    return Part(field, (reach[0], 0.013, reach[1]), stuff, middle=(middle[0], 0, middle[1]))


def vane():
    """The bird and its arrow, about a rod at x = 0 that they turn on. The arrow is at z = 0."""
    shaft = Part(rod((-0.150, 0, 0), (0.150, 0, 0), 0.0066), (0.158, 0.008, 0.008), METAL, tint=0.2)
    head = lambda x, z: np.maximum((x - 0.192) * 0.52 + np.abs(z) * 0.85, 0.138 + 0.45 * np.abs(z) - x)
    fletch = lambda x, z: np.maximum.reduce([np.abs(z + 0.0) - 0.0235, x + 0.128 + 0.9 * np.abs(z), -(x + 0.188 + 0.9 * np.abs(z)), 0.0026 - np.abs(np.abs(z) - 0.0125) - 0.25 * np.maximum(x + 0.158, 0)])
    sleeve = turned([(0.0112, -0.036), (0.0128, -0.032), (0.0112, -0.027), (0.0112, 0.012), (0.0128, 0.016), (0.0085, 0.022)], 0.0006)
    return [
        plate(lambda x, z: cockerel(x + 0.004, z - 0.004), (0.140, 0.104), (-0.016, 0.096), BIRD),
        shaft, plate(head, (0.034, 0.036), (0.165, 0), METAL), plate(fletch, (0.040, 0.027), (-0.168, 0), METAL),
        Part(sleeve, (0.014, 0.014, 0.031), rust, middle=(0, 0, -0.007), tint=-0.4),
    ]


def spindle(at, foot):
    """The rod that the bird turns on, with the ring that its sleeve rests above."""
    return [
        Part(rod((0, 0, foot - at[2]), (0, 0, -0.012), 0.0074), (0.009, 0.009, (at[2] - foot) / 2 + 0.01), rust, at, middle=(0, 0, (foot - at[2] - 0.012) / 2)),
        Part(ball((0.0145, 0.0145, 0.0060), (0, 0, -0.050)), (0.016, 0.016, 0.007), rust, at, middle=(0, 0, -0.050), tint=0.5),
    ]


def curl(at, side, size, seed):
    """A scroll of iron at the side of something, in the x-z plane."""
    turn = np.linspace(0, 1, 13)
    a = np.radians(-90 + 440 * turn)
    r = size * (1 - 0.72 * turn)
    points = np.stack([side * (r * np.cos(a) + size * 0.95), 0 * a, r * np.sin(a) + size], -1)
    parts = [rod(points[k], points[k + 1], 0.0050) for k in range(len(points) - 1)]
    return Part(join(*parts), (size * 1.1, 0.007, size * 1.1), rust, at, middle=(side * size * 0.95, 0, size), tint=np.sin(seed))


def weathercock_post():
    top = 0.262
    parts = [log((0, 0, -0.060), (0.0, 0, top), 0.0300, 0.0235, 5, BROWN, 0.006)]
    parts.append(Part(turned([(0.0275, top - 0.030), (0.0275, top - 0.002), (0.0180, top + 0.008), (0.0105, top + 0.018)], 0.001), (0.030, 0.030, 0.026), rust, middle=(0, 0, top - 0.006)))
    parts += foot_stones([(0.050, -0.026, 0.042), (-0.046, -0.034, 0.038), (0.006, 0.052, 0.040), (-0.058, 0.030, 0.026), (0.092, -0.062, 0.021), (0.018, -0.066, 0.026)], 61)
    # Two struts, one of them slipped.
    parts.append(beam((-0.086, 0.018, -0.030), (-0.014, 0.004, 0.118), 0.020, 0.018, 9, BROWN))
    parts += [curl((0.014, 0, 0.176), 1, 0.027, 1), curl((-0.009, 0, 0.176), -1, 0.023, 2)]
    lean = 0.12
    hub = np.array([lean * 0.27, 0, 0.346])
    parts += [part.shifted((0, 0, 0)) for part in spindle(np.array([0, 0, hub[2]]), top)]

    def leaning(p):
        q = p.copy()
        # The rod on top has been set upright again.
        q[:, 0] -= lean * np.minimum(p[:, 2], 0.27) + 0.012 * np.sin(np.clip(p[:, 2], 0, 0.27) / 0.27 * np.pi)
        return q

    return dict(still=dict(parts=parts, moss=0.03, soft=0.002, fine=0.0034, wet=0.03, shift=leaning), moving=vane(), hub=hub, out=(0, 0, 1), turn=-24, swings=180, skip=0.0165)


def weathercock_roof():
    """A cupola with boards at its corners, slats in its openings and a shingled cap."""
    parts, half, eaves, peak = [], 0.082, 0.128, 0.250
    parts.append(Part(lambda p: np.maximum(np.maximum(np.abs(p[:, 0]), np.abs(p[:, 1])) - half + 0.006, np.abs(p[:, 2] - 0.045) - 0.090), (half, half, 0.09), darkness, middle=(0, 0, 0.045)))
    for k in range(4):
        side = []
        for z, wide, tall in ((-0.030, 0.026, 0.040), (0.016, 0.020, 0.030), (eaves - 0.012, 0.024, 0.024)):
            side.append(beam((-half - 0.006, -half, z), (half + 0.006, -half, z + 0.0015 * (k % 2)), wide, tall, 10 + k * 7 + int(z * 100), GREY if z > 0 else BROWN))
        for j in range(3):
            z = 0.043 + j * 0.0230
            side.append(beam((-half + 0.012, -half + 0.002, z), (half - 0.012, -half + 0.002, z + 0.002 * np.sin(k + j)), 0.030, 0.0072, 40 + k * 5 + j, GREY, 0, 38, 0.002))
        side.append(beam((-half, -half, -0.045), (-half, -half, eaves), 0.027, 0.027, 70 + k, BROWN))
        # The cap: rows of shingles that lie flatter towards the eaves.
        size = lambda u: 0.128 * (1 - u) ** 1.25 + 0.004
        rise = lambda u: eaves - 0.004 + (peak - eaves) * u
        rows = 4
        for row in range(rows):
            u, v = row / rows, (row + 1.35) / rows
            low_, high_ = np.array([-size(u) - 0.004, rise(u)]), np.array([-size(min(v, 1)), rise(min(v, 1))])
            count = max(int(round(2 * size(u) / 0.052)), 1)
            for j in range(count):
                x0, x1 = (-1 + 2 * j / count), (-1 + 2 * (j + 1) / count)
                m, wide = (x0 + x1) / 2, (x1 - x0) * size((u + v) / 2) * 1.04
                wobble = 0.0025 * np.sin(row * 5 + j * 3 + k)
                a = np.array([m * size(u), low_[0], low_[1] + wobble])
                b = np.array([m * size(min(v, 1)), high_[0], high_[1] + 0.006])
                side.append(beam(a, b, max(wide, 0.012), 0.0095, 100 + k * 40 + row * 7 + j, SHINGLE, 0.001, 3 * np.sin(j + row), 0.003))
        hip = [np.array([-size(u), -size(u), rise(u) + 0.007]) for u in np.linspace(0, 0.94, 5)]
        side.append(Part(join(*[rod(hip[i], hip[i + 1], 0.0082) for i in range(4)]), (0.075, 0.075, 0.070), GREY, middle=(-0.065, -0.065, eaves + 0.060)))
        parts += together(side, (0, 0, 0), (Z, 90 * k))
    core = lambda p: np.maximum(np.maximum(np.abs(p[:, 0]), np.abs(p[:, 1])) - 0.128 * np.clip(1 - (p[:, 2] - eaves) / (peak - eaves), 0, 1) ** 1.25 + 0.006, eaves - 0.006 - p[:, 2]) * 0.6
    parts.append(Part(core, (0.13, 0.13, 0.07), CORE, middle=(0, 0, eaves + 0.058)))
    parts.append(Part(turned([(0.021, peak - 0.024), (0.023, peak - 0.012), (0.012, peak - 0.002), (0.016, peak + 0.010), (0.016, peak + 0.017), (0.0095, peak + 0.026)], 0.001), (0.026, 0.026, 0.028), rust, middle=(0, 0, peak + 0.001)))
    hub = np.array([0.008, 0.0, peak + 0.082])
    parts += spindle(np.array([0, 0, hub[2]]), peak)

    def leaning(p):
        q = p.copy()
        q[:, 0] -= 0.008 * smoothstep(0.0, 0.25, p[:, 2])
        q[:, 2] += 0.02 * p[:, 0] * smoothstep(0.26, 0.10, p[:, 2])
        return q

    return dict(still=dict(parts=parts, moss=0.05, soft=0.0045, fine=0.0036, wet=0.0, stain=0.4, shift=leaning), moving=vane(), hub=hub, out=(0, 0, 1), turn=-24, swings=180, skip=0.0165)


SHAPES = {
    "swing": dict(branch=swing_branch, tyre=swing_tyre),
    "weathercock": dict(post=weathercock_post, roof=weathercock_roof),
}


def room(still, moving, hub, out, swings, skip):
    """The least room between what moves and what does not, up to FAR, and between it and the ground."""
    shift = still.get("shift") or (lambda p: p)
    solid = join(*still["parts"])
    p = surface(moving)[0][::7] - hub
    along = (p @ np.array(out, float))[:, None] * out
    p = p[np.linalg.norm(p - along, axis=1) > skip]
    least, ground = 9.0, 9.0
    for degrees in np.linspace(-swings, swings, 73 if swings > 90 else 21):
        at = p @ turning(out, degrees).T + hub
        least, ground = min(least, solid(shift(at)).min()), min(ground, at[:, 2].min())
    return least, ground


def detailed(look, shape, draft):
    made = SHAPES[look][shape]()
    hub, out = np.array(made["hub"], float), np.array(made["out"], float)
    parts = made["moving"]
    if "turn" in made:  # Built about its rod, and set on it a little turned.
        together(parts, hub, (Z, made["turn"]))
    still = assemble(draft=draft, **made["still"])
    moving = assemble(parts, draft, soft=0.0015, fine=0.0032, moss=-0.12 if look == "swing" else -0.5, stain=0.0)
    least, ground = room(made["still"], moving, hub, out, made["swings"], made["skip"])
    print(f"room: {least:.4f} (no more than {FAR} is measured), {ground:.4f} from the ground, hub {hub}")
    assert least > 0.004 and ground > 0.02, f"{shape} would touch: {least:.4f} from the rest, {ground:.4f} from the ground"
    return with_turning(still, moving, hub, out)


AWAY = {"swing": 2.4, "weathercock": 1.9}
if __name__ == "__main__":
    run(FAMILIES, detailed, away=next(far for look, far in AWAY.items() if look in sys.argv))
