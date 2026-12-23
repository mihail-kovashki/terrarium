"""
Wood that turned to stone: rough outside, with banded red, ochre and cream where it broke.

  python3 assets-src/build.py wood-petrified
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import chips, fractal, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, face, grown, mix, ramp, reach, soiled, wrapped  # noqa: E402
from solids import carve, finish  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "petrified", "label": "Petrified wood", "shapes": ["whole", "broken"], "triangles": 3200, "cage": 0.018, "roughness": 0.62, "quality": 84},
]
# Each drum of stone: from, to, thickness at both, and the slant of its ends, up and to the side.
DRUMS = {
    "broken": [
        ((-0.06, 0.06, -0.07), (-0.050, 0.055, 0.20), 0.168, 0.152, (0, (0.10, 0.06))),
        ((-0.046, 0.050, 0.207), (-0.030, 0.040, 0.62), 0.144, 0.126, ((-0.10, -0.06), (0.30, -0.85))),
        ((0.165, -0.085, -0.05), (0.185, -0.105, 0.20), 0.092, 0.086, (0, (0.35, -0.60))),
        ((-0.185, -0.155, -0.05), (-0.195, -0.17, 0.085), 0.078, 0.074, (0, (-0.25, -0.45))),
        ((0.20, 0.13, -0.05), (0.225, 0.14, 0.335), 0.078, 0.070, (0, (0.5, -0.5))),
    ],
    "whole": [
        ((-0.440, -0.005, 0.115), (-0.235, 0.075, 0.125), 0.148, 0.145, ((0.15, 0.55), (0.05, 0.1))),
        ((-0.200, 0.085, 0.125), (0.105, 0.110, 0.118), 0.145, 0.138, ((-0.05, 0.10), (0.05, -0.15))),
        ((0.150, 0.080, 0.112), (0.415, 0.010, 0.105), 0.136, 0.130, ((0.10, -0.1), (0.20, 0.55))),
        ((0.075, -0.115, 0.075), (0.090, -0.205, 0.108), 0.112, 0.109, (0.0, (0.0, 0.1))),
    ],
}


def detailed(look, shape, draft):
    seed = 811 if shape == "broken" else 846
    drums = []
    for n, (a, b, start, end, slant) in enumerate(DRUMS[shape]):
        a, b = np.array(a), np.array(b)
        phase = 0.0 if n < 2 or shape == "whole" and n < 3 else 1.5 * n
        form = lambda angle, along, phase=phase: 1 + 0.045 * np.sin(angle * 2 + 0.7 + phase) + 0.03 * np.sin(angle * 3 + 2 + phase) + 0.018 * np.sin(angle * 7 + phase)
        if shape == "broken" and n == 0:
            swell = lambda angle, along, form=form: form(angle, along) * (1 + 0.16 * smoothstep(0.24, 0.04, along) * (0.5 + 0.5 * np.sin(angle * 5 + 1)))
        else:
            swell = form
        drums.append(Limb([(*a, start), (*((a + b) / 2), (start + end) / 2), (*b, end)], 80, slant=slant, form=swell))
    low, high = reach(drums, 0.05)
    low[2] = -0.055
    obj, p, out = carve(grown(drums, 0.003), low, high, 0.0045, 2, draft)

    def finish_(k, m, p, out):
        here = seed + (k * 31 if shape == "broken" else 0)
        q = wrapped(m)
        # Outside: the grain of the wood, in stone.
        warp = np.stack([fractal(q * 13 + 7 * j, here + j, 2) for j in range(3)], -1) * 0.012
        rib = fractal((np.c_[q[:, :2], q[:, 2] / 3.5] + warp) * 17, here + 3, 3, ridged=True)
        fine = fractal(np.c_[q[:, :2] * 75, q[:, 2] * 12], here + 4, 3)
        flat, own, gap = chips(np.c_[q[:, :2] * 13, q[:, 2] * 8] + warp * 20, here + 5)
        crack = smoothstep(0.80, 0.96, fractal(np.c_[q[:, :2] * 5, q[:, 2] * 15], here + 6, 3, ridged=True))
        relief = -smoothstep(0.1, 0.65, rib) * 0.0070 + fine * 0.0016 + flat * 0.026 - crack * 0.006
        tone = 0.56 - smoothstep(0.1, 0.65, rib) * 0.34 + fine * 0.30 + (own - 0.5) * 0.42
        broad = fractal(q * 7, here + 7, 4) + (own - 0.5) * 0.16
        side = mix(ramp(tone, "#4a352b", "#8c6a54", "#b9977a", "#d9c0a2"), ramp(tone, "#4c4541", "#857b72", "#b5a99b"), smoothstep(-0.05, 0.3, broad))
        side = mix(side, ramp(tone, "#54271f", "#8c4934", "#b87a5a"), smoothstep(0.14, 0.32, -broad) * 0.7)

        # The broken faces: rings that agate has filled, each in its own colour.
        far = m["across"]
        flow = fractal(np.c_[p * 7], here + 10, 3)
        slow = fractal(np.c_[np.cos(m["angle"]), np.sin(m["angle"]), far * 1.6] * 1.7, here + 11, 3)
        zone = far * 1.02 + flow * 0.10 + slow * 0.15
        line = np.sin(zone * 62 + flow * 2) * 0.5 + 0.5
        thin = np.sin(zone * 150 + slow * 5) * 0.5 + 0.5
        band = ramp(zone + (line - 0.5) * 0.07, "#6e5a5c", "#e6d6b9", "#c8873f", "#8f2f22", "#b5482f", "#e0b97c", "#efe3cb", "#a4512f", "#4a2c22")
        band = mix(band, linear("#f0e6d2"), smoothstep(0.72, 0.95, line) * 0.34)
        band = mix(band, linear("#5d231b"), smoothstep(0.80, 0.97, thin) * 0.32)
        cloud = smoothstep(0.16, 0.34, fractal(p * 12, here + 12, 3))
        band = mix(band, ramp(0.5 + flow, "#c99548", "#e9d3a4"), cloud * 0.55 * smoothstep(0.95, 0.8, far))
        blue = smoothstep(0.22, 0.38, fractal(p * 10, here + 13, 3))
        band = mix(band, ramp(0.5 + line * 0.3, "#6f6f7a", "#b4b0b0"), blue * 0.55 * smoothstep(0.9, 0.7, far))
        # Splits from the middle outwards, healed with white quartz.
        turn = m["angle"] + fractal(p * 11, here + 14, 3) * 0.6
        vein = np.zeros(len(p))
        for at, start in ((0.5, 0.10), (2.0, 0.42), (3.9, 0.02), (4.7, 0.60)):
            d = np.abs(np.angle(np.exp(1j * (turn - at)))) * far
            vein = np.maximum(vein, smoothstep(0.030, 0.012, d) * smoothstep(start, start + 0.1, far))
        band = mix(band, linear("#efe8da"), vein * 0.65)
        rind = smoothstep(0.90, 0.95, far)
        band = mix(band, linear("#4d3026"), rind * 0.8)
        band = band + (band.mean(1, keepdims=True) - band) * 0.14
        band *= 0.90
        cut = face(m, out, 0.02)
        chipped = chips(p * 17, here + 15)[0]
        flat_ = chipped * 0.0045 + (line - 0.5) * 0.0010 - vein * 0.0008
        return relief * (1 - cut) + flat_ * cut, mix(side, band, cut)

    relief, colour, _ = dressed(drums, p, out, finish_, 0.0025)
    # Sand and pale dust lie on the rough parts.
    top = np.max([face(drum.measure(p), out, 0.02) * (drum.solid(p) > -0.02) for drum in drums], 0)
    dust = smoothstep(0.45, 0.9, out[:, 2] + fractal(p * 14, seed + 50, 3) * 0.6) * (1 - top)
    colour = mix(colour, linear("#c4a888"), dust * 0.55)
    drift = fractal(p * 4, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.07, 0.02, -0.05])
    colour = soiled(colour, p, seed + 90, 0.03, 0.5, "#5a4130")
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.2)
