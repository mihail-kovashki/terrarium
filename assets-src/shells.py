"""
Sea shells, and ammonites, their old cousins in stone.

  python3 assets-src/build.py ornament-shell ornament-ammonite

Coiled shells are one tube that grows as it turns about an axis. Each is made
large and upright in its own space, and sized and laid on the ground at the end.
"""
import os
import sys

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, fractal, linear, only, run, smoothstep  # noqa: E402
from solids import ball, below, carve, common, finish, join, turning  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "shell", "label": "Sea shell", "shapes": ["a", "b", "c"], "triangles": 1800, "cage": 0.004, "roughness": 0.6, "texture": 512},
    {"kind": "ornament", "look": "ammonite", "label": "Ammonite", "shapes": ["whole", "half"], "triangles": 2800, "cage": 0.014, "roughness": 0.72},
]
SEED = 131
MIRROR = np.array([-1, 1, 1])


def mix(a, b, t):
    a = linear(a) if isinstance(a, str) else a
    b = linear(b) if isinstance(b, str) else b
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


class Coil:
    """
    A tube about the upright axis, whose size grows by `grow` each turn and is
    `size` at its mouth. `out` and `down` say where its middle is, `wide` and
    `tall` how thick it is, all in parts of its size there. `canal` draws the
    tube out below, as whelks do. The mouth lies at angle 0 and looks along y.
    """

    def __init__(self, size, grow, turns, out, down, wide, tall, canal=0.0, deep=2.6, wall=0.1, lean=0.0):
        self.size, self.turns, self.out, self.down, self.wide, self.tall = size, turns, out, down, wide, tall
        self.canal, self.deep, self.wall, self.lean = canal, deep, wall, lean
        self.rate = np.log(grow) / (2 * np.pi)

    def profile(self, u, v, slim=0.0):
        """How far a point is outside the tube, across it."""
        c, s = np.cos(self.lean), np.sin(self.lean)
        x, y = (u - self.out), (v + self.down)
        x, y = x * c - y * s, x * s + y * c
        a, b = self.wide - slim, self.tall - slim
        d = (np.hypot(x / a, y / b) - 1) * min(a, b)
        if self.canal:
            # Tapers towards the axis, below the mouth.
            start, end = np.array([self.out * 0.9, -self.down - self.tall * 0.35]), np.array([self.out * 0.28, -self.down - self.tall - self.canal])
            q, along = np.stack([u, v], -1) - start, end - start
            t = np.clip(q @ along / (along @ along), 0, 1)
            rod = np.linalg.norm(q - t[..., None] * along, axis=-1) - (self.wide * (0.62 - 0.44 * t) - slim * 0.8)
            h = np.maximum(0.5 - np.abs(d - rod), 0) / 0.5
            d = np.minimum(d, rod) - h * h * 0.5 / 4
        return d

    def measure(self, p):
        """The distance, and where on the shell the nearest point is: how far along, how big, and round the tube."""
        r, angle = np.hypot(p[:, 0], p[:, 1]), np.arctan2(p[:, 1], p[:, 0])
        best = np.full(len(p), 9.0)
        found = {key: np.zeros(len(p)) for key in ("turn", "scale", "round", "inside")}
        for k in range(int(np.ceil(self.turns)) + 1):
            turn = angle - 2 * np.pi * k
            scale = self.size * np.exp(self.rate * turn)
            u, v = r / scale, p[:, 2] / scale
            d = self.profile(u, v) * scale
            inside = np.zeros(len(p))
            if k == 0:
                d = np.maximum(d, r * np.sin(np.minimum(turn, np.pi / 2)))
                hole = self.profile(u, v, self.wall) * scale
                hole = np.maximum(hole, -(turn + self.deep) * np.maximum(r, 0.01))
                inside = (-hole > d - 0.0005) * 1.0
                d = np.maximum(d, -hole)
            d = np.where(turn < -2 * np.pi * self.turns, 9.0, d)
            near = d < best
            best = np.where(near, d, best)
            for key, value in (("turn", turn), ("scale", scale), ("round", np.arctan2(v + self.down, u - self.out)), ("inside", inside)):
                found[key] = np.where(near, value, found[key])
        return best, found

    def __call__(self, p):
        return self.measure(p)[0]


