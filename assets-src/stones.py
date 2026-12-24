"""
Rocks with a shape of their own: basalt columns, desert sandstone and split slate.

  python3 assets-src/build.py rock-basalt

`rock.py` makes the plainer ones, which are rough balls. These are solids.
"""
import os
import sys

import bmesh
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, fractal, hashed, linear, noise, run, smoothstep  # noqa: E402
from solids import ball, below, bent, box, carve, common, cut, finish, join, moved, surface, tube, turning  # noqa: E402

FAMILIES = [
    {"kind": "rock", "look": "basalt", "label": "Basalt columns", "shapes": ["cluster", "low", "broken"], "triangles": 3300, "cage": 0.014, "quality": 70},
    {"kind": "rock", "look": "slate", "label": "Slate", "shapes": ["wide", "stack", "standing"], "triangles": 2800, "cage": 0.010},
    {"kind": "rock", "look": "limestone", "label": "Limestone", "shapes": ["round", "tall", "arch"], "triangles": 3300, "cage": 0.016},
    {"kind": "rock", "look": "pebbles", "label": "Pebbles", "shapes": ["a", "b", "c"], "triangles": 2400, "cage": 0.012},
    {"kind": "rock", "look": "sandstone", "label": "Carved sandstone", "shapes": ["arch", "hoodoo"], "triangles": 3000, "cage": 0.018},
    {"kind": "rock", "look": "granite", "label": "Granite", "shapes": ["boulder", "split", "tor"], "triangles": 2600, "cage": 0.018},
    {"kind": "rock", "look": "lava", "label": "Lava rock", "shapes": ["lump", "spire", "ropes"], "triangles": 3200, "cage": 0.018},
    {"kind": "rock", "look": "quartz", "label": "Milky quartz", "shapes": ["block", "spur", "pieces"], "triangles": 3000, "cage": 0.022, "roughness": 0.6},
]


# Shared by all of them.


def mix(colour, other, amount):
    other = linear(other) if isinstance(other, str) else other
    return colour + (other - colour) * np.clip(amount, 0, 1)[:, None]


def edges(solid, p, out, size):
    """How much each point is on an outer edge, and how much in a crease, from 0 to about 1."""
    return np.clip((solid(p - out * size) + size) / size, 0, 1), np.clip((size - solid(p + out * size)) / size, 0, 1)


def near(solid, detail, band=0.05):
    """Works out `detail(points, distance)` only close to the surface, because it is slow."""

    def field(p):
        d = solid(p)
        close = np.abs(d) < band
        if close.any():
            d[close] = detail(p[close], d[close])
        return d

    return field


def without_crumbs(obj, least=0.02):
    """Takes away loose bits that hang in the air, and gives the points and the way out again."""
    mesh = obj.data
    ends = np.empty(len(mesh.edges) * 2, np.int32)
    mesh.edges.foreach_get("vertices", ends)
    a, b = ends.reshape(-1, 2).T
    group = np.arange(len(mesh.vertices))
    while True:
        low = np.minimum(group[a], group[b])
        after = group.copy()
        np.minimum.at(after, group[a], low)
        np.minimum.at(after, group[b], low)
        after = after[after]
        if (after == group).all():
            break
        group = after
    small = np.bincount(group, minlength=len(group))[group] < least * len(group)
    if small.any():
        work = bmesh.new()
        work.from_mesh(mesh)
        work.verts.ensure_lookup_table()
        bmesh.ops.delete(work, geom=[work.verts[k] for k in np.flatnonzero(small)], context="VERTS")
        work.to_mesh(mesh)
        work.free()
    return surface(obj)


def warp(p, scale, seed, octaves=2):
    return np.stack([fractal(p * scale + 9.7 * k, seed + k, octaves) for k in range(3)], -1)


def soil(colour, p, worn, stain="#46352a", top=0.05, most=0.55):
    """The stain where a rock has lain in the ground."""
    return mix(colour, stain, smoothstep(top, -0.03, p[:, 2] + worn * 0.03) * most)


# Basalt: six-sided columns that cracked apart as the lava cooled.


class Column:
    def __init__(self, sides, depths, low, high, tilt, by, m=np.eye(3)):
        self.sides, self.depths, self.low, self.high, self.tilt, self.by, self.m = sides, depths, low, high, tilt, np.array(by, float), m
        self.core = None
        self.reach = 1.35 * np.sort(depths)[: 6].max()

    def local(self, p):
        return (p - self.by) @ self.m

    def __call__(self, p):
        q = self.local(p)
        d = np.hypot(q[:, 0], q[:, 1]) - self.reach
        close = d < 0.02
        d[close] = self.exact(q[close])
        return d

    def exact(self, q):
        flat = (q[:, :2] @ self.sides.T - self.depths).max(-1)
        top = (q[:, 2] - self.high - q[:, :2] @ self.tilt) * 0.95
        tall = np.maximum(top, self.low + q[:, :2] @ self.tilt[::-1] - q[:, 2])
        k = np.stack([flat, tall], -1) + 0.004
        return np.linalg.norm(np.maximum(k, 0), axis=-1) + np.minimum(k.max(-1), 0) - 0.004


def columns(random, size, wide, deep, height, fan, lean=(0, 0), gap=0.0018, slant=0.3):
    """Columns packed side by side, as tall as `height(x, y)` says, spreading a little toward the top."""
    seeds = []
    for i in range(-9, 10):
        for j in range(-9, 10):
            at = np.array([i + (j % 2) * 0.5, j * 0.866]) * size
            seeds.append(at + (random.random(2) - 0.5) * size * 0.42)
    seeds = np.array(seeds)
    made = []
    for at in seeds:
        if (at[0] / wide) ** 2 + (at[1] / deep) ** 2 > 1:
            continue
        toward = seeds - at
        far = np.linalg.norm(toward, axis=1)
        near = (far > 0) & (far < size * 1.9)
        high = height(*at)
        turn = turning((0, 1, 0), at[0] * fan + lean[0]) @ turning((1, 0, 0), -at[1] * fan + lean[1])
        tilt = (random.random(2) - 0.5) * slant
        made.append(Column(toward[near] / far[near][:, None], far[near] / 2 - gap, -0.09, high, tilt, (*at, 0), turn))
    # Close the gaps a little way down, because nobody can see into them and they cost triangles.
    for part in list(made):
        beside = [other.high for other in made if np.linalg.norm(other.by - part.by) < size * 1.5]
        part.core = Column(part.sides, part.depths + gap + 0.003, part.low, min(beside) - 0.022, part.tilt * 0, part.by, part.m)
    return made


