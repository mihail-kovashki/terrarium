"""
Old bones, bleached and cracked by the weather.

  python3 assets-src/build.py ornament-skull ornament-bones ornament-whale

The skulls look along -y. Bone and horn are measured apart, so that each keeps
its own colour and grain where they meet.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from solids import ball, carve, common, finish, join, rod, turning  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "skull", "label": "Weathered skull", "shapes": ["ram", "deer"], "triangles": 3000, "cage": 0.008},
    {"kind": "ornament", "look": "bones", "label": "Old bones", "shapes": ["ribs", "spine"], "triangles": 2800, "cage": 0.008},
    {"kind": "ornament", "look": "whale", "label": "Whale bones", "shapes": ["ribs", "spine"], "triangles": 3400, "cage": 0.012, "quality": 76},
]
SEED = 401


def mix(a, b, t):
    a = linear(a) if isinstance(a, str) else a
    b = linear(b) if isinstance(b, str) else b
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def grounded(p, foot):
    low, high = p.min(0), p.max(0)
    return p - np.array([(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2] + foot])


def smooth(points, count):
    """A smooth line through a few points, with whatever numbers they carry."""
    points = np.array(points, float)
    ends = np.vstack([2 * points[0] - points[1], points, 2 * points[-1] - points[-2]])
    at = np.linspace(0, len(points) - 1, count)
    i = np.minimum(at.astype(int), len(points) - 2)
    t = (at - i)[:, None]
    a, b, c, d = (ends[i + k] for k in range(4))
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)


class Line:
    """A bent rod. Each row of `path` is x, y, z and the thickness there."""

    def __init__(self, path):
        self.path = np.asarray(path, float)
        self.along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(self.path[:, :3], axis=0), axis=1))]

    def measure(self, p):
        best, along, across = np.full(len(p), 9.0), np.zeros(len(p)), np.ones(len(p))
        for k in range(len(self.path) - 1):
            a, b = self.path[k, :3], self.path[k + 1, :3]
            t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
            thick = self.path[k, 3] + (self.path[k + 1, 3] - self.path[k, 3]) * t
            gap = np.linalg.norm(p - a - t[:, None] * (b - a), axis=1)
            near = gap - thick < best
            best = np.where(near, gap - thick, best)
            along = np.where(near, self.along[k] + t * (self.along[k + 1] - self.along[k]), along)
            across = np.where(near, thick, across)
        return best, along, across

    def __call__(self, p):
        return self.measure(p)[0]


def both(solid):
    """The same on the left and on the right."""
    return lambda p: solid(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1))


def bone_look(p, out, seed, hollow=0.0):
    """Bleached bone: fine long cracks, porous patches, dirt in its hollows and a little green."""
    worn, grain = fractal(p * 10, seed, 4), fractal(p * 100, seed + 1, 2)
    crack = smoothstep(0.86, 0.97, fractal(p * np.array([24, 9, 24]) + fractal(p * 9, seed + 2, 2)[:, None] * 0.4, seed + 3, 2, ridged=True))
    pores = smoothstep(0.25, 0.6, fractal(p * 72, seed + 4, 2)) * smoothstep(0.0, 0.4, fractal(p * 7, seed + 5, 3))
    colour = mix("#b5a78e", "#e6decb", 0.52 + worn * 0.65 + grain * 0.22)
    colour = mix(colour, "#a08a69", smoothstep(0.05, 0.5, fractal(p * 6, seed + 6, 3)) * 0.40)
    colour = mix(colour, "#6b5a45", np.clip(crack * 0.30 + pores * 0.24 + hollow, 0, 1))
    colour = mix(colour, "#8d9470", smoothstep(0.18, 0.5, fractal(p * 8, seed + 7, 4) + out[:, 2] * 0.06) * 0.30)
    return worn * 0.0018 + grain * 0.0004 - crack * 0.0016 - pores * 0.0009, colour


def soiled(colour, p, height=0.03, most=0.6):
    edge = smoothstep(height, height - 0.05, p[:, 2] + fractal(p * 22, SEED + 60, 3) * 0.03)
    return mix(colour, "#5a4635", edge * most)


def head(long, wide):
    """A grazing animal's skull. Gives the bone, and the hollows in it for their shade."""
    y = lambda v: v * long
    x = lambda v: v * wide
    case = ball((x(0.052), 0.062, 0.050), (0, 0.082, 0.108))
    brow = ball((x(0.056), 0.066, 0.040), (0, 0.022, 0.112))
    face = rod((0, 0.00, 0.098), (0, y(-0.165), 0.060), 0.041, 0.0195)
    pressed = lambda p: face(p * np.array([1.12 / wide, 1, 1])) * 0.88
    prong = both(rod((x(0.011), y(-0.150), 0.053), (x(0.0095), y(-0.205), 0.040), 0.0115, 0.0065))
    jaw = both(rod((x(0.029), 0.005, 0.063), (x(0.018), y(-0.125), 0.045), 0.0150, 0.0105))
    teeth = both(join(*[ball((0.0078, 0.0088, 0.0165), (x(0.0275 - 0.0014 * k), -0.002 - 0.0155 * k * long, 0.045 - 0.0017 * k)) for k in range(6)]))
    socket = both(ball((0.022, 0.031, 0.029), (x(0.047), 0.002, 0.107)))
    arch = both(Line(smooth([(x(0.046), -0.022, 0.082, 0.0085), (x(0.060), 0.020, 0.077, 0.0075), (x(0.058), 0.062, 0.083, 0.0070), (x(0.046), 0.088, 0.090, 0.0085)], 10)))
    back = join(ball((x(0.030), 0.020, 0.024), (0, 0.138, 0.085)), both(ball((0.012, 0.012, 0.020), (x(0.026), 0.128, 0.066))), soft=0.012)
    bone = join(case, brow, pressed, back, soft=0.030)
    bone = join(bone, socket, jaw, prong, soft=0.014)
    bone = join(bone, arch, soft=0.008)
    bone = join(bone, teeth, soft=0.003)
    eye = both(ball((0.024, 0.0205, 0.0195), (x(0.070), -0.001, 0.106)))
    temple = both(ball((0.020, 0.028, 0.022), (x(0.066), 0.058, 0.112)))
    nose = join(ball((x(0.0125), y(0.036), 0.017), (0, y(-0.160), 0.079)), ball((x(0.008), y(0.03), 0.020), (0, y(-0.185), 0.060)), soft=0.01)
    holes = join(eye, temple, nose)
    return common(bone, lambda p: -holes(p), soft=0.007), holes, eye