def frame(up, face):
    """Turns a shell so that its axis points along `up` and its mouth looks along `face`."""
    z = np.array(up, float) / np.linalg.norm(up)
    y = np.array(face, float) - z * (np.array(face, float) @ z)
    y /= np.linalg.norm(y)
    return np.stack([np.cross(y, z), y, z])


def laid(p, turn, foot=0.03, size=1.0, at=(0, 0)):
    """On the ground: sized, turned, with its middle at `at`, and a little sunk."""
    p = p @ turn * size
    low, high = p.min(0), p.max(0)
    return p - np.array([(low[0] + high[0]) / 2 - at[0], (low[1] + high[1]) / 2 - at[1], low[2] + foot])


def soiled(colour, p, soil="#6a5644", height=0.03, most=0.5):
    edge = smoothstep(height, height - 0.05, p[:, 2] + fractal(p * 22, SEED + 60, 3) * 0.03)
    return mix(colour, soil, edge * most)


# The shells. Each gives its mesh, its points and its colours, about 0.35 long.


def whelk(draft):
    coil = Coil(0.0655, 1.72, 5.5, 0.72, 3.1, 1.0, 1.12, canal=1.15, wall=0.17, lean=-0.25)
    obj, p, out = carve(lambda q: coil(q * MIRROR), (-0.13, -0.13, -0.36), (0.13, 0.13, 0.0), 0.0026, 1, draft)
    _, m = coil.measure(p * MIRROR)
    s, turn, outside = m["scale"] / coil.size, m["turn"], 1 - m["inside"]
    wave = fractal(p * 14, SEED, 3)
    cords = np.sin(m["round"] * 22 + wave * 0.6)
    ribs = np.sin(turn * 11 + np.sin(m["round"]) * 0.6) * 0.5 + 0.5
    shoulder = np.exp(-(((m["round"] - 0.75) / 0.55) ** 2))
    lines = fractal(np.stack([turn * 9, m["round"] * 0.8, s * 0], -1), SEED + 1, 3)
    grain = fractal(p * 90, SEED + 2, 2)
    relief = outside * s * (cords * 0.0015 + ribs**2 * shoulder * 0.0105 + lines * 0.0015)
    bands = smoothstep(0.1, 0.75, np.sin(m["round"] * 3.2 + 0.4 + wave * 0.5)) * (0.55 + lines * 0.8)
    colour = mix("#c9b496", "#ece2cd", 0.55 + cords * 0.25 + lines * 0.55 + grain * 0.2)
    colour = mix(colour, "#8a5a3e", np.clip(bands, 0, 1) * 0.85)
    colour = mix(colour, "#f1e8d8", ribs**2 * shoulder * 0.5)
    colour = mix(colour, "#8f6e55", smoothstep(0.5, 0.05, s) * 0.35)
    colour = mix(colour, mix("#c98d72", "#efd3bd", smoothstep(-1.6, 0.0, turn)), m["inside"])
    return obj, p + out * relief[:, None], colour


def turret(draft):
    coil = Coil(0.0400, 1.215, 11, 0.50, 9.6, 0.92, 1.12, wall=0.13, deep=1.6)
    obj, p, out = carve(lambda q: coil(q * MIRROR), (-0.08, -0.08, -0.46), (0.08, 0.08, 0.0), 0.0026, 1, draft)
    _, m = coil.measure(p * MIRROR)
    s, turn, outside = m["scale"] / coil.size, m["turn"], 1 - m["inside"]
    wave = fractal(p * 16, SEED + 10, 3)
    cords = np.sin(m["round"] * 13)
    lines = fractal(np.stack([turn * 10, m["round"] * 0.8, s * 0], -1), SEED + 11, 3)
    beads = np.sin(turn * 13) * np.exp(-(((m["round"] - 0.6) / 0.35) ** 2))
    relief = outside * s * (cords * 0.0012 + beads * 0.0024 + lines * 0.0009)
    flames = smoothstep(-0.05, 0.4, np.sin(turn * 4.5 + m["round"] * 1.2 + wave * 1.5) * 0.5 + wave * 0.6)
    colour = mix("#b99a78", "#e6d6ba", 0.55 + cords * 0.25 + lines * 0.5)
    colour = mix(colour, "#8a5638", flames * 0.62)
    colour = mix(colour, "#f0e6d2", np.clip(beads, 0, 1) * 0.6)
    colour = mix(colour, "#d8b79a", m["inside"])
    return obj, p + out * relief[:, None], colour


