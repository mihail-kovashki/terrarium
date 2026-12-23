"""
Leaves pressed into stone. A slab has split, and shows what lay between its layers.

  python3 assets-src/build.py ornament-fossil

A slab is made lying flat, with its picture on top: x across, y along the leaf.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, fractal, linear, run, smoothstep  # noqa: E402
from solids import carve, finish, turning  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "fossil", "label": "Leaf fossil", "shapes": ["fern", "leaf"], "triangles": 1800, "cage": 0.012, "quality": 86},
]
SEED = 503


def mix(a, b, t):
    a = linear(a) if isinstance(a, str) else a
    b = linear(b) if isinstance(b, str) else b
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def grounded(p, foot):
    low, high = p.min(0), p.max(0)
    return p - np.array([(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, low[2] + foot])


def frond(x, y):
    """A fern. Gives how much of the leaf covers each point, and its veins, from 0 to 1."""
    cover, vein = np.zeros(len(x)), np.zeros(len(x))
    foot, tip = -0.175, 0.165
    bend = lambda v: 0.030 * np.sin((v + 0.05) * 7.5)
    stalk = 0.0036 * (1 - 0.75 * np.clip((y - foot) / (tip - foot), 0, 1))
    inside = (y > foot) & (y < tip)
    gap = np.abs(x - bend(y))
    cover = np.maximum(cover, inside * smoothstep(stalk + 0.0008, stalk - 0.0008, gap))
    vein = np.maximum(vein, inside * smoothstep(stalk + 0.0008, 0, gap))
    count = 17
    for k in range(count):
        t = (k + 0.5) / count
        for side in (-1, 1):
            at = foot + 0.045 + (tip - foot - 0.045) * t**0.94 + side * 0.0035
            long = 0.112 * np.sin(np.pi * np.clip(0.20 + t * 0.80, 0, 1)) ** 0.8 * (1 + 0.06 * np.sin(k * 2.7 + side))
            angle = np.radians(66 - 24 * t + 3 * np.sin(k * 1.9 + side * 2))
            dx, dy = side * np.sin(angle), np.cos(angle)
            u = (x - bend(at)) * dx + (y - at) * dy
            v = -(x - bend(at)) * dy * side + (y - at) * dx * side
            v = v - 0.9 * np.clip(u, 0, 1) ** 2
            s = np.clip(u / long, 0, 1)
            # Each leaflet is itself cut into rounded lobes.
            lobe = np.abs(np.sin(np.pi * (u / 0.0098 - np.abs(v) / 0.021)))
            half = 0.0098 * (1 - 0.35 * t) * (1 - s**2.2) ** 0.8 * (0.52 + 0.48 * lobe**0.6)
            on = (u > 0) & (u < long)
            cover = np.maximum(cover, on * smoothstep(half + 0.0007, half - 0.0007, np.abs(v)))
            vein = np.maximum(vein, on * (np.abs(v) < half) * np.maximum(np.exp(-((v / 0.0009) ** 2)), np.exp(-(((lobe - 1) / 0.10) ** 2)) * 0.35))
    return cover, vein


def broad(x, y):
    """One broad leaf, with a toothed edge and side veins that curve to its tip."""
    foot, tip = -0.115, 0.150
    middle = lambda v: 0.018 * np.sin((v + 0.1) * 9)
    t = (y - foot) / (tip - foot)
    c = np.clip(t, 0, 1)
    across = x - middle(y)
    # Side veins leave the middle at a slant.
    slant = (y - np.abs(across) * 0.62 - 1.6 * across**2 - foot + (across > 0) * 0.008) / 0.0245
    near = np.abs(slant - np.round(slant)) * 0.0245
    teeth = np.abs((slant * 2) % 1 - 0.5) * 2
    half = 0.098 * np.sin(np.pi * c**0.80) ** 0.82 * (1 - 0.25 * c) + (teeth - 0.5) * 0.0032 * (1 + 0.8 * np.sin(slant * 2.3)) + 0.0022 * np.sin(y * 90 + (across > 0) * 2)
    on = (t > 0) & (t < 1)
    cover = on * smoothstep(half + 0.0008, half - 0.0008, np.abs(across))
    side = np.exp(-((near / 0.0012) ** 2)) * smoothstep(1.02, 0.85, np.abs(across) / np.maximum(half, 1e-4)) * (t > 0.02)
    net = np.abs(np.sin(np.abs(across) * 480 + slant * 1.5)) ** 8 * 0.22
    main = np.exp(-((across / (0.0030 * (1.1 - c * 0.8))) ** 2))
    vein = on * (np.abs(across) < half) * np.maximum.reduce([main, side * 0.8, net])
    stalk = (y > foot - 0.055) & (y <= foot + 0.01)
    bar = smoothstep(0.0030, 0.0014, np.abs(across - 0.25 * np.clip(foot - y, 0, 1)))
    return np.maximum(cover, stalk * bar), np.maximum(vein, stalk * bar * 0.8)


def detailed(look, shape, draft):
    fern = shape == "fern"
    seed = SEED if fern else SEED + 40
    print_ = frond if fern else broad
    if fern:
        sides = [((1, 0.10), 0.150), ((-1, 0.05), 0.146), ((0.12, 1), 0.196), ((-0.62, 0.80), 0.196), ((0.80, 0.62), 0.200), ((0.05, -1), 0.205), ((0.75, -0.62), 0.222)]
        thick = 0.052
        turn, foot = turning((0, 0, 1), 9) @ turning((1, 0, 0), 66) @ turning((0, 0, 1), 7), 0.055
    else:
        sides = [((1, 0.22), 0.158), ((-1, 0.12), 0.160), ((-0.15, 1), 0.176), ((0.70, 0.72), 0.186), ((-0.72, 0.70), 0.192), ((0.10, -1), 0.176), ((-0.70, -0.72), 0.190), ((0.74, -0.66), 0.198)]
        thick = 0.062
        turn, foot = turning((0, 0, 1), -12) @ turning((1, 0, 0), 36) @ turning((0, 1, 0), -5) @ turning((0, 0, 1), -24), 0.050
    planes = [(np.array(n) / np.linalg.norm(n), d) for n, d in sides]

    def edge(p):
        """How far outside the slab's broken outline."""
        return np.max([p[:, :2] @ n - d for n, d in planes], 0)

    def upper(p):
        """What is left of the layer that lay on top: only near one side of the slab."""
        flat = np.stack([p[:, 0], p[:, 1], p[:, 0] * 0], -1)
        rough = fractal(flat * 9, seed + 1, 3) * 0.026 + chips(flat * 10, seed + 2)[0] * 0.022
        a = (-0.78, -0.62, 0.128) if fern else (0.80, -0.60, 0.122)
        b = (0.90, 0.44, 0.165) if fern else (-0.62, 0.78, 0.168)
        return np.maximum(p[:, 0] * a[0] + p[:, 1] * a[1] - a[2], p[:, 0] * b[0] + p[:, 1] * b[1] - b[2]) + rough

    def solid(p):
        # Its layers break off at different places.
        layer = p[:, 2] / 0.0125 + fractal(p * 5, seed + 3, 2) * 0.7
        whole = np.floor(layer)
        shift = lambda n: fractal(np.stack([n * 3.7, p[:, 0] * 7, p[:, 1] * 7], -1), seed + 4, 2) * 0.016
        t = smoothstep(0.75, 1.0, layer - whole)
        ragged = shift(whole) * (1 - t) + shift(whole + 1) * t
        out = edge(p) + ragged + chips(p * 12, seed + 5)[0] * 0.012
        top = p[:, 2] - 0.0105 * smoothstep(-0.0040, 0.0040, upper(p)) - fractal(np.stack([p[:, 0], p[:, 1], p[:, 0] * 0], -1) * 7, seed + 6, 2) * 0.0035
        low = -thick - p[:, 2] + chips(p * 9, seed + 7)[0] * 0.018 + 0.018 * smoothstep(0.05, 0.2, p[:, 1])
        if not fern:
            # Not a slab but a whole stone, that stands flat on the ground.
            low = -0.135 - p @ turn[2] + chips(p * 9, seed + 7)[0] * 0.012
        a = np.maximum(top, low)
        h = np.maximum(0.007 - np.abs(a - out), 0) / 0.007
        return (np.maximum(a, out) + h * h * 0.007 / 4) * 0.8

    obj, p, out = carve(solid, (-0.2, -0.235, -thick - 0.02 if fern else -0.31), (0.2, 0.225, 0.02), 0.0030, 2, draft)
    face = smoothstep(0.75, 0.92, out[:, 2]) * smoothstep(-0.016, -0.008, p[:, 2])
    shown = face * smoothstep(0.0005, -0.0035, upper(p))
    warp = fractal(p * 30, seed + 8, 2) * 0.0010
    cover, vein = print_(p[:, 0] + warp, p[:, 1] + warp)
    # Here and there the leaf has flaked away.
    kept = smoothstep(-0.52, -0.34, fractal(p * 13, seed + 9, 4)) * (0.80 + 0.35 * fractal(p * 40, seed + 10, 3))
    cover, vein = cover * shown, vein * shown
    worn, grain = fractal(p * 11, seed + 11, 4), fractal(p * 90, seed + 12, 3)
    beds = fractal(np.stack([p[:, 0] * 3, p[:, 1] * 3, p[:, 2] * 95], -1), seed + 13, 3) * (1 - face)
    dark, light = ("#6c6556", "#b1a58c") if fern else ("#7d6a54", "#c0ab8a")
    colour = mix(dark, light, 0.52 + worn * 0.55 + grain * 0.30 + beds * 0.65)
    colour = mix(colour, "#93664a", smoothstep(0.05, 0.5, fractal(p * 6, seed + 14, 3)) * 0.45)
    # Iron has gathered around the leaf, a little paler close to it.
    colour = mix(colour, light, shown * 0.30)
    leaf = mix("#3a2d25", "#6e5140", 0.35 + worn * 0.6 + grain * 0.35)
    colour = colour + (leaf - colour) * np.clip(cover * kept * 0.90, 0, 1)[:, None]
    colour = mix(colour, "#241b17" if fern else "#33241c", vein * kept * 0.60)
    relief = worn * 0.0026 + grain * 0.0010 + fractal(p * 24, seed + 17, 3) * 0.0016 + beds * 0.0024 + cover * 0.0011 * kept + vein * 0.0011
    moss = smoothstep(0.30, 0.5, fractal(p * 9, seed + 15, 4) + (1 - face) * 0.14 - 0.10 * shown) * (1 - cover) * 0.30
    if fern:
        colour = mix(colour, "#7f8a5f", moss)
    p = p + out * relief[:, None]
    p = p @ turn.T
    p = grounded(p * min(1, 0.415 / max(np.ptp(p[:, 0]), np.ptp(p[:, 1]))), foot)
    stain = smoothstep(0.035, -0.02, p[:, 2] + fractal(p * 20, seed + 16, 3) * 0.03)
    return finish(obj, p, mix(colour, "#4b382b", stain * 0.6))


run(FAMILIES, detailed, away=1.6)
