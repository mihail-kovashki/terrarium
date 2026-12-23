"""
A boat folded from a sheet of old paper, with a crease or two too many.

  python3 assets-src/build.py ornament-paperboat
"""
import os
import sys

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from kit import fractal, linear, only, run, smoothstep  # noqa: E402
from solids import finish, surface  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "paperboat", "label": "Paper boat", "shapes": ["plain", "written"], "triangles": 900, "cage": 0.006, "texture": 1024, "roughness": 0.92},
]


def sheet(corners, more):
    """Points and faces of flat pieces, each given by its corners in order."""
    points, faces = list(corners), more
    return np.array(points, float), faces


def boat():
    """
    One half is folded and the other mirrors it. The hull is two pointed
    sides that lean out and meet at bow and stern, and the sail stands between them.
    """
    long, wide, high, sail = 0.30, 0.092, 0.105, 0.235
    points = {
        "bow": (long, 0, high * 1.30), "stern": (-long, 0, high * 1.30), "keelbow": (long * 0.48, 0, -0.012), "keelstern": (-long * 0.48, 0, -0.012),
        "side": (0, -wide, high * 0.86), "sidebow": (long * 0.5, -wide * 0.62, high * 1.0), "sidestern": (-long * 0.5, -wide * 0.62, high * 1.0),
        "belly": (0, -wide * 0.50, 0.012), "top": (0, 0, sail), "sailbow": (long * 0.44, -0.010, 0.030), "sailstern": (-long * 0.44, -0.010, 0.030),
        "in": (0, -wide * 0.34, 0.030),
    }
    pieces = [
        ("bow", "keelbow", "sidebow"), ("sidebow", "keelbow", "belly"), ("sidebow", "belly", "side"), ("side", "belly", "sidestern"),
        ("sidestern", "belly", "keelstern"), ("sidestern", "keelstern", "stern"), ("belly", "keelbow", "keelstern"),
        ("top", "sailbow", "in"), ("top", "in", "sailstern"),
    ]
    names = list(points)
    half = np.array([points[n] for n in names])
    faces = [tuple(names.index(n) for n in piece) for piece in pieces]
    other = half * np.array([1, -1, 1])
    count = len(names)
    return np.vstack([half, other]), faces + [tuple(count + i for i in face[::-1]) for face in faces]


def detailed(look, shape, draft):
    points, faces = boat()
    mesh = bpy.data.meshes.new("detailed")
    mesh.from_pydata(points.tolist(), [], faces)
    obj = bpy.data.objects.new("detailed", mesh)
    bpy.context.collection.objects.link(obj)
    only(obj)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=1e-5)
    bpy.ops.object.mode_set(mode="OBJECT")
    for name, kind, values in (
        ("fine", "SUBSURF", dict(subdivision_type="SIMPLE", levels=5)),
        ("thick", "SOLIDIFY", dict(thickness=0.0038, offset=0)),
        ("finer", "SUBSURF", dict(subdivision_type="SIMPLE", levels=1 if draft else 2)),
    ):
        modifier = obj.modifiers.new(name, kind)
        for key, value in values.items():
            setattr(modifier, key, value)
        bpy.ops.object.modifier_apply(modifier=name)
    p, out = surface(obj)
    seed = 1300 if shape == "plain" else 1340
    # Creases left from folding: straight lines across the sheet at the angles paper is folded at.
    crease = np.zeros(len(p))
    for k, (a, b, c) in enumerate(((1, 0, 1), (1, 0, -1), (0, 0, 1), (1, 0, 0.35))):
        n = np.array([a, b, c]) / np.hypot(a, c)
        crease = np.maximum(crease, np.exp(-(((p @ n - (-0.06 + 0.055 * k)) / 0.0016) ** 2)) * (0.9 - 0.15 * k))
    soft, fibre, stain = fractal(p * 7, seed, 3), fractal(p * 170, seed + 1, 2), fractal(p * 4.5, seed + 2, 3)
    colour = linear("#e4dac4") + (linear("#f6f0e2") - linear("#e4dac4")) * np.clip(0.55 + soft * 0.35 + fibre * 0.25, 0, 1)[:, None]
    # Tea-coloured with age, more so at the foot, where it has been wet.
    colour += (linear("#c2a578") - colour) * (np.clip(smoothstep(0.05, 0.5, stain) * 0.35 + smoothstep(0.065, 0.0, p[:, 2] + soft * 0.02) * 0.45, 0, 0.7))[:, None]
    if shape == "written":
        # Lines of a letter, too small to read.
        row = p[:, 2] * 115 + p[:, 0] * 14
        line = smoothstep(0.30, 0.16, np.abs(row - np.round(row)))
        words = smoothstep(-0.02, 0.08, fractal(np.c_[p[:, 0] * 42, np.round(row) * 3.7, np.sign(p[:, 1]) * 9], seed + 5, 2) + 0.06)
        strokes = smoothstep(-0.1, 0.25, fractal(np.c_[p[:, 0] * 330, row * 2.2, np.sign(p[:, 1]) * 5], seed + 6, 2))
        ink = line * words * strokes * smoothstep(0.035, 0.05, p[:, 2])
        colour += (linear("#4b5066") - colour) * (ink * 0.75)[:, None]
    colour += (linear("#b8a684") - colour) * (crease * 0.35)[:, None]
    relief = soft * 0.0016 + fibre * 0.00025 - crease * 0.0009
    # Paper is never quite flat, on either side of it alike.
    wave = np.c_[fractal(p * 6 + 3, seed + 8, 2), fractal(p * 6 + 9, seed + 9, 2), fractal(p * 6 + 15, seed + 10, 2)] * 0.006
    return finish(obj, p + wave + out * (relief * 0.35)[:, None], colour)


run(FAMILIES, detailed, away=1.5)