def lying(random, radius, low, high, by, heading, slope, roll):
    angles = np.radians(np.arange(6) * 60 + random.random(6) * 26 - 13)
    depths = radius * 0.866 * (0.9 + random.random(6) * 0.2)
    m = turning((0, 0, 1), heading) @ turning((0, 1, 0), 90 - slope) @ turning((0, 0, 1), roll)
    return Column(np.stack([np.cos(angles), np.sin(angles)], -1), depths, low, high, (random.random(2) - 0.5) * 0.9, by, m)


def basalt(shape, draft):
    seed = {"cluster": 41, "low": 57, "broken": 63}[shape]
    random = np.random.default_rng(seed)
    if shape == "cluster":
        # The tallest stand behind, and they step down toward the front like organ pipes.
        height = lambda x, y: max(0.10, 0.80 + y * 1.15 - abs(x + 0.05) * 1.25 - max(-y - 0.02, 0) * 1.3 + (random.random() - 0.5) * 0.2)
        parts = columns(random, 0.104, 0.25, 0.20, height, 15, (-3, 0))
        for part in parts:
            part.high = min(part.high, 0.885)
        top = 0.93
    elif shape == "low":
        # A causeway: steps one can walk along.
        height = lambda x, y: np.clip(0.21 + x * 0.42 + y * 0.32 - (x * x + y * y) * 1.4 + (random.random() - 0.5) * 0.13, 0.03, 0.325)
        parts = columns(random, 0.102, 0.26, 0.215, height, 14, slant=0.16)
        top = 0.37
    else:
        height = lambda x, y: np.clip(0.10 + y * 0.35 - x * 0.2 + (random.random() - 0.5) * 0.12, 0.02, 0.17)
        parts = columns(random, 0.1, 0.20, 0.10, height, 20)
        for part in parts:
            part.by += (-0.07, 0.12, 0)
            part.core.by = part.by
        parts += [
            lying(random, 0.060, -0.17, 0.19, (0.08, -0.12, 0.034), 14, 2, 10),
            lying(random, 0.054, -0.10, 0.10, (-0.19, -0.10, 0.028), 112, -4, 25),
            lying(random, 0.056, -0.13, 0.13, (0.15, 0.05, 0.075), -38, -20, 0),
            lying(random, 0.055, -0.07, 0.08, (-0.03, -0.02, 0.022), 63, 5, 12),
            lying(random, 0.046, -0.05, 0.05, (0.24, -0.13, 0.012), 100, -8, 5),
            lying(random, 0.050, -0.05, 0.045, (-0.05, -0.215, 0.018), 40, 14, 0),
        ]
        top = 0.21
    solid = join(*parts, *[part.core for part in parts if part.core])
    obj, p, out = carve(solid, (-0.33, -0.29, -0.07), (0.33, 0.29, top), 0.0045 if top > 0.6 else 0.0036, 1, draft)
    worn_edge, crease = edges(solid, p, out, 0.012)
    owner = np.argmin(np.stack([part(p) for part in parts], -1), -1)
    along, joint, end = np.zeros(len(p)), np.zeros(len(p)), np.zeros(len(p))
    shade = random.random(len(parts))
    for k, part in enumerate(parts):
        mine = owner == k
        q = part.local(p[mine])
        along[mine] = q[:, 2]
        end[mine] = np.abs(out[mine] @ part.m[:, 2])
        step, start = 0.075 + random.random() * 0.06, random.random() * 0.1
        t = (q[:, 2] + start + noise(q * 9, seed + k) * 0.012) / step
        joint[mine] = np.exp(-(((t - np.round(t)) * step / 0.0032) ** 2)) * (hashed(np.stack([np.round(t), t * 0 + k, t * 0], -1), seed) > 0.3)
    end = smoothstep(0.6, 0.85, end)
    joint *= 1 - end

    grain = fractal(p * 75, seed + 1, 3)
    worn = fractal(p * 16, seed + 2, 4)
    broad = fractal(p * 5, seed + 3, 2)
    pits = smoothstep(0.35, 0.6, fractal(p * 48, seed + 4, 2))
    tone = 0.36 + (shade[owner] - 0.5) * 0.34 + worn * 0.36 + grain * 0.26 + broad * 0.15 + end * 0.2 + worn_edge * 0.42 - joint * 0.4 - crease * 0.3 - pits * 0.15
    colour = linear("#2d2f34") + (linear("#82868a") - linear("#2d2f34")) * np.clip(tone, 0, 1)[:, None]
    colour = mix(colour, "#6b5240", smoothstep(0.1, 0.5, fractal(p * 7, seed + 5, 3)) * 0.38 * (1 - end))
    # Pale lichen on the ends, which catch the rain, and moss in the gaps below.
    spots = smoothstep(0.24, 0.44, fractal(p * 42, seed + 6, 4) + fractal(p * 8, seed + 9, 2) * 0.3 + np.clip(out[:, 2], 0, 1) * 0.14 - 0.06)
    colour = mix(colour, "#a3a892", spots * np.clip(out[:, 2] * 0.7 + 0.12, 0, 0.62))
    colour = mix(colour, "#b08a45", smoothstep(0.45, 0.55, fractal(p * 28 + 7, seed + 7, 2)) * np.clip(out[:, 2], 0, 1) * 0.6)
    moss = smoothstep(0.25, 0.6, crease * 0.7 + fractal(p * 11, seed + 8, 3) * 0.7 + out[:, 2] * 0.15 - p[:, 2] * 0.9)
    colour = mix(colour, linear("#33421f") * (1 + grain[:, None] * 0.6), moss * 0.8)
    colour = soil(colour, p, worn)
    relief = worn * 0.0028 + grain * 0.0009 - joint * 0.0045 - pits * 0.0014 + moss * 0.002 - worn_edge * 0.0025
    return finish(obj, p + out * relief[:, None], colour)


# Sandstone: soft red desert rock in level beds, rounded by wind.


def beds(p, seed):
    """How hard the bed at each point is, from -1 to 1, and its height."""
    level = p[:, 2] + noise(p * np.array([2.5, 2.5, 1]), seed) * 0.018 + p[:, 0] * 0.05
    line = np.stack([level * 0, level * 0 + 0.37, level], -1)
    return noise(line * 26, seed + 1) * 0.65 + noise(line * 61, seed + 2) * 0.45, level