def scallop(draft, seed=SEED + 20, dark="#94604f", light="#c9a08a"):
    """One half of a scallop, with its round side up. It opens from the origin towards x."""
    ribs, reach = 13, 0.335

    def place(p):
        r, angle = np.hypot(p[:, 0], p[:, 1]), np.arctan2(p[:, 1], p[:, 0])
        across = angle / np.radians(62)
        edge = reach * (1 - 0.13 * np.abs(np.clip(across, -1.3, 1.3)) ** 2.6)
        return r, across, edge

    def dome(p):
        r, across, edge = place(p)
        t = np.clip(r / edge, 0, 1)
        return 0.098 * (np.sin(np.pi * t**0.72) * 0.86 + 0.14 * (1 - t)) * np.clip(1 - np.abs(across) ** 2.6, 0, 1) ** 0.55

    def field(p):
        r, across, edge = place(p)
        side = (np.abs(across) - 1) * np.maximum(r, 0.02) * 1.08
        wave = np.cos(across * ribs * np.pi) * 0.0055 * np.clip(r / edge, 0, 1) ** 1.5
        body = np.maximum.reduce([r - edge - wave, side, (p[:, 2] - dome(p) - 0.010 - wave) * 0.72, -0.004 - p[:, 2]])
        ear = np.maximum.reduce([np.abs(p[:, 1]) - 0.082 + p[:, 0] * 0.25, np.abs(p[:, 0] - 0.028) - 0.034, np.abs(p[:, 2] - 0.010) - 0.009])
        h = np.maximum(0.012 - np.abs(body - ear), 0) / 0.012
        return np.minimum(body, ear) - h * h * 0.003

    obj, p, out = carve(field, (-0.02, -0.2, -0.01), (0.36, 0.2, 0.13), 0.0028, 1, draft)
    r, across, edge = place(p)
    t = np.clip(r / edge, 0, 1.05)
    fan = smoothstep(0.10, 0.24, t) * smoothstep(1.02, 0.96, np.abs(across))
    ridge = np.cos(across * ribs * np.pi)
    warp = fractal(p * 10, seed, 2)
    rings = fractal(np.stack([t * 22 + warp * 0.6, across * 0.7, t * 0], -1), seed + 1, 3)
    years = np.exp(-((((t * 5.3 + warp * 0.12) % 1 - 0.5) / 0.1) ** 2))
    relief = fan * (ridge * 0.0032 * t + rings * 0.0012 - years * 0.0018)
    colour = mix(dark, light, 0.42 + ridge * fan * 0.28 + rings * 0.6)
    pale = smoothstep(0.0, 0.5, fractal(np.stack([t * 5, across * 1.2, t * 0], -1), seed + 3, 3) + 0.05)
    colour = mix(colour, "#eedcc6", pale * 0.6)
    colour = mix(colour, "#7d4a3f", years * fan * 0.42)
    colour = mix(colour, "#efe1cf", smoothstep(0.32, 0.05, t) * 0.75)
    colour = mix(colour, "#6d463d", smoothstep(0.1, -0.9, ridge) * fan * 0.4)
    return obj, p + out * relief[:, None], colour