def skull(shape, draft):
    long, wide = (1.0, 1.05) if shape == "ram" else (1.12, 0.92)
    bone, holes, eye = head(long, wide)
    if shape == "ram":
        turns = np.radians(np.linspace(28, 28 + 445, 48))
        t = np.linspace(0, 1, 48)
        curl = 0.082 - 0.034 * t
        path = np.stack([0.037 + 0.108 * t**1.15, 0.080 - np.cos(turns) * curl, 0.095 + np.sin(turns) * curl, 0.0300 * np.minimum(1, 0.80 + t * 2.2) * (1 - t) ** 0.75 + 0.0045], -1)
        horns = [Line(path)]
        low, high = (-0.21, -0.225, 0.0), (0.21, 0.225, 0.225)
    else:
        beam = smooth([(0.026, 0.060, 0.140, 0.0130), (0.042, 0.088, 0.190, 0.0125), (0.098, 0.112, 0.262, 0.0115), (0.150, 0.085, 0.345, 0.0100), (0.160, 0.022, 0.415, 0.0085), (0.138, -0.040, 0.455, 0.0050)], 24)
        tines = [
            [(0.037, 0.076, 0.170, 0.0095), (0.050, 0.025, 0.196, 0.0080), (0.056, -0.012, 0.236, 0.0042)],
            [(0.108, 0.112, 0.275, 0.0090), (0.105, 0.055, 0.315, 0.0075), (0.092, 0.010, 0.368, 0.0042)],
            [(0.152, 0.075, 0.358, 0.0085), (0.180, 0.092, 0.408, 0.0072), (0.186, 0.082, 0.462, 0.0040)],
        ]
        horns = [Line(beam)] + [Line(smooth(t_, 9)) for t_ in tines]
        low, high = (-0.21, -0.25, 0.0), (0.21, 0.17, 0.48)
    burr = both(ball((0.021, 0.021, 0.010), (0.028, 0.062, 0.145))) if shape == "deer" else both(ball((0.026, 0.026, 0.014), (0.034, 0.030, 0.134)))
    apart = lambda p: p + np.stack([fractal(p * 5, SEED + 9, 2) * (0.030 if shape == "deer" else 0.012) * smoothstep(0.15, 0.30, p[:, 2]), p[:, 0] * 0, p[:, 0] * 0], -1)
    horn = lambda p: both(join(*horns, soft=0.008))(apart(p))
    core = join(bone, burr, soft=0.012)
    solid = join(core, horn, soft=0.005)
    obj, p, out = carve(solid, low, high, 0.0030, 1, draft)

    q = apart(p)
    q[:, 0] = np.abs(q[:, 0])
    measured = [line.measure(q) for line in horns]
    pick = np.argmin([m[0] for m in measured], 0)
    along = np.choose(pick, [m[1] for m in measured])
    thick = np.choose(pick, [m[2] for m in measured])
    on = smoothstep(0.002, -0.002, horn(p) - core(p))
    shade = smoothstep(0.010, -0.004, holes(p)) * 0.38 + smoothstep(0.008, -0.008, eye(p)) * 0.28
    relief, colour = bone_look(p, out, SEED + 1, shade)
    # The seams where the plates of the skull grew together.
    wander = fractal(p * 60, SEED + 11, 3) * 0.006
    seam = np.exp(-(((p[:, 0] + wander * 0.6) / 0.0011) ** 2)) * smoothstep(0.02, 0.09, p[:, 1] + 0.05) + np.exp(-(((p[:, 1] - 0.062 + wander) / 0.0012) ** 2))
    seam = np.clip(seam, 0, 1) * smoothstep(0.4, 0.8, out[:, 2]) * (1 - on)
    colour = mix(colour, "#6b5a45", seam * 0.55)
    relief = relief - seam * 0.0014
    worn, grain = fractal(p * 14, SEED + 12, 3), fractal(p * 90, SEED + 13, 3)
    if shape == "ram":
        # Rings of growth, each a little different from the last.
        phase = along * 2 * np.pi / 0.0145 + fractal(np.stack([along * 40, along * 0, along * 0], -1), SEED + 14, 2) * 2.4 + worn * 0.6
        rings = (np.sin(phase) * 0.5 + 0.5) ** 1.5
        fine = np.sin(along * 1900 + worn * 3)
        part = smoothstep(0.004, 0.012, thick)
        horn_relief = part * ((rings - 0.4) * 0.0046 + fine * 0.0005) + grain * 0.0012
        horn_colour = mix("#5a4a3b", "#a48f72", 0.28 + rings * 0.45 + worn * 0.40 + grain * 0.25)
        horn_colour = mix(horn_colour, "#c0b08f", smoothstep(0.2, 0.55, fractal(p * 9, SEED + 15, 3)) * 0.45)
    else:
        grooves = fractal(np.stack([q[:, 0] * 90, q[:, 1] * 90, q[:, 2] * 22], -1), SEED + 16, 3, ridged=True)
        horn_relief = smoothstep(0.004, 0.009, thick) * grooves * 0.0014 + grain * 0.0006
        horn_colour = mix("#6b573f", "#b9a37e", 0.42 + grooves * 0.42 + worn * 0.45)
        horn_colour = mix(horn_colour, "#e0d3b8", smoothstep(0.0085, 0.0045, thick) * 0.75)
    relief = relief * (1 - on) + horn_relief * on
    colour = colour + (horn_colour - colour) * on[:, None]
    tilt = turning((0, 0, 1), 24 if shape == "ram" else -24) @ turning((1, 0, 0), 4) @ turning((0, 1, 0), 5 if shape == "ram" else -4)
    p = (p + out * relief[:, None]) @ tilt.T
    size = min(1, 0.415 / max(np.ptp(p[:, 0]), np.ptp(p[:, 1])))
    p = grounded(p * size, 0.028)
    return finish(obj, p, soiled(colour, p, 0.022))