def sandstone(shape, draft):
    seed = {"arch": 71, "hoodoo": 88}[shape]
    lumps = lambda p: warp(p, 5, seed + 10) * 0.03 + warp(p, 11, seed + 16) * 0.011
    if shape == "arch":
        # One leg is a broad wall, the other nearly worn through.
        body = join(
            tube([(-0.20, 0.0, -0.08), (-0.20, 0.0, 0.14), (-0.17, 0.0, 0.34), (-0.05, 0.0, 0.50), (0.09, 0.0, 0.49), (0.185, 0.0, 0.36), (0.215, 0.0, 0.18), (0.22, 0.0, 0.05), (0.225, 0.0, -0.08)],
                 [0.12, 0.105, 0.10, 0.078, 0.066, 0.064, 0.056, 0.07, 0.105]),
            ball((0.10, 0.09, 0.06), (-0.13, 0.0, 0.50)),
            ball((0.09, 0.10, 0.06), (-0.10, -0.13, -0.005)),
            soft=0.06,
        )
        wear, top = 0.013, 0.64
    else:
        body = join(
            tube([(0.05, 0.03, -0.08), (0.05, 0.03, 0.12), (0.06, 0.02, 0.30), (0.045, 0.02, 0.46), (0.065, 0.02, 0.61), (0.055, 0.02, 0.72)], [0.19, 0.145, 0.11, 0.092, 0.075, 0.052]),
            tube([(-0.16, -0.02, -0.08), (-0.155, -0.02, 0.14), (-0.145, -0.02, 0.30), (-0.15, -0.02, 0.38)], [0.12, 0.085, 0.062, 0.042]),
            tube([(0.17, -0.13, -0.08), (0.175, -0.13, 0.08), (0.18, -0.125, 0.15)], [0.09, 0.062, 0.035]),
            soft=0.05,
        )
        # The caps are blocks of a harder bed that shelter what is under them.
        slab = lambda half, at, lean: moved(box(half, round=min(half) * 0.8), at, (0.3, 1, 0), lean)
        caps = join(slab((0.135, 0.115, 0.055), (0.065, 0.015, 0.785), 6), slab((0.095, 0.085, 0.035), (0.05, 0.02, 0.85), 3), slab((0.088, 0.075, 0.036), (-0.155, -0.02, 0.425), -9), slab((0.052, 0.05, 0.022), (0.182, -0.125, 0.172), 8), soft=0.012)
        body = join(body, caps, soft=0.012)
        wear, top = 0.013, 0.92

    warped = bent(body, lumps)

    def carved(p, d):
        # Some places weathered bed by bed, others broke off along upright cracks.
        much = 0.35 + 0.9 * smoothstep(-0.3, 0.35, noise(p * 6.5, seed + 17))
        upright = fractal(p * np.array([11, 11, 1.6]), seed + 18, 3, ridged=True)
        faces = chips(p * np.array([8, 8, 5]) + warp(p, 5, seed + 19) * 0.3, seed + 20)[0]
        return (d - beds(p, seed)[0] * wear * much + np.maximum(upright, 0) * 0.022 - faces * 0.020) * 0.85

    solid = near(warped, carved, 0.06)
    obj, _, _ = carve(solid, (-0.34, -0.29, -0.07), (0.34, 0.29, top), 0.0044, 1, draft)
    p, out = without_crumbs(obj)
    worn_edge, crease = edges(solid, p, out, 0.02)
    hard, level = beds(p, seed)
    line = np.stack([level * 0, level * 0 + 4.2, level], -1)
    fine = noise(line * 150, seed + 3)
    tint = noise(line * 17, seed + 4)
    grain = fractal(p * 90, seed + 11, 3)
    worn = fractal(p * 14, seed + 12, 4)
    broad = fractal(p * 5, seed + 13, 2)
    side = 1 - smoothstep(0.55, 0.9, np.abs(out[:, 2]))
    tone = 0.5 + hard * 0.28 + fine * 0.16 * side + worn * 0.3 + grain * 0.2 + worn_edge * 0.35 - crease * 0.45
    colour = linear("#6b3a2c") + (linear("#b98263") - linear("#6b3a2c")) * np.clip(tone, 0, 1)[:, None]
    colour = mix(colour, "#cdb293", smoothstep(0.34, 0.6, tint + worn * 0.3) * 0.6)
    colour = mix(colour, "#583641", smoothstep(0.12, 0.42, -tint + worn * 0.3) * 0.6)
    # Dark varnish that rain has drawn down the walls.
    streak = smoothstep(0.12, 0.5, fractal(p * np.array([26, 26, 2.2]), seed + 14, 3) + broad * 0.25) * side
    colour = mix(colour, "#43292a", streak * 0.42)
    dust = smoothstep(0.6, 0.95, out[:, 2] + worn * 0.2)
    colour = mix(colour, "#c69a7a", dust * 0.5)
    if shape == "hoodoo":
        capped = smoothstep(0.012, 0.002, caps(p + lumps(p)))
        colour = mix(colour, linear("#7d6257") * (1 + worn[:, None] * 0.6 + grain[:, None] * 0.4), np.clip(capped, 0, 1) * 0.7)
    colour = soil(colour, p, worn, "#7a4a34", 0.04, 0.5)
    relief = worn * 0.003 + grain * 0.0009 + fine * 0.0016 * side
    return finish(obj, p + out * relief[:, None], colour)


# Slate: thin sheets that split along one direction.


class Slab:
    """A sheet with a broken outline, split into leaves that end in different places. It is flat until turned."""

    def __init__(self, random, wide, long, thick, by, m, leaves=4, sides=7):
        self.by, self.m, self.thick = np.array(by, float), m, thick
        angles = np.radians((np.arange(sides) + random.random(sides) * 0.7) * 360 / sides)
        self.out = np.stack([np.cos(angles), np.sin(angles)], -1)
        reach = np.abs(self.out) @ np.array([wide, long]) * (0.74 + random.random(sides) * 0.2)
        self.leaves = []
        levels = np.sort(np.r_[-1, 1, (random.random(leaves - 1) * 2 - 1) * 0.8]) * thick / 2
        for low, high in zip(levels[:-1], levels[1:]):
            self.leaves.append((low, high, reach - random.random(sides) ** 2 * 0.05))
        self.key = random.random(3) * 50

    def local(self, p):
        return (p - self.by) @ self.m

    def __call__(self, p):
        q = self.local(p)
        edge = q[:, :2] @ self.out.T
        most = np.max([reach for _, _, reach in self.leaves], 0)
        d = np.maximum((edge - most).max(-1), np.abs(q[:, 2]) - self.thick / 2)
        close = d < 0.022
        if close.any():
            d[close] = self.exact(q[close], edge[close])
        return d

    def exact(self, q, edge):
        rough = noise(q * np.array([16, 16, 30]) + self.key, 5) * 0.007 + noise(q * np.array([45, 45, 60]) + self.key, 6) * 0.003
        thin = q[:, 2] + noise(q * np.array([5, 5, 0]) + self.key, 7) * 0.004
        d = np.full(len(q), 9.0)
        for low, high, reach in self.leaves:
            d = np.minimum(d, np.maximum((edge - reach).max(-1) + rough, np.maximum(low - thin, thin - high)))
        return d


