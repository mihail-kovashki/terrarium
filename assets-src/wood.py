"""
Makes a piece of wood and exports it as a GLB. This script is the source of truth.

  python3 assets-src/build.py wood-forest

Each piece is a few limbs, grown together into one surface. Bark, grain and moss
follow each limb, and are then baked as for the rocks. Wood lies along x, keeps
within about 1.1 by 0.3 on the ground, and its foot is a little below it.
"""
import os
import sys

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import coloured, fractal, hashed, linear, only, run, smoothstep  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "forest", "label": "Mossy log", "shapes": ["long", "short"], "triangles": 3000, "quality": 78},
    {"kind": "wood", "look": "driftwood", "label": "Driftwood", "shapes": ["long", "short"], "triangles": 3000, "quality": 78},
    {"kind": "wood", "look": "root", "label": "Weathered root", "shapes": ["long", "short"], "triangles": 3000, "quality": 78},
]
STEPS = 200

# Each limb is a list of points to pass through: x, depth, height and thickness.
LIMBS = {
    # A fallen log, dark and furrowed, with moss along its back.
    "forest": {
        "long": [
            [(-0.53, 0.025, 0.085, 0.110), (-0.3, -0.01, 0.085, 0.098), (-0.05, -0.025, 0.09, 0.104), (0.2, 0.0, 0.10, 0.088), (0.52, 0.035, 0.065, 0.072)],
            [(0.13, 0.0, 0.10, 0.058), (0.20, -0.03, 0.20, 0.044), (0.24, -0.05, 0.285, 0.036)],
            [(-0.24, 0.02, 0.12, 0.040), (-0.28, 0.07, 0.185, 0.030), (-0.29, 0.09, 0.215, 0.026)],
        ],
        "short": [
            [(-0.36, -0.01, 0.10, 0.122), (-0.1, 0.01, 0.10, 0.108), (0.12, 0.0, 0.11, 0.098), (0.32, -0.02, 0.15, 0.070), (0.44, -0.02, 0.215, 0.052)],
            [(0.08, 0.02, 0.10, 0.066), (0.26, 0.055, 0.075, 0.050), (0.42, 0.07, 0.05, 0.040)],
            [(-0.12, -0.02, 0.14, 0.042), (-0.16, -0.055, 0.215, 0.032), (-0.15, -0.065, 0.255, 0.027)],
        ],
    },
    # Worn smooth by water and bleached by the sun.
    "driftwood": {
        "long": [
            [(-0.55, 0.03, 0.05, 0.020), (-0.38, -0.03, 0.055, 0.052), (-0.1, 0.01, 0.075, 0.074), (0.2, 0.03, 0.085, 0.064), (0.4, -0.01, 0.13, 0.042), (0.55, -0.03, 0.225, 0.013)],
            [(0.08, 0.02, 0.085, 0.050), (0.26, -0.05, 0.075, 0.036), (0.42, -0.09, 0.045, 0.024), (0.54, -0.08, 0.03, 0.010)],
            [(-0.16, 0.01, 0.09, 0.040), (-0.24, 0.05, 0.17, 0.027), (-0.36, 0.05, 0.245, 0.010)],
        ],
        "short": [
            [(-0.42, -0.03, 0.03, 0.018), (-0.28, 0.0, 0.07, 0.048), (-0.05, 0.02, 0.15, 0.068), (0.18, 0.0, 0.12, 0.056), (0.34, -0.03, 0.05, 0.036), (0.45, -0.04, 0.02, 0.012)],
            [(-0.02, 0.02, 0.15, 0.048), (0.07, 0.04, 0.25, 0.034), (0.20, 0.03, 0.33, 0.022), (0.27, 0.0, 0.40, 0.009)],
            [(-0.16, 0.01, 0.12, 0.036), (-0.24, 0.07, 0.07, 0.024), (-0.33, 0.10, 0.02, 0.011)],
        ],
    },
    # The grey foot of an old shrub, all twist and fingers.
    "root": {
        "long": [
            [(-0.10, 0.0, 0.10, 0.088), (0.0, 0.0, 0.14, 0.096), (0.10, 0.01, 0.22, 0.074), (0.15, 0.0, 0.33, 0.056)],
            [(-0.02, 0.0, 0.12, 0.074), (-0.2, 0.05, 0.13, 0.052), (-0.38, 0.03, 0.06, 0.036), (-0.55, 0.06, 0.025, 0.013)],
            [(-0.03, -0.01, 0.13, 0.064), (-0.18, -0.07, 0.15, 0.042), (-0.32, -0.11, 0.05, 0.030), (-0.46, -0.10, 0.02, 0.012)],
            [(0.03, 0.0, 0.12, 0.070), (0.2, -0.05, 0.13, 0.050), (0.36, -0.03, 0.05, 0.036), (0.55, -0.06, 0.03, 0.012)],
            [(0.04, 0.02, 0.10, 0.060), (0.18, 0.09, 0.09, 0.038), (0.34, 0.11, 0.025, 0.022), (0.44, 0.09, 0.015, 0.010)],
            [(0.08, 0.0, 0.22, 0.044), (0.0, 0.03, 0.31, 0.030), (-0.08, 0.02, 0.36, 0.018)],
        ],
        "short": [
            [(-0.06, 0.0, 0.07, 0.080), (0.0, 0.0, 0.10, 0.092), (0.03, 0.0, 0.17, 0.078), (-0.02, 0.01, 0.255, 0.060)],
            [(0.02, 0.0, 0.10, 0.070), (0.18, 0.05, 0.10, 0.048), (0.31, 0.04, 0.045, 0.034), (0.44, 0.07, 0.02, 0.012)],
            [(-0.02, 0.0, 0.09, 0.066), (-0.17, -0.05, 0.11, 0.046), (-0.30, -0.04, 0.045, 0.032), (-0.42, -0.07, 0.02, 0.012)],
            [(0.03, -0.02, 0.09, 0.050), (0.14, -0.08, 0.07, 0.034), (0.27, -0.10, 0.02, 0.014)],
            [(-0.03, 0.02, 0.09, 0.050), (-0.14, 0.09, 0.07, 0.034), (-0.25, 0.11, 0.02, 0.014)],
        ],
    },
}
LOOKS = {
    "forest": dict(seed=31, dark="#2b211a", light="#6d5743", twist=0.4),
    "driftwood": dict(seed=47, dark="#857c70", light="#cfc7b8", twist=2.2),
    "root": dict(seed=59, dark="#444648", light="#9b9d9b", twist=4.0),
}


