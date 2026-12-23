"""
Amethyst and quartz. Every crystal is a six-sided column with a six-sided point,
cut out by flat planes, and stands in rock or in the soil.

  python3 assets-src/build.py ornament-geode ornament-amethyst ornament-crystal

The game's materials are opaque, so the depth is painted: each face has its own
tone, and each crystal goes from deep at its root to pale at its tip.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, fractal, hashed, linear, run, smoothstep  # noqa: E402
from solids import ball, carve, finish, turning  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "geode", "label": "Geode", "shapes": ["open", "bowl"], "triangles": 3490, "cage": 0.011, "roughness": 0.42},
    {"kind": "ornament", "look": "amethyst", "label": "Amethyst", "shapes": ["small", "large"], "triangles": 2800, "cage": 0.010, "roughness": 0.38},
    {"kind": "ornament", "look": "crystal", "label": "Quartz crystal", "shapes": ["single", "cluster"], "triangles": 2400, "cage": 0.010, "roughness": 0.2},
]
SEED = 211


def mix(a, b, t):
    a = linear(a) if isinstance(a, str) else a
    b = linear(b) if isinstance(b, str) else b
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def unit(v):
    v = np.array(v, float)
    return v / np.linalg.norm(v)


class Crystals:
    """Many crystals. Each is (root, direction, length, radius)."""

    def __init__(self, each, seed):
        random = np.random.default_rng(seed)
        self.each = []
        for root, toward, length, radius in each:
            axis = unit(toward)
            side = unit(np.cross(axis, [0.31, 0.92, 0.13]))
            other = np.cross(axis, side)
            turn = random.random() * np.pi / 3 + np.arange(6) * np.pi / 3
            out = np.cos(turn)[:, None] * side + np.sin(turn)[:, None] * other
            flats = radius * 0.87 * (1 + random.uniform(-0.16, 0.12, 6))
            # The faces of the point are never alike: every other one is larger.
            slope = np.radians(38)
            tips = np.cos(slope) * out + np.sin(slope) * axis
            back = radius * (np.tile([0.0, 0.32], 3) * random.uniform(0.5, 1.3) + random.uniform(0, 0.16, 6))
            root = np.array(root, float)
            tip = root + axis * length
            normals = np.vstack([out, tips])
            depths = np.r_[out @ root + flats, tips @ tip - back]
            self.each.append((root + axis * length / 2, length / 2 + radius * 1.2, normals, depths, root, axis, length, radius))

    def measure(self, p, near=0.02):
        """The distance, whose crystal it is, which face, how far along, and how far from the edge of the face."""
        best = np.full(len(p), 1.0)
        found = {key: np.zeros(len(p)) for key in ("face", "along", "edge", "radius", "length")}
        owner = np.full(len(p), -1)
        for k, (middle, reach, normals, depths, root, axis, length, radius) in enumerate(self.each):
            close = np.flatnonzero(((p - middle) ** 2).sum(-1) < (reach + near) ** 2)
            if not len(close):
                continue
            q = p[close]
            planes = q @ normals.T - depths
            d = np.maximum(planes.max(-1), (root - q) @ axis)
            wins = d < best[close]
            at = close[wins]
            best[at], owner[at] = d[wins], k
            top = np.partition(planes[wins], -2, axis=-1)
            found["face"][at] = planes[wins].argmax(-1)
            found["edge"][at] = top[:, -1] - top[:, -2]
            found["along"][at] = ((q[wins] - root) @ axis) / length
            found["radius"][at], found["length"][at] = radius, length
        return best, owner, found

    def __call__(self, p):
        return self.measure(p)[0]


def face_tone(owner, face, seed):
    return hashed(np.stack([owner, face, owner * 0], -1), seed)


def stone(p, seed, dark="#66645f", light="#aeaaa0"):
    worn = fractal(p * 14, seed, 4)
    grain = fractal(p * 80, seed + 1, 3)
    crack = smoothstep(0.62, 0.9, fractal(p * 17, seed + 2, 3, ridged=True))
    colour = mix(dark, light, 0.45 + worn * 0.55 + grain * 0.45 - crack * 0.4)
    return worn * 0.004 + grain * 0.0016 - crack * 0.003, colour


def grounded(p, foot):
    low, high = p.min(0), p.max(0)
    return p - np.array([(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2] + foot])


def soiled(colour, p, height, most=0.6):
    edge = smoothstep(height, height - 0.06, p[:, 2] + fractal(p * 20, SEED + 60, 3) * 0.03)
    return mix(colour, "#4b382b", edge * most)


# Amethyst


def violet(p, crystals, seed, pale=0.0):
    """The colour of the crystals, and which points are on them."""
    d, owner, m = crystals.measure(p, 0.03)
    face = face_tone(owner, m["face"], seed)
    whole = face_tone(owner, owner * 0 + 40, seed)
    tip = m["face"] > 5
    veil = fractal(p * 26, seed + 3, 3)
    shards = hashed(np.floor(p @ turning((0.3, 0.5, 0.8), 40) * np.array([60, 60, 24]) + veil[:, None] * 0.7), seed + 4)
    tone = -0.12 + m["along"] * 0.85 + (face - 0.5) * 0.52 + tip * 0.10 + (whole - 0.5) * 0.22 + veil * 0.16 + (shards - 0.5) * 0.10 + pale
    colour = mix("#2e2142", "#745b94", tone * 1.8)
    colour = mix(colour, "#cbb9dc", (tone - 0.5) * 1.5)
    # Light catches along the edges, and gathers in the odd clear face.
    colour = mix(colour, "#d9cce6", smoothstep(-0.0030, 0.0, -np.abs(m["edge"])) * m["along"] * 0.24)
    colour = mix(colour, "#b9a4d3", (face > 0.86) * 0.3)
    return d, colour


def amethyst(shape, draft):
    small = shape == "small"
    seed = SEED + (30 if small else 1)
    random = np.random.default_rng(seed)
    wide = np.array([0.120, 0.100, 0.062]) if small else np.array([0.245, 0.205, 0.105])
    mound = ball(wide, (0, 0, 0.005))
    if small:
        each = [((0.01, 0.0, 0.02), (0.22, -0.10, 1), 0.215, 0.037), ((-0.04, -0.01, 0.02), (-0.45, -0.15, 1), 0.160, 0.030), ((0.0, -0.045, 0.02), (-0.02, -0.65, 1), 0.125, 0.027), ((0.02, 0.05, 0.02), (0.05, 0.55, 1), 0.165, 0.030)]
        many, long, thick = 18, (0.050, 0.090), (0.014, 0.022)
    else:
        each = [((0.02, 0.02, 0.03), (0.08, 0.02, 1), 0.430, 0.066), ((-0.080, 0.0, 0.03), (-0.34, -0.05, 1), 0.350, 0.056), ((0.105, -0.01, 0.03), (0.50, -0.12, 1), 0.310, 0.053), ((0.03, 0.10, 0.03), (0.22, 0.48, 1), 0.320, 0.053),
                ((0.02, -0.085, 0.03), (0.14, -0.52, 1), 0.265, 0.050), ((-0.075, -0.085, 0.03), (-0.45, -0.58, 1), 0.225, 0.043), ((-0.09, 0.085, 0.03), (-0.50, 0.45, 1), 0.260, 0.047), ((-0.155, 0.01, 0.02), (-0.95, -0.05, 1), 0.200, 0.038), ((0.140, 0.06, 0.02), (0.85, 0.35, 1), 0.210, 0.040)]
        many, long, thick = 40, (0.080, 0.150), (0.020, 0.034)
    for k in range(many):
        angle = k * 2.39996 + random.uniform(-0.2, 0.2)
        far = 0.42 + 0.54 * ((k * 0.618) % 1)
        root = np.array([np.cos(angle), np.sin(angle), 0]) * wide * 0.9 * far + np.array([0, 0, wide[2] * np.sqrt(1 - far**2) * 0.7])
        toward = np.array([np.cos(angle) * far * 1.05, np.sin(angle) * far * 1.05, 0.75]) + random.normal(size=3) * 0.16
        each.append((root, toward, random.uniform(*long) * (1.35 - far * 0.55), random.uniform(*thick)))
    crystals = Crystals(each, seed + 1)
    coarse = 1 if small else 0.62
    rock = lambda p: mound(p) + chips(p * 10 * coarse, SEED + 5)[0] * 0.020 / coarse + chips(p * 23 * coarse, SEED + 6)[0] * 0.007 / coarse
    reach = np.array([0.19, 0.19, 0.27]) if small else np.array([0.36, 0.33, 0.50])
    low = np.array([-reach[0], -reach[1], -wide[2] - 0.03])
    obj, p, out = carve(lambda p: np.minimum(rock(p), crystals(p)), low, reach, 0.0026 if small else 0.0042, 1, draft)
    d, colour = violet(p, crystals, SEED + 3)
    relief, ground = stone(p, SEED + 7)
    on = smoothstep(0.0015, -0.0015, d - rock(p))
    ground = mix(ground, "#4b3a60", smoothstep(0.02, 0.002, d) * 0.55)
    colour = ground + (colour - ground) * on[:, None]
    p = grounded(p + out * (relief * (1 - on))[:, None], 0.045 if small else 0.075)
    return finish(obj, p, soiled(colour, p, 0.03))


def geode(shape, draft):
    """
    Half of a hollow stone, with crystals all over its inside. It is made open
    towards -y. One half stands tall, the other lies like a bowl.
    """
    tall = shape == "open"
    seed = SEED + (40 if tall else 20)
    half, wall, count, big, mouth = (np.array([0.395, 0.335, 0.480]), 0.072, 104, 0.112, 0.030) if tall else (np.array([0.355, 0.225, 0.300]), 0.050, 96, 0.070, 0.0)
    random = np.random.default_rng(seed)

    def narrow(p):
        """Slimmer towards the top, and not the same on both sides."""
        if not tall:
            return p * np.stack([1 + p[:, 0] * 0.25, 1 + 0 * p[:, 0], 1 + p[:, 0] * 0.35], -1)
        rise = np.clip(p[:, 2] / half[2], -1, 1.1)
        return np.stack([(p[:, 0] + 0.035 * rise**2) * (1 + 0.20 * rise), p[:, 1] * (1 + 0.16 * rise), p[:, 2]], -1)

    lumps = lambda p: fractal(p * 4.2, seed + 1, 3) * 0.045 + chips(p * 5.5, seed + 2)[0] * 0.026
    whole, core = ball(half), ball(half - wall)

    def skins(p):
        q, bump = narrow(p), lumps(p)
        return whole(q) + bump, core(q) + bump * 0.85

    face = lambda p: -p[:, 1] - mouth + fractal(p * 9, seed + 3, 3) * 0.014

    def husk_of(p, outer, inner):
        a, b = np.maximum(-inner, face(p)), outer
        h = np.maximum(0.012 - np.abs(a - b), 0) / 0.012
        return np.maximum(a, b) + h * h * 0.012 / 4

    each = []
    for k in range(count * 2):
        z = 1 - (2 * k + 1) / (count * 2)
        angle = k * 2.39996
        d = np.array([np.sqrt(1 - z * z) * np.cos(angle), np.sqrt(1 - z * z) * np.sin(angle), z]) + random.normal(size=3) * 0.03
        d /= np.linalg.norm(d)
        root = d * (half - wall * 0.70)
        if tall:
            rise = np.clip(root[2] / half[2], -1, 1.1)
            root[0], root[1] = root[0] / (1 + 0.20 * rise) - 0.035 * rise**2, root[1] / (1 + 0.16 * rise)
        if root[1] < -mouth + 0.020:
            continue
        inward = -unit(d / half) + random.normal(size=3) * 0.22 + np.array([0, -0.30, 0.10])
        # Smaller towards the rim, where the lining is thin, and now and then a great one.
        room = 0.50 + 0.50 * smoothstep(0.0, half[1] * 0.75, np.array([root[1] + mouth]))[0]
        great = 1.45 if random.random() < 0.13 else 1.0
        each.append((root, inward, wall * 0.6 + big * random.uniform(0.70, 1.35) * room * great, big * random.uniform(0.34, 0.56) * (0.62 + 0.38 * room) * great**0.6))
    crystals = Crystals(each, seed + 4)

    def solid(p):
        outer, inner = skins(p)
        return np.minimum(husk_of(p, outer, inner), np.maximum(crystals(p), outer + 0.018))

    edge = half * np.array([1.22, 1, 1]) + 0.05
    obj, p, out = carve(solid, (-edge[0], -mouth - 0.05 - 0.05, -edge[2]), edge, 0.0050 if tall else 0.0044, 1, draft)
    outer, inner = skins(p)
    d, colour = violet(p, crystals, seed + 5, 0.03)
    relief, ground = stone(p * 0.62, seed + 7, "#544c44", "#94897a")
    pits = smoothstep(0.30, 0.6, fractal(p * 26, seed + 9, 3))
    ground = mix(ground, "#74583f", smoothstep(-0.05, 0.5, fractal(p * 4, seed + 8, 3)) * 0.55)
    ground = mix(ground, "#3f3831", pits * 0.45)
    # The bands seen where it broke: crust, green-grey, many thin lines of agate, and the milky root of the crystals.
    broken = smoothstep(0.35, 0.75, -out[:, 1]) * smoothstep(0.030, 0.012, np.abs(face(p)))
    t = -outer / wall + fractal(p * 12, seed + 6, 3) * 0.07
    lines = fractal(np.stack([t * 8.5, t * 0, t * 0 + 0.5], -1), seed + 10, 2)
    fine = np.sin(t * (46 if tall else 74) + fractal(p * 7, seed + 11, 2) * 2)
    bands = mix("#5f574c", "#75806f", smoothstep(0.08, 0.20, t))
    agate = mix("#7f949c", "#dcd8cb", 0.50 + lines * 1.3 + fine * (0.30 if tall else 0.18))
    agate = mix(agate, "#a9805f", smoothstep(0.25, 0.55, lines) * 0.35)
    bands = bands + (agate - bands) * smoothstep(0.22, 0.30, t)[:, None]
    bands = mix(bands, "#c3bac6", smoothstep(0.68, 0.90, t))
    ground = ground + (bands - ground) * broken[:, None]
    ground = mix(ground, "#453158", smoothstep(-0.006, 0.006, -inner) * 0.85)
    on = smoothstep(0.002, -0.002, d - husk_of(p, outer, inner))
    colour = ground + (colour - ground) * on[:, None]
    p = p + out * ((relief * 1.6 - pits * 0.004) * (1 - on) * (1 - broken * 0.8))[:, None]
    if tall:
        turn, foot = turning((1, 0, 0), -6) @ turning((0, 1, 0), 3), 0.050
    else:
        turn, foot = turning((0, 0, 1), 14) @ turning((1, 0, 0), -57) @ turning((0, 1, 0), 10), 0.060
    p = grounded(p @ turn.T, foot)
    return finish(obj, p, soiled(colour, p, foot * 0.7))


# Quartz


def quartz(draft, each, seed, low, high, foot, smoke, fine, base):
    """`base` is half the size of the dark rock the crystals stand on, and how high its middle is."""
    crystals = Crystals(each, seed)
    wide, middle = np.array(base[:3]), base[3]
    mound = ball(wide, (0, 0, middle))
    rock = lambda p: mound(p) + chips(p * 9, seed + 8)[0] * 0.022 + chips(p * 21, seed + 9)[0] * 0.008
    obj, p, out = carve(lambda p: np.minimum(rock(p), crystals(p)), low, high, fine, 1, draft)
    d, owner, m = crystals.measure(p, 0.03)
    face = face_tone(owner, m["face"], seed + 1)
    whole = face_tone(owner, owner * 0 + 40, seed + 1)
    along, tip = m["along"], m["face"] > 5
    veil = fractal(p * np.array([15, 15, 9]), seed + 2, 4)
    # Long pale and dark streaks, as light bends through the column.
    streak = fractal(p * np.array([26, 26, 2.6]) + face[:, None] * 5, seed + 7, 2)
    colour = mix("#93a9ba", "#f7fbfd", 0.56 + (face - 0.5) * 1.35 + streak * 0.35 + tip * 0.12 + (whole - 0.5) * 0.15)
    # Smoke rises from the root, more in some crystals than in others.
    colour = mix(colour, "#8d7763", smoothstep(0.46, 0.05, along + veil * 0.28 - (whole - 0.5) * 0.12) * smoke)
    # Milky veils, and one or two bright cracks within the larger crystals.
    colour = mix(colour, "#fbfcfb", smoothstep(0.12, 0.42, veil) * smoothstep(0.12, 0.35, along) * 0.75)
    big = smoothstep(0.030, 0.045, m["radius"])
    for k, (toward, share) in enumerate((((0.55, 0.25, 0.80), 0.43), ((-0.62, 0.30, 0.72), 0.66))):
        height = (along - share - whole * 0.10) * m["length"]
        across = height + (p[:, 0] * toward[0] + p[:, 1] * toward[1]) / toward[2] + fractal(p * 16, seed + 20 + k, 3) * 0.018
        seen = smoothstep(-0.05, 0.20, fractal(p * 11, seed + 24 + k, 2)) * big
        colour = mix(colour, "#8fa3b3", np.exp(-(((across + 0.007) / 0.006) ** 2)) * seen * 0.45)
        colour = mix(colour, "#ffffff", np.exp(-((across / 0.0035) ** 2)) * seen * 0.95)
    colour = mix(colour, "#ffffff", smoothstep(-0.0060, 0.0, -np.abs(m["edge"])) * 0.62)
    relief, ground = stone(p, seed + 10, "#35322f", "#6b665f")
    on = smoothstep(0.0015, -0.0015, d - rock(p))
    ground = mix(ground, "#8a7d70", smoothstep(0.014, 0.001, d) * 0.5)
    colour = ground + (colour - ground) * on[:, None]
    p = grounded(p + out * (relief * (1 - on))[:, None], foot)
    # Soil only on the rock, for the crystals stay clean.
    dirty = soiled(colour, p, 0.020, 0.5)
    return finish(obj, p, dirty + (colour - dirty) * (on * 0.7)[:, None])


def quartz_single(draft):
    """One great point, a little off upright, with small ones about its foot."""
    each = [((0, 0, -0.10), (0.10, -0.05, 1), 0.86, 0.098), ((-0.075, -0.03, -0.09), (-0.28, -0.15, 1), 0.330, 0.050), ((0.085, -0.055, -0.09), (0.42, -0.30, 1), 0.260, 0.042), ((0.02, 0.085, -0.09), (-0.05, 0.36, 1), 0.380, 0.052),
            ((-0.01, -0.095, -0.09), (-0.08, -0.45, 1), 0.215, 0.036), ((-0.10, 0.04, -0.09), (-0.60, 0.20, 1), 0.225, 0.036), ((0.105, 0.04, -0.09), (0.55, 0.30, 1), 0.240, 0.040), ((-0.065, -0.085, -0.09), (-0.45, -0.65, 1), 0.175, 0.027), ((0.055, -0.105, -0.09), (0.25, -0.75, 1), 0.165, 0.025)]
    return quartz(draft, each, SEED + 90, (-0.24, -0.24, -0.11), (0.26, 0.24, 0.80), 0.08, 0.80, 0.0040, (0.165, 0.150, 0.075, -0.045))


def quartz_cluster(draft):
    random = np.random.default_rng(SEED + 81)
    each = [((0, 0, -0.05), (-0.08, 0.06, 1), 0.36, 0.046), ((0.05, -0.02, -0.05), (0.42, -0.12, 1), 0.31, 0.040), ((-0.05, -0.02, -0.05), (-0.55, -0.15, 1), 0.27, 0.038),
            ((0.0, -0.05, -0.05), (0.12, -0.60, 1), 0.23, 0.034), ((0.02, 0.05, -0.05), (0.25, 0.60, 1), 0.26, 0.036), ((-0.05, 0.05, -0.05), (-0.50, 0.55, 1), 0.21, 0.031)]
    for k in range(13):
        angle = k * 2.39996 + 0.4
        root = (np.cos(angle) * 0.085, np.sin(angle) * 0.080, -0.05)
        each.append((root, (np.cos(angle) * 0.95 + random.normal() * 0.2, np.sin(angle) * 0.95 + random.normal() * 0.2, 0.8), random.uniform(0.10, 0.165), random.uniform(0.016, 0.026)))
    each = [(np.array(root) * 1.4, toward, length * 1.4, radius * 1.4) for root, toward, length, radius in each]
    return quartz(draft, each, SEED + 82, (-0.31, -0.31, -0.12), (0.31, 0.31, 0.48), 0.06, 0.62, 0.0040, (0.200, 0.185, 0.075, -0.045))


def detailed(look, shape, draft):
    if look == "crystal":
        return {"single": quartz_single, "cluster": quartz_cluster}[shape](draft)
    return {"geode": geode, "amethyst": amethyst}[look](shape, draft)


run(FAMILIES, detailed, away=3.2 if "geode" in sys.argv or "single" in sys.argv else 2.0)