def slate(shape, draft):
    seed = {"wide": 15, "stack": 39, "standing": 28}[shape]
    random = np.random.default_rng(seed)
    parts, z = [], -0.045
    if shape == "standing":
        # Sheets on edge with their tops broken off level, and one lying at their foot.
        for x, y, wide, long, thick, heading, lean in (
            (0.02, 0.09, 0.20, 0.40, 0.055, -8, 3), (-0.05, 0.02, 0.17, 0.31, 0.045, -14, 6), (0.10, -0.035, 0.15, 0.22, 0.05, -4, 5),
            (-0.13, -0.06, 0.12, 0.155, 0.04, -20, 9),
        ):
            m = turning((0, 0, 1), heading) @ turning((1, 0, 0), 90 - lean) @ turning((0, 0, 1), (random.random() - 0.5) * 9)
            slab = Slab(random, wide, long, thick, (x, y, long - 0.10), m, 4, 9)
            level = np.array([0, 0, 1.0]) @ m
            slab.out = np.vstack([slab.out, level[:2] / np.linalg.norm(level[:2])])
            slab.leaves = [(low, high, np.r_[reach, long * (0.80 - random.random() ** 2 * 0.12)]) for low, high, reach in slab.leaves]
            parts.append(slab)
        parts.append(Slab(random, 0.20, 0.12, 0.05, (0.06, -0.17, 0.0), turning((0, 0, 1), 12), 3, 8))
        top = 0.74
    else:
        # Every sheet lies level, so that other things can stand on it.
        count = 4 if shape == "wide" else 9
        for k in range(count):
            last = k == count - 1
            if shape == "wide":
                thick, size = (0.05, 0.042, 0.04, 0.036)[k], (1.0, 1.02, 0.93, 0.74)[k]
            else:
                thick, size = 0.03 + random.random() * 0.02, 1 - k * 0.042 - (0.13 if k in (3, 6) else 0)
            m = turning((0, 0, 1), random.random() * 50 - 25 + (k % 2) * 180) @ turning((1, random.random() - 0.5, 0), 0 if last else (random.random() - 0.5) * 4)
            loose = 0.10 if last and shape == "wide" else 0.055
            parts.append(Slab(random, 0.33 * size, 0.275 * size, thick, ((random.random() - 0.5) * loose, (random.random() - 0.5) * loose * 0.8, z + thick / 2), m, 3, 9))
            z += thick * 0.95
        top = z + 0.03
    solid = join(*parts)
    obj, p, out = carve(solid, (-0.33, -0.29, -0.07), (0.33, 0.29, top), 0.0036, 1, draft)
    worn_edge, crease = edges(solid, p, out, 0.009)
    owner = np.argmin(np.stack([part(p) for part in parts], -1), -1)
    q, face = np.zeros_like(p), np.zeros(len(p))
    for k, part in enumerate(parts):
        mine = owner == k
        q[mine], face[mine] = part.local(p[mine]) + part.key, np.abs(out[mine] @ part.m[:, 2])
    face = smoothstep(0.5, 0.85, face)
    shade = random.random(len(parts))[owner] - 0.5
    leaf = noise(q * np.array([5, 5, 230]), seed + 1) * (1 - face)
    fibre = fractal(q * np.array([60, 9, 60]), seed + 2, 3)
    worn = fractal(q * 11, seed + 3, 4)
    grain = fractal(p * 90, seed + 4, 2)
    # Shallow steps where a leaf has flaked off the face.
    flake = smoothstep(-0.02, 0.02, fractal(q * np.array([7, 7, 0.1]), seed + 5, 3)) * face
    tone = 0.45 + shade * 0.36 + leaf * 0.38 + fibre * 0.2 + worn * 0.3 + grain * 0.14 + (flake - 0.5) * 0.16 * face + worn_edge * 0.45 - crease * 0.35
    colour = linear("#20242c") + (linear("#737d8c") - linear("#20242c")) * np.clip(tone, 0, 1)[:, None]
    drift = fractal(p * 4.5, seed + 6, 2)[:, None]
    colour *= 1 + drift * np.array([0.06, -0.03, 0.12])
    colour = mix(colour, "#7a5a44", smoothstep(0.28, 0.6, fractal(q * 8, seed + 7, 4)) * 0.45)
    colour = mix(colour, "#5d6a68", smoothstep(0.2, 0.6, fractal(q * 6 + 30, seed + 8, 3)) * 0.35)
    spots = smoothstep(0.34, 0.5, fractal(p * 46, seed + 9, 3) + fractal(p * 9, seed + 10, 2) * 0.3 + np.clip(out[:, 2], 0, 1) * 0.06)
    colour = mix(colour, "#a4aa9c", spots * 0.42)
    colour = soil(colour, p, worn)
    relief = leaf * 0.0022 + fibre * 0.0006 + worn * 0.0012 + (flake - 0.5) * 0.0026 + grain * 0.0004
    return finish(obj, p + out * relief[:, None], colour)


# Limestone: a pale scholar's stone, worn into hollows by water until some went right through.


def hollows(p, seed):
    """Bowls of different depths side by side, with ridges between them. From 0 at the ridges to 1."""
    cell = np.floor(p)
    first, second = np.full(len(p), 9.0), np.full(len(p), 9.0)
    for offset in np.ndindex(3, 3, 3):
        at = cell + np.array(offset) - 1
        d = np.linalg.norm(at + np.stack([hashed(at, seed + k) for k in range(3)], -1) - p, axis=1)
        second = np.where(d < first, first, np.minimum(second, d))
        first = np.minimum(first, d)
    return smoothstep(0.0, 0.6, second - first)


def through(at, width, heading=0, slope=0, long=0.4, flare=1.5):
    """A hole worn from one side to the other, wider at its mouths."""
    a, e = np.radians(heading), np.radians(slope)
    way = np.array([np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)]) * long
    at = np.array(at, float)
    return tube([at - way, at, at + way], [width * flare * 1.4, width, width * flare * 1.4])