def knuckle(at, forward, size, spike, wing):
    """One bone of the back: a drum, a spike above and a wing to each side."""
    f = np.array(forward, float) / np.linalg.norm(forward)
    side = np.cross([0, 0, 1], f)
    side /= np.linalg.norm(side)
    up = np.cross(f, side)
    at = np.array(at, float)
    drum = join(rod(at - f * size * 0.50, at + f * size * 0.50, size * 0.62, size * 0.62), rod(at - f * size * 0.72, at - f * size * 0.66, size * 0.74), rod(at + f * size * 0.66, at + f * size * 0.72, size * 0.74), soft=size * 0.3)
    top = at + up * size * (0.7 + spike) - f * size * (0.35 + spike * 0.25)
    blade = join(rod(at + up * size * 0.4, top, size * 0.34, size * 0.24), rod(at + up * size * 0.4 + f * size * 0.5, top + f * size * 0.40, size * 0.30, size * 0.22), rod(at + up * size * 0.4, top + f * size * 0.2, size * 0.30, size * 0.22), soft=size * 0.35)
    wings = join(*[rod(at + up * size * 0.25, at + up * size * 0.32 + side * s * size * (0.8 + wing) - f * size * 0.25, size * 0.36, size * 0.24) for s in (-1, 1)])
    middle, reach = at, size * (2.2 + max(spike, wing))

    whole = join(drum, blade, wings, soft=size * 0.28)

    def field(p):
        d = np.linalg.norm(p - middle, axis=1) - reach
        near = d < 0.02
        d = np.maximum(d, 0.012)
        if near.any():
            d[near] = whole(p[near])
        return d

    return field


