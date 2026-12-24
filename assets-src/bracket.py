"""
Dark, rotting wood with shelves of bracket fungus in cream and ochre.

  python3 assets-src/build.py wood-fungus
"""
import math
import os
import sys

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import kit  # noqa: E402
from kit import fractal, linear, run, smoothstep  # noqa: E402
from limbs import Limb, dressed, face, grown, mix, mossy, ramp, reach, soiled, wrapped  # noqa: E402
from solids import carve, common, cut, finish, join  # noqa: E402

FAMILIES = [
    {"kind": "wood", "look": "fungus", "label": "Bracket fungus log", "shapes": ["standing", "fallen"], "triangles": 3490, "cage": 0.008, "quality": 80},
]

SHAPES = {
    "standing": dict(
        limbs=[
            [(-0.02, 0.0, -0.07, 0.128), (-0.02, 0.0, 0.05, 0.108), (0.0, 0.0, 0.25, 0.092), (0.022, 0.0, 0.50, 0.082), (0.012, 0.01, 0.86, 0.072)],
            [(0.03, 0.0, 0.47, 0.044), (0.105, -0.01, 0.56, 0.034), (0.135, -0.02, 0.64, 0.028)],
            [(-0.02, 0.0, 0.05, 0.060), (-0.13, -0.05, 0.02, 0.040), (-0.22, -0.07, -0.045, 0.018)],
            [(0.0, 0.0, 0.05, 0.060), (0.10, -0.08, 0.015, 0.038), (0.16, -0.14, -0.045, 0.016)],
            [(0.0, 0.0, 0.05, 0.060), (0.09, 0.09, 0.015, 0.038), (0.16, 0.13, -0.045, 0.016)],
        ],
        # Each shelf: which limb, how far along it, which way it looks (degrees, 0 is to the right and -90 to the front), its width and how far it stands out.
        shelves=[
            (0.20, -118, 0.070, 0.085), (0.262, -104, 0.092, 0.105), (0.325, -122, 0.074, 0.088), (0.375, -98, 0.050, 0.058),
            (0.435, -40, 0.060, 0.072), (0.490, -52, 0.080, 0.092), (0.550, -36, 0.056, 0.064),
            (0.545, -132, 0.050, 0.058), (0.600, -118, 0.066, 0.076),
            (0.30, 35, 0.066, 0.076), (0.355, 50, 0.050, 0.058), (0.50, 120, 0.074, 0.084), (0.56, 105, 0.052, 0.060),
        ],
    ),
    "fallen": dict(
        limbs=[
            [(-0.52, 0.05, 0.085, 0.132), (-0.25, 0.02, 0.09, 0.122), (0.05, 0.0, 0.09, 0.116), (0.30, 0.01, 0.085, 0.104), (0.53, 0.03, 0.08, 0.094)],
            [(0.17, 0.02, 0.12, 0.052), (0.23, 0.06, 0.23, 0.038), (0.25, 0.07, 0.31, 0.031)],
        ],
        shelves=[
            (0.10, -92, 0.062, 0.076, 0.10), (0.17, -88, 0.088, 0.105, 0.045), (0.24, -90, 0.072, 0.086, 0.105), (0.215, -90, 0.050, 0.060, 0.155),
            (0.45, -90, 0.052, 0.064, 0.075), (0.53, -92, 0.080, 0.096, 0.11), (0.61, -88, 0.066, 0.080, 0.055), (0.56, -91, 0.053, 0.062, 0.158),
            (0.85, -89, 0.063, 0.075, 0.078), (0.925, -92, 0.044, 0.054, 0.125),
            (0.33, 90, 0.076, 0.088, 0.09), (0.42, 90, 0.056, 0.064, 0.13), (0.78, 90, 0.066, 0.076, 0.075),
        ],
    ),
}