class Limb:
    """A smooth path with a thickness, and a way to measure along and around it."""

    def __init__(self, points):
        points = np.array(points, dtype=float)
        ends = np.vstack([2 * points[0] - points[1], points, 2 * points[-1] - points[-2]])
        at = np.linspace(0, len(points) - 1, STEPS)
        i = np.minimum(at.astype(int), len(points) - 2)
        t = (at - i)[:, None]
        a, b, c, d = (ends[i + k] for k in range(4))
        path = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
        self.centre, self.radius = path[:, :3], np.maximum(path[:, 3], 0.004)
        step = np.linalg.norm(np.diff(self.centre, axis=0), axis=1)
        self.along = np.r_[0, np.cumsum(step)]
        ahead = np.gradient(self.centre, axis=0)
        self.ahead = ahead / np.linalg.norm(ahead, axis=1, keepdims=True)
        # Carried along the path, so that bark never jumps around it.
        up = np.cross(self.ahead[0], [0.0, 1.0, 0.0])
        ups = []
        for forward in self.ahead:
            up = up - forward * (up @ forward)
            up /= np.linalg.norm(up)
            ups.append(up)
        self.up = np.array(ups)
        self.side = np.cross(self.ahead, self.up)

    def mesh(self, sides=40):
        angle = np.linspace(0, 2 * np.pi, sides, endpoint=False)
        ring = self.up[:, None] * np.cos(angle)[None, :, None] + self.side[:, None] * np.sin(angle)[None, :, None]
        points = (self.centre[:, None] + ring * self.radius[:, None, None]).reshape(-1, 3)
        faces = [
            (r * sides + k, r * sides + (k + 1) % sides, (r + 1) * sides + (k + 1) % sides, (r + 1) * sides + k)
            for r in range(STEPS - 1)
            for k in range(sides)
        ]
        faces += [tuple(range(sides))[::-1], tuple((STEPS - 1) * sides + k for k in range(sides))]
        return points, faces

    def measure(self, p):
        """How far each point is outside the limb, and where: along it, around it, and past which end."""
        nearest = np.empty(len(p), dtype=int)
        for start in range(0, len(p), 20000):
            part = p[start : start + 20000]
            gap = np.linalg.norm(part[:, None] - self.centre[None], axis=2)
            nearest[start : start + 20000] = np.argmin(gap - self.radius, axis=1)
        out = p - self.centre[nearest]
        forward = np.sum(out * self.ahead[nearest], 1)
        x, y = np.sum(out * self.up[nearest], 1), np.sum(out * self.side[nearest], 1)
        across = np.hypot(x, y)
        radius = self.radius[nearest]
        return dict(
            outside=np.hypot(across, forward) - radius,
            along=self.along[nearest] + forward,
            angle=np.arctan2(y, x),
            across=across / radius,
            radius=radius,
            length=self.along[-1],
        )