def nearby(p, at, reach, solid):
    """Measures a solid only where it is close, to save time."""
    d = np.maximum(np.linalg.norm(p - at, axis=1) - reach, 0.012)
    near = d < 0.013
    if near.any():
        d[near] = solid(p[near])
    return d


def bones(shape, draft):
    random = np.random.default_rng(SEED + 20)
    parts, joints = [], []
    if shape == "ribs":
        # What is left of a chest, lying on its side, with the ribs rising out of the ground.
        for k in range(6):
            x = -0.150 + 0.052 * k
            tall = (0.150, 0.198, 0.220, 0.212, 0.180, 0.128)[k] * random.uniform(0.96, 1.04)
            slant = 0.018 + 0.005 * k + random.uniform(-0.008, 0.008)
            deep = 0.6 + tall * 1.6
            line = [(x, 0.080, 0.018, 0.0120), (x + slant * 0.2, 0.126 * deep, 0.066, 0.0078), (x + slant * 0.6, 0.112 * deep, tall * 0.74, 0.0074), (x + slant, 0.034, tall, 0.0078), (x + slant * 1.4, -0.056 * deep, tall * 0.88, 0.0072)]
            if k != 4:
                line.append((x + slant * 1.7, -0.118 * deep, tall * 0.60, 0.0040))
            # Flat like a blade: wider along the back than it is thick.
            blade = np.array(smooth(line, 18)) * np.array([0.6, 1, 1, 1])
            parts.append(lambda p, blade=Line(blade): blade(p * np.array([0.6, 1, 1])) * 0.9)
            parts.append(knuckle((x - 0.002, 0.064 + 0.006 * np.sin(k * 0.9), 0.008 + 0.003 * (k % 2)), (1, 0.10 * np.cos(k * 0.9), 0.03), 0.0300, 0.55, 0.35))
        low, high = (-0.23, -0.19, -0.055), (0.24, 0.17, 0.26)
        joints = [np.array([-0.150 + 0.052 * k + 0.024, 0.066, 0.010]) for k in range(5)]
        turn, foot = turning((0, 0, 1), -16), 0.035
    else:
        # A few stout bones of a back that has come apart: three still in line, two rolled away, and a leg bone.
        backs = [
            ((-0.132, 0.070, 0.026), 0.0530, -16, -8, 4), ((-0.048, 0.054, 0.024), 0.0500, -4, 7, -3), ((0.030, 0.056, 0.016), 0.0465, 10, -6, 6),
            ((0.128, 0.098, 0.014), 0.0430, 52, 24, 12), ((0.150, -0.020, 0.020), 0.0400, -38, -66, 10),
        ]
        for at, size, a, b, c in backs:
            m = turning((0, 0, 1), a) @ turning((1, 0, 0), b) @ turning((0, 1, 0), c)
            parts.append(lambda p, at=np.array(at), size=size, m=m: nearby(p, at, size * 2.6, lambda q: drum_bone((q - at) @ m / size) * size * 0.8))
        a, b = np.array([-0.150, -0.072, 0.014]), np.array([0.066, -0.118, 0.022])
        side = np.array([0.21, 0.98, 0.0]) * 0.0165
        shaft = Line(smooth([(*a, 0.0170), (*(a * 0.7 + b * 0.3 + (0, 0, 0.005)), 0.0118), (*(a * 0.3 + b * 0.7 + (0, 0, 0.005)), 0.0118), (*b, 0.0165)], 14))
        parts.append(join(shaft, ball(0.0225, a + side), ball(0.0205, a - side), ball(0.0205, b + side * 0.9), ball(0.0190, b - side * 0.9), soft=0.014))
        low, high = (-0.22, -0.16, -0.05), (0.22, 0.19, 0.16)
        turn, foot = turning((0, 0, 1), 8), 0.034
    solid = join(*parts, soft=0.004)
    obj, p, out = carve(solid, low, high, 0.0028, 1, draft)
    relief, colour = bone_look(p, out, SEED + 30)
    crease = smoothstep(0.35, 0.75, fractal(p * 26, SEED + 31, 3, ridged=True)) * smoothstep(0.05, 0.0, p[:, 2])
    colour = mix(colour, "#7a6750", crease * 0.35)
    # Dark where one bone of the back meets the next.
    for joint in joints:
        near = np.linalg.norm(p - joint, axis=1) < 0.040
        gap = np.abs(p[:, 0] - joint[0] + fractal(p * 40, SEED + 32, 2) * 0.002) * near + 1 * ~near
        colour = mix(colour, "#54432f", np.exp(-((gap / 0.0032) ** 2)) * 0.75)
    p = (p + out * relief[:, None]) @ turn.T
    size = min(1, 0.415 / max(np.ptp(p[:, 0]), np.ptp(p[:, 1])))
    p = grounded(p * size, foot)
    return finish(obj, p, soiled(colour, p, 0.030, 0.65))


