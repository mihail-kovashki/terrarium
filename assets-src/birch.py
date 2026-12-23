"""
Fallen birch: white bark with dark marks, peeling away in papery curls.

  python3 assets-src/build.py wood-birch
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, hashed, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, face, grown, mix, mossy, ramp, reach, soiled, wrapped  # noqa: E402
from solids import carve, finish, join  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "birch", "label": "White birch", "shapes": ["standing", "long", "pair"], "triangles": 3400, "cage": 0.007, "quality": 80},
]

# The limbs, the slant of their cuts, and the peels: limb, from, to, angle where
# the bark still holds, how far round it is loose, and how tightly it curls.
SHAPES = {
    "long": (
        [
            ([(-0.53, 0.02, 0.075, 0.092), (-0.2, -0.015, 0.085, 0.088), (0.15, 0.01, 0.085, 0.080), (0.53, 0.0, 0.10, 0.070)], (0.25, -0.3)),
            ([(0.20, 0.0, 0.10, 0.040), (0.27, -0.03, 0.20, 0.028), (0.31, -0.045, 0.27, 0.024)], (0, 0.3)),
        ],
        [(0, 0.17, 0.42, -0.2, 1.15, 0.022), (0, 0.56, 0.70, 0.5, -1.0, 0.021), (0, 0.86, 1.02, -0.5, 1.2, 0.018)],
    ),
    # What is left of a young tree. It still stands, with its top gone.
    "standing": (
        [
            ([(-0.02, 0.0, -0.07, 0.112), (-0.02, 0.0, 0.05, 0.092), (0.0, 0.0, 0.27, 0.080), (0.025, 0.0, 0.52, 0.071), (0.0, 0.01, 0.74, 0.060), (-0.045, 0.015, 0.94, 0.050)], (0, 0.7)),
            ([(0.02, 0.0, 0.47, 0.048), (0.095, -0.02, 0.58, 0.040), (0.145, -0.03, 0.71, 0.033), (0.215, -0.03, 0.82, 0.027)], (0, -0.4)),
            ([(0.0, 0.0, 0.30, 0.032), (-0.075, -0.045, 0.365, 0.024), (-0.115, -0.065, 0.42, 0.021)], (0, 0.3)),
            ([(-0.02, 0.0, 0.055, 0.056), (0.09, -0.05, 0.02, 0.036), (0.19, -0.075, -0.045, 0.014)], (0, 0)),
            ([(-0.02, 0.0, 0.055, 0.056), (-0.12, -0.05, 0.02, 0.036), (-0.21, -0.11, -0.045, 0.014)], (0, 0)),
            ([(-0.02, 0.0, 0.055, 0.056), (-0.03, 0.11, 0.02, 0.036), (0.02, 0.20, -0.045, 0.014)], (0, 0)),
        ],
        [(0, 0.62, 0.80, 4.0, 1.2, 0.018), (0, 0.23, 0.37, 4.5, -1.25, 0.021), (0, 0.80, 0.93, 1.2, 1.1, 0.019), (0, 0.42, 0.56, 1.9, 1.1, 0.020)],
    ),
    "pair": (
        [
            ([(-0.50, 0.085, 0.045, 0.066), (-0.1, 0.075, 0.05, 0.062), (0.44, 0.085, 0.05, 0.056)], (0.2, 0.2)),
            ([(-0.38, -0.075, 0.05, 0.060), (0.05, -0.07, 0.045, 0.058), (0.50, -0.085, 0.045, 0.052)], (-0.2, 0.3)),
            ([(-0.42, -0.05, 0.145, 0.052), (0.0, 0.0, 0.158, 0.050), (0.36, 0.05, 0.150, 0.045)], (0.2, -0.2)),
        ],
        [(2, 0.20, 0.42, -0.3, 1.3, 0.015), (1, 0.55, 0.70, -0.2, 1.2, 0.014), (0, 0.10, 0.26, 0.2, 1.0, 0.014)],
    ),
}
THIN = 0.0047


def peel(limb, start, end, hold, loose, curl, seed):
    """A loose sheet of bark. It leaves the log at one angle, lifts, and rolls back on itself."""
    middle = int(np.searchsorted(limb.along, (start + end) / 2))
    radius, way = limb.radius[middle], np.sign(loose)
    # The outline of the sheet, seen along the log, as if it left upwards and turned to the right.
    at, line = 0.0, [(np.cos(a) * radius, np.sin(a) * radius) for a in np.linspace(-0.25, 0, 4)]
    x, y = line[-1]
    steps, size = 34, abs(loose) * radius / 16
    for k in range(steps):
        t = k / steps
        # Straightens first, and then turns outwards into a roll.
        at += size * ((1 / radius) * 0.55 * (1 - smoothstep(0.0, 0.3, t)) - smoothstep(0.25, 0.7, t) / curl)
        x, y = x - np.sin(at) * size, y + np.cos(at) * size
        line.append((x, y))
    line = np.array(line)
    turn = np.array([[np.cos(hold), -np.sin(hold)], [np.sin(hold), np.cos(hold)]])

    def field(p):
        found = np.full(len(p), 0.05)
        near = np.linalg.norm(p - limb.centre[middle], axis=1) < (end - start) / 2 + radius + 0.09
        if not near.any():
            return found
        m = limb.measure(p[near], np.arange(max(middle - 60, 0), min(middle + 60, len(limb.centre))))
        q = np.stack([m["x"], m["y"]], -1) @ turn * np.array([1, way])
        best = np.full(len(q), 1.0)
        where = np.zeros(len(q))
        for k in range(len(line) - 1):
            a, edge = line[k], line[k + 1] - line[k]
            t = np.clip((q - a) @ edge / (edge @ edge), 0, 1)
            d = np.linalg.norm(q - a - t[:, None] * edge, axis=1)
            where = np.where(d < best, k + t, where)
            best = np.minimum(best, d)
        ragged = fractal(np.c_[m["along"] * 26, where * 0.16, where * 0], seed, 2)
        # Narrower toward its loose end.
        narrow = where / len(line) * 0.028 + ragged * 0.016
        sides = np.maximum(start + narrow - m["along"], m["along"] - end + narrow)
        found[near] = np.maximum(best - THIN, sides * 0.8)
        return found

    return field


def bark(seed, bare, upright):
    def of(k, m, p, out):
        seed_k = seed + k * 100
        q = wrapped(m)
        size = m["radius"] / 0.08
        # Short dark lines round the trunk, some of them running together.
        around_, along = m["angle"] * m["radius"], m["along"]
        row = np.floor(along / 0.0075 + fractal(q * 9, seed_k, 2) * 0.8)
        inside = along / 0.0075 + fractal(q * 9, seed_k, 2) * 0.8 - row - 0.5
        cell = around_ / 0.034 + hashed(np.stack([row, row * 0, row * 0], -1), seed_k + 1) * 7
        owner = np.stack([row, np.floor(cell), row * 0], -1)
        wide = 0.10 + 0.40 * hashed(owner, seed_k + 2) ** 1.5
        some = hashed(owner, seed_k + 3) > 0.62
        line = smoothstep(wide, wide * 0.5, np.abs(cell - np.floor(cell) - 0.5)) * smoothstep(0.30, 0.12, np.abs(inside)) * some
        # Black, cracked patches, wider round the trunk than along it.
        patch = fractal(np.c_[q[:, :2] * 9, along * 13], seed_k + 4, 4)
        black = smoothstep(0.27, 0.36, patch + ((0.85 if k > 2 else 0.36) * smoothstep(0.24, 0.02, p[:, 2]) - 0.3 * smoothstep(0.78, 0.86, p[:, 2])) * upright)
        crack = fractal(np.c_[q[:, :2] * 34, along * 60], seed_k + 5, 3, ridged=True)
        # Bands where a layer of paper is already gone.
        paper = fractal(np.c_[q[:, :2] * 4, along * 24], seed_k + 6, 3)
        edge = np.exp(-(((paper - 0.12) / 0.018) ** 2))
        warm = smoothstep(0.10, 0.16, paper)
        fine = fractal(np.c_[q[:, :2] * 30, along * 190], seed_k + 7, 2)
        tone = 0.60 + fractal(q * 7, seed_k + 8, 3) * 0.45 + fine * 0.22
        colour = ramp(tone, "#97907f", "#c9c3b2", "#e2ddcf")
        colour = mix(colour, ramp(tone, "#a98c6c", "#cdb290", "#dcc9ab"), warm * 0.55)
        colour = mix(colour, linear("#6d5a47"), edge * 0.45)
        colour = mix(colour, linear("#2f2823"), line * 0.88)
        colour = mix(colour, ramp(0.35 - crack * 0.5 + fine * 0.2, "#191614", "#4a423a", "#8d8576"), black)
        relief = fractal(q * 8, seed_k + 9, 2) * 0.006 * size - warm * 0.0012 + edge * 0.0012 - line * 0.0012
        relief += black * (0.001 - np.clip(crack, 0, 1) * 0.007) + fine * 0.0003
        # The tan skin under a peel.
        for which, start, end, hold, loose, _ in bare:
            if which == k:
                turn = np.angle(np.exp(1j * (m["angle"] - hold))) * np.sign(loose)
                ragged = fractal(p * 34, seed + 60, 3)
                under = smoothstep(-0.12, -0.02, turn) * smoothstep(abs(loose) + 0.12, abs(loose), turn + ragged * 0.35)
                under *= smoothstep(0.0, 0.006, along - start + ragged * 0.02) * smoothstep(0.0, 0.006, end - along + ragged * 0.02)
                skin = ramp(0.5 + fine * 0.35 + fractal(q * 14, seed + 61, 3) * 0.5 - line * 0.25, "#8a5a3a", "#b98658", "#d3a77c")
                colour, relief = mix(colour, skin, under), relief - under * 0.0025
        # Sawn ends: a thin dark rind, tan bark, and pale rings.
        cut = face(m, out)
        far = m["across"] + fractal(p * 14, seed_k + 10, 2) * 0.03
        rings = np.sin(far * m["radius"] * 900 + fractal(p * 11, seed_k + 11, 2) * 2)
        rays = smoothstep(0.75, 1.0, fractal(np.c_[np.cos(m["angle"]) * 7, np.sin(m["angle"]) * 7, far * 0.6], seed_k + 12, 2, ridged=True))
        end_ = ramp(0.62 + rings * 0.14 + fractal(p * 45, seed_k + 13, 3) * 0.35 - smoothstep(0.45, 0.0, far) * 0.35, "#7d5a3c", "#b8925f", "#d8bd8e")
        end_ = mix(end_, linear("#4a3626"), rays * smoothstep(0.85, 0.3, far) * 0.8)
        end_ = mix(end_, linear("#7a5034"), smoothstep(0.88, 0.92, far))
        colour = mix(colour, end_, cut)
        relief = relief * (1 - cut) + cut * (rings * 0.0005 - rays * 0.003 + fractal(p * 30, seed_k + 14, 3) * 0.002)
        return relief, colour

    return of


def detailed(look, shape, draft):
    parts, peels = SHAPES[shape]
    seed = {"long": 21, "standing": 22, "pair": 23}[shape]
    limbs = [Limb(points, slant=slant) for points, slant in parts]
    sheets = [peel(limbs[k], a, b, hold, loose, curl, seed + 40 + n) for n, (k, a, b, hold, loose, curl) in enumerate(peels)]
    low, high = reach(limbs, 0.05)
    low[2] = max(low[2], -0.055)
    obj, p, out = carve(join(grown(limbs, 0.018), *sheets), low, high, 0.0034, 1, draft)
    relief, colour, _ = dressed(limbs, p, out, bark(seed, peels, shape == "standing"))

    sheet = np.min([s(p) for s in sheets], 0)
    log = np.min([limb.solid(p) for limb in limbs], 0)
    loose = smoothstep(0.0035, 0.0065, log) * smoothstep(0.004, 0.001, sheet)
    # White on the outer side, warm on the inner.
    toward = np.full(len(p), 9.0)
    facing = np.zeros(len(p))
    for k, a, b, hold, turn, _ in peels:
        limb = limbs[k]
        _, away, round_, _ = limb.place((a + b) / 2, hold + turn * 0.4)
        near = np.linalg.norm(p - limb.place((a + b) / 2, hold)[0], axis=1)
        facing = np.where(near < toward, out @ away - (out @ round_) * np.sign(turn) * 0.6, facing)
        toward = np.minimum(near, toward)
    streak = fractal(p * np.array([150, 28, 28]), seed + 70, 3)
    outer = ramp(0.62 + streak * 0.5, "#8c8474", "#cdc6b5", "#e4dfd1")
    inner = ramp(0.55 + streak * 0.6, "#8c5c3c", "#bd8d62", "#d9b48c")
    colour = mix(colour, mix(inner, outer, smoothstep(-0.05, 0.25, facing)), loose)
    relief = relief * (1 - loose)

    moss, raised, green = mossy(p, out, seed + 80, -0.36 + 0.40 * smoothstep(0.12, 0.0, p[:, 2]), 0.38, 7)
    moss, raised = moss * (1 - loose), raised * (1 - loose)
    colour, relief = mix(colour, green, moss), relief + raised
    drift = fractal(p * 4, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.08, 0.03, -0.06])
    colour = soiled(colour, p, seed + 90, 0.045, 0.6)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.3)
