"""
Cut, dry bamboo: canes that stand together, a bundle, and a low fence.

  python3 assets-src/build.py wood-bamboo
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, face, grown, mix, ramp, reach, soiled, wrapped  # noqa: E402
from solids import ball, carve, finish, join, tube  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "bamboo", "label": "Dry bamboo", "shapes": ["standing", "bundle", "fence"], "triangles": 3400, "cage": 0.006, "roughness": 0.72, "quality": 80},
]


class Cane(Limb):
    """A hollow cane with a ridge at each joint."""

    def __init__(self, a, b, thick, random, bow=0.012, thin=0.86, **more):
        a, b = np.array(a, float), np.array(b, float)
        middle = (a + b) / 2 + random.normal(size=3) * bow
        long = np.linalg.norm(b - a)
        self.joints, at = [], random.uniform(0.045, 0.09)
        while at < long - 0.03:
            self.joints.append(at)
            at += random.uniform(0.105, 0.150) * (0.7 + thick * 10)
        self.joints = np.array(self.joints)
        self.tint, self.green = random.uniform(-0.16, 0.16), random.uniform(0, 1) ** 2

        def form(angle, along):
            gap = along[:, None] - self.joints[None]
            ridge = 0.10 * np.exp(-((gap / 0.0045) ** 2)) + 0.055 * np.exp(-(((gap - 0.009) / 0.004) ** 2)) - 0.03 * np.exp(-(((gap - 0.0045) / 0.002) ** 2))
            return 1 + ridge.sum(1)

        super().__init__([(*a, thick), (*middle, thick * (1 + thin) / 2), (*b, thick * thin)], 90, form=form, **more)

    def measure(self, p, keep=None):
        m = super().measure(p, keep)
        plain = np.interp(m["along"], self.along, self.radius)
        inner = np.hypot(m["x"], m["y"]) - plain * 0.64
        # Hollow as far as the wall that every joint has inside.
        m["hole"] = np.maximum(inner, -(m["past"] + 0.030))
        m["outside"] = np.maximum(m["outside"], -m["hole"])
        return m


def outline(circles, more):
    """The line a cord takes round some circles."""
    turn = np.linspace(0, 2 * np.pi, 28, endpoint=False)
    points = np.vstack([np.array([y, z]) + (r + more) * np.c_[np.cos(turn), np.sin(turn)] for y, z, r in circles])
    points = points[np.lexsort((points[:, 1], points[:, 0]))]

    def half(rows):
        line = []
        for q in rows:
            while len(line) > 1 and (line[-1][0] - line[-2][0]) * (q[1] - line[-2][1]) <= (line[-1][1] - line[-2][1]) * (q[0] - line[-2][0]):
                line.pop()
            line.append(q)
        return line[:-1]

    line = np.array(half(points) + half(points[::-1]))
    return line[:: max(len(line) // 26, 1)]


def bound(canes, x, more=0.003, thick=0.0048, wraps=3):
    """A cord round everything that crosses a place along x."""
    circles = []
    for cane in canes:
        i = int(np.argmin(np.abs(cane.centre[:, 0] - x)))
        circles.append((*cane.centre[i][1:], cane.radius[i]))
    line = outline(circles, more)
    cords = []
    for k in range(wraps):
        at = x + (k - (wraps - 1) / 2) * thick * 1.75
        loop = [(at + thick * 0.8 * np.sin(n * 0.6 + k), *q) for n, q in enumerate(line)]
        cords.append(tube([*loop, loop[0]], [thick] * (len(loop) + 1)))
    high = line[np.argmax(line[:, 1] - line[:, 0] * 0.7)]
    knot = np.array([x, *high])
    cords += [ball((0.012, 0.010, 0.009), knot), tube([knot, knot + [0.022, -0.012, 0.007], knot + [0.040, -0.026, -0.008]], [0.0046, 0.0044, 0.004])]
    cords += [tube([knot, knot + [-0.018, -0.014, 0.006], knot + [-0.026, -0.030, -0.010]], [0.0046, 0.0044, 0.004])]
    return cords


def lashed(at, across, deep, thick=0.0046):
    """A cord tied crosswise where an upright cane meets a rail."""
    cords = []
    for lean in (1, -1):
        turn = np.linspace(0, 2 * np.pi, 15)
        round_ = np.c_[np.cos(turn) * across * lean, np.sign(np.sin(turn)) * np.abs(np.sin(turn)) ** 0.7 * deep, np.cos(turn) * across]
        cords.append(tube(at + round_, [thick] * 15))
    front = np.array(at) + [0, -deep, 0]
    cords += [ball(0.0085, front), tube([front, front + [0.010, -0.005, -0.016], front + [0.013, -0.003, -0.034]], [0.0042, 0.004, 0.0036])]
    return cords


def build(shape):
    random = np.random.default_rng({"standing": 503, "bundle": 512, "fence": 527}[shape])
    if shape == "standing":
        canes = [
            Cane((-0.055, 0.02, -0.06), (-0.115, 0.05, 0.93), 0.040, random, slant=(0, -1.3)),
            Cane((0.055, 0.045, -0.06), (0.075, 0.075, 0.76), 0.044, random, slant=(0, 1.2)),
            Cane((-0.015, -0.055, -0.06), (0.010, -0.075, 0.59), 0.041, random, slant=(0, 1.4)),
            Cane((-0.135, -0.03, -0.06), (-0.205, -0.055, 0.44), 0.034, random, slant=(0, -1.2)),
            Cane((0.125, -0.035, -0.06), (0.185, -0.060, 0.37), 0.037, random, slant=(0, 1.3)),
            Cane((-0.10, 0.10, -0.06), (-0.20, 0.17, 0.64), 0.027, random, slant=(0, -1.0)),
            Cane((0.14, 0.07, -0.06), (0.245, 0.135, 0.56), 0.026, random, slant=(0, 1.0)),
            Cane((0.055, -0.115, -0.06), (0.080, -0.160, 0.20), 0.030, random, slant=(0, 1.0)),
        ]
        return canes, []
    if shape == "bundle":
        r = 0.037
        rows = [(-0.078, 0.022), (-0.002, 0.018), (0.076, 0.024), (-0.040, 0.087), (0.037, 0.085), (0.0, 0.150)]
        canes = []
        for n, (y, z) in enumerate(rows):
            shift, thick = random.uniform(-0.05, 0.05), r * random.uniform(0.88, 1.06)
            side = random.normal(size=4) * 0.006
            canes.append(Cane((-0.48 + shift, y + side[0], z + side[1]), (0.47 + shift, y + side[2], z + side[3]), thick, random, 0.005, 0.92))
        # One has slipped out and leans on the rest.
        loose = Cane((-0.44, -0.20, 0.022), (0.46, -0.085, 0.150), 0.027, random, 0.004, 0.9, slant=(0.5, 0.8))
        return [*canes, loose], [*bound(canes, -0.27), *bound(canes, 0.25)]
    canes, cords = [], []
    tall = [0.50, 0.57, 0.46, 0.54, 0.60, 0.49, 0.55]
    places = np.linspace(-0.46, 0.46, 7) + random.normal(size=7) * 0.008
    for x, high in zip(places, tall):
        lean = random.normal(size=2) * 0.010
        canes.append(Cane((x, 0, -0.06), (x + lean[0], lean[1], high), random.uniform(0.024, 0.029), random, 0.003, 0.94, slant=(0, random.uniform(-0.6, 0.6))))
    rails = [Cane((-0.545, -0.043, 0.135), (0.54, -0.045, 0.150), 0.021, random, 0.003, 0.92), Cane((0.54, -0.043, 0.365), (-0.54, -0.044, 0.350), 0.022, random, 0.003, 0.92)]
    for rail in rails:
        for n, x in enumerate(places):
            i = int(np.argmin(np.abs(rail.centre[:, 0] - x)))
            cords += lashed(np.array([x, -0.021, rail.centre[i][2]]), 0.024, 0.050)
    return canes + rails, cords


def detailed(look, shape, draft):
    seed = {"standing": 503, "bundle": 512, "fence": 527}[shape]
    canes, cords = build(shape)
    cord = join(*cords) if cords else (lambda p: np.full(len(p), 0.05))

    def near_cord(p):
        # The cords are many, so they are only measured close to the canes.
        found = np.full(len(p), 0.05)
        near = grown(canes, 0)(p) < 0.045
        if near.any():
            found[near] = cord(p[near])
        return found

    low, high = reach(canes, 0.015)
    low[2] = -0.045
    obj, p, out = carve(join(grown(canes, 0.002), near_cord, soft=0.002) if cords else grown(canes, 0.002), low, high, 0.0032, 1, draft)

    def finish_(k, m, p, out):
        cane, here = canes[k], seed + k * 17
        q = wrapped(m)
        gap = m["along"][:, None] - cane.joints[None]
        nearest = gap[np.arange(len(p)), np.argmin(np.abs(gap), 1)] if len(cane.joints) else np.full(len(p), 1.0)
        streak = fractal(np.c_[q[:, :2] * 110, q[:, 2] * 5], here + 1, 2)
        broad = fractal(np.c_[q[:, :2] * 22, q[:, 2] * 7], here + 2, 3)
        blot = smoothstep(0.20, 0.42, fractal(np.c_[q[:, :2] * 34, q[:, 2] * 24], here + 3, 3))
        tone = 0.56 + cane.tint + streak * 0.22 + broad * 0.38
        colour = ramp(tone, "#7f6236", "#b39453", "#cfb679", "#e0cf9f")
        colour = mix(colour, ramp(tone, "#5f6a37", "#929a58", "#b9ba80"), np.clip(cane.green * 0.75 + broad * 0.5, 0, 0.8) * smoothstep(-0.4, 0.4, fractal(q * 5, here + 4, 2)))
        colour = mix(colour, linear("#6f4d2a"), blot * 0.5)
        # Pale bloom under each joint, and a dark line in it.
        colour = mix(colour, linear("#dfd6b8"), np.exp(-(((nearest + 0.014) / 0.008) ** 2)) * 0.5)
        colour = mix(colour, linear("#4d351d"), np.exp(-(((nearest - 0.0045) / 0.0022) ** 2)) * 0.8)
        colour = mix(colour, linear("#8d6b3d"), np.exp(-(((nearest - 0.010) / 0.006) ** 2)) * 0.45)
        crack = smoothstep(0.90, 0.985, fractal(np.c_[q[:, :2] * 26, q[:, 2] * 1.6], here + 5, 1, ridged=True)) * smoothstep(0.0, 0.3, fractal(q * 8, here + 6, 2))
        colour = mix(colour, linear("#3b2917"), crack * 0.8)
        hole = smoothstep(0.0035, 0.001, m["hole"]) * smoothstep(0.80, 0.70, m["across"])
        rim = face(m, out, 0.012)
        fibre = fractal(p * 170, here + 7, 1)
        colour = mix(colour, ramp(0.6 + fibre * 0.5 - smoothstep(0.86, 1.0, m["across"]) * 0.3, "#8f7143", "#d3bd8a", "#eadcb4"), rim)
        colour = mix(colour, ramp(0.8 + m["past"] / 0.03 * 0.8, "#231609", "#6b5030", "#a98a56"), hole * (1 - rim))
        return streak * 0.0005 - crack * 0.0022, colour

    relief, colour, _ = dressed(canes, p, out, finish_, 0.0015)
    if cords:
        tied = smoothstep(0.0020, 0.0004, near_cord(p)) * smoothstep(-0.003, 0.0006, np.min([c.solid(p) for c in canes], 0))
        twist = np.sin((p @ np.array([1.0, 0.75, 0.9])) * 800)
        colour = mix(colour, ramp(0.45 + twist * 0.32 + fractal(p * 70, seed + 60, 2) * 0.5, "#21170f", "#4d3825", "#7b6044"), tied)
        relief = relief * (1 - tied) + twist * 0.0008 * tied
    drift = fractal(p * 5, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.07, 0.02, -0.08])
    # Grey where the weather got to it.
    colour = mix(colour, linear("#8d8573"), smoothstep(0.1, 0.5, fractal(p * 7, seed + 61, 3) + out[:, 2] * 0.12) * 0.30)
    colour = soiled(colour, p, seed + 90, 0.035, 0.65)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.5)