# The whale. Its bones are large, so they show more: pits, long cracks, algae and sand.


def old_bone(p, out, seed, along, hollow=0.0, damp=0.30):
    """
    Pale bone that has lain by the sea for a lifetime. `along` is a place on the
    bone, stretched in the direction of its grain.
    """
    broad, worn, grain = fractal(p * 4, seed, 3), fractal(p * 13, seed + 1, 4), fractal(p * 85, seed + 2, 2)
    fibre = fractal(along * 60, seed + 3, 3)
    crack = smoothstep(0.80, 0.95, fractal(along * 21 + fractal(p * 7, seed + 4, 2)[:, None] * 0.25, seed + 5, 2, ridged=True)) * smoothstep(-0.15, 0.25, fractal(p * 6, seed + 6, 2))
    # Pits gather in patches, where the hard skin of the bone has worn through.
    patch = smoothstep(-0.02, 0.38, fractal(p * 6.5, seed + 7, 3))
    pits = smoothstep(0.12, 0.42, fractal(p * 58, seed + 8, 2)) * patch
    colour = mix("#aea38f", "#e4ddcc", 0.62 + worn * 0.50 + broad * 0.25 + fibre * 0.28 + grain * 0.15)
    colour = mix(colour, "#b59f7c", smoothstep(0.0, 0.5, fractal(p * 5, seed + 9, 3)) * 0.38)
    colour = mix(colour, "#6e604c", np.clip(crack * 0.62 + pits * 0.50 + hollow, 0, 1))
    # Algae on what faces the sky and low down where it stays damp, sand below that.
    low = smoothstep(damp, 0.02, p[:, 2])
    green = smoothstep(0.30, 0.62, fractal(p * 8, seed + 10, 4) + 0.36 * low + 0.12 * out[:, 2])
    colour = mix(colour, mix("#5d6b45", "#93996c", 0.5 + grain * 0.7 + worn * 0.5), green * (0.28 + 0.36 * low))
    sand = smoothstep(0.085, -0.01, p[:, 2] + worn * 0.05 - 0.02 * out[:, 2])
    colour = mix(colour, mix("#8f7857", "#b89f78", 0.5 + grain * 0.8), sand * 0.72)
    return fibre * 0.0016 + worn * 0.0034 + broad * 0.004 - crack * 0.0042 - pits * 0.0032, colour