def around(m, twist, stretch):
    """A place for noise that follows the limb: round it, and stretched along it."""
    angle = m["angle"] + twist * m["along"]
    size = 0.35 * m["radius"] + 0.65 * 0.08
    return np.stack([np.cos(angle) * size, np.sin(angle) * size, m["along"] / stretch], -1)


def finish(name, look, p, normal, m, seed):
    """The relief and colour of one limb, everywhere on the surface."""
    dark, light = linear(look["dark"]), linear(look["light"])
    q = around(m, look["twist"], 1)
    cut = smoothstep(0.012, 0.002, np.minimum(m["along"], m["length"] - m["along"])) * smoothstep(1.05, 0.9, m["across"])
    rings = np.sin(m["across"] * m["radius"] * 620 + fractal(p * 14, seed + 30, 2) * 3)

    if name == "forest":
        long = around(m, look["twist"], 4.5)
        bent = long + np.stack([fractal(q * 16 + 7 * k, seed + k, 2) for k in range(3)], -1) * 0.012
        plates = fractal(bent * 34, seed + 3, 3, ridged=True)
        furrow = smoothstep(0.05, 0.55, plates)
        flake = fractal(around(m, look["twist"], 1.6) * 60, seed + 5, 3)
        relief = -furrow * 0.0125 + flake * 0.0028 + fractal(q * 8, seed + 6, 2) * 0.010
        tone = 0.62 - furrow * 0.62 + flake * 0.4 + fractal(q * 7, seed + 7, 2) * 0.2
        wood_dark, wood_light = linear("#6b4a30"), linear("#b08a5e")
        end = 0.5 + rings * 0.16 + fractal(p * 40, seed + 8, 3) * 0.5
        rough_end = fractal(p * 15, seed + 9, 4) * 0.026
    elif name == "driftwood":
        long = around(m, look["twist"], 9)
        grain = fractal(long * 62 + fractal(q * 9, seed + 1, 2)[:, None] * 0.35, seed + 2, 4)
        lines = fractal(around(m, look["twist"], 14) * 130, seed + 3, 2)
        check = smoothstep(0.80, 0.95, fractal(around(m, look["twist"], 7) * 24, seed + 4, 2, ridged=True))
        relief = grain * 0.0030 + lines * 0.0008 - check * 0.0075 + fractal(q * 9, seed + 5, 2) * 0.007
        tone = 0.68 + grain * 0.38 + lines * 0.22 - check * 0.85 + fractal(q * 6, seed + 6, 2) * 0.25
        wood_dark, wood_light = dark, light
        end, rough_end = tone, 0
    else:
        long = around(m, look["twist"], 6)
        cords = fractal(long * 27 + fractal(q * 8, seed + 1, 2)[:, None] * 0.3, seed + 2, 3, ridged=True)
        lines = fractal(around(m, look["twist"], 9) * 95, seed + 3, 3)
        check = smoothstep(0.62, 0.92, fractal(long * 40, seed + 4, 2, ridged=True))
        relief = cords * 0.0095 + lines * 0.0016 - check * 0.0065 + fractal(q * 9, seed + 5, 2) * 0.010
        tone = 0.45 + cords * 0.35 + lines * 0.42 - check * 0.55 + fractal(q * 6, seed + 6, 2) * 0.25
        wood_dark, wood_light = dark, light
        end, rough_end = tone, fractal(p * 26, seed + 9, 3) * 0.006

    colour = dark + (light - dark) * np.clip(tone, 0, 1)[:, None]
    inside = wood_dark + (wood_light - wood_dark) * np.clip(end, 0, 1)[:, None]
    colour += (inside - colour) * cut[:, None]
    return relief * (1 - cut) + rough_end * cut, colour