def cowrie(draft):
    """Smooth and spotted, with its toothed slit below."""
    egg = ball((0.172, 0.120, 0.098))
    body = common(egg, below((0, 0, -1), 0.060), soft=0.05)
    from_slit = lambda p: np.abs(p[:, 1] - 0.012 - p[:, 0] ** 2 * 0.9)

    def field(p):
        # A little fuller at one end.
        q = p * np.stack([np.ones(len(p)), 1 + p[:, 0] * 0.9, 1 + p[:, 0] * 0.8], -1)
        slit = lambda s: np.minimum(np.hypot(from_slit(s), (s[:, 2] + 0.066) * 0.75) - 0.013, 9)
        return common(body, lambda s: -slit(s), soft=0.018)(q)

    obj, p, out = carve(field, (-0.19, -0.15, -0.1), (0.19, 0.15, 0.13), 0.0030, 1, draft)
    under = smoothstep(-0.025, -0.055, p[:, 2])
    groove = smoothstep(0.028, 0.006, from_slit(p)) * smoothstep(-0.03, -0.05, p[:, 2])
    teeth = np.sin(p[:, 0] * 250) * smoothstep(0.045, 0.02, from_slit(p)) * smoothstep(-0.035, -0.05, p[:, 2])
    warp = np.stack([fractal(p * 16 + 7 * k, SEED + 30 + k, 2) for k in range(3)], -1)
    _, pick, gap = chips(p * 24 + warp * 1.1, SEED + 33)
    broad = fractal(p * 7, SEED + 35, 3)
    top = smoothstep(-0.02, 0.05, p[:, 2] + broad * 0.02)
    colour = mix("#c7a27c", "#e4cfae", 0.5 + broad * 0.7)
    colour = mix(colour, "#8f5f3e", top * (0.5 + broad * 0.6))
    # Pale rounds left between the darker glaze, as on a real one.
    colour = mix(colour, "#ecdcc0", smoothstep(0.2, 0.38, gap) * (pick > 0.2) * top * 0.85)
    line = np.exp(-(((p[:, 1] + 0.022 + np.sin(p[:, 0] * 16) * 0.006) / 0.008) ** 2)) * top
    colour = mix(colour, "#ead3ae", line * 0.8)
    colour = mix(colour, "#efe4d2", under * 0.85)
    colour = mix(colour, "#a8785c", np.maximum(groove * 0.4, np.clip(-teeth, 0, 1) * 0.5))
    return obj, p + out * (teeth * 0.0025)[:, None], colour


def put(made, turn, size, foot, at=(0, 0)):
    obj, p, colour = made
    p = laid(p, turn, foot, size, at)
    return finish(obj, p, soiled(colour, p, "#7a6653", 0.012, 0.45))


def together(*objects):
    only(objects[0])
    for obj in objects:
        obj.select_set(True)
    bpy.ops.object.join()
    return objects[0]


def a(draft):
    return put(whelk(draft), frame((0.93, 0.22, 0.10), (0.12, -0.74, 0.66)), 0.5, 0.012)


def b(draft):
    # Hinge to the back, the fan leaning towards the viewer.
    return put(scallop(draft), (turning((1, 0, 0), 44) @ turning((0, 0, 1), -104)).T, 0.375, 0.010)


def c(draft):
    return together(
        put(turret(draft), frame((0.80, 0.55, 0.10), (0.3, -0.8, 0.5)), 0.38, 0.009, (0.006, 0.030)),
        put(scallop(draft, SEED + 80, "#9c7f76", "#d3bcae"), (turning((0.9, -0.3, 0), 24) @ turning((0, 0, 1), -60)).T, 0.265, 0.008, (0.034, -0.026)),
        put(cowrie(draft), (turning((0, 0, 1), 32) @ turning((1, 0, 0), 14)).T, 0.215, 0.007, (-0.037, -0.034)),
    )


# The ammonites.


def stone_coil(p, m, coil):
    """The ribs of an ammonite and the colour of its stone."""
    s, turn, side = m["scale"] / coil.size, m["turn"], m["round"]
    lean = np.cos(side) * 0.9 - np.abs(np.sin(side)) * 0.35
    rib = (np.sin(turn * 30 + lean * 2.2 + fractal(p * 7, SEED + 40, 2)) * 0.5 + 0.5) ** 1.4
    # Ribs stand on the flanks and fade in the seam between two turns.
    rib *= smoothstep(2.9, 1.6, np.abs(side)) * 0.85 + 0.15
    worn = fractal(p * 16, SEED + 41, 4)
    grain = fractal(p * 90, SEED + 42, 3)
    chip = smoothstep(0.15, 0.4, fractal(p * 19, SEED + 43, 4))
    relief = s * (rib - 0.35) * 0.0135 * (1 - chip * 0.55) + worn * 0.0022 + grain * 0.0009 - chip * 0.0016
    seam = smoothstep(2.0, 2.9, np.abs(side))
    colour = mix("#4f4136", "#a8926f", 0.30 + rib * 0.42 + worn * 0.35 + grain * 0.3)
    colour = mix(colour, "#cdbd9c", smoothstep(0.75, 1.0, rib + grain * 0.3) * 0.5)
    colour = mix(colour, "#7d5238", smoothstep(0.05, 0.55, fractal(p * 8, SEED + 44, 3)) * 0.5)
    colour = mix(colour, "#8f8b7c", chip * 0.55)
    colour = mix(colour, "#33271f", seam * 0.6)
    return relief, colour