def great_ribs(draft):
    """Pairs of ribs that stand like the arches of a hall. The front is widest, so that each shows within the last."""
    random = np.random.default_rng(SEED + 40)
    pairs = 5
    squeeze = np.array([1, 0.60, 1])
    ribs, breaks = [], []
    for k in range(pairs):
        at = -0.300 + 0.142 * k
        grand = (0.965, 1.0, 0.94, 0.84, 0.71)[k]
        for side in (-1, 1):
            tall, wide = 0.865 * grand * random.uniform(0.97, 1.02), 0.372 * (0.45 + 0.55 * grand) * random.uniform(0.97, 1.03)
            rake, sway = random.uniform(-0.012, 0.020) + 0.030, random.uniform(-0.012, 0.012)
            line = np.array([
                (wide * 0.86, at, -0.085, 0.0270), (wide * 0.97, at + rake * 0.2, tall * 0.13, 0.0262), (wide * 1.02 + sway * 0.4, at + rake * 0.5, tall * 0.34, 0.0245), (wide * 0.95 + sway, at + rake * 0.9, tall * 0.57, 0.0230),
                (wide * 0.72 + sway, at + rake * 1.3, tall * 0.79, 0.0212), (wide * 0.42 + sway, at + rake * 1.6, tall * 0.93, 0.0185), (wide * 0.12 + sway, at + rake * 1.9, tall * 0.985, 0.0080),
            ])
            line[:, 0] *= side
            path = smooth(line, 30)
            # Two did not last: one broke off half way, another lost its tip.
            keep = {(1, 1): 25, (3, -1): 15}.get((k, side), 30)
            if keep < 30:
                breaks.append((path[keep - 1, :3], path[keep - 1, :3] - path[keep - 3, :3]))
            ribs.append(Line(path[:keep] * np.r_[squeeze, 1]))
    ends = [(at, way / np.linalg.norm(way)) for at, way in breaks]

    def solid(p):
        q = p * squeeze
        best = np.full(len(p), 9.0)
        for line in ribs:
            # Only the ribs near this slice, to save time.
            near = (np.abs(q[:, 1] - line.path[:, 1].mean()) < 0.085) & (q[:, 0] * np.sign(line.path[0, 0]) > -0.08)
            if near.any():
                best[near] = np.minimum(best[near], line(q[near]))
        for at, way in ends:
            # A ragged end instead of a round one.
            close = np.linalg.norm(p - at, axis=1) < 0.075
            if close.any():
                r = p[close]
                best[close] = np.maximum(best[close], ((r - at) @ way + fractal(r * 38, SEED + 41, 3) * 0.020 + 0.004) * 0.8)
        return best * 0.85

    obj, p, out = carve(solid, (-0.44, -0.42, -0.09), (0.44, 0.42, 0.92), 0.0056, 1, draft)
    q = p * squeeze
    measured = [line.measure(q) for line in ribs]
    pick = np.argmin([m[0] for m in measured], 0)
    down = np.choose(pick, [m[1] for m in measured])
    # Runs with the rib, so that its grain does.
    along = np.stack([np.hypot(p[:, 0], p[:, 2] * 0.6) + pick * 0.7, p[:, 1], down / 9], -1)
    inner = smoothstep(0.35, 0.85, -(out[:, 0] * np.sign(p[:, 0]) * 0.75 + out[:, 2] * 0.65))
    relief, colour = old_bone(p, out, SEED + 42, along)
    # A shallow groove runs down the hollow side of each rib.
    mean = np.array([line.path[:, 1].mean() for line in ribs])[pick] / squeeze[1]
    groove = inner * np.exp(-(((p[:, 1] - mean) / 0.010) ** 2)) * 0.6
    colour = mix(colour, "#8b7c64", groove * 0.45)
    raw = np.zeros(len(p))
    for at, way in ends:
        raw = np.maximum(raw, smoothstep(0.055, 0.035, np.linalg.norm(p - at, axis=1)) * smoothstep(0.35, 0.7, out @ way))
    spongy = smoothstep(0.0, 0.35, fractal(p * 75, SEED + 43, 2))
    colour = mix(colour, mix("#cbb794", "#6f5a41", spongy), raw * 0.85)
    relief = relief - groove * 0.004 - raw * spongy * 0.003
    p = p + out * relief[:, None]
    size = min(1, 0.84 / max(np.ptp(p[:, 0]), np.ptp(p[:, 1])))
    low = p[:, 2].min()
    p = (p - np.array([(p[:, 0].min() + p[:, 0].max()) / 2, (p[:, 1].min() + p[:, 1].max()) / 2, 0])) * size
    p[:, 2] = np.maximum(p[:, 2], low * size)
    return finish(obj, p, colour)