def limestone(shape, draft):
    seed = {"round": 111, "tall": 127, "arch": 139}[shape]
    if shape == "round":
        # Low and lopsided, with one great hole well off the middle.
        body = join(
            tube([(-0.22, 0, -0.03), (-0.20, 0, 0.10), (-0.12, 0.01, 0.23), (0.02, 0, 0.325), (0.15, 0, 0.27), (0.21, 0, 0.13), (0.20, 0, -0.03)], [0.09, 0.10, 0.115, 0.085, 0.07, 0.065, 0.10]),
            ball((0.24, 0.17, 0.09), (0.0, 0, 0.02)), ball((0.10, 0.10, 0.09), (-0.16, 0.04, 0.27)), ball((0.06, 0.07, 0.05), (0.24, 0, 0.25)), soft=0.05,
        )
        holes = [through((0.075, 0, 0.175), 0.060, -8, 4), through((-0.125, 0, 0.215), 0.030, 14, -6), through((-0.225, 0, 0.05), 0.020, -20, 0), through((0.12, 0, 0.02), 0.022, 24, 3)]
        top = 0.46
    elif shape == "tall":
        body = join(
            tube([(0.03, 0, -0.08), (0.02, 0, 0.08), (-0.05, 0.01, 0.23), (0.0, 0, 0.38), (0.06, 0, 0.52), (0.0, 0, 0.66), (-0.05, 0, 0.75)], [0.155, 0.125, 0.10, 0.115, 0.13, 0.115, 0.05]),
            ball((0.12, 0.09, 0.07), (0.14, 0, 0.60)), ball((0.10, 0.09, 0.06), (-0.14, 0.01, 0.42)), ball((0.13, 0.12, 0.07), (-0.10, 0, 0.0)), ball((0.07, 0.07, 0.05), (-0.13, 0, 0.66)), soft=0.06,
        )
        holes = [through((0.045, 0, 0.555), 0.055, 6, 5), through((-0.06, 0, 0.405), 0.036, -16, -4), through((0.03, 0, 0.30), 0.024, 12, 8), through((-0.005, 0, 0.115), 0.044, -8, -3), through((-0.045, 0, 0.675), 0.026, 14, 0), through((0.15, 0, 0.60), 0.022, -10, 0), through((0, 0, 0.45), 0.03, 82, 10)]
        top = 0.86
    else:
        body = join(
            tube([(-0.19, 0, -0.08), (-0.20, 0, 0.10), (-0.17, 0.01, 0.27), (-0.09, 0.01, 0.41), (0.04, 0, 0.47), (0.15, 0, 0.38), (0.19, -0.01, 0.23), (0.17, 0, 0.09), (0.20, 0, -0.08)], [0.12, 0.085, 0.09, 0.085, 0.07, 0.065, 0.055, 0.052, 0.09]),
            ball((0.09, 0.08, 0.09), (-0.12, 0, 0.50)), ball((0.06, 0.06, 0.05), (-0.25, 0, 0.30)), ball((0.07, 0.07, 0.05), (0.22, 0, 0.40)), ball((0.10, 0.11, 0.08), (0.20, -0.02, 0.0)), ball((0.13, 0.13, 0.07), (-0.17, -0.02, 0.0)), soft=0.06,
        )
        holes = [through((-0.12, 0, 0.45), 0.034, 10, 4), through((-0.185, 0, 0.245), 0.028, -12, 0), through((-0.195, 0, 0.06), 0.030, 8, 0), through((0.155, 0, 0.36), 0.020, 0, 6)]
        top = 0.64
    warped = bent(body, lambda p: warp(p, 5.5, seed + 1) * 0.035)
    worked = cut(warped, *[bent(hole, lambda p: warp(p, 9, seed + 2) * 0.012) for hole in holes], soft=0.045)
    bowls = lambda p, d: d + hollows(p * np.array([12, 12, 7.5]) + warp(p, 8, seed + 3) * 0.45, seed + 4) * 0.020 + fractal(p * np.array([24, 24, 10]), seed + 12, 3, ridged=True) * 0.006 - 0.010
    solid = near(worked, bowls)
    obj, p, out = carve(solid, (-0.33, -0.29, -0.07), (0.33, 0.29, top), 0.0044, 1, draft)
    worn_edge, crease = edges(solid, p, out, 0.02)
    deep = np.clip(worked(p) / -0.012 + 0.2, 0, 1)
    fine = hollows(p * 38, seed + 5)
    grain = fractal(p * 85, seed + 6, 3)
    worn = fractal(p * 14, seed + 7, 4)
    broad = fractal(p * 5, seed + 8, 2)
    tone = 0.60 + worn * 0.42 + grain * 0.28 + broad * 0.15 + worn_edge * 0.4 - crease * 0.75 - deep * 0.3
    colour = linear("#6f6a5e") + (linear("#d6cfbd") - linear("#6f6a5e")) * np.clip(tone, 0, 1)[:, None]
    colour = mix(colour, "#83867f", smoothstep(0.0, 0.4, fractal(p * np.array([13, 13, 4]), seed + 9, 4)) * 0.62)
    colour = mix(colour, "#b09468", smoothstep(0.2, 0.55, fractal(p * 8, seed + 10, 3)) * 0.3)
    moss = smoothstep(0.24, 0.5, fractal(p * 12, seed + 11, 4) * 0.8 + np.clip(out[:, 2], -0.3, 1) * 0.35 + crease * 0.3 - p[:, 2] * 0.45)
    colour = mix(colour, linear("#4a5a2e") * (1 + grain[:, None] * 0.7), moss * 0.75)
    colour = soil(colour, p, worn)
    relief = worn * 0.004 - fine * 0.0030 + grain * 0.0015 + moss * 0.002
    return finish(obj, p + out * relief[:, None], colour)


# Pebbles: a few smooth stones that lie together.

STONES = ("#77766f", "#8d8374", "#5f6263", "#a39b8b", "#7a6a5a", "#92897e", "#6b625a", "#aca596", "#7f736d")