class Shelf:
    """Half a round plate, thick where it holds on and thin at its wavy edge."""

    def __init__(self, at, toward, wide, far, seed):
        random = np.random.default_rng(seed)
        self.at, self.wide, self.far = np.array(at), wide, far
        self.toward = np.array([np.cos(toward), np.sin(toward), 0])
        self.side = np.array([-np.sin(toward), np.cos(toward), 0])
        self.thick = 0.30 * wide * random.uniform(0.85, 1.15)
        self.lean, self.phase = random.uniform(-0.24, 0.24), random.uniform(0, 6)

    def measure(self, p):
        q = p - self.at
        u, v = q @ self.toward, q @ self.side
        z = q[:, 2] - v * self.lean
        turn = np.arctan2(v / self.wide, u / self.far)
        edge = 1 + 0.040 * np.sin(turn * 3 + self.phase) + 0.018 * np.sin(turn * 7 + self.phase * 2)
        rho = np.hypot(u / self.far, v / self.wide) / edge
        within = np.clip(rho, 0, 1)
        # Domed above, with a lip that turns down a little, and hollowed below.
        top = self.thick * (0.75 * (1 - within**1.7)) - 0.10 * self.thick * within + 0.02 * self.thick * np.cos(within * 30)
        under = -self.thick * (0.62 * (1 - within) ** 0.8) - 0.0085 - 0.12 * self.thick * within
        return rho, z - top, under - z, turn

    def solid(self, p):
        rho, above, below_, _ = self.measure(p)
        near = min(self.wide, self.far)
        return np.maximum.reduce([above * 0.75, below_ * 0.8, (rho - 1) * near * 0.85])


# Whether points are on a shelf, once a model is made.
on_shelf = None
plainly = kit.simplified


def simplified(high, name, triangles):
    """
    As in the kit, but shelves and wood get their own parts of the texture. Laid
    out together, a shelf can lie over the bark behind it, and takes its colour.
    """
    low = plainly(high, name, triangles)
    mesh = low.data
    middles = np.array([face.center for face in mesh.polygons])
    shelf = on_shelf(middles)
    corners = np.repeat(shelf, [face.loop_total for face in mesh.polygons])
    for group, start, size in ((~shelf, 0.0, 0.70), (shelf, 0.705, 0.295)):
        # By face, or the faces between chosen corners would be chosen too.
        bpy.context.tool_settings.mesh_select_mode = (False, False, True)
        mesh.vertices.foreach_set("select", np.zeros(len(mesh.vertices), bool))
        mesh.edges.foreach_set("select", np.zeros(len(mesh.edges), bool))
        mesh.polygons.foreach_set("select", group)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.012)
        bpy.ops.object.mode_set(mode="OBJECT")
        layout = mesh.uv_layers.active
        at = np.empty(len(mesh.loops) * 2)
        layout.data.foreach_get("uv", at)
        at = at.reshape(-1, 2)
        mine = corners if start else ~corners
        at[mine, 1] = start + at[mine, 1] * size
        layout.data.foreach_set("uv", at.ravel())
    return low


kit.simplified = simplified