def drum_bone(p):
    """
    One bone of a whale's back, 1 in radius: a stout drum along x, a rounded
    spine that slants back, and a broad wing to each side that droops a little.
    """
    p = p + np.stack([fractal(p * 1.1 + 9 * k, SEED + 55 + k, 2) for k in range(3)], -1) * 0.13
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    r = np.hypot(y, z)
    ends = np.clip(np.abs(x) / 0.66, 0, 1.2)
    # The end plates flare out as rims.
    body = np.maximum(r - (0.80 + 0.20 * ends**4), np.abs(x) - 0.64 - 0.06 * np.clip(1 - r**2, 0, 1))
    body = body + 0.05 * smoothstep(0.90, 1.05, r) * smoothstep(0.55, 0.70, np.abs(x))
    side = np.abs(y)
    # Both taper, and are pressed flat: the spine from the sides, the wings from above.
    spine = rod((0.0, 0, 0.75), (0.72, 0, 1.80), 0.50, 0.29)(np.stack([x, y * 2.1, z], -1)) * 0.55
    wings = rod((0.0, 0.65, 0.20 * 2.6), (0.14, 1.66, -0.06 * 2.6), 0.40, 0.37)(np.stack([x, side, z * 2.6], -1)) * 0.50
    arch = np.maximum(np.hypot(y / 0.50, (z - 1.00) / 0.40) - 1, np.abs(x) - 0.42) * 0.42
    hole = np.hypot(y / 0.20, (z - 1.04) / 0.17) - 1

    def soft(a, b, s):
        h = np.maximum(s - np.abs(a - b), 0) / s
        return np.minimum(a, b) - h * h * s / 4

    d = soft(soft(soft(body, arch, 0.18), spine, 0.30), wings, 0.34)
    return np.maximum(d, -hole * 0.18)