def pebbles(shape, draft):
    seed = {"a": 151, "b": 163, "c": 179}[shape]
    # Where each lies, half its length, width and height, and which way it points.
    lies = {
        "a": [(-0.10, 0.03, 0.028, 0.135, 0.108, 0.075, 20), (0.105, 0.075, 0.022, 0.105, 0.078, 0.056, -35), (0.085, -0.085, 0.016, 0.088, 0.070, 0.046, 15), (-0.065, -0.135, 0.008, 0.062, 0.050, 0.034, 60), (0.195, -0.02, 0.004, 0.046, 0.038, 0.028, 0)],
        "b": [(-0.165, -0.03, 0.018, 0.085, 0.070, 0.050, 70), (-0.05, 0.065, 0.026, 0.092, 0.078, 0.066, 0), (-0.03, -0.085, 0.012, 0.075, 0.056, 0.038, 10), (0.085, -0.01, 0.020, 0.080, 0.064, 0.050, 50), (0.175, 0.075, 0.014, 0.070, 0.055, 0.042, -20), (0.17, -0.085, 0.008, 0.058, 0.046, 0.032, 30), (-0.155, 0.10, 0.004, 0.052, 0.040, 0.028, -30)],
        "c": [(-0.03, 0.01, 0.022, 0.082, 0.068, 0.054, 30), (0.095, 0.045, 0.014, 0.066, 0.054, 0.042, -20), (-0.135, 0.06, 0.012, 0.064, 0.050, 0.040, 60), (-0.145, -0.055, 0.010, 0.058, 0.048, 0.034, 10), (0.06, -0.085, 0.012, 0.066, 0.050, 0.038, -10), (-0.045, -0.125, 0.004, 0.050, 0.038, 0.028, 40), (0.175, -0.035, 0.006, 0.048, 0.040, 0.030, 80), (0.01, 0.115, 0.006, 0.054, 0.040, 0.030, 0), (0.035, -0.005, 0.082, 0.050, 0.040, 0.026, 15)],
    }[shape]
    size = {"a": 1.05, "b": 1.03, "c": 1.17}[shape]
    lies = [tuple(np.array(lie[:6]) * size) + lie[6:] for lie in lies]
    random = np.random.default_rng(seed)
    parts = []
    for k, (x, y, z, long, wide, tall, heading) in enumerate(lies):

        def stone(p, long=long, wide=wide, tall=tall, key=random.random(3) * 40, pinch=random.random() * 1.6 - 0.8):
            q = p / np.array([long, wide * (1 + pinch * 0.22), tall])
            r = (np.abs(q) ** 2.35).sum(-1) ** (1 / 2.35)
            return (r - 1 - noise(p * 9 + key, 3) * 0.13) * tall

        parts.append(moved(stone, (x, y, z), (random.random() - 0.5, random.random() - 0.5, 3), heading))
    solid = join(*parts)
    obj, p, out = carve(solid, (-0.29, -0.24, -0.05), (0.29, 0.24, 0.15), 0.0034, 1, draft)
    _, crease = edges(solid, p, out, 0.016)
    owner = np.argmin(np.stack([part(p) for part in parts], -1), -1)
    choice = random.permutation(len(STONES))[owner % len(STONES)]
    kind = random.permutation(len(parts))[owner] % 4
    grain = fractal(p * 95, seed + 1, 3)
    worn = fractal(p * 20 + owner[:, None] * 5.3, seed + 2, 4)
    speck = chips(p * 125, seed + 3)[1] - 0.5
    colour = np.array([linear(code) for code in STONES])[choice]
    strength = np.where(kind == 1, 0.75, 0.16)
    colour = colour * (0.95 + worn * 0.4 + grain * 0.28 + speck * strength)[:, None]
    way = random.normal(size=(len(parts), 3))
    across = np.sum(p * (way / np.linalg.norm(way, axis=1)[:, None])[owner], -1) + fractal(p * 9, seed + 4, 3) * 0.012
    bands = noise(np.c_[across * 85, across * 0 + 0.3, owner * 3.7], seed + 5)
    colour *= np.where(kind == 2, 1 + bands * 0.42, 1)[:, None]
    centre = np.array([lie[:3] for lie in lies])
    middle = np.sum(centre * (way / np.linalg.norm(way, axis=1)[:, None]), -1)[owner]
    vein = np.exp(-(((across - middle - 0.008) / 0.0030) ** 2)) * (kind == 3)
    colour = mix(colour, "#cfc8b8", vein * 0.8)
    colour = colour * (1 - crease * 0.35)[:, None]
    colour = soil(colour, p, worn, top=0.022, most=0.6)
    relief = worn * 0.0012 + grain * 0.0004
    return finish(obj, p + out * relief[:, None], colour)


# Granite: big boulders that weathered round, made of crystals one can tell apart.


def boulder(random, half, at, degrees=(0, 0), square=2.6, whole=0.0):
    half, key, planes = np.array(half, float), random.random(3) * 40, random.normal(size=(6, 3))
    planes /= np.linalg.norm(planes, axis=1, keepdims=True)
    depths = 0.90 + random.random(6) * 0.2 + whole

    def field(p):
        q = p / half
        r = (np.abs(q) ** square).sum(-1) ** (1 / square)
        r = np.maximum(r, 0.9 * r + 0.1 * (q @ planes.T / depths).max(-1))
        flat = (q @ planes.T - depths).max(-1)
        return -_soft(-(r - 1 - noise(q * 1.3 + key, 3) * 0.12), -flat * 0.9, 0.22) * half.min()

    return moved(moved(field, (0, 0, 0), (0, 1, 0), degrees[1]), at, (0, 0, 1), degrees[0])


def _soft(a, b, soft):
    h = np.maximum(soft - np.abs(a - b), 0) / soft
    return np.minimum(a, b) - h * h * soft / 4


def granite(shape, draft):
    seed = {"boulder": 201, "split": 214, "tor": 227}[shape]
    random = np.random.default_rng(seed)
    fresh = lambda p: np.full(len(p), 9.0)
    if shape == "boulder":
        solid = join(boulder(random, (0.29, 0.235, 0.245), (0.0, 0.015, 0.16), (14, 8)), boulder(random, (0.10, 0.085, 0.07), (0.215, -0.17, 0.015), (40, 0)))
        top = 0.44
    elif shape == "split":
        # It cracked from top to bottom, and one half has leaned away.
        whole = boulder(random, (0.30, 0.235, 0.30), (0, 0, 0), (0, 0), 2.8)
        break_ = lambda p: p[:, 0] + p[:, 2] * 0.12 - 0.015 + fractal(p * 5, seed + 1, 3) * 0.030 + fractal(p * 17, seed + 2, 3) * 0.006
        left = common(whole, break_, soft=0.02)
        right = common(whole, lambda p: -break_(p), soft=0.02)
        put_left, put_right = ((-0.022, 0, 0.17), (0, 1, 0), -3), ((0.045, -0.012, 0.15), (0.12, 1, 0.3), 11)
        solid = join(moved(left, *put_left), moved(right, *put_right))
        fresh = lambda p: np.minimum(np.abs(moved(break_, *put_left)(p)), np.abs(moved(break_, *put_right)(p)))
        top = 0.52
    else:
        # A tor: what is left standing after the softer rock around it has gone.
        solid = join(
            boulder(random, (0.29, 0.225, 0.13), (0.0, 0.01, 0.055), (4, -1), 6, 0.3),
            boulder(random, (0.172, 0.195, 0.115), (-0.105, 0.015, 0.282), (-5, 2), 6, 0.3),
            boulder(random, (0.100, 0.165, 0.10), (0.176, 0.0, 0.272), (7, 3), 5, 0.3),
            boulder(random, (0.225, 0.18, 0.078), (-0.035, 0.01, 0.458), (9, -3), 6, 0.3),
            boulder(random, (0.150, 0.145, 0.085), (-0.075, 0.01, 0.610), (-8, 3), 5, 0.25),
            boulder(random, (0.075, 0.09, 0.055), (0.125, -0.02, 0.578), (30, -5), 4, 0.2),
        )
        top = 0.78
    obj, p, out = carve(solid, (-0.34, -0.29, -0.07), (0.34, 0.29, top), 0.0044, 1, draft)
    worn_edge, crease = edges(solid, p, out, 0.03)
    split = smoothstep(0.014, 0.004, fresh(p)) if shape == "split" else np.zeros(len(p))
    bent_ = p + warp(p, 60, seed + 3, 1) * 0.004
    _, large, _ = chips(bent_ * 88, seed + 4)
    _, small, _ = chips(bent_ * 140, seed + 5)
    grain = fractal(p * 90, seed + 6, 2)
    worn = fractal(p * 13, seed + 7, 4)
    broad = fractal(p * 4.5, seed + 8, 2)
    colour = linear("#7d7b78") + (linear("#a8a49d") - linear("#7d7b78")) * small[:, None]
    colour = mix(colour, "#b39385", (large > 0.62) * (0.45 + small * 0.4))
    colour = mix(colour, "#c4beb3", (large < 0.16) * 0.6)
    colour = mix(colour, "#2e2e31", (small < 0.17 + broad * 0.05) * 0.78)
    colour *= (0.86 + worn * 0.3 + grain * 0.12 + broad * 0.12 + worn_edge * 0.2 - crease * 0.45)[:, None]
    # The outside has greyed with age. The break has not.
    age = (1 - split) * (0.32 + 0.35 * smoothstep(-0.2, 0.4, worn))
    colour = mix(colour, "#6c6961", age * 0.75)
    colour = mix(colour, "#8b6a50", split * smoothstep(0.0, 0.5, worn) * 0.35)
    lichen = smoothstep(0.26, 0.42, fractal(p * 30, seed + 9, 4) + fractal(p * 7, seed + 10, 2) * 0.35 + out[:, 2] * 0.1) * (1 - split)
    colour = mix(colour, "#aeb29b", lichen * 0.55)
    moss = smoothstep(0.45, 0.75, fractal(p * 10, seed + 11, 4) * 0.8 + out[:, 2] * 0.35 + crease * 0.5) * (1 - split)
    colour = mix(colour, linear("#435428") * (1 + grain[:, None] * 0.7), moss * 0.8)
    colour = soil(colour, p, worn)
    relief = worn * 0.004 + grain * 0.0012 + (small - 0.5) * 0.0014 + moss * 0.003 + split * fractal(p * 34, seed + 12, 3) * 0.004
    return finish(obj, p + out * relief[:, None], colour)