def detailed(look, shape, draft):
    global on_shelf
    plan, seed = SHAPES[shape], 401 if shape == "standing" else 423
    standing = shape == "standing"
    limbs = [Limb(points, slant=(0.15, 0.2) if not standing else (0, 0)) for points in plan["limbs"]]
    trunk = limbs[0]
    shelves = []
    for n, (along, toward, wide, far, *high) in enumerate(plan["shelves"]):
        i = int(np.searchsorted(trunk.along, along + (0.07 if standing else 0)))
        toward = np.radians(toward)
        centre, radius = trunk.centre[i], trunk.radius[i]
        if standing:
            at = centre + np.array([np.cos(toward), np.sin(toward), 0]) * radius * 0.80
        else:
            z = high[0]
            out = np.sqrt(max(radius**2 - (z - centre[2]) ** 2, 0.0004)) * 0.86
            at = np.array([centre[0], centre[1] + np.sign(np.sin(toward)) * out, z])
        shelves.append(Shelf(at, toward, wide, far, seed + n))

    body = grown(limbs, 0.03)
    if standing:
        def lid(p):
            angle = np.arctan2(p[:, 1] - 0.01, p[:, 0] - 0.012)
            grain = np.stack([p[:, 0] * 48, p[:, 1] * 48, p[:, 0] * 0], -1)
            rough = fractal(grain, seed + 1, 3)
            teeth = np.abs(((angle * 1.27 + 0.2 + rough * 0.25) % 1) * 2 - 1)
            return (p[:, 2] - 0.70 - 0.055 * np.cos(angle - 2.2) - 0.09 * teeth - 0.05 * rough) * 0.45

        core = Limb([(0.02, 0.0, 0.56, 0.026), (0.016, 0.008, 0.66, 0.042), (0.012, 0.01, 0.90, 0.048)])
        body = common(body, lid, soft=0.004)
    else:
        # Rotted hollow from the thick end.
        core = Limb([(-0.60, 0.055, 0.09, 0.092), (-0.45, 0.045, 0.092, 0.082), (-0.30, 0.03, 0.095, 0.045), (-0.22, 0.02, 0.095, 0.010)])
    rag = lambda p: core.solid(p) + fractal(p * 24, seed + 2, 2) * 0.014
    body = cut(body, rag, soft=0.010)
    low, high = reach(limbs, 0.02)
    for s in shelves:
        low, high = np.minimum(low, s.at - s.far - 0.01), np.maximum(high, s.at + s.far + 0.01)
    low[2], high[2] = -0.06, min(high[2], 0.90)
    obj, p, out = carve(join(body, *[s.solid for s in shelves], soft=0.008), low, high, 0.0042, 1 if draft else 2, draft)
    hole = smoothstep(0.004, -0.004, rag(p) - 0.004)
    if standing:
        hole = np.maximum(hole, smoothstep(-0.012, -0.003, lid(p)) * 0.9)

    def bark(k, m, p, out):
        here = seed + k * 37
        q = wrapped(m, 0.6, 1, 0.2)
        warp = np.stack([fractal(q * 14 + 7 * j, here + j, 2) for j in range(3)], -1) * 0.016
        plates = fractal((np.c_[q[:, :2], q[:, 2] / 3.2] + warp) * 24, here + 3, 3, ridged=True)
        furrow = smoothstep(0.05, 0.6, plates)
        flake = fractal(np.c_[q[:, :2] * 66, q[:, 2] * 40], here + 5, 3)
        # Where bark has fallen off, the wood is red-brown and breaks into little blocks.
        bare = smoothstep(0.10, 0.15, fractal(q * np.array([7, 7, 4.5]), here + 6, 4) - 0.02)
        block = np.maximum(
            smoothstep(0.55, 0.88, fractal(np.c_[q[:, :2] * 26, q[:, 2] * 5], here + 8, 2, ridged=True)),
            smoothstep(0.62, 0.90, fractal(np.c_[q[:, :2] * 6, q[:, 2] * 34], here + 9, 2, ridged=True)),
        )
        strand = fractal(np.c_[q[:, :2] * 80, q[:, 2] * 12], here + 10, 3)
        relief = (-furrow * 0.0080 + flake * 0.0015) * (1 - bare) - bare * (0.006 + block * 0.0045 - strand * 0.0010) + fractal(q * 9, here + 7, 2) * 0.006
        dark = ramp(0.55 - furrow * 0.55 + flake * 0.36 + fractal(q * 7, here + 11, 2) * 0.2, "#17120f", "#3a2d24", "#5f4c3c", "#7a6550")
        red = ramp(0.58 - block * 0.55 + strand * 0.42 + fractal(q * 10, here + 12, 2) * 0.2, "#2a1a12", "#5a3b29", "#835f45")
        # Broken ends: soft wood, darker toward the middle.
        end = face(m, out, 0.02)
        fibre = fractal(p * np.array([30, 85, 85]), here + 13, 3)
        ring = np.sin(m["across"] * m["radius"] * 420 + fractal(p * 14, here + 14, 2) * 3)
        inner = ramp(0.52 + fibre * 0.55 + ring * 0.12 - smoothstep(0.7, 0.2, m["across"]) * 0.25, "#22140d", "#5d3a25", "#94683f", "#b68c5e")
        colour = mix(mix(dark, red, bare), inner, end)
        return relief * np.clip(m["radius"] / 0.09, 0.4, 1) * (1 - end) + end * (fibre * 0.007 + ring * 0.0012), colour

    relief, colour, _ = dressed(limbs, p, out, bark, 0.010)
    crumb = fractal(np.c_[p * (np.array([60, 60, 16]) if standing else np.array([16, 60, 60]))], seed + 208, 3)
    colour = mix(colour, ramp(0.45 + crumb * 0.7, "#1a100b", "#54331f", "#8a5c39"), hole)
    relief += (crumb * 0.005 - relief) * hole
    moss, raised, green = mossy(p, out, seed + 220, -0.12 if not standing else 0.10 - 0.8 * smoothstep(0.05, 0.4, p[:, 2]).mean(), 0.45, 7)
    if standing:
        moss, raised = (x * smoothstep(0.42, 0.10, p[:, 2]) for x in (moss, raised))

    # The shelves: rings of ochre and brown above, a pale edge, and cream below.
    on_shelf = lambda at: np.min([s.solid(at) for s in shelves], 0) < np.min([limb.solid(at) for limb in limbs], 0)
    all_ = np.array([s.solid(p) for s in shelves])
    own, near = np.argmin(all_, 0), all_.min(0)
    fungus = smoothstep(0.0045, 0.0015, near) * smoothstep(-0.007, -0.002, near)
    rho, turn = np.zeros(len(p)), np.zeros(len(p))
    for n, s in enumerate(shelves):
        mine = own == n
        if mine.any():
            r, _, _, t = s.measure(p[mine])
            rho[mine], turn[mine] = r, t + n * 5
    soft_ = fractal(p * 22, seed + 230, 3)
    zone = rho + soft_ * 0.07
    bands = np.sin(zone * 27 + own * 1.7) * 0.5 + 0.5
    upper = ramp(zone * 0.97 + (bands - 0.5) * 0.13, "#4b2f1d", "#6f4325", "#a86f35", "#c2914f", "#ceb27e", "#dccfae")
    upper = mix(upper, ramp(0.5 + fractal(p * 90, seed + 231, 2) * 0.6, "#8a5d32", "#c79c62"), (1 - smoothstep(0.75, 0.9, zone)) * 0.22)
    lower = ramp(0.75 + fractal(p * 150, seed + 232, 1) * 0.35 + soft_ * 0.2 - smoothstep(0.35, 0.0, rho) * 0.4, "#9a8260", "#c8b894", "#dacdb0")
    body_ = mix(lower, upper, smoothstep(-0.15, 0.15, out[:, 2]))
    colour, relief = mix(colour, green, moss * (1 - fungus)), relief * (1 - moss * 0.5) + raised * 0.6
    colour = mix(colour, body_, fungus)
    ridge = (bands - 0.5) * 0.0022 * smoothstep(0, 0.3, out[:, 2]) + soft_ * 0.0022 + np.sin(turn * 26) * 0.0004
    relief += (ridge - relief) * fungus
    drift = fractal(p * 4, seed + 20, 2)[:, None]
    colour *= 1 + drift * np.array([0.08, 0.03, -0.06])
    colour = soiled(colour, p, seed + 90, 0.02, 0.55)
    return finish(obj, p + out * relief[:, None], colour)


run(FAMILIES, detailed, away=2.4)