def whole(draft):
    coil = Coil(0.142, 1.92, 4.3, 1.0, 0.0, 0.47, 0.40, wall=0.09, deep=0.25)
    core = ball((0.014, 0.014, 0.006))
    obj, p, out = carve(join(coil, core, soft=0.004), (-0.22, -0.22, -0.07), (0.22, 0.22, 0.07), 0.0028, 1, draft)
    _, m = coil.measure(p)
    relief, colour = stone_coil(p, m, coil)
    colour = mix(colour, "#7d7566", m["inside"] * 0.8)
    # Standing on its edge, leaning back.
    p = laid(p + out * relief[:, None], frame((0.22, -0.80, 0.55), (0.75, -0.2, -0.6)), 0.05)
    return finish(obj, p, soiled(colour, p, "#4b382b", 0.05, 0.6))


def half(draft):
    """Still held by its stone, which broke open across it."""
    coil = Coil(0.125, 1.92, 4.3, 1.0, 0.0, 0.47, 0.36, wall=0.09, deep=0.0)
    cuts = [((0.05, 0.02, 1), 0.018), ((-0.1, 0.15, -1), 0.135), ((1, 0.35, 0.18), 0.185), ((-1, 0.25, 0.25), 0.155), ((0.15, 1, 0.12), 0.185),
            ((-0.75, 0.75, 0.1), 0.185), ((0.7, 0.8, -0.2), 0.215), ((0.2, -1, 0.1), 0.165), ((-0.7, -0.75, 0.1), 0.195), ((0.8, -0.6, -0.5), 0.215)]
    rock = common(*[below(n, d) for n, d in cuts], soft=0.012)

    def rough(q):
        return rock(q) + chips(q * 9, SEED + 50)[0] * 0.022 * smoothstep(0.01, -0.04, q[:, 2]) + fractal(q * 13, SEED + 51, 3) * 0.006

    # A hollow pressed around the shell, and the shell in it.
    hollow = lambda q: np.maximum(np.hypot(q[:, 0], q[:, 1]) - 0.172, 0.006 - q[:, 2])
    lost = below((-0.95, 0.35, 0.0), 0.128)
    edge = common(join(coil, ball((0.013, 0.013, 0.008)), soft=0.004), lost, soft=0.004)
    raised = np.array([0, 0, 0.012])
    solid = join(common(rough, lambda q: -hollow(q), soft=0.02), lambda q: edge(q - raised), soft=0.004)
    obj, p, out = carve(solid, (-0.24, -0.24, -0.16), (0.24, 0.24, 0.07), 0.0030, 1, draft)
    q = p - raised
    d, m = coil.measure(q)
    relief, colour = stone_coil(q, m, coil)
    shell = smoothstep(0.004, 0.0005, np.maximum(d, edge(q))) * smoothstep(-0.03, -0.012, q[:, 2])
    broken = smoothstep(-0.006, -0.002, lost(q)) * shell
    worn = fractal(p * 12, SEED + 52, 4)
    grain = fractal(p * 75, SEED + 53, 3)
    beds = np.sin(p[:, 2] * 190 + fractal(p * 6, SEED + 54, 3) * 5)
    stone = mix("#66645e", "#aaa498", 0.48 + worn * 0.5 + grain * 0.4 + beds * 0.07)
    stone = mix(stone, "#a68a62", smoothstep(0.1, 0.5, fractal(p * 6, SEED + 55, 3)) * 0.4)
    colour = mix(colour, "#c9b592", broken * 0.6)
    relief = relief * shell * (1 - broken) + (worn * 0.003 + grain * 0.0013 + beds * 0.0006) * (1 - shell)
    colour = stone + (colour - stone) * shell[:, None]
    p = laid(p + out * relief[:, None], (turning((0, 0, 1), -10) @ turning((1, 0, 0), 50)).T, 0.06)
    return finish(obj, p, soiled(colour, p, "#4b382b", 0.04, 0.6))


def detailed(look, shape, draft):
    return {"a": a, "b": b, "c": c, "whole": whole, "half": half}[shape](draft)


run(FAMILIES, detailed, away=0.75 if "shell" in sys.argv else 1.4)