def grow(name, look, p, normal):
    """Moss, lichen and stains, which take no notice of where one limb ends."""
    seed = look["seed"]
    up = normal[:, 2]
    if name == "forest":
        patch = fractal(p * 5.5, seed + 50, 4) * 1.5 + up * 0.75
        moss = smoothstep(0.46, 0.66, patch)
        cushion = fractal(p * 22, seed + 51, 2) * 0.5 + 0.5
        # Small clumps with dark gaps, so that it reads as moss and not as paint.
        clumps = 1 - np.abs(fractal(p * 48 + fractal(p * 30, seed + 53, 2)[:, None] * 0.4, seed + 54, 2)) * 2.6
        tufts = fractal(p * 130, seed + 52, 2)
        clumps = np.clip(1 - clumps, 0, 1)
        relief = moss * (0.006 + cushion * 0.012 + clumps * 0.008 + tufts * 0.004)
        tone = np.clip(-0.05 + cushion * 0.35 + clumps * 0.55 + tufts * 0.55, 0, 1)[:, None]
        green = linear("#1c2a14") + (linear("#6b8443") - linear("#1c2a14")) * tone
        return relief, moss, green
    if name == "root":
        spots = fractal(p * 26, seed + 50, 3) * 0.6 + fractal(p * 6, seed + 51, 2) * 0.6 + up * 0.15
        lichen = smoothstep(0.36, 0.5, spots) * 0.7
        green = linear("#a3aa8a") + (fractal(p * 90, seed + 52, 2) * 0.1)[:, None]
        return lichen * 0.0015, lichen, np.clip(green, 0, 1)
    return np.zeros(len(p)), np.zeros(len(p)), np.zeros((len(p), 3))


def detailed(name, shape, draft):
    look = LOOKS[name]
    limbs = [Limb(points) for points in LIMBS[name][shape]]
    points, faces, start = [], [], 0
    for limb in limbs:
        p, f = limb.mesh()
        points.append(p)
        faces += [tuple(k + start for k in face) for face in f]
        start += len(p)
    mesh = bpy.data.meshes.new("detailed")
    mesh.from_pydata(np.vstack(points).tolist(), [], faces)
    obj = bpy.data.objects.new("detailed", mesh)
    bpy.context.collection.objects.link(obj)
    only(obj)
    # One skin over all the limbs, with the joints between them softened.
    joined = obj.modifiers.new("joined", "REMESH")
    joined.mode, joined.voxel_size = "VOXEL", 0.0055
    soft = obj.modifiers.new("soft", "SMOOTH")
    soft.factor, soft.iterations = 0.5, 5
    fine = obj.modifiers.new("fine", "SUBSURF")
    fine.levels = fine.render_levels = 1 if draft else 2
    for modifier in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=modifier.name)

    mesh = obj.data
    count = len(mesh.vertices)
    p, normal = np.empty(count * 3), np.empty(count * 3)
    mesh.vertices.foreach_get("co", p)
    mesh.vertices.foreach_get("normal", normal)
    p, normal = p.reshape(-1, 3), normal.reshape(-1, 3)

    measured = [limb.measure(p) for limb in limbs]
    # The bark of one limb runs into the next over a short distance.
    weight = np.exp(-np.array([m["outside"] for m in measured]) / 0.006)
    weight = np.maximum(weight, 1e-12)
    weight /= weight.sum(0)
    relief, colour = np.zeros(count), np.zeros((count, 3))
    for k, m in enumerate(measured):
        near = weight[k] > 0.002
        part = {key: value[near] if isinstance(value, np.ndarray) else value for key, value in m.items()}
        r, c = finish(name, look, p[near], normal[near], part, look["seed"] + 100 * k)
        relief[near] += r * weight[k][near]
        colour[near] += c * weight[k][near][:, None]

    raised, cover, over = grow(name, look, p, normal)
    colour += (over - colour) * cover[:, None]
    drift = fractal(p * 4, look["seed"] + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.10, 0.03, -0.07])
    stain = smoothstep(0.035, -0.02, p[:, 2] + drift[:, 0] * 0.02)[:, None] * (0.5 if name != "driftwood" else 0.25)
    colour += (linear("#3d2d22") - colour) * stain

    p = p + normal * (relief * (1 - cover * 0.6) + raised)[:, None]
    mesh.vertices.foreach_set("co", p.ravel())
    coloured(mesh, np.clip(colour, 0, 1))
    print("detailed", count)
    return obj


run(FAMILIES, detailed, away=2.3)