# Lava: it froze while it was still full of gas.


def bubbles(p, scale, seed, most=0.62, share=0.8):
    """How far outside the nearest bubble each point is. Bubbles differ in size, and some places have none."""
    q = p * scale
    cell, d = np.floor(q), np.full(len(p), 9.0)
    for offset in np.ndindex(3, 3, 3):
        at = cell + np.array(offset) - 1
        size = hashed(at, seed + 4)
        r = np.where(size < share, most * (0.35 + 0.65 * (size / share) ** 1.5), -9)
        d = np.minimum(d, np.linalg.norm(at + np.stack([hashed(at, seed + k) for k in range(3)], -1) - q, axis=1) - r)
    return d / scale


def lava(shape, draft):
    seed = {"lump": 241, "spire": 256, "ropes": 263}[shape]
    ropes = lambda p: np.zeros(len(p))
    if shape == "lump":
        body = join(ball((0.24, 0.19, 0.16), (-0.02, 0, 0.11)), ball((0.14, 0.13, 0.13), (-0.09, 0.02, 0.25)), ball((0.13, 0.14, 0.10), (0.15, -0.03, 0.12)), soft=0.05)
        rough, top = 0.055, 0.45
    elif shape == "spire":
        body = join(
            tube([(0, 0, -0.08), (0.01, 0, 0.12), (-0.02, 0, 0.32), (0.03, 0, 0.52), (0.04, 0, 0.68), (0.085, 0, 0.78)], [0.20, 0.165, 0.125, 0.115, 0.085, 0.045]),
            tube([(-0.15, 0.02, -0.05), (-0.15, 0.02, 0.18), (-0.19, 0.02, 0.36)], [0.10, 0.065, 0.024]),
            tube([(0.13, -0.05, -0.05), (0.15, -0.06, 0.12), (0.18, -0.06, 0.22)], [0.09, 0.06, 0.028]), soft=0.05,
        )
        rough, top = 0.05, 0.90
    else:
        # Runny lava that wrinkled into ropes as its skin cooled.
        def ropes(p):
            r = np.hypot(p[:, 0] * 1.1 + 0.04, p[:, 1] - 0.20) + fractal(p * np.array([5, 5, 0.5]), seed + 1, 2) * 0.075
            wave = np.abs(np.sin(r * np.pi / 0.052))
            return wave ** 0.8 * smoothstep(-0.25, 0.1, p[:, 2] - 0.02)

        lobes = join(ball((0.27, 0.22, 0.125), (-0.03, 0.03, 0.01)), ball((0.15, 0.13, 0.10), (0.16, -0.10, 0.0)), ball((0.15, 0.11, 0.085), (-0.14, -0.14, -0.005)), soft=0.025)
        body = lambda p: (lobes(p) - ropes(p) * 0.015) * 0.8
        rough, top = 0.012, 0.22
    lumpy = lambda p: (body(p + warp(p, 5, seed + 2) * rough * 0.6) + fractal(p * 11, seed + 3, 3, ridged=True) * rough * 0.2) * 0.85
    few = 0.45 if shape == "ropes" else 0.8

    def holed(p, d):
        # Only the largest are cut out. The rest are dents, because few triangles are left to show them.
        return -_soft(-d, bubbles(p, 9, seed + 10, 0.40, few * 0.7), 0.012)

    solid = near(lumpy, holed)
    obj, _, _ = carve(solid, (-0.33, -0.29, -0.07), (0.33, 0.29, top), 0.0046 if top > 0.6 else 0.0038, 1, draft)
    p, out = without_crumbs(obj)
    worn_edge, crease = edges(solid, p, out, 0.012)
    inside = smoothstep(-0.004, -0.022, lumpy(p))
    middle = bubbles(p, 25, seed + 20, 0.52, few)
    dent, rim = smoothstep(0.0008, -0.0045, middle), np.exp(-(((middle - 0.0015) / 0.0022) ** 2))
    tiny = smoothstep(0.0025, -0.004, bubbles(p, 62, seed + 30, 0.6, few))
    grain = fractal(p * 80, seed + 4, 3)
    worn = fractal(p * 15, seed + 5, 4)
    broad = fractal(p * 4.2, seed + 6, 3)
    tone = 0.34 + worn * 0.35 + grain * 0.3 + worn_edge * 0.45 - crease * 0.25 - inside * 0.2 - tiny * 0.32 - dent * 0.35 + rim * 0.16
    colour = linear("#1f1c1d") + (linear("#655c5a") - linear("#1f1c1d")) * np.clip(tone, 0, 1)[:, None]
    red = linear("#432420") + (linear("#8f5743") - linear("#432420")) * np.clip(tone + 0.12, 0, 1)[:, None]
    warm = smoothstep(-0.12, 0.4, broad + worn * 0.35 + inside * 0.3 + dent * 0.10 - (0.42 if shape == "ropes" else 0.0))
    colour = mix(colour, red, warm * 0.88)
    colour = mix(colour, "#a9763f", smoothstep(0.35, 0.65, fractal(p * 9, seed + 7, 3) + warm * 0.12) * 0.25)
    if shape == "ropes":
        colour *= (0.55 + ropes(p) * 0.65)[:, None]
    lichen = smoothstep(0.34, 0.5, fractal(p * 34, seed + 8, 3) + fractal(p * 7, seed + 9, 2) * 0.4 + out[:, 2] * 0.06) * (1 - inside)
    colour = mix(colour, "#97938a", lichen * 0.25)
    colour *= (1 - dent * 0.5 - tiny * 0.25 - inside * 0.2)[:, None]
    colour = soil(colour, p, worn)
    relief = worn * 0.002 + grain * 0.0016 - tiny * 0.0045 - dent * 0.008
    return finish(obj, p + out * relief[:, None], colour)


