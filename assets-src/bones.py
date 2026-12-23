"""
Old bones, bleached and cracked by the weather.

  python3 assets-src/build.py ornament-skull ornament-bones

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
        turn, foot = turning((0, 0, 1), -16), 0.035
    else:
        # A back, in a slow curve, going down into the ground at one end, with a leg bone beside it.
        count = 8
        t = np.linspace(0, 1, count)
        line = np.stack([-0.175 + 0.35 * t, 0.045 * np.sin(t * 4.4 + 0.3) + 0.03, 0.026 + 0.030 * np.sin(np.pi * np.clip(t * 1.12, 0, 1)) - 0.030 * t], -1)
        for k in range(count):
            forward = line[min(k + 1, count - 1)] - line[max(k - 1, 0)]
            parts.append(knuckle(line[k], forward, 0.0330 * (1 - 0.34 * t[k]), 1.25 - 0.5 * t[k], 0.42 - 0.2 * t[k]))
        a, b = np.array([-0.120, -0.100, 0.012]), np.array([0.085, -0.128, 0.018])
        side = np.array([0.13, 0.95, 0.0]) * 0.0125
        shaft = Line(smooth([(*a, 0.0125), (*(a * 0.7 + b * 0.3 + (0, 0, 0.004)), 0.0092), (*(a * 0.3 + b * 0.7 + (0, 0, 0.004)), 0.0092), (*b, 0.0120)], 14))
        parts.append(join(shaft, ball(0.0175, a + side), ball(0.0165, a - side), ball(0.0160, b + side * 0.9), ball(0.0150, b - side * 0.9), soft=0.012))
        low, high = (-0.225, -0.165, -0.05), (0.215, 0.145, 0.17)
        turn, foot = turning((0, 0, 1), 12), 0.030
    if shape == "spine":
        joints = [(line[k] + line[k + 1]) / 2 for k in range(count - 1)]
    else:
        joints = [np.array([-0.150 + 0.052 * k + 0.024, 0.066, 0.010]) for k in range(5)]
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


def detailed(look, shape, draft):
    return (skull if look == "skull" else bones)(shape, draft)


run(FAMILIES, detailed, away=1.9 if "deer" in sys.argv else 1.6)