def great_spine(draft):
    """Six great bones of the back, half buried, in a curve that gets smaller to one end."""
    sizes = (0.128, 0.119, 0.108, 0.096, 0.083, 0.069)
    turns = (-24, -13, -1, 12, 27, 44)
    # How far each has rolled to the side and tipped, and how high its middle lies.
    rolls, tips, heights = (-6, 5, -4, 9, -7, 12), (3, -2, 4, -3, 3, 6), (0.040, 0.036, 0.026, 0.020, 0.010, 0.000)
    frames, at = [], np.zeros(2)
    for k, size in enumerate(sizes):
        ahead = np.array([np.cos(np.radians(turns[k])), np.sin(np.radians(turns[k]))])
        if k:
            at = at + ahead * size * 0.70
        turn = turning((0, 0, 1), turns[k]) @ turning((1, 0, 0), rolls[k]) @ turning((0, 1, 0), tips[k])
        frames.append([np.array([*at, heights[k]]), size, turn])
        at = at + ahead * size * 0.70
    middle = (frames[0][0] + frames[-1][0]) / 2 * np.array([1, 1, 0])
    for frame in frames:
        frame[0] = frame[0] - middle

    def solid(p):
        best = np.full(len(p), 0.05)
        for at, size, turn in frames:
            near = np.linalg.norm(p - at, axis=1) < size * 2.7
            if near.any():
                best[near] = np.minimum(best[near], drum_bone((p[near] - at) @ turn / size) * size * 0.8)
        # Nothing is needed far below the ground.
        return np.maximum(best, -0.085 - p[:, 2])

    obj, p, out = carve(solid, (-0.52, -0.42, -0.09), (0.52, 0.42, 0.36), 0.0046, 1, draft)
    distance = []
    for at, size, turn in frames:
        distance.append(drum_bone((p - at) @ turn / size) * size)
    pick = np.argmin(distance, 0)
    local, facing = np.empty_like(p), np.empty_like(p)
    for k, (at, size, turn) in enumerate(frames):
        mine = pick == k
        local[mine], facing[mine] = (p[mine] - at) @ turn / size, out[mine] @ turn
    r = np.hypot(local[:, 1], local[:, 2])
    plate = smoothstep(0.7, 0.92, np.abs(facing[:, 0])) * smoothstep(1.02, 0.96, r) * (np.abs(local[:, 0]) > 0.55)
    seam = np.exp(-(((np.abs(local[:, 0]) - 0.50) / 0.022) ** 2)) * smoothstep(0.7, 0.8, r) * smoothstep(1.15, 1.02, r)
    canal = smoothstep(1.35, 0.95, np.hypot(local[:, 1] / 0.20, (local[:, 2] - 1.04) / 0.17)) * (np.abs(local[:, 0]) < 0.5)
    along = np.stack([p[:, 0] * 0.35, p[:, 1], p[:, 2] * 0.35], -1) + pick[:, None] * 0.31
    relief, colour = old_bone(p, out, SEED + 50, along, np.clip(seam * 0.40 + canal * 0.45, 0, 1), 0.10)
    # The end plates have rings, as wood has, and low bumps that once held the next bone.
    rings = np.sin(r * 34 + fractal(local * 2.2, SEED + 51, 3) * 3.0)
    colour = mix(colour, "#8a7a60", plate * (0.14 + 0.09 * np.clip(-rings, 0, 1) + 0.35 * np.exp(-((r / 0.12) ** 2))))
    relief = relief + plate * rings * 0.0007 - seam * 0.0050
    p = p + out * relief[:, None]
    size = min(1, 0.84 / max(np.ptp(p[:, 0]), np.ptp(p[:, 1])))
    middle = np.array([(p[:, 0].min() + p[:, 0].max()) / 2, (p[:, 1].min() + p[:, 1].max()) / 2, 0])
    return finish(obj, (p - middle) * size, colour)


def detailed(look, shape, draft):
    if look == "whale":
        return {"ribs": great_ribs, "spine": great_spine}[shape](draft)
    return (skull if look == "skull" else bones)(shape, draft)


run(FAMILIES, detailed, away=3.3 if "whale" in sys.argv else 1.9 if "deer" in sys.argv else 1.6)