# Quartz from a vein: milky, broken sharp, and stained by iron.


def shard(random, half, at, m=np.eye(3), faces=11, near_=0.58, also=()):
    n = random.normal(size=(faces, 3))
    n /= np.linalg.norm(n, axis=1, keepdims=True)
    depths = near_ + random.random(faces) * 0.34
    for normal, depth in also:
        n, depths = np.vstack([n, np.array(normal) / np.linalg.norm(normal)]), np.r_[depths, depth]
    half = np.array(half, float)

    def field(p):
        q = p / half
        q = q + warp(q, 1.6, 3) * 0.035
        d = np.c_[q @ n.T - depths, np.linalg.norm(q, axis=-1) - 1.22]
        most = d.max(-1)
        # Edges a little rounded, because a knife edge tears when it is simplified.
        return (most + np.log(np.exp((d - most[:, None]) * 32).sum(-1)) / 32) * half.min()

    placed = lambda p: field((p - np.array(at, float)) @ m)
    return placed


def quartz(shape, draft):
    seed = {"block": 281, "spur": 292, "pieces": 307}[shape]
    random = np.random.default_rng(seed)
    lean = lambda x, y, z=0: turning((0, 1, 0), x) @ turning((1, 0, 0), y) @ turning((0, 0, 1), z)
    if shape == "block":
        parts = [shard(random, (0.29, 0.22, 0.25), (-0.02, 0.02, 0.13), lean(12, 5)), shard(random, (0.15, 0.14, 0.13), (0.17, -0.11, 0.04), lean(-20, 10)), shard(random, (0.12, 0.11, 0.09), (-0.19, -0.14, 0.02), lean(8, 18))]
        top = 0.42
    elif shape == "spur":
        parts = [
            shard(random, (0.155, 0.13, 0.44), (0.0, 0.03, 0.27), lean(9, 3), 13, also=(((-0.75, -0.70, 0.10), 0.50), ((0.55, -0.85, 0.16), 0.46), ((0.2, -0.75, 0.60), 0.66), ((-0.35, -0.1, 1.0), 0.70))), shard(random, (0.12, 0.11, 0.29), (-0.125, -0.01, 0.13), lean(-14, 2), 12),
            shard(random, (0.11, 0.10, 0.20), (0.135, -0.05, 0.08), lean(24, -5), 11), shard(random, (0.13, 0.10, 0.10), (-0.02, -0.15, 0.02), lean(5, 14)),
        ]
        top = 0.76
    else:
        parts = [
            shard(random, (0.17, 0.13, 0.12), (-0.12, 0.04, 0.05), lean(14, -8, 20)), shard(random, (0.12, 0.11, 0.11), (0.12, 0.08, 0.04), lean(-12, 6)),
            shard(random, (0.11, 0.085, 0.07), (0.08, -0.12, 0.022), lean(6, 18, 40)), shard(random, (0.07, 0.06, 0.05), (-0.10, -0.15, 0.012), lean(-20, 0, 70)),
            shard(random, (0.055, 0.045, 0.04), (0.235, -0.04, 0.01), lean(9, 4)),
        ]
        top = 0.20
    solid = join(*parts)
    obj, p, out = carve(solid, (-0.33, -0.29, -0.07), (0.33, 0.29, top), 0.0042 if top > 0.6 else 0.0036, 1, draft)
    worn_edge, crease = edges(solid, p, out, 0.012)
    bent_ = p + warp(p, 8, seed + 1) * 0.02
    flat, tint, _ = chips(bent_ * np.array([6, 6, 5]), seed + 2)
    flat2, tint2, _ = chips(bent_ * 27, seed + 3)
    grain = fractal(p * 80, seed + 4, 3)
    worn = fractal(p * 13, seed + 5, 4)
    broad = fractal(p * 5, seed + 6, 3)
    crack = np.zeros(len(p))
    for k in range(3):
        way = random.normal(size=3)
        sheet = p @ (way / np.linalg.norm(way)) * 7 + fractal(p * 6, seed + 20 + k, 4) * 0.55 + k * 0.37
        gone = smoothstep(-0.05, 0.3, fractal(p * 6, seed + 30 + k, 2))
        crack = np.maximum(crack, np.exp(-(((sheet - np.round(sheet)) / 0.022) ** 2)) * gone)
    tone = 0.62 + (tint - 0.5) * 0.36 + (tint2 - 0.5) * 0.10 + worn * 0.22 + grain * 0.14 + worn_edge * 0.35 - crease * 0.35 - crack * 0.25
    colour = linear("#85878a") + (linear("#d9d7d2") - linear("#85878a")) * np.clip(tone, 0, 1)[:, None]
    # Iron seeps along the cracks and out over some of the faces.
    rust = np.clip(crack * 0.7 + crease * 0.5 + smoothstep(-0.08, 0.55, broad + worn * 0.75 + grain * 0.35 + (tint2 - 0.5) * 0.35 - p[:, 2] * 0.3) * 0.85 + smoothstep(0.12, 0.0, p[:, 2] + worn * 0.06) * 0.35, 0, 1)
    colour = mix(colour, linear("#74442c") + (linear("#b98a55") - linear("#74442c")) * np.clip(0.5 + worn * 0.6 + grain * 0.5, 0, 1)[:, None], rust * 0.8)
    colour = soil(colour, p, worn)
    relief = flat * 0.022 + flat2 * 0.0010 + fractal(bent_ * np.array([16, 16, 11]), seed + 8, 3) * 0.0035 + worn * 0.0016 + grain * 0.0007 - crack * 0.003
    return finish(obj, p + out * relief[:, None], colour)


def detailed(look, shape, draft):
    make = {
        "basalt": basalt, "sandstone": sandstone, "slate": slate, "limestone": limestone, "pebbles": pebbles,
        "granite": granite, "lava": lava, "quartz": quartz,
    }
    return make[look](shape, draft)


run(FAMILIES, detailed, away=2.3)
