"""
Small folk of the storybook jar: figures as if carved and painted by hand.

  nice -n 10 python3 assets-src/build.py ornament-hedgehog ornament-mouse ornament-frog

They look along -y and stand on z = 0. A figure is a list of parts, each a solid
with its own paint. Every point of the surface takes the paint of the part it is
nearest to, and faces are painted on at the end.
"""
import os
import sys

import bpy
import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import chips, fractal, linear, only, roughened, run, smoothstep  # noqa: E402
from solids import ball, box, carve, common, cut, finish, join, moved, prism, ring, rod, tube, turned, turning  # noqa: E402

FAMILIES = [
    {"kind": "ornament", "look": "hedgehog", "label": "Hedgehog", "shapes": ["lantern", "asleep"], "triangles": 3490, "cage": 0.008, "shine": 512, "quality": 76},
    {"kind": "ornament", "look": "mouse", "label": "Mouse", "shapes": ["scarf", "reading", "sipping"], "triangles": 3490, "cage": 0.006, "shine": 512, "quality": 76},
    {"kind": "ornament", "look": "frog", "label": "Frog", "shapes": ["umbrella", "fishing"], "triangles": 3490, "cage": 0.006, "shine": 512, "quality": 76},
    {"kind": "ornament", "look": "tortoise", "label": "Tortoise", "shapes": ["looking", "resting"], "triangles": 3490, "cage": 0.007, "shine": 512, "quality": 76},
    {"kind": "ornament", "look": "molehill", "label": "Molehill", "shapes": ["home", "open"], "triangles": 3000, "cage": 0.008, "shine": 512, "quality": 76},
    {"kind": "ornament", "look": "mole", "label": "Mole", "shapes": ["spade", "peeking", "bulb"], "triangles": 3490, "cage": 0.006, "shine": 512, "quality": 76},
]
SEED = 607
# Where the flame of the hedgehog's lantern is, with z up. The model is turned by TURN about the upright axis.
FLAME = np.array([0.128, -0.082, 0.166])
TURN = 6


def mix(a, b, t):
    a = linear(a) if isinstance(a, str) else a
    b = linear(b) if isinstance(b, str) else b
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def egg(radii, at, axis=(1, 0, 0), degrees=0.0):
    return moved(ball(radii), at, axis, degrees)


def both(solid):
    """The same on the left and on the right."""
    return lambda p: solid(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1))


def spot(p, at, size, soft=0.3):
    """1 within a painted dot, 0 outside."""
    return smoothstep(1 + soft, 1 - soft, np.linalg.norm((p - np.array(at)) / np.array(size), axis=1))


# Paints. Each gives the colour and the relief.


def made_of(paint, rough, worn=None):
    """Says how rough a paint is, and the colour of what shows where it has worn away."""
    paint.rough, paint.worn = rough, worn
    return paint


def cared(paint, care=1.0):
    """Asks for more triangles (1) or fewer (0) where this paint is."""
    paint.care = care
    return paint


def simplified(high, name, triangles):
    """As in kit.py, but the parts that want more care keep more of their shape."""
    low = high.copy()
    low.data = high.data.copy()
    low.name = low.data.name = name
    bpy.context.collection.objects.link(low)
    only(low)
    modifier = low.modifiers.new("fewer", "DECIMATE")
    low.data.calc_loop_triangles()
    modifier.ratio = triangles / len(low.data.loop_triangles)
    modifier.vertex_group, modifier.vertex_group_factor = "fewer", 1.0
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    low.data.color_attributes.remove(low.data.color_attributes["colour"])
    low.vertex_groups.clear()
    low.data.shade_smooth()
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=np.radians(70), island_margin=0.012)
    bpy.ops.object.mode_set(mode="OBJECT")
    return low


kit.simplified = simplified


def brushed(dark, light, stroke=(60, 60, 15), rough=0.0008, seed=0, shine=0.50, worn="#e3d3b4"):
    """Painted clay: small strokes of a brush over the faint flat marks of the tool that shaped it."""

    def paint(p, out):
        lines = fractal(p * np.array(stroke) + fractal(p * 14, SEED + seed, 2)[:, None] * 0.5, SEED + seed + 1, 3)
        broad = fractal(p * 11, SEED + seed + 2, 3)
        marks, own, _ = chips(p * 46, SEED + seed + 3)
        tone = 0.52 + lines * 0.55 + broad * 0.45 + out[:, 2] * 0.14 + (own - 0.5) * 0.16
        return mix(dark, light, tone), lines * rough + marks * 0.0005

    return made_of(paint, shine, worn)


def cloth(dark, light, seed=20, felt=False):
    """Linen with a weave one can see, or felt, which is all short loose hairs."""

    def paint(p, out):
        fold = fractal(p * np.array([26, 26, 9]), SEED + seed, 3)
        if felt:
            hairs = fractal(p * 210 + fractal(p * 60, SEED + seed + 1, 2)[:, None] * 2.0, SEED + seed + 2, 2, ridged=True)
            tufts = fractal(p * 95, SEED + seed + 3, 2)
            weave, height = hairs * 0.30 + tufts * 0.30, hairs * 0.00075 + tufts * 0.00085
        else:
            # Threads run around and down, over and under each other.
            a = np.arctan2(p[:, 0], -p[:, 1]) * 0.075 * 2 * np.pi / 0.0050
            b = p[:, 2] * 2 * np.pi / 0.0050
            weave = np.sin(a) * np.sin(b)
            height = weave * 0.00055
        tone = 0.52 + fold * 0.65 + weave * (0.45 if felt else 0.26) + out[:, 2] * 0.16
        return mix(dark, light, tone), fold * 0.0018 + height

    return made_of(paint, 0.97)


def plain(code, seed=30, vary=0.16, shine=0.6):
    return made_of(lambda p, out: (linear(code) * (1 + vary * fractal(p * 40, SEED + seed, 3))[:, None], np.zeros(len(p))), shine)


def wood(dark="#6a4c33", light="#a98458"):
    return cared(brushed(dark, light, (150, 150, 14), 0.0008, 40, 0.62, "#c9a878"), 0.9)


def stitched(p, colour, relief, along, away, thread, inset=0.0062):
    """A row of running stitches, `inset` from an edge that is `away`, with `along` the way it runs."""
    step = 0.0125
    u = along / step - np.round(along / step)
    dash = np.hypot(np.maximum(np.abs(u) * step - 0.0030, 0), away - inset)
    thread_ = smoothstep(0.0020, 0.0011, dash)
    dent = smoothstep(0.0050, 0.0022, dash) * (1 - thread_)
    colour = mix(mix(colour, "#2f3a33", dent * 0.30), thread, thread_ * 0.92)
    return colour, relief + thread_ * 0.0010 - dent * 0.0007


def eye(at, size, light=0.31):
    """A dark bead with one tiny light in it."""
    at = np.array(at, float)

    def paint(p, out):
        side = np.sign(p[:, 0]) if at[0] else np.ones(len(p))
        q = np.stack([p[:, 0] - side * at[0], p[:, 1] - at[1], p[:, 2] - at[2]], -1) / size
        way = np.array([-0.36, -0.70, 0.46])
        glint = smoothstep(light, light * 0.6, np.linalg.norm(q - way / np.linalg.norm(way) * 0.95, axis=1))
        colour = mix("#1a1411", "#3f2d22", smoothstep(0.1, -0.9, q[:, 2]) * 0.8)
        colour = mix(colour, "#f6ecd8", glint * 0.92)
        return colour, np.zeros(len(p))

    paint.bead = True
    return made_of(paint, 0.30)


def smooth(points, count):
    """A smooth line through a few points."""
    points = np.array(points, float)
    ends = np.vstack([2 * points[0] - points[1], points, 2 * points[-1] - points[-2]])
    at = np.linspace(0, len(points) - 1, count)
    i = np.minimum(at.astype(int), len(points) - 2)
    t = (at - i)[:, None]
    a, b, c, d = (ends[i + k] for k in range(4))
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)


def bend(points, radii):
    """A rod that bends smoothly, for limbs, tails and twigs."""
    line = smooth(np.c_[np.array(points, float), radii], len(points) * 5)
    return tube(line[:, :3], np.maximum(line[:, 3], 0.002))


def fingers(p, relief, colour, mine, at, across, out_, size, count=3, deep=0.0026):
    """Shallow grooves between the fingers or toes of a paw, on the side it points to."""
    across, out_ = np.array(across, float) / np.linalg.norm(across), np.array(out_, float) / np.linalg.norm(out_)
    q = (p - np.array(at)) / size
    u, front = q @ across, smoothstep(0.10, 0.55, q @ out_)
    near = (np.linalg.norm(q, axis=1) < 1.7) & mine
    for k in range(1, count):
        place = (k / count - 0.5) * 1.75
        groove = np.exp(-(((u - place) / 0.105) ** 2)) * front * near
        relief = relief - groove * deep * 1.0
        colour = mix(colour, "#5b4130", groove * 0.32)
    return colour, relief


class Spikes:
    """Short thick spines, each from a root towards a point."""

    def __init__(self, each, thick, thin):
        self.each, self.thick, self.thin = each, thick, thin

    def measure(self, p):
        best, along, own = np.full(len(p), 0.05), np.zeros(len(p)), np.zeros(len(p))
        for k, (a, b, *wide) in enumerate(self.each):
            wide = wide[0] if wide else 1.0
            close = np.flatnonzero(((p - (a + b) / 2) ** 2).sum(-1) < (np.linalg.norm(b - a) / 2 + self.thick + 0.012) ** 2)
            if not len(close):
                continue
            q = p[close]
            t = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
            d = np.linalg.norm(q - a - t[:, None] * (b - a), axis=1) - (self.thick * wide + (self.thin - self.thick * wide) * t)
            wins = d < best[close]
            best[close[wins]], along[close[wins]], own[close[wins]] = d[wins], t[wins], k
        return best, along, own

    def __call__(self, p):
        return self.measure(p)[0]


def spiny(spikes):
    def paint(p, out):
        _, along, own = spikes.measure(p)
        lines = fractal(p * 90, SEED + 50, 2)
        tone = np.sin(own * 12.9) * 0.12
        colour = mix("#3f2d21", "#7c5b40", along * 1.05 + 0.12 + lines * 0.25 + tone)
        return mix(colour, "#d9bf94", smoothstep(0.58, 0.92, along + tone * 0.6)), lines * 0.0004

    return made_of(paint, 0.70)


def bristled(half, at, count, long, flow, keep, share=lambda root: 1.0):
    """Spines all over an egg, lying back along `flow`, wherever `keep` allows."""
    half, at = np.array(half, float), np.array(at, float)
    random = np.random.default_rng(SEED + 7)
    each = []
    for k in range(count):
        z = 1 - (2 * k + 1) / count
        a = k * 2.39996
        d = np.array([np.sqrt(1 - z * z) * np.cos(a), np.sqrt(1 - z * z) * np.sin(a), z]) + random.normal(size=3) * 0.03
        d /= np.linalg.norm(d)
        root = at + d * half * 0.97
        if not keep(root, d) or not share(root):
            continue
        out = d / half
        way = out / np.linalg.norm(out) * 0.62 + np.array(flow(root, d)) + random.normal(size=3) * 0.08
        each.append((root, root + way / np.linalg.norm(way) * long * share(root) * random.uniform(0.85, 1.15)))
    return Spikes(each, 0.0148, 0.0026)


def tuft(half, at, line, flow, avoid=(), seed=8, top=1.80):
    """
    Small spines that run down onto a head and end in an uneven line. `line` says
    how high it is, from 0 to 1 of the head, for each place from side to side.
    """
    half, at, random = np.array(half, float), np.array(at, float), np.random.default_rng(SEED + seed)
    each = []
    for row in range(8):
        for x in np.arange(-0.90, 0.91, 0.27) + (row % 2) * 0.135:
            x = x + random.normal() * 0.018
            wide = np.sqrt(max(1 - x * x, 0.0))
            low = line(np.array([x]))[0] / max(wide, 0.01)
            if abs(x) > 0.93 or low > 0.95:
                continue
            # Up from the edge, over the top, and a little way down behind, where the others begin.
            rise = np.arcsin(low) + 0.10 + row * 0.255 + random.normal() * 0.015
            if rise > top:
                continue
            d = np.array([x, -wide * np.cos(rise), wide * np.sin(rise)])
            root = at + d * half
            if any(np.linalg.norm(root - centre) < size for centre, size in avoid):
                continue
            out = d / half
            out /= np.linalg.norm(out)
            way = out * 0.62 + np.array([x * 0.33, 0, 0]) + np.array(flow) + random.normal(size=3) * 0.05
            each.append((root - out * 0.002, root + way / np.linalg.norm(way) * (0.0205 + 0.0032 * row) * random.uniform(0.92, 1.10), 0.50 + 0.05 * row))
    return Spikes(each, 0.0148, 0.0026)


def scalp(p, colour, mine, half, at, line):
    """The ground those spines stand on, painted with the same uneven edge."""
    q = (p - np.array(at)) / np.array(half)
    return mix(colour, "#4d3828", smoothstep(-0.06, 0.05, q[:, 2] - line(q[:, 0])) * mine * (np.linalg.norm(q, axis=1) < 1.12) * 0.92)


def figure(parts, low, high, draft, details=None, turn=0.0, fine=0.0022, soil=0.35, floor=-0.016, size=1.0, finer=None, middle=(0, 0)):
    """
    Carves the parts as one, paints each, and adds the painted details. Nothing is kept below `floor`.
    `middle` is where the body is, which becomes the origin, so that a figure can change its pose without jumping aside.
    """
    solids = [solid for solid, _ in parts]
    whole = join(*solids, soft=0.0035)
    obj, p, out = carve(lambda p: np.maximum(whole(p), floor - p[:, 2]), low, high, fine, 1, draft)
    nearest = np.argmin([solid(p) for solid in solids], 0)
    colour, relief, rough = np.zeros_like(p), np.zeros(len(p)), np.full(len(p), 0.9)
    wear, bare = np.zeros(len(p)), np.zeros_like(p)
    for k, (_, paint) in enumerate(parts):
        mine = nearest == k
        if mine.any():
            colour[mine], relief[mine] = paint(p[mine], out[mine])
            rough[mine] = getattr(paint, "rough", 0.7)
            if getattr(paint, "worn", None):
                wear[mine], bare[mine] = 1.0, linear(paint.worn)
    if details:
        colour = details(p, out, colour, nearest)
    if finer:
        colour, relief = finer(p, out, colour, relief, nearest)
    # How sharply the surface bends out or in, felt for a little way to each side.
    reach, side = 0.0055, np.cross(out, [0.31, 0.22, 0.93])
    side /= np.linalg.norm(side, axis=1, keepdims=True)
    other = np.cross(out, side)
    bends = sum(whole(p + way * reach) for way in (side, -side, other, -other)) / 2 / reach**2
    # Dark paint stays in the creases, and thumbs have rubbed the edges.
    # Not around the eyes, or the face would change.
    beads = [solid(p) for solid, paint in parts if getattr(paint, "bead", False)]
    clear = smoothstep(0.003, 0.012, np.min(beads, 0)) if beads else 1.0
    wash = smoothstep(-12, -120, bends) * clear
    colour = mix(colour, linear("#3a2a1e") * 0.6 + colour * 0.4, wash * 0.50)
    rubbed = smoothstep(38, 95, bends) * smoothstep(-0.10, 0.45, fractal(p * 42, SEED + 62, 3)) * wear
    colour = colour + (bare - colour) * (rubbed * 0.42)[:, None]
    # A little unevenness, as in paint that was mixed by hand.
    colour = colour * (1 + fractal(p * 7, SEED + 60, 2) * 0.09)[:, None]
    stain = smoothstep(0.022, -0.006, p[:, 2] + fractal(p * 30, SEED + 61, 2) * 0.010)
    colour = mix(colour, "#5a4433", stain * soil)
    uneven = fractal(p * 34, SEED + 63, 3) * 0.10 * (rough > 0.35) + rubbed * 0.12 + stain * 0.2 + wash * 0.1
    obj = finish(obj, (p + out * relief[:, None] - np.array([*middle, 0])) @ turning((0, 0, 1), turn).T * size, colour)
    # Where the simplified model should keep more of its triangles: on faces and paws, before spines.
    group = obj.vertex_groups.new(name="fewer")
    care = np.array([getattr(paint, "care", 0.45) for _, paint in parts])[nearest]
    for value in np.unique(care):
        # At 1 it is simplified most. At 0 it would not be at all, and the whole would never get small enough.
        group.add(np.flatnonzero(care == value).tolist(), float(1 - 0.8 * value), "REPLACE")
    roughened(obj.data, np.clip(rough + uneven, 0.08, 1))
    return obj


# The hedgehog


def hedgehog_awake(draft):
    coat_half, coat_at = (0.098, 0.088, 0.138), (0, 0.030, 0.158)
    # The spines leave the face and the front free, like a hood and a cloak.
    front = lambda q, d: d[1] > -0.34 - 0.30 * max(d[2] - 0.55, 0) and q[2] > 0.035 and not (d[1] > 0.30 and np.sin(d[0] * 97 + d[2] * 57) > 0.62)
    spines = bristled(coat_half, coat_at, 136, 0.044, lambda q, d: (0, 0.40, -0.18 - 0.35 * (d[2] < 0.3)), front)
    # Higher in the middle, so that the face stays open, and lower at the temples.
    head_half, head_at = (0.066, 0.060, 0.058), (0, -0.030, 0.222)
    line = lambda x: 0.735 - 0.52 * x**2 + 0.045 * np.sin(x * 13 + 0.6) + 0.030 * np.sin(x * 23 + 2.0)
    crown = tuft(head_half, head_at, line, (0, 0.50, 0.55), [(np.array([side * 0.056, -0.040, 0.270]), 0.0265) for side in (-1, 1)])
    coat = common(ball(coat_half, coat_at), lambda p: -0.052 - p[:, 1] - 0.10 * np.clip(p[:, 2] - 0.20, 0, 1), soft=0.02)
    skin = join(
        egg((0.082, 0.074, 0.100), (0, -0.004, 0.106)), egg((0.066, 0.060, 0.058), (0, -0.030, 0.222)),
        rod((0, -0.066, 0.211), (0, -0.118, 0.205), 0.033, 0.0125), soft=0.022,
    )
    # How far a point of the waistcoat is from its nearest edge: the hem, or the opening in front.
    opening = lambda p: np.where(p[:, 1] < 0, (np.abs(p[:, 0]) - 0.004 - 0.55 * np.clip(p[:, 2] - 0.112, 0, 1)) * 0.92, 0.05)
    edge = lambda p: np.minimum(p[:, 2] - 0.052, opening(p))
    vest = cut(
        lambda p: egg((0.082, 0.074, 0.100), (0, -0.004, 0.106))(p) - 0.0065 - 0.0013 * smoothstep(0.0125, 0.0085, edge(p)),
        lambda p: p[:, 2] - 0.052, lambda p: 0.165 - p[:, 2],
        lambda p: np.maximum(np.abs(p[:, 0]) - 0.004 - 0.55 * np.clip(p[:, 2] - 0.112, 0, 1), p[:, 1]), soft=0.004,
    )
    lantern_arm = bend([(0.060, -0.030, 0.158), (0.108, -0.048, 0.172), (0.129, -0.074, 0.220)], [0.023, 0.018, 0.0155])
    other_arm = bend([(-0.062, -0.030, 0.156), (-0.092, -0.058, 0.118), (-0.056, -0.088, 0.106)], [0.023, 0.019, 0.017])
    hands = join(ball(0.0170, (0.128, -0.080, 0.224)), ball(0.0185, (-0.050, -0.090, 0.105)))
    feet = both(egg((0.030, 0.044, 0.020), (0.042, -0.054, 0.006), (0, 0, 1), 12))
    ears = both(egg((0.0215, 0.0100, 0.0215), (0.056, -0.036, 0.270), (0, 1, 0), 24))
    here = lambda solid: lambda p: solid(p - FLAME)
    glass = here(prism(6, 0.0235, -0.025, 0.025, 0.003))
    frame = here(join(
        turned([(0.028, -0.036), (0.031, -0.030), (0.027, -0.024)], 0.002), turned([(0.031, 0.024), (0.028, 0.030), (0.012, 0.043)], 0.002),
        *[rod((np.cos(a) * 0.0255, np.sin(a) * 0.0255, -0.026), (np.cos(a) * 0.0255, np.sin(a) * 0.0255, 0.026), 0.0036) for a in np.arange(6) * np.pi / 3],
        lambda p: np.hypot(np.hypot(p[:, 0], p[:, 2] - 0.050) - 0.0105, p[:, 1]) - 0.0036, soft=0.003,
    ))

    def lit(p, out):
        q = p - FLAME
        glow = np.exp(-((np.hypot(q[:, 0], q[:, 1]) * 0.35 + np.hypot(q[:, 0] * 1.3, (q[:, 2] + 0.003) * 0.8)) / 0.020) ** 2)
        return mix("#e2a24b", "#fff3c4", glow * 1.25), np.zeros(len(p))

    def details(p, out, colour, nearest):
        fur = nearest == 0
        on = lambda at, size, soft=0.3: spot(p, at, size, soft) * fur
        colour = mix(colour, "#8c6a4c", smoothstep(-0.045, 0.0, p[:, 1]) * fur * (p[:, 2] > 0.17) * 0.75)
        colour = scalp(p, colour, fur, head_half, head_at, line)
        colour = mix(colour, "#c98a70", np.maximum(on((0.044, -0.072, 0.200), (0.018, 0.03, 0.014), 0.7), on((-0.044, -0.072, 0.200), (0.018, 0.03, 0.014), 0.7)) * 0.55)
        return colour

    def finer(p, out, colour, relief, nearest):
        colour, relief = fingers(p, relief, colour, nearest == 4, (0.128, -0.080, 0.224), (1, -0.35, 0), (0.1, -1, 0.1), 0.0170)
        colour, relief = fingers(p, relief, colour, nearest == 4, (-0.050, -0.090, 0.105), (0.1, 0, 1), (0.75, -0.65, 0), 0.0185)
        for side in (-1, 1):
            colour, relief = fingers(p, relief, colour, nearest == 5, (side * 0.047, -0.078, 0.008), (1, side * 0.2, 0), (side * 0.2, -1, 0.35), 0.0235)
        sewn = nearest == 2
        c, r_ = colour[sewn], relief[sewn]
        q = p[sewn]
        c, r_ = stitched(q, c, r_, np.arctan2(q[:, 0], -q[:, 1]) * 0.082, q[:, 2] - 0.052, "#bfc0a0")
        c, r_ = stitched(q, c, r_, q[:, 2], opening(q) + 0.03 * (q[:, 2] < 0.066), "#bfc0a0")
        colour[sewn], relief[sewn] = c, r_
        return colour, relief

    parts = [
        (skin, cared(brushed("#c9ab83", "#ecd9b7", seed=70), 0.7)), (join(coat, spines, soft=0.004), cared(spiny(spines), 0.0)),
        (vest, cloth("#4f6257", "#7d907c", felt=True)), (join(lantern_arm, other_arm), brushed("#a98560", "#cfb088", seed=74)), (hands, cared(brushed("#a67c58", "#c99f77", seed=75))), (feet, cared(brushed("#8f6a4b", "#b98e68", seed=76))),
        (ears, cared(brushed("#8a674a", "#b48a67", seed=77), 1.19)), (ball(0.0150, (0, -0.127, 0.209)), cared(eye((0, -0.127, 0.209), 0.0150, light=0.22))),
        (both(ball(0.0118, (0.0310, -0.0835, 0.2335))), cared(eye((0.0310, -0.0835, 0.2335), 0.0118))),
        (join(ball(0.0058, (0, -0.0855, 0.108)), ball(0.0058, (0, -0.0790, 0.078))), cared(plain("#c9a35e", shine=0.36))),
        (glass, made_of(lit, 0.24)), (frame, brushed("#3f3a34", "#6d6253", seed=80, shine=0.40, worn="#8d7f6a")),
        (crown, cared(spiny(crown), 0.30)),
    ]
    return figure(parts, (-0.15, -0.16, -0.025), (0.18, 0.17, 0.335), draft, details, TURN, fine=0.0022, finer=finer)


def hedgehog_asleep(draft):
    half, at = (0.128, 0.108, 0.086), (0.012, 0.018, 0.072)
    face = lambda q, d: not (d[1] < -0.30 and d[2] < 0.22) and q[2] > 0.008
    coat = ball(half, at)
    skin = join(
        egg((0.066, 0.060, 0.058), (-0.050, -0.070, 0.058)), rod((-0.020, -0.100, 0.046), (0.034, -0.124, 0.030), 0.031, 0.0125),
        egg((0.062, 0.030, 0.034), (0.050, -0.076, 0.030)), soft=0.022,
    )
    paws = join(egg((0.026, 0.017, 0.015), (0.022, -0.120, 0.008), (0, 0, 1), -20), egg((0.030, 0.018, 0.017), (0.088, -0.092, 0.012), (0, 0, 1), 30))
    ear = egg((0.0215, 0.0100, 0.0215), (-0.068, -0.090, 0.114), (0, 1, 0), -18)

    # The waistcoat shows on its flank, between the spines and the leaf.
    flank = join(egg((0.062, 0.030, 0.034), (0.050, -0.076, 0.030)), coat, soft=0.020)
    edge = lambda p: np.minimum.reduce([p[:, 0] - 0.012 - 0.30 * (p[:, 2] - 0.030), 0.112 - p[:, 2] - 0.10 * p[:, 0], -0.020 - p[:, 1], p[:, 2] - 0.016])
    vest = lambda p: np.maximum.reduce([flank(p) - 0.0065 - 0.0013 * smoothstep(0.0125, 0.0085, edge(p)), -0.012 - flank(p), -edge(p)])
    head_half, head_at = (0.066, 0.060, 0.058), (-0.050, -0.070, 0.058)
    line = lambda x: 0.60 - 0.30 * x**2 + 0.05 * np.sin(x * 12 + 1.0) + 0.03 * np.sin(x * 25)
    crown = tuft(head_half, head_at, line, (0.16, 0.42, 0.42), [(np.array([-0.068, -0.090, 0.114]), 0.0255)], 9, 1.35)

    # The leaf lies over the back and bends with it.
    m = turning((0, 0, 1), -24) @ turning((0, 1, 0), 16)
    long = 0.235

    def leaf(p):
        q = (p - np.array([0.044, 0.024, 0.070])) @ m
        s = np.clip(q[:, 0] / long + 0.5, 0, 1)
        wide = 0.074 * np.sin(np.pi * s**0.85) ** 0.72 + 0.0022 * np.cos(q[:, 0] * 260)
        rim = np.maximum(np.abs(q[:, 1]) - wide, np.abs(q[:, 0]) - long / 2)
        height = ball(half, at)(p) - 0.0200 + 0.009 * smoothstep(-0.045, 0.0, rim) - 0.004 * np.cos(q[:, 1] * 40)
        return q, s, rim, height

    # None grow under the leaf, where nobody sees them, or through the face.
    under = lambda root: 0.0 if (leaf(root[None])[2][0] < 0.002 and root[2] > 0.03) or skin(root[None])[0] < 0.016 or edge(root[None])[0] > -0.012 else 1.0
    spines = bristled(half, at, 190, 0.040, lambda q, d: (0.30, 0.22, -0.10), face, under)

    def blanket(p):
        q, s, rim, height = leaf(p)
        # Filled below, so that no light or stray paint gets under it.
        return np.maximum.reduce([height - 0.0048, -0.040 - height, rim * 0.8, 0.035 - p[:, 2]]) * 0.75

    stem = bend([(-0.046, 0.064, 0.142), (-0.084, 0.084, 0.154), (-0.114, 0.096, 0.174)], [0.0078, 0.0068, 0.0074])

    def leafy(p, out):
        q, s, rim, height = leaf(p)
        middle = np.exp(-((q[:, 1] / 0.0034) ** 2))
        side = (q[:, 0] - np.abs(q[:, 1]) * 0.75) / 0.030
        veins = np.exp(-(((np.abs(side - np.round(side)) * 0.030) / 0.0022) ** 2)) * 0.7
        vein = np.maximum(middle, veins)
        broad = fractal(p * 13, SEED + 90, 3)
        colour = mix("#9a6a34", "#c99a4e", 0.5 + broad * 0.9)
        colour = mix(colour, "#8b4f2e", smoothstep(-0.030, 0.0, rim + broad * 0.015) * 0.65)
        return mix(colour, "#e3c585", vein * 0.75), vein * 0.0012

    def details(p, out, colour, nearest):
        fur = nearest == 0
        colour = mix(colour, "#8c6a4c", smoothstep(-0.072, -0.030, p[:, 1] + 0.25 * (p[:, 2] - 0.06)) * fur * 0.7)
        colour = scalp(p, colour, fur, head_half, head_at, line)
        # Shut eyes: one soft arc that hangs down.
        c = np.array([-0.040, 0.0660])
        r = np.hypot(p[:, 0] - c[0], (p[:, 2] - c[1]) * 1.15)
        arc = smoothstep(0.0046, 0.0024, np.abs(r - 0.0145)) * (p[:, 2] < c[1] + 0.001) * fur * (p[:, 1] < -0.09)
        colour = mix(colour, "#c98a70", spot(p, (-0.036, -0.120, 0.040), (0.017, 0.04, 0.012), 0.7) * fur * 0.55)
        return mix(colour, "#2a1d17", arc)

    def finer(p, out, colour, relief, nearest):
        colour, relief = fingers(p, relief, colour, nearest == 2, (0.022, -0.120, 0.008), (0.5, 0.2, 1), (0.85, -0.7, 0), 0.0190)
        colour, relief = fingers(p, relief, colour, nearest == 2, (0.088, -0.092, 0.012), (0.5, 0.4, 1), (0.95, -0.45, 0), 0.0215)
        sewn = nearest == 7
        q, c, r_ = p[sewn], colour[sewn], relief[sewn]
        c, r_ = stitched(q, c, r_, q[:, 2], q[:, 0] - 0.012 - 0.30 * (q[:, 2] - 0.030), "#bfc0a0")
        c, r_ = stitched(q, c, r_, q[:, 0], 0.112 - q[:, 2] - 0.10 * q[:, 0], "#bfc0a0")
        colour[sewn], relief[sewn] = c, r_
        return colour, relief

    parts = [
        (skin, cared(brushed("#c9ab83", "#ecd9b7", seed=70), 0.7)), (join(coat, spines, soft=0.004), cared(spiny(spines), 0.0)), (paws, cared(brushed("#a67c58", "#c99f77", seed=75))),
        (ear, cared(brushed("#8a674a", "#b48a67", seed=77), 1.19)), (ball(0.0150, (0.044, -0.128, 0.032)), cared(eye((0.044, -0.128, 0.032), 0.0150, light=0.22))),
        (join(blanket, stem, soft=0.004), made_of(leafy, 0.72)),
        (crown, cared(spiny(crown), 0.30)),
        (vest, cloth("#4f6257", "#7d907c", felt=True)),
    ]
    return figure(parts, (-0.17, -0.155, -0.025), (0.20, 0.175, 0.215), draft, details, -4, finer=finer, middle=(0.012, 0.005))


# The mouse


def mouse_head(at, nod=0.0):
    """Gives the parts of the head, and a way to say where something on it is. The head is made around the origin."""
    at, m = np.array(at, float), turning((1, 0, 0), nod)
    put = lambda solid: lambda p: solid((p - at) @ m)
    skull = put(join(egg((0.064, 0.060, 0.056), (0, 0, 0)), rod((0, -0.036, -0.012), (0, -0.088, -0.019), 0.036, 0.0130), soft=0.024))
    # Thin saucers, hollow in front.
    ear = moved(cut(ball((0.045, 0.0165, 0.045)), ball((0.036, 0.0150, 0.036), (0, -0.0150, 0)), soft=0.004), (0.058, 0.014, 0.060), (0, 0, 1), 14)
    ears = put(both(ear))

    def ear_paint(p, out):
        q = (p - at) @ m
        inner = smoothstep(0.041, 0.034, np.linalg.norm(np.stack([np.abs(q[:, 0]) - 0.058, q[:, 2] - 0.060], -1), axis=1)) * (q[:, 1] < 0.0255) * (out @ m[:, 1] < 0.2)
        colour, relief = brushed("#8d7763", "#b59c81", seed=101)(p, out)
        return mix(colour, "#d6a48e", inner * 0.85), relief

    def bead(solid_at, size):
        inner = eye(solid_at, size)
        bead_ = made_of(lambda p, out: inner((p - at) @ m, out @ m), 0.30)
        bead_.bead = True
        return cared(bead_)

    nose, look = (0, -0.098, -0.016), (0.0300, -0.0530, 0.0100)
    parts = [
        (skull, cared(brushed("#927a64", "#bfa688", seed=100), 0.7)), (ears, cared(made_of(ear_paint, 0.54, "#e3d3b4"), 0.9)),
        (put(ball(0.0098, nose)), cared(brushed("#8c544a", "#b2766a", seed=102, shine=0.34, worn=None))), (put(both(ball(0.0118, look))), bead(look, 0.0118)),
    ]

    def paint(p, colour, nearest, index):
        q, fur = (p - at) @ m, nearest == index
        pale = smoothstep(0.004, -0.014, q[:, 2] - 0.25 * (q[:, 1] + 0.06)) * smoothstep(-0.018, -0.040, q[:, 1])
        colour = mix(colour, "#e9dabd", pale * fur * 0.85)
        cheeks = np.maximum(spot(q, (0.041, -0.044, -0.017), (0.015, 0.03, 0.012), 0.7), spot(q, (-0.041, -0.044, -0.017), (0.015, 0.03, 0.012), 0.7))
        return mix(colour, "#cf8d78", cheeks * fur * 0.5)

    return parts, paint


def scarf(up=0.0, forward=0.0, turn=0.0, swing=10.0, push=0.0):
    """
    The mouse's knitted scarf: twice around the neck, with one end hanging down.
    It is moved `up` and `forward` with the neck, and turned about it to bring
    the end to another side, where it stands out by `swing` and starts `push` further out.
    """
    centre, m = np.array([0, -0.004, 0.150]), turning((0, 0, 1), turn)
    into = lambda p: (p - centre - np.array([0, -forward, up])) @ m + centre
    wrap = join(ring(0.047, 0.0200, (0, -0.004, 0.168)), ring(0.050, 0.0170, (0, -0.004, 0.150)), soft=0.006)
    longer = push * 0.75
    end = join(box((0.0185, 0.0080, 0.044 + longer), (0, 0, -0.040 + longer), 0.007), *[rod((x, 0, -0.082), (x * 1.1, -0.001, -0.095), 0.0052) for x in (-0.0125, 0, 0.0125)], soft=0.003)
    hanging = moved(moved(end, (0, 0, 0), (1, 0, 0), -swing), (-0.030, -0.064 - push, 0.158), (0, 1, 0), 8)
    whole = join(wrap, hanging, soft=0.003)

    def paint(p, out):
        """Wool in rows of small v-shaped stitches."""
        p = into(p)
        a = np.arctan2(p[:, 0] - centre[0], -(p[:, 1] - centre[1]))
        slope = np.abs((a * 19 / np.pi) % 1 - 0.5)
        stitch = np.cos(2 * np.pi * ((p[:, 2] - centre[2]) / 0.0092 + slope * 1.1)) * 0.5 + 0.5
        groove = smoothstep(0.10, 0.0, slope)
        band = np.where(p[:, 2] < 0.135, smoothstep(0.3, 0.5, np.cos(p[:, 2] * 2 * np.pi / 0.032 + 1.2)), smoothstep(0.55, 0.75, np.cos(a * 4 + 0.6)))
        colour = mix(mix("#8a4038", "#b8655a", 0.25 + stitch * 0.75), mix("#cbb88f", "#efe2c2", 0.25 + stitch * 0.75), band)
        return mix(colour, "#5b2a28", (1 - stitch) * groove * 0.4), stitch * 0.0022 - groove * 0.0010 + fractal(p * 230, SEED + 106, 2) * 0.0003

    return lambda p: whole(into(p)), cared(made_of(paint, 0.97), 1.0)


def pale_belly(p, colour, mine, height):
    """The light front that every mouse has."""
    belly = smoothstep(1.15, 0.75, np.hypot(p[:, 0] / 0.046, (p[:, 2] - height) / 0.070)) * mine
    return mix(colour, "#e9dabd", belly * 0.85)


def mouse_scarf(draft):
    head, face = mouse_head((0, -0.012, 0.220), 0)
    body = join(egg((0.070, 0.064, 0.086), (0, 0.004, 0.090)), egg((0.052, 0.050, 0.060), (0, 0.000, 0.138)), soft=0.02)
    arm = bend([(0.050, -0.020, 0.142), (0.084, -0.042, 0.112), (0.090, -0.070, 0.122)], [0.0195, 0.0165, 0.0150])
    rest = bend([(-0.050, -0.020, 0.142), (-0.080, -0.036, 0.102), (-0.050, -0.066, 0.086)], [0.0195, 0.0165, 0.0150])
    hands = join(ball(0.0170, (0.091, -0.074, 0.124)), ball(0.0160, (-0.045, -0.069, 0.085)))
    feet = both(egg((0.025, 0.044, 0.016), (0.036, -0.046, 0.004), (0, 0, 1), 10))
    tail = bend([(0.0, 0.055, 0.030), (-0.052, 0.084, 0.016), (-0.100, 0.076, 0.015), (-0.131, 0.048, 0.030), (-0.141, 0.016, 0.058), (-0.137, -0.004, 0.093)], [0.013, 0.0110, 0.0096, 0.0086, 0.0076, 0.0066])
    stick = bend([(0.098, -0.092, -0.03), (0.094, -0.084, 0.080), (0.099, -0.086, 0.180)], [0.0066, 0.0070, 0.0074])
    knob = join(ball((0.0125, 0.0125, 0.0105), (0.100, -0.086, 0.186)), ball(0.0062, (0.105, -0.092, 0.060)), soft=0.006)
    fur = cared(brushed("#927a64", "#bfa688", seed=100), 0.6)

    def details(p, out, colour, nearest):
        colour = face(p, colour, nearest, 0)
        return pale_belly(p, colour, (p[:, 1] < -0.02) * (nearest == 4), 0.080)

    def finer(p, out, colour, relief, nearest):
        colour, relief = fingers(p, relief, colour, nearest == 6, (0.091, -0.074, 0.124), (0, 0.2, 1), (-0.2, -1, 0), 0.0170)
        colour, relief = fingers(p, relief, colour, nearest == 6, (-0.045, -0.069, 0.085), (0.1, 0, 1), (0.7, -0.7, 0), 0.0160)
        for side in (-1, 1):
            colour, relief = fingers(p, relief, colour, nearest == 7, (side * 0.040, -0.070, 0.006), (1, side * 0.17, 0), (side * 0.17, -1, 0.35), 0.0210)
        return colour, relief

    parts = head + [
        (body, fur), (join(arm, rest), fur), (hands, cared(brushed("#b98a76", "#d9ae98", seed=104))), (feet, cared(brushed("#b98a76", "#d9ae98", seed=104))), (tail, cared(brushed("#a9806e", "#cda290", seed=105), 0.9)),
        (join(stick, knob, soft=0.004), wood()), scarf(),
    ]
    return figure(parts, (-0.155, -0.135, -0.025), (0.125, 0.115, 0.335), draft, details, 5, finer=finer)


def mouse_reading(draft):
    head, face = mouse_head((0, -0.004, 0.238), 13)
    pebble = lambda p: egg((0.104, 0.090, 0.056), (0.004, 0.022, 0.026))(p) + fractal(p * 9, SEED + 110, 2) * 0.008
    body = join(egg((0.070, 0.064, 0.076), (0, 0.022, 0.132)), egg((0.052, 0.050, 0.052), (0, 0.012, 0.172)), soft=0.02)
    legs = both(bend([(0.036, -0.012, 0.094), (0.052, -0.070, 0.100), (0.046, -0.092, 0.050)], [0.0240, 0.0200, 0.0150]))
    feet = both(egg((0.0190, 0.0330, 0.0150), (0.047, -0.106, 0.036), (1, 0, 0), 28))
    arms = both(bend([(0.054, -0.002, 0.172), (0.082, -0.034, 0.148), (0.066, -0.062, 0.150)], [0.0200, 0.0170, 0.0145]))
    hands = both(ball(0.0150, (0.057, -0.094, 0.143)))
    tail = bend([(0.02, 0.080, 0.085), (0.070, 0.105, 0.050), (0.118, 0.080, 0.012), (0.138, 0.030, 0.008), (0.126, -0.018, 0.014)], [0.013, 0.0110, 0.0096, 0.0084, 0.0068])
    # The open book leans towards the reader. Its two halves meet in a shallow v.
    at, lean = np.array([0, -0.108, 0.140]), turning((1, 0, 0), -38)

    def halves(half, off):
        page = moved(box(half, (half[0] + 0.001, off, 0), 0.0022), (0, 0, 0), (0, 0, 1), 16)
        solid = both(page)
        return lambda p: solid((p - at) @ lean)

    cover, pages = halves((0.0450, 0.0036, 0.0400), -0.0052), halves((0.0410, 0.0046, 0.0360), 0.0022)

    def bound(p, out):
        q = (p - at) @ lean
        colour, relief = cloth("#4d6a5c", "#7b947a", 112)(p, out)
        # A small pale leaf is pressed into the front.
        u, v = q[:, 0] - 0.0235, q[:, 2]
        w = 0.0105 * np.sin(np.pi * np.clip((v + 0.020) / 0.040, 0, 1))
        leaf = smoothstep(0.0012, -0.0012, np.abs(u) - w) * (q[:, 1] < 0) * smoothstep(0.0010, 0.0018, np.abs(u))
        edge = smoothstep(0.0345, 0.0355, np.abs(v)) * smoothstep(0.0390, 0.0375, np.abs(v)) * (q[:, 1] < 0)
        return mix(colour, "#dcc68c", np.maximum(leaf, edge * 0.7)), relief * 0.3

    def written(p, out):
        q = (p - at) @ lean
        lines = smoothstep(0.35, 0.6, np.cos(q[:, 2] * 2 * np.pi / 0.0088)) * (np.abs(np.abs(q[:, 0]) - 0.022) < 0.0145) * (np.abs(q[:, 2]) < 0.029) * (q[:, 1] > 0.002)
        return mix(mix("#d8c8a4", "#f3e8cc", 0.6 + fractal(p * 30, SEED + 113, 2)), "#8d7a63", lines * 0.55), np.zeros(len(p))

    def rock(p, out):
        worn, grain = fractal(p * 16, SEED + 114, 4), fractal(p * 95, SEED + 115, 2)
        colour = mix("#6f6c64", "#a8a294", 0.5 + worn * 0.55 + grain * 0.35)
        moss = smoothstep(0.12, 0.42, fractal(p * 13, SEED + 116, 3) + out[:, 2] * 0.10)
        return mix(colour, mix("#4c5c30", "#7e8f4f", 0.5 + grain), moss * 0.8), worn * 0.002 + grain * 0.0005 + moss * 0.0015

    def finer(p, out, colour, relief, nearest):
        for side in (-1, 1):
            colour, relief = fingers(p, relief, colour, nearest == 6, (side * 0.057, -0.094, 0.143), (0, 0.3, 1), (-side * 0.45, -1, 0), 0.0150, deep=0.0017)
            colour, relief = fingers(p, relief, colour, nearest == 6, (side * 0.047, -0.112, 0.046), (1, 0, 0), (0, -0.75, 0.75), 0.0200)
        return colour, relief

    fur = cared(brushed("#927a64", "#bfa688", seed=100), 0.6)
    details = lambda p, out, colour, nearest: pale_belly(p, face(p, colour, nearest, 0), (p[:, 1] < 0) * (nearest == 4), 0.124)
    parts = head + [
        (body, fur), (join(legs, soft=0.0), fur), (join(hands, feet), cared(brushed("#b98a76", "#d9ae98", seed=104))), (tail, cared(brushed("#a9806e", "#cda290", seed=105), 0.9)),
        (arms, fur), (cover, made_of(bound, 0.80)), (pages, made_of(written, 0.92)), (pebble, cared(made_of(rock, 0.86), 0.2)),
        # Its end hangs down the back, out of the way of the book.
        scarf(0.018, -0.008, 222, 12, 0.012),
    ]
    return figure(parts, (-0.125, -0.170, -0.035), (0.155, 0.130, 0.350), draft, details, -8, finer=finer, middle=(0, 0.020))


def mouse_sipping(draft):
    """
    Sits with no seat of its own, for the mushrooms at the tea table. It is flat
    below at height 0. Only the legs go lower, over the edge of what it sits on,
    with the toes up so that they still show when it sits on the ground.
    """
    head, face = mouse_head((0, -0.014, 0.172), 5)
    body = join(egg((0.070, 0.064, 0.076), (0, 0, 0.060)), egg((0.052, 0.050, 0.052), (0, -0.002, 0.102)), soft=0.02)
    seated = lambda solid: lambda p: np.maximum(solid(p), -p[:, 2])
    thighs = both(bend([(0.034, -0.016, 0.028), (0.041, -0.056, 0.031), (0.043, -0.084, 0.022)], [0.0250, 0.0215, 0.0180]))
    shins = both(rod((0.043, -0.085, 0.020), (0.043, -0.098, -0.010), 0.0165, 0.0135))
    feet = both(egg((0.0185, 0.0140, 0.0310), (0.045, -0.110, -0.006), (1, 0, 0), 14))
    arms = both(bend([(0.049, -0.004, 0.114), (0.083, -0.042, 0.1015), (0.045, -0.089, 0.1035)], [0.0190, 0.0155, 0.0140]))
    hands = both(ball(0.0150, (0.0335, -0.099, 0.101)))
    tail = bend([(0.004, 0.050, 0.020), (0.030, 0.082, 0.018), (0.068, 0.088, 0.032), (0.085, 0.080, 0.062), (0.083, 0.076, 0.092), (0.086, 0.073, 0.118)], [0.013, 0.0110, 0.0096, 0.0086, 0.0076, 0.0066])

    # The cup, tipped a little towards the nose.
    at, lean = np.array([0, -0.106, 0.086]), turning((1, 0, 0), -9)
    into = lambda solid: lambda p: solid((p - at) @ lean)
    way = np.radians(-62)
    ear = lambda q: np.hypot(np.hypot(q[:, 0] * np.cos(way) + q[:, 1] * np.sin(way) - 0.0275, q[:, 2] - 0.0190) - 0.0095, -q[:, 0] * np.sin(way) + q[:, 1] * np.cos(way)) - 0.0038
    wall = turned([(0.0120, 0.0), (0.0130, 0.003), (0.0235, 0.013), (0.0270, 0.0350)], 0.0015)
    hollow = turned([(0.0150, 0.016), (0.0212, 0.030), (0.0238, 0.050)])
    cup = into(cut(join(wall, lambda q: np.maximum(ear(q), 0.017 - np.hypot(q[:, 0], q[:, 1])), soft=0.003), hollow))
    tea = into(turned([(0.0190, 0.014), (0.0222, 0.0275)]))

    def china(p, out):
        q = (p - at) @ lean
        round_ = np.hypot(q[:, 0], q[:, 1])
        colour = mix("#ddd2bb", "#f5efe0", 0.6 + fractal(p * 30, SEED + 120, 2))
        outside = (round_ > 0.0225) | (q[:, 2] < 0.020)
        colour = mix(colour, "#56707f", smoothstep(0.0030, 0.0018, np.abs(q[:, 2] - 0.0285)) * outside * 0.9)
        a = np.arctan2(q[:, 1], q[:, 0])
        step = 2 * np.pi / 9
        dots = np.hypot((a - step * np.round(a / step)) * round_, q[:, 2] - 0.0200)
        return mix(colour, "#a5655a", smoothstep(0.0036, 0.0022, dots) * outside * 0.9), np.zeros(len(p))

    fur, paw = cared(brushed("#927a64", "#bfa688", seed=100), 0.6), brushed("#b98a76", "#d9ae98", seed=104)
    details = lambda p, out, colour, nearest: pale_belly(p, face(p, colour, nearest, 0), (p[:, 1] < -0.02) * (nearest == 4), 0.054)
    def finer(p, out, colour, relief, nearest):
        for side in (-1, 1):
            colour, relief = fingers(p, relief, colour, nearest == 7, (side * 0.0335, -0.099, 0.101), (0, 0.25, 1), (-side * 0.75, -0.75, 0), 0.0150, deep=0.0017)
        # What it sits on stays perfectly flat.
        return colour, np.where((p[:, 2] < 0.0012) & (out[:, 2] < -0.6) & (p[:, 1] > -0.075), 0.0, relief)

    parts = head + [
        (seated(body), fur), (join(seated(thighs), shins, soft=0.004), fur), (arms, fur), (join(hands, feet), cared(paw)), (seated(tail), cared(brushed("#a9806e", "#cda290", seed=105), 0.9)),
        (cup, cared(made_of(china, 0.24), 0.9)), (tea, plain("#7a4a2a", shine=0.20)),
        # Its end hangs down the back, clear of the cup.
        scarf(-0.048, 0.002, 222, 16),
    ]
    return figure(parts, (-0.125, -0.150, -0.045), (0.125, 0.115, 0.285), draft, details, 0, soil=0.0, floor=-0.052, finer=finer)


# The frog


GREEN = ("#5c6743", "#8f9767")


def frog_head(at):
    x, y, z = at
    skull = egg((0.082, 0.066, 0.050), at)
    lids = both(ball((0.0265, 0.0255, 0.0255), (x + 0.044, y - 0.012, z + 0.044)))
    look = (0.0480, y - 0.0275, z + 0.0465)
    beads = both(ball(0.0150, look))
    head = join(skull, lids, soft=0.014)

    def paint(p, colour, fur):
        q = p - np.array(at)
        # The mouth is one long calm line, almost level.
        level = -0.0125 - 0.0020 * smoothstep(0.020, 0.044, np.abs(q[:, 0]))
        below = smoothstep(0.002, -0.008, q[:, 2] - level)
        colour = mix(colour, "#dfd7a6", below * smoothstep(0.02, -0.02, q[:, 1]) * fur * 0.90)
        line = smoothstep(0.0030, 0.0014, np.abs(q[:, 2] - level)) * (np.abs(q[:, 0]) < 0.044) * (q[:, 1] < -0.01)
        colour = mix(colour, "#3d4427", line * fur * 0.95)
        cheeks = np.maximum(spot(q, (0.056, -0.042, 0.001), (0.013, 0.03, 0.009), 0.7), spot(q, (-0.056, -0.042, 0.001), (0.013, 0.03, 0.009), 0.7))
        colour = mix(colour, "#c08a66", cheeks * fur * 0.4)
        nostrils = np.maximum(spot(q, (0.0085, -0.064, 0.012), (0.0024, 0.01, 0.0022)), spot(q, (-0.0085, -0.064, 0.012), (0.0024, 0.01, 0.0022)))
        return mix(colour, "#48512f", nostrils * fur * 0.8)

    return head, (beads, cared(eye(look, 0.0150))), paint


def frog_skin(p, out):
    # Like painted ceramic: smooth, with a glaze that is satin and not wet.
    colour, relief = brushed(*GREEN, (34, 34, 26), 0.0005, 130)(p, out)
    spots = smoothstep(0.26, 0.40, fractal(p * 26, SEED + 131, 2)) * smoothstep(-0.1, 0.4, out[:, 2] + out[:, 1])
    return mix(colour, "#4b5c33", spots * 0.6), relief + spots * 0.0010


frog_skin = cared(made_of(frog_skin, 0.47), 0.75)


def webbed(at, turn, size=1.0):
    """A flat foot with three round toes."""
    toes = [rod((0, 0, 0), (np.sin(a) * 0.044, -np.cos(a) * 0.044, -0.002), 0.0110, 0.0095) for a in np.radians((-34, 0, 34))]
    web = lambda p: common(ball((0.036, 0.040, 0.0075), (0, -0.016, 0)))(p)
    return moved(join(*toes, web, soft=0.010), at, (0, 0, 1), turn, size)


FROG = (0.070, 0.062, 0.074)


def jumper(at, sleeves):
    """The frog's knitted jumper, on a body in the middle of `at`. `sleeves` are rods over the upper arms."""
    y, z = at[1], at[2]
    trunk = cut(lambda p: egg(FROG, at)(p) - 0.0080, lambda p: p[:, 2] - z + 0.038, lambda p: z + 0.052 - p[:, 2], soft=0.005)

    def paint(p, out):
        a = np.arctan2(p[:, 0], -(p[:, 1] - y))
        slope = np.abs((a * 7.5) % 1 - 0.5)
        stitch = np.cos(2 * np.pi * ((p[:, 2] - z + 0.128) / 0.0092 + slope * 1.1)) * 0.5 + 0.5
        band = smoothstep(0.62, 0.72, np.cos((p[:, 2] - z - 0.009) * 2 * np.pi / 0.037)) * (np.abs(p[:, 0]) < 0.052)
        return mix(mix("#94703a", "#c9a460", 0.2 + stitch * 0.8), mix("#c4b491", "#eadfc2", 0.2 + stitch * 0.8), band), stitch * 0.0020

    return join(trunk, *sleeves, soft=0.006), cared(made_of(paint, 0.97), 0.6)


def frog_umbrella(draft):
    head, beads, face = frog_head((0, -0.014, 0.166))
    body = egg(FROG, (0, 0.006, 0.082))
    legs = both(join(egg((0.034, 0.040, 0.030), (0.052, -0.002, 0.034)), soft=0.01))
    feet = join(webbed((0.054, -0.030, 0.008), 24), webbed((-0.054, -0.030, 0.008), -24))
    arms = join(bend([(0.056, -0.018, 0.118), (0.092, -0.044, 0.096), (0.092, -0.068, 0.126)], [0.0185, 0.0150, 0.0135]), bend([(-0.056, -0.018, 0.118), (-0.088, -0.042, 0.088), (-0.054, -0.070, 0.078)], [0.0185, 0.0150, 0.0135]))
    hands = join(ball(0.0165, (0.092, -0.071, 0.131)), ball(0.0155, (-0.049, -0.073, 0.077)))
    # A lily leaf, tipped back so that the face stays in the light.
    top, tip = np.array([0.040, 0.012, 0.304]), turning((1, 0, 0), -17) @ turning((0, 1, 0), 7)
    stalk = bend([(0.094, -0.076, 0.072), (0.092, -0.070, 0.135), (0.078, -0.036, 0.225), tuple(top - np.array([0, 0, 0.004]))], [0.0064, 0.0066, 0.0064, 0.0070])

    def pad(p):
        q = (p - top) @ tip
        r, a = np.hypot(q[:, 0], q[:, 1]), np.arctan2(q[:, 1], q[:, 0])
        edge = 0.142 * (1 + 0.025 * np.sin(a * 5 + 1) + 0.018 * np.sin(a * 11))
        # The cut that every lily leaf has, at the back to one side.
        slit = (np.abs((a - 2.2 + np.pi) % (2 * np.pi) - np.pi) - 0.13) * np.maximum(r, 0.004)
        height = q[:, 2] + 1.55 * r**2 + 0.004 * np.sin(a * 5 + 2) * r / 0.14
        return q, r, a, edge, slit, height

    def canopy(p):
        q, r, a, edge, slit, height = pad(p)
        return np.maximum.reduce([np.abs(height) - 0.0050, r - edge, -slit]) * 0.8

    def leafy(p, out):
        q, r, a, edge, slit, height = pad(p)
        ray = (a / (2 * np.pi) * 13) % 1
        gap = np.abs(ray - np.round(ray)) * 2 * np.pi / 13 * np.maximum(r, 0.008)
        vein = smoothstep(0.0032, 0.0012, gap) * smoothstep(0.004, 0.014, r)
        broad = fractal(p * 14, SEED + 140, 3)
        above = out @ tip[:, 2] > 0
        colour = np.where(above[:, None], mix("#54653f", "#8a9560", 0.5 + broad * 0.8), mix("#7c8a5c", "#a5ad7c", 0.5 + broad * 0.6))
        colour = mix(colour, "#a98d4e", smoothstep(0.84, 1.0, r / edge + broad * 0.12) * 0.55)
        return mix(colour, "#c3cb94", vein * 0.65), vein * 0.0011

    def details(p, out, colour, nearest):
        colour = face(p, colour, nearest == 0)
        belly = smoothstep(1.15, 0.75, np.hypot(p[:, 0] / 0.050, (p[:, 2] - 0.074) / 0.058)) * (p[:, 1] < -0.02) * (nearest == 2)
        return mix(colour, "#dfd7a6", belly * 0.9)

    def finer(p, out, colour, relief, nearest):
        colour, relief = fingers(p, relief, colour, nearest == 3, (0.092, -0.071, 0.131), (0, 0.2, 1), (-0.2, -1, 0), 0.0165)
        return fingers(p, relief, colour, nearest == 3, (-0.049, -0.073, 0.077), (0.1, 0, 1), (0.7, -0.7, 0), 0.0155)

    parts = [(head, frog_skin), beads, (join(body, legs, soft=0.012), frog_skin), (join(arms, hands, feet, soft=0.006), frog_skin), jumper((0, 0.006, 0.082), [bend(line, [0.0225, 0.0205, 0.0195]) for line in ([(0.054, -0.016, 0.118), (0.078, -0.034, 0.104), (0.090, -0.046, 0.099)], [(-0.054, -0.016, 0.118), (-0.074, -0.032, 0.100), (-0.086, -0.042, 0.090)])]), (join(canopy, soft=0.0), made_of(leafy, 0.62)), (stalk, cared(brushed("#6d7a48", "#9aa46a", seed=142), 1.0))]
    return figure(parts, (-0.130, -0.165, -0.025), (0.205, 0.170, 0.335), draft, details, 4, finer=finer, middle=(0, 0.006))


def frog_fishing(draft):
    head, beads, face = frog_head((0, -0.010, 0.212))
    body = egg(FROG, (0, 0.016, 0.128))
    thighs = both(bend([(0.052, 0.010, 0.082), (0.094, -0.050, 0.098)], [0.0310, 0.0210]))
    shins = both(bend([(0.094, -0.050, 0.098), (0.074, -0.066, 0.022)], [0.0195, 0.0135]))
    feet = join(webbed((0.074, -0.072, 0.010), 16), webbed((-0.074, -0.072, 0.010), -16))
    arms = join(bend([(0.056, -0.008, 0.158), (0.070, -0.056, 0.128), (0.036, -0.086, 0.130)], [0.0185, 0.0150, 0.0135]), bend([(-0.056, -0.008, 0.158), (-0.066, -0.056, 0.124), (-0.008, -0.088, 0.116)], [0.0185, 0.0150, 0.0135]))
    hands = join(ball(0.0160, (0.034, -0.091, 0.131)), ball(0.0155, (-0.002, -0.093, 0.115)))
    # A slice of a fallen branch to sit on.
    seat = turned([(0.074, -0.04), (0.072, 0.010), (0.070, 0.058)], 0.004)
    log = lambda p: seat(p - np.array([0, 0.028, 0])) + fractal(np.stack([np.arctan2(p[:, 1] - 0.028, p[:, 0]) * 1.6, p[:, 2] * 4, p[:, 0] * 0], -1) * 3, SEED + 150, 2) * 0.006
    twig = bend([(-0.036, -0.086, 0.094), (0.040, -0.098, 0.140), (0.100, -0.124, 0.205), (0.142, -0.150, 0.284)], [0.0082, 0.0074, 0.0062, 0.0050])
    knots = join(rod((0.074, -0.112, 0.174), (0.070, -0.116, 0.196), 0.0056, 0.0044), ball(0.0088, (0.040, -0.098, 0.140)))
    line = tube([(0.142, -0.150, 0.284), (0.145, -0.153, 0.150), (0.146, -0.154, 0.016)], [0.0036, 0.0036, 0.0036])
    float_ = ball((0.0125, 0.0125, 0.0150), (0.146, -0.154, 0.012))
    hat = lambda p: moved(join(turned([(0.058, 0.0), (0.060, 0.004)], 0.0032), turned([(0.034, 0.0), (0.032, 0.022), (0.018, 0.031)], 0.003), soft=0.006), (0.0, 0.010, 0.262), (1, 0, 0), -10)(p)

    def straw(p, out):
        q = p - np.array([0, 0.010, 0.262])
        r = np.hypot(q[:, 0], q[:, 1])
        plait = np.sin((r + np.clip(q[:, 2], 0, 1)) * 2 * np.pi / 0.0085) * 0.5 + 0.5
        across = np.sin(np.arctan2(q[:, 1], q[:, 0]) * 38 + np.round((r + q[:, 2]) / 0.0085) * np.pi)
        colour = mix("#a98a52", "#dcc48a", 0.25 + plait * 0.6 + across * 0.15)
        ribbon = smoothstep(0.0035, 0.0055, q[:, 2] + q[:, 1] * 0.17) * smoothstep(0.0150, 0.0130, q[:, 2] + q[:, 1] * 0.17) * (r < 0.041) * (r > 0.030)
        return mix(colour, "#7c4a3c", ribbon), plait * 0.0010 * (1 - ribbon)

    def bark(p, out):
        a, r = np.arctan2(p[:, 1] - 0.028, p[:, 0]), np.hypot(p[:, 0], p[:, 1] - 0.028)
        furrow = fractal(np.stack([np.cos(a) * 3.2, np.sin(a) * 3.2, p[:, 2] * 9], -1) * 2.4, SEED + 151, 3, ridged=True)
        top = smoothstep(0.7, 0.9, out[:, 2]) * (p[:, 2] > 0.045)
        rings = np.sin(r * 620 + fractal(p * 20, SEED + 152, 2) * 3)
        colour = mix("#4d3a2b", "#8d7155", 0.55 - furrow * 0.7 + fractal(p * 60, SEED + 153, 2) * 0.3)
        moss = smoothstep(0.10, 0.35, fractal(p * 12, SEED + 154, 3)) * (1 - top)
        colour = mix(colour, "#6e7f45", moss * 0.75)
        return mix(colour, mix("#a5804f", "#cfae78", 0.5 + rings * 0.35), top), (-furrow * 0.0035 + moss * 0.0015) * (1 - top)

    def painted_float(p, out):
        return mix("#a8483a", "#efe3c8", smoothstep(0.0125, 0.0145, p[:, 2])), np.zeros(len(p))

    def details(p, out, colour, nearest):
        colour = face(p, colour, nearest == 0)
        belly = smoothstep(1.15, 0.75, np.hypot(p[:, 0] / 0.052, (p[:, 2] - 0.100) / 0.050)) * (p[:, 1] < -0.02) * (nearest == 2)
        return mix(colour, "#dfd7a6", belly * 0.9)

    def finer(p, out, colour, relief, nearest):
        colour, relief = fingers(p, relief, colour, nearest == 3, (0.034, -0.091, 0.131), (0.85, 0, 0.55), (0, -1, 0.2), 0.0160)
        return fingers(p, relief, colour, nearest == 3, (-0.002, -0.093, 0.115), (0.85, 0, 0.55), (0, -1, 0.2), 0.0155)

    parts = [(head, frog_skin), beads, (body, frog_skin), (join(thighs, shins, feet, arms, hands, soft=0.006), frog_skin), jumper((0, 0.016, 0.128), [bend([(0.054, -0.006, 0.160), (0.066, -0.034, 0.142), (0.066, -0.054, 0.130)], [0.0225, 0.0205, 0.0195]), bend([(-0.054, -0.006, 0.160), (-0.066, -0.034, 0.140), (-0.062, -0.056, 0.126)], [0.0225, 0.0205, 0.0195])]),
             (log, cared(made_of(bark, 0.90), 0.3)), (join(twig, knots, soft=0.003), wood()), (line, cared(plain("#d8cdb4", shine=0.85), 1.15)), (float_, cared(made_of(painted_float, 0.34))), (hat, cared(made_of(straw, 0.88), 0.7))]
    return figure(parts, (-0.150, -0.185, -0.035), (0.175, 0.125, 0.315), draft, details, 2, finer=finer, middle=(0, 0.016))


# The tortoise. Its head points along -y, and the whole is turned at the end so that its side shows too.


SHELL = np.array([0.093, 0.111, 0.116])
OLIVE = ("#62664f", "#9b9d82")


def dome(p):
    """The smooth shell with its flared rim, standing on z = 0, before its openings are cut."""
    q = np.stack([p[:, 0], p[:, 1], np.maximum(p[:, 2], 0) * 1.0], -1) / SHELL
    top = np.maximum((np.sum(np.abs(q) ** 2.25, axis=1) ** (1 / 2.25) - 1) * 0.100, -p[:, 2])
    a = np.arctan2(p[:, 1] / 0.121, p[:, 0] / 0.103)
    out = (np.hypot(p[:, 0] / 0.103, p[:, 1] / 0.121) - 1) * 0.110
    rim = np.hypot(out, (p[:, 2] - 0.0135) * 0.90) - 0.0115 - 0.0010 * np.cos(a * 22)
    h = np.maximum(0.024 - np.abs(top - rim), 0) / 0.024
    return np.minimum(top, rim) - h * h * 0.024 / 4


# Where the head and the legs come out.
OPENINGS = join(egg((0.0465, 0.052, 0.044), (0, -0.124, 0.032)), both(egg((0.032, 0.037, 0.034), (0.090, -0.070, 0.008))), both(egg((0.033, 0.037, 0.031), (0.082, 0.080, 0.006))))


def plates():
    """The middles of the large plates, as directions from the middle of the shell: five along the back and four to each side."""
    each = [(0, np.sin(np.radians(a)), np.cos(np.radians(a))) for a in (-66, -34, 0, 34, 66)]
    for side in (-1, 1):
        each += [(side * 0.80, y, z) for y, z in ((-0.66, 0.42), (-0.24, 0.62), (0.24, 0.62), (0.66, 0.42))]
    each = np.array(each)
    return each / np.linalg.norm(each, axis=1, keepdims=True)


PLATES = plates()


def shell_paint(p, out):
    """Ochre and brown plates, each worn pale in its middle, with a row of small ones round the rim."""
    n = p / SHELL
    n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
    n = n + np.stack([fractal(p * 16 + 9 * k, SEED + 160 + k, 2) for k in range(3)], -1) * 0.05
    far = np.sort(np.linalg.norm(n[:, None] - PLATES[None], axis=2), axis=1)
    gap, middle = far[:, 1] - far[:, 0], far[:, 0] / (far[:, 0] + far[:, 1]) * 2
    # The rim has its own plates, below a groove that runs all the way round.
    low = smoothstep(0.036, 0.030, p[:, 2])
    a = np.arctan2(p[:, 1] / 0.121, p[:, 0] / 0.103) * 22 / (2 * np.pi)
    small = np.abs(a - np.round(a - 0.5) - 0.5)
    groove = np.exp(-(((p[:, 2] - 0.033) / 0.0026) ** 2))
    seam = smoothstep(0.10, 0.0, gap) * (1 - low) + smoothstep(0.12, 0.0, 0.5 - small) * low
    seam = np.clip(np.maximum(seam, groove), 0, 1)
    heart = smoothstep(0.86, 0.26, middle) * (1 - low) + smoothstep(0.42, 0.10, small) * low * 0.55
    strokes = fractal(p * np.array([70, 70, 40]), SEED + 164, 3)
    broad, worn = fractal(p * 12, SEED + 165, 3), fractal(p * 38, SEED + 166, 3)
    rings = np.sin(middle * 27 + broad * 1.5) * (1 - low) * (1 - seam)
    colour = mix("#6d482d", "#a67a48", 0.42 + strokes * 0.40 + broad * 0.45 + rings * 0.07 + heart * 0.25)
    colour = mix(colour, "#e0c48d", heart * np.clip(0.62 + worn * 0.9 + strokes * 0.35, 0, 1) * 0.88)
    colour = mix(colour, "#3f2a1b", seam * 0.80)
    # Dark within the openings.
    inside = smoothstep(0.0045, 0.0, np.abs(OPENINGS(p))) * smoothstep(-0.0015, -0.0060, dome(p))
    colour = mix(colour, "#33251a", inside * 0.92)
    bulge = smoothstep(0.0, 0.26, gap) * (1 - low) * 0.0052 - seam * 0.0014 + smoothstep(0.5, 0.2, small) * low * 0.0012
    return colour, (bulge + rings * 0.00030 + strokes * 0.0005) * (1 - inside)


def blanket_at(p):
    """Where a point is on the blanket: along the stripes, across them, and how far above the shell."""
    q = p @ turning((0, 0, 1), 5)
    u = np.arctan2(q[:, 0] / SHELL[0], np.maximum(p[:, 2], 0.001) / SHELL[2]) * 0.103
    v = np.arctan2(q[:, 1] / SHELL[1], np.maximum(p[:, 2], 0.001) / SHELL[2]) * 0.113 - 0.004
    return u, v, dome(p)


def blanket_edge(u, v):
    """How far outside the folded blanket. Its sides are not quite straight."""
    q = np.stack([np.abs(u) - 0.080 - 0.0022 * np.sin(v * 70 + 1), np.abs(v) - 0.047 - 0.0020 * np.sin(u * 52)], -1) + 0.010
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - 0.010


def blanket(p):
    u, v, high = blanket_at(p)
    # Folded in two, soft, and pressed in where the cord goes over it.
    thick = 0.0175 - 0.0065 * np.exp(-((v / 0.011) ** 2)) + 0.0012 * np.sin(u * 60 + v * 45)
    edge = blanket_edge(u, v)
    flat = np.maximum(high - thick, -0.004 - high)
    q = np.stack([edge, flat], -1) + 0.0065
    d = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - 0.0065
    # The line between its two layers, seen from the side.
    return np.where(p[:, 2] > 0.02, d + 0.0022 * np.exp(-(((high - thick * 0.52) / 0.0016) ** 2)) * smoothstep(-0.008, -0.001, edge), 0.05) * 0.85


def woollen(p, out):
    u, v, high = blanket_at(p)
    hairs = fractal(p * 210 + fractal(p * 60, SEED + 170, 2)[:, None] * 2.0, SEED + 171, 2, ridged=True)
    weave = np.sin(u * 2 * np.pi / 0.0052) * np.sin(v * 2 * np.pi / 0.0052)
    fold = fractal(p * 22, SEED + 172, 3)
    tone = 0.52 + weave * 0.22 + hairs * 0.18 + fold * 0.5
    rust, cream, blue = mix("#7c4331", "#aa6c51", tone), mix("#c6b793", "#e9dec4", tone), mix("#56666f", "#84939a", tone)
    w = np.abs(v + fractal(p * 14, SEED + 173, 2) * 0.0015)
    line = lambda low, high_: (smoothstep(low - 0.0008, low + 0.0008, w) * smoothstep(high_ + 0.0008, high_ - 0.0008, w))[:, None]
    colour = rust.copy()
    for low, high_, tint in ((0.0105, 0.0150, cream), (0.0150, 0.0265, blue), (0.0265, 0.0310, cream)):
        colour = colour + (tint - colour) * line(low, high_)
    # Short fringes at both ends.
    end = smoothstep(0.0715, 0.0730, np.abs(u))
    threads = np.sin(v * 2 * np.pi / 0.0056) * 0.5 + 0.5
    colour = colour + (cream * (0.55 + 0.45 * threads)[:, None] - colour) * end[:, None]
    return colour, (weave * 0.00055 + hairs * 0.0005 + fold * 0.0012) * (1 - end) + end * (threads - 0.6) * 0.0022


def cord(p):
    u, v, high = blanket_at(p)
    on = smoothstep(0.004, -0.010, blanket_edge(u, v))
    # Straight across the shell, over its rim and on below.
    across = (p @ turning((0, 0, 1), 5))[:, 1] - 0.004
    return (np.hypot(high - 0.0062 - 0.0072 * on * (p[:, 2] > 0.02), across) - 0.0046) * 0.85


def bow():
    top = np.array([0.004, 0.004, 0.1335])
    loops = join(*[moved(cut(ball((0.0205, 0.0125, 0.0078)), ball((0.0095, 0.0048, 0.02), (0.003 * side, 0, 0))), top + np.array([side * 0.0205, 0.001, 0.0040]), (0, 1, 0), side * 14) for side in (-1, 1)])
    ends = join(bend([top, top + (0.012, -0.014, 0.0035), top + (0.017, -0.030, -0.0045)], [0.0040, 0.0040, 0.0046]), bend([top, top + (-0.010, -0.015, 0.0035), top + (-0.020, -0.027, -0.0035)], [0.0040, 0.0040, 0.0046]))
    return join(loops, ends, ball((0.0082, 0.0078, 0.0070), top + np.array([0, 0, 0.0025])), soft=0.002)


def twisted(p, out):
    turn = np.sin((p[:, 0] * 0.8 + p[:, 2] * 0.8 + p[:, 1] * 1.3) * 2 * np.pi / 0.0068)
    return mix("#8b7147", "#d2ba85", 0.5 + turn * 0.26 + fractal(p * 90, SEED + 175, 2) * 0.3), turn * 0.0005


def tortoise_skin(p, out, deep=1.0):
    """Dusty painted clay, with large soft scales pressed into it, `deep` or hardly at all."""
    colour, relief = brushed(*OLIVE, (40, 40, 30), 0.0005, 180)(p, out)
    _, own, gap = chips(p * 74, SEED + 183)
    scale = smoothstep(0.0, 0.34, gap)
    colour = mix(colour, "#4c4f3b", (1 - scale) * 0.20 * deep)
    return colour * (1 + (own - 0.5) * 0.08 * deep)[:, None], relief + scale * 0.0005 * deep




def tortoise_head(at, turn, awake):
    """The head in its own space, looking along -y. Gives its parts, the way into that space, and its painted face."""
    at = np.array(at, float)
    into = lambda p: (p - at) @ turn
    skull = join(egg((0.0425, 0.0470, 0.0390), (0, 0, 0)), egg((0.0290, 0.0250, 0.0235), (0, -0.0370, -0.0085)), soft=0.020)
    head = lambda p: skull(into(p))
    look, size = np.array([0.0262, -0.0364, 0.0085]), 0.0108
    beads = lambda p: both(ball(size, look))(into(p))
    shine = eye(look, size, light=0.27)
    bead = cared(made_of(lambda p, out: shine(into(p), out @ turn), 0.30))
    bead.bead = True

    def face(p, colour, mine):
        q = into(p)
        front = smoothstep(-0.008, -0.024, q[:, 1]) * mine
        below = smoothstep(0.002, -0.008, q[:, 2] + 0.0170) * front
        colour = mix(colour, "#cfc9a6", below * 0.70)
        level = -0.0160 + 0.0016 * smoothstep(0.008, 0.022, np.abs(q[:, 0])) * awake
        mouth = smoothstep(0.0024, 0.0011, np.abs(q[:, 2] - level)) * smoothstep(0.0225, 0.0200, np.abs(q[:, 0])) * front
        colour = mix(colour, "#33352a", mouth * 0.92)
        nose = np.maximum(spot(q, (0.0060, -0.060, -0.0010), (0.0021, 0.008, 0.0019)), spot(q, (-0.0060, -0.060, -0.0010), (0.0021, 0.008, 0.0019)))
        colour = mix(colour, "#3b3d2f", nose * mine * 0.85)
        cheeks = np.maximum(spot(q, (0.0320, -0.028, -0.0090), (0.0110, 0.02, 0.0080), 0.7), spot(q, (-0.0320, -0.028, -0.0090), (0.0110, 0.02, 0.0080), 0.7))
        colour = mix(colour, "#b98368", cheeks * mine * 0.50)
        if awake:
            return colour
        # Shut eyes, as on the hedgehog: soft arcs that hang down.
        side = np.abs(q[:, 0]) * 0.80 + -q[:, 1] * -0.60
        r = np.hypot((side - 0.0070) * 1.0, q[:, 2] - 0.0100)
        arc = smoothstep(0.0036, 0.0019, np.abs(r - 0.0108)) * (q[:, 2] < 0.0106) * front
        lid = smoothstep(0.0115, 0.0085, r) * front
        colour = mix(colour, "#b3b397", lid * 0.45)
        return mix(colour, "#23231b", arc)

    return head, (beads, bead) if awake else None, face


def tortoise(shape, draft):
    awake = shape == "looking"
    up = 0.043 if awake else -0.002
    lifted = lambda solid: lambda p: solid(p - np.array([0, 0, up]))
    painted = lambda paint: lambda p, out: paint(p - np.array([0, 0, up]), out)
    carved = cut(dome, OPENINGS, soft=0.012)
    if awake:
        # Turned a little to the viewer, and up to the light.
        at = np.array([-0.010, -0.146, 0.205])
        turn = turning((0, 0, 1), -29) @ turning((1, 0, 0), -14)
        neck = bend([(0, -0.060, 0.074), (0, -0.108, 0.098), (-0.004, -0.130, 0.140), (-0.009, -0.136, 0.182)], [0.0360, 0.0330, 0.0290, 0.0275])
        legs = [both(bend([(0.056, -0.056, 0.068), (0.074, -0.076, 0.040), (0.076, -0.084, 0.004)], [0.0310, 0.0280, 0.0285])), both(bend([(0.054, 0.062, 0.066), (0.071, 0.082, 0.038), (0.073, 0.086, 0.004)], [0.0310, 0.0275, 0.0280]))]
        feet = [(0.076, -0.086), (0.073, 0.082)]
        tail = bend([(0, 0.105, 0.055), (0, 0.130, 0.042), (0.004, 0.146, 0.026)], [0.0150, 0.0100, 0.0052])
    else:
        at = np.array([0, -0.088, 0.0365])
        turn = turning((1, 0, 0), 4)
        neck = egg((0.036, 0.030, 0.030), (0, -0.060, 0.032))
        # Elbows and soles, drawn in as far as they go.
        legs = [both(egg((0.0290, 0.0300, 0.0245), (0.0745, -0.0720, 0.0130), (0, 0, 1), 28)), both(egg((0.0270, 0.0290, 0.0225), (0.0715, 0.0790, 0.0110), (0, 0, 1), -28))]
        feet = [(0.083, -0.086), (0.079, 0.092)]
        tail = bend([(0, 0.110, 0.012), (0.012, 0.130, 0.007), (0.026, 0.132, 0.004)], [0.0110, 0.0085, 0.0050])
    head, eyes, face = tortoise_head(at, turn, awake)

    def details(p, out, colour, nearest):
        colour = face(p, colour, nearest == 0)
        # Blunt pale nails.
        for k, (x, y) in enumerate(feet):
            for toe in (-1, 0, 1):
                way = np.radians(toe * 30 + (18 if k == 0 else 34))
                reach = 0.0285 if awake else 0.0200
                q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], -1)
                nail = spot(q, (x + np.sin(way) * reach, y - np.cos(way) * reach, 0.0065), (0.0056, 0.0072, 0.0068), 0.25) * (nearest == 1)
                colour = mix(colour, "#d8cba4", nail * 0.92)
        return colour

    parts = [(join(head, neck, soft=0.012), cared(made_of(lambda p, out: tortoise_skin(p, out, 0.15 + 0.85 * smoothstep(0.036, 0.062, np.linalg.norm(p - at, axis=1))), 0.54, "#c9c5a8"), 0.85)), (join(*legs, tail), cared(made_of(lambda p, out: tortoise_skin(p, out), 0.56, "#c9c5a8"), 0.55)),
             (lifted(carved), cared(made_of(painted(shell_paint), 0.50, "#e6d3a6"), 0.55)), (lifted(blanket), cared(made_of(painted(woollen), 0.97), 0.6)), (join(lifted(cord), lifted(bow())), cared(made_of(painted(twisted), 0.92), 1.0))]
    if eyes:
        parts.append(eyes)
    return figure(parts, (-0.13, -0.225, -0.025), (0.13, 0.165, 0.27), draft, details, 38, fine=0.0023)


# The mole. A gardener in blue dungarees, with small eyes, a long pink nose and paws like shovels.


VELVET = ("#453c44", "#7b6d73")
MOLE_PINK = ("#b98078", "#e0b0a2")


def mole_head(at, nod=0.0, turn=0.0, awake=True):
    """The parts of the head, and a way to paint its face. It is made around the origin and looks along -y."""
    at, m = np.array(at, float), turning((0, 0, 1), turn) @ turning((1, 0, 0), nod)
    into = lambda p: (p - at) @ m
    put = lambda solid: lambda p: solid(into(p))
    # Broad at the cheeks, and drawn out into a snout that turns up a little.
    skull = put(join(
        egg((0.0650, 0.0610, 0.0560), (0, 0, 0)), both(egg((0.0300, 0.0300, 0.0260), (0.0300, -0.0300, -0.0160))),
        bend([(0, -0.036, -0.006), (0, -0.074, -0.014), (0, -0.108, -0.007)], [0.0370, 0.0245, 0.0150]), soft=0.024,
    ))
    # A nose with two sides, as if somebody had pinched the clay.
    nose = put(join(both(ball((0.0112, 0.0095, 0.0105), (0.0056, -0.1190, -0.0050))), ball((0.0070, 0.0080, 0.0095), (0, -0.1180, -0.0040)), soft=0.005))
    look, size = np.array([0.0315, -0.0510, 0.0120]), 0.0094
    shine = eye(look, size, light=0.24)
    bead = made_of(lambda p, out: shine(into(p), out @ m), 0.30)
    bead.bead = True
    parts = [(skull, cared(brushed(*VELVET, (75, 75, 24), 0.0009, 200, 0.62, "#a3949a"), 0.75)), (nose, cared(brushed("#b9685f", "#e39a8c", seed=203, shine=0.32, worn=None), 1.0))]
    if awake:
        parts.append((put(both(ball(size, look))), cared(bead, 1.1)))

    def face(p, colour, mine):
        q = into(p)
        # The bare skin of the snout, paler below, and a mouth that is about to smile.
        bare = smoothstep(-0.070, -0.100, q[:, 1] + 0.10 * np.maximum(q[:, 2] + 0.01, 0)) * mine
        colour = mix(colour, "#d79c90", bare * 0.85)
        below = smoothstep(-0.010, -0.026, q[:, 2] - 0.10 * (q[:, 1] + 0.05)) * smoothstep(-0.020, -0.046, q[:, 1]) * mine
        colour = mix(colour, "#cdb6ab", below * 0.75)
        wide = np.abs(q[:, 0])
        smile = smoothstep(0.0025, 0.0012, np.abs(q[:, 2] + 0.0265 - 0.32 * np.maximum(wide - 0.006, 0) + 0.10 * (q[:, 1] + 0.085))) * smoothstep(0.0290, 0.0255, wide) * (q[:, 1] < -0.036)
        colour = mix(colour, "#3a2628", smile * mine * 0.85)
        cheeks = np.maximum(spot(q, (0.0455, -0.040, -0.0120), (0.0150, 0.03, 0.0110), 0.7), spot(q, (-0.0455, -0.040, -0.0120), (0.0150, 0.03, 0.0110), 0.7))
        colour = mix(colour, "#c07f7b", cheeks * mine * 0.55)
        # A lighter ring, or eyes this small and dark would be lost in dark fur.
        side = np.stack([wide, q[:, 1], q[:, 2]], -1)
        far = np.linalg.norm(side - look, axis=1)
        if awake:
            return mix(colour, "#a08d91", smoothstep(0.0215, 0.0105, far) * mine * 0.55)
        r = np.hypot(wide - 0.0330, q[:, 2] - 0.0165)
        arc = smoothstep(0.0034, 0.0018, np.abs(r - 0.0100)) * (q[:, 2] < 0.0165) * (q[:, 1] < -0.02) * mine
        colour = mix(colour, "#b3a0a2", smoothstep(0.0200, 0.0120, far) * mine * 0.55)
        return mix(colour, "#1c1416", arc)

    return parts, face


def shovel(at, across, out_, palm=0.0215):
    """One of its big paws: a round flat palm, with four blunt nails on the side it points to."""
    at, a, o = np.array(at, float), np.array(across, float), np.array(out_, float)
    o /= np.linalg.norm(o)
    a = a - o * (a @ o)
    a /= np.linalg.norm(a)
    m = np.stack([a, o, np.cross(a, o)], 1)
    hand = lambda p: ball((palm * 1.05, palm * 0.95, palm * 0.56))((p - at) @ m)
    nails = []
    for k in range(4):
        side = (k - 1.5) / 1.5
        way = m @ np.array([side * 0.50, 1.0, 0.0])
        root = at + m @ np.array([side * palm * 0.74, palm * (0.72 - 0.20 * side * side), 0.0])
        nails.append(rod(root, root + way * palm * 0.52, palm * 0.225, palm * 0.105))
    return hand, join(*nails)


def dungarees(body, legs, bib=0.158, waist=0.118):
    """
    Trousers with a bib and two straps. They lie around `body`. Returns the solid
    and how far a point is within their edge, for the seams.
    """
    def within(p):
        wide = np.abs(p[:, 0])
        front = np.minimum(bib - p[:, 2], (0.0410 - wide) * 0.95)
        front = np.where(p[:, 1] < 0, front, -0.05)
        strap = np.minimum(0.0082 - np.abs(wide - 0.0330 - 0.10 * np.clip(p[:, 1], -0.03, 0.05)), 0.03)
        return np.maximum.reduce([waist - p[:, 2] - 0.012 * np.cos(np.arctan2(p[:, 0], -p[:, 1])), front, strap])

    skin = lambda p: np.maximum(body(p) - 0.0062 - 0.0014 * smoothstep(0.0110, 0.0075, within(p)), -within(p) * 0.9)
    return join(skin, legs, soft=0.010), within


def denim(within, bib=0.158):
    weave = cloth("#40566f", "#8097ae", 210)

    def paint(p, out):
        colour, relief = weave(p, out)
        broad = fractal(p * 15, SEED + 214, 3)
        colour = mix(colour, "#a3b4c2", smoothstep(0.10, 0.55, broad) * 0.35)
        a = np.arctan2(p[:, 0], -p[:, 1]) * 0.078
        colour, relief = stitched(p, colour, relief, a + p[:, 2], within(p), "#e2c98f")
        # One pocket on the bib, sewn on.
        q = np.stack([np.abs(p[:, 0]), p[:, 2]], -1)
        pocket = np.maximum(q[:, 0] - 0.0205, np.abs(q[:, 1] - 0.1160) - 0.0165 + 0.25 * np.maximum(q[:, 0] - 0.010, 0) * (q[:, 1] < 0.116)) * 1.0
        front = p[:, 1] < -0.02
        c2, r2 = stitched(p, colour, relief, p[:, 0] + p[:, 2], np.where(front, -pocket, 0.05), "#e2c98f", 0.0040)
        edge = smoothstep(0.0022, 0.0008, np.abs(pocket)) * front
        inside = (pocket < 0) & front
        colour = np.where(inside[:, None], c2 * 1.07, colour)
        relief = np.where(inside, r2 + 0.0016, relief)
        return mix(colour, "#2f4055", edge * 0.55), relief

    return cared(made_of(paint, 0.94), 0.6)


def mole_buttons(y=-0.0755, z=0.1470):
    return both(ball((0.0074, 0.0050, 0.0074), (0.0330, y, z))), cared(plain("#c9a052", shine=0.34), 0.8)


CLAW = cared(brushed("#cbb79a", "#f1e6cf", seed=206, shine=0.42, worn=None), 1.0)


def mole_paint(k=0):
    return cared(brushed(*VELVET, (75, 75, 24), 0.0009, 200 + k, 0.62, "#a3949a"), 0.55)


def pink(k=0):
    return cared(brushed(*MOLE_PINK, seed=204 + k), 1.0)


def earthen(p, out):
    """Dug ground: dark, in crumbs of every size, with small stones and pale bits of root."""
    way = np.stack([fractal(p * 34 + 5 * k, SEED + 217 + k, 2) for k in range(3)], -1) * 0.010
    lumps, own, gap = chips((p + way) * 44, SEED + 220)
    _, small, close = chips((p + way) * 118, SEED + 223)
    fine, broad = fractal(p * 190, SEED + 221, 3), fractal(p * 17, SEED + 222, 3)
    crumb, bit = smoothstep(0.0, 0.40, gap), smoothstep(0.0, 0.34, close)
    colour = mix("#2f211a", "#6b5241", 0.40 + broad * 0.60 + fine * 0.35 + (own - 0.5) * 0.22 + (small - 0.5) * 0.30 + out[:, 2] * 0.12)
    colour = mix(colour, "#24170f", (1 - crumb) * 0.30 + (1 - bit) * 0.26)
    stones = smoothstep(0.955, 0.965, small) * bit
    colour = mix(colour, mix("#8b8477", "#c3baa8", 0.5 + fine), stones * 0.9)
    return colour, crumb * 0.0022 + bit * 0.0016 + fine * 0.0010 + stones * 0.0008


def clods(count, low, high, sizes, seed, squash=0.8):
    """Loose lumps that have rolled down, on a ring around the heap."""
    random = np.random.default_rng(SEED + seed)
    each = []
    for k in range(count):
        a = k * 2.39996 + random.uniform(-0.3, 0.3)
        r, size = random.uniform(low, high), random.uniform(*sizes)
        each.append(ball((size, size * random.uniform(0.75, 1.0), size * squash), (np.cos(a) * r, np.sin(a) * r * 0.93, size * 0.35)))
    return join(*each)


def dug_out(crater=0.050, high=0.088, mouth=0.078):
    """A heap with a hollow in the middle. Its lower edge is uneven, as it fell."""
    def heap(p):
        a = np.arctan2(p[:, 1] - 0.004, p[:, 0])
        r = np.hypot(p[:, 0], (p[:, 1] - 0.004) * 1.06)
        reach = 0.158 + 0.007 * np.sin(a * 3 + 0.8) + 0.005 * np.sin(a * 5 + 2.0)
        slope = high * smoothstep(reach, mouth, r) ** 0.85 - 0.006 - 0.6 * np.maximum(r - reach, 0) + fractal(p * 26, SEED + 224, 3) * 0.0050
        return (p[:, 2] - slope + crater * smoothstep(mouth + 0.010, mouth - 0.020, r)) * 0.62

    return heap


def stands(foot, top):
    """Its spade, as shaft and iron, with the blade in the ground at `foot`."""
    shaft = join(rod(foot + (0, 0, 0.040), top, 0.0072, 0.0066), rod(top + (-0.0210, 0, 0.006), top + (0.0210, 0, 0.006), 0.0076), soft=0.007)
    blade = moved(lambda p: np.maximum(box((0.0270, 0.0036, 0.0420), (0, 0, 0), 0.0030)(p + np.stack([p[:, 2] * 0, -6.0 * p[:, 0] ** 2, p[:, 2] * 0], -1)), np.abs(p[:, 0]) - 0.0270 + 0.9 * np.maximum(-p[:, 2] - 0.022, 0)) * 0.9, foot + np.array([0, 0, 0.0200]))
    collar = rod(foot + (0, 0, 0.052), foot + (0, 0.001, 0.080), 0.0118, 0.0098)
    return shaft, join(blade, collar, soft=0.004)


def iron(p, out):
    colour, relief = brushed("#565c5e", "#9da3a1", (40, 40, 90), 0.0004, 215)(p, out)
    dirt = smoothstep(0.030, 0.004, p[:, 2] + fractal(p * 45, SEED + 216, 3) * 0.022)
    return mix(colour, "#4d3625", dirt * 0.95), relief + dirt * 0.0012


def mole_spade(draft):
    head, face = mole_head((0, -0.014, 0.205), 3, -7)
    body = join(egg((0.0780, 0.0700, 0.0920), (0, 0.004, 0.100)), egg((0.0600, 0.0540, 0.0520), (0, -0.002, 0.152)), soft=0.022)
    arm = bend([(0.056, -0.008, 0.156), (0.094, -0.030, 0.146), (0.112, -0.064, 0.166)], [0.0225, 0.0195, 0.0180])
    rest = bend([(-0.056, -0.008, 0.156), (-0.112, -0.014, 0.130), (-0.078, -0.047, 0.098)], [0.0225, 0.0195, 0.0180])
    held, held_nails = shovel((0.1165, -0.0800, 0.1800), (0.4, 0.1, 1), (-0.70, -0.75, 0.12))
    hip, hip_nails = shovel((-0.0640, -0.0590, 0.0930), (0.25, 0.35, 1), (0.86, -0.42, -0.24))
    shorts = both(bend([(0.036, 0.000, 0.052), (0.041, -0.008, 0.028), (0.042, -0.012, 0.014)], [0.0340, 0.0305, 0.0300]))
    feet = both(egg((0.0265, 0.0400, 0.0150), (0.0440, -0.0400, 0.0030), (0, 0, 1), 12))
    toes = both(join(*[rod((0.0440 + 0.0110 * k + 0.004, -0.0720 + 0.002 * abs(k), 0.0040), (0.0440 + 0.0145 * k + 0.007, -0.0845 + 0.003 * abs(k), 0.0010), 0.0052, 0.0026) for k in (-1, 0, 1)]))
    tail = bend([(0, 0.066, 0.052), (0.004, 0.088, 0.058), (0.010, 0.102, 0.074)], [0.0105, 0.0085, 0.0050])
    worn, within = dungarees(body, shorts)
    # The spade stands in the ground, and its owner leans on it.
    shaft, blade = stands(np.array([0.1240, -0.0980, 0.0]), np.array([0.1220, -0.0880, 0.2080]))

    def details(p, out, colour, nearest):
        return face(p, colour, nearest == 0)

    parts = head + [
        (join(body, tail, soft=0.006), mole_paint(1)), (join(arm, rest), mole_paint(2)), (worn, denim(within)), mole_buttons(),
        (join(held, hip), pink()), (join(held_nails, hip_nails, toes), CLAW), (feet, pink(1)), (shaft, wood()), (blade, cared(made_of(iron, 0.44), 0.9)),
    ]
    return figure(parts, (-0.145, -0.160, -0.025), (0.165, 0.115, 0.285), draft, details, 8)


def mole_peeking(draft):
    """Just come up. Around it lies what was dug out, and some of that is still on its head."""
    lift = -0.052
    head, face = mole_head((0, -0.006, 0.205 + lift), -9, 12)
    shift = lambda solid: lambda p: solid(p - np.array([0, 0.010, lift]))
    body = join(egg((0.0780, 0.0700, 0.0920), (0, 0.004, 0.100)), egg((0.0600, 0.0540, 0.0520), (0, -0.002, 0.152)), soft=0.022)
    worn, within = dungarees(body, lambda p: np.full(len(p), 0.05))
    arms = both(bend([(0.054, 0.000, 0.104), (0.090, -0.030, 0.104), (0.082, -0.068, 0.092)], [0.0225, 0.0195, 0.0180]))
    hand, nails = shovel((0.0750, -0.0860, 0.0850), (1, 0.25, 0.0), (-0.22, -0.85, -0.52), 0.0230)
    ground = join(dug_out(), clods(17, 0.118, 0.158, (0.0075, 0.0155), 225), clods(9, 0.080, 0.100, (0.0080, 0.0125), 226, 0.8), soft=0.006)
    crumbs = join(ball((0.0165, 0.0140, 0.0100), (0.014, 0.002, 0.2115)), ball(0.0075, (-0.010, -0.008, 0.2110)), ball(0.0060, (0.034, 0.008, 0.2040)), soft=0.003)
    sprig = bend([(0.012, 0.002, 0.214), (0.010, 0.004, 0.236), (0.020, 0.002, 0.252)], [0.0030, 0.0026, 0.0024])
    leaves = join(moved(ball((0.0150, 0.0040, 0.0085), (0.0140, 0, 0)), (0.020, 0.002, 0.251), (0, 1, 0), -24), moved(ball((0.0130, 0.0040, 0.0075), (-0.0120, 0, 0)), (0.019, 0.002, 0.250), (0, 1, 0), 36))

    def details(p, out, colour, nearest):
        return face(p, colour, nearest == 0)

    soil = cared(made_of(earthen, 0.96), 0.25)
    parts = head + [
        (shift(body), mole_paint(1)), (arms, mole_paint(2)), (shift(worn), denim(lambda p: within(p))), (both(hand), pink()), (both(nails), CLAW),
        (ground, soil), (crumbs, cared(made_of(earthen, 0.96), 0.6)), (join(sprig, leaves, soft=0.003), cared(brushed("#5f7c3a", "#a5bf67", seed=228), 1.0)),
    ]
    # The paint of what it wears is made for where it stands.
    solid, _ = parts[len(head) + 2]
    dress, own = denim(within), np.array([0, 0.010, lift])
    parts[len(head) + 2] = (solid, cared(made_of(lambda p, out: dress(p - own, out), 0.94), 0.6))
    button, brass = mole_buttons()
    parts.append((shift(button), brass))
    return figure(parts, (-0.185, -0.185, -0.025), (0.185, 0.180, 0.275), draft, details, -6, soil=0.0, floor=-0.012)


def mole_bulb(draft):
    """Sits with its legs out, and looks at a bulb that has begun to sprout."""
    head, face = mole_head((0, -0.008, 0.172), 13, 5, awake=False)
    body = join(egg((0.0800, 0.0720, 0.0860), (0, 0.010, 0.066)), egg((0.0600, 0.0540, 0.0520), (0, 0.002, 0.116)), soft=0.022)
    legs = both(bend([(0.040, -0.020, 0.030), (0.054, -0.064, 0.030), (0.057, -0.092, 0.026)], [0.0330, 0.0285, 0.0265]))
    drop = np.array([0, -0.006, 0.034])
    worn, within = dungarees(lambda p: body(p - drop), lambda p: legs(p - drop))
    dress = denim(within)
    feet = both(egg((0.0225, 0.0150, 0.0350), (0.0600, -0.1160, 0.0330), (1, 0, 0), 14))
    toes = both(join(*[rod((0.0600 + 0.0100 * k, -0.1190, 0.0620 - 0.002 * abs(k)), (0.0600 + 0.0135 * k, -0.1200, 0.0745 - 0.003 * abs(k)), 0.0050, 0.0026) for k in (-1, 0, 1)]))
    arms = both(bend([(0.056, -0.002, 0.118), (0.090, -0.046, 0.090), (0.060, -0.094, 0.072)], [0.0225, 0.0190, 0.0175]))
    hand, nails = shovel((0.0420, -0.1120, 0.0650), (0.1, -0.5, 0.9), (-0.80, -0.50, -0.05), 0.0200)
    at = np.array([-0.0020, -0.1300, 0.0680])
    onion = lambda p: turned([(0.0060, -0.0230), (0.0190, -0.0170), (0.0262, -0.0030), (0.0225, 0.0120), (0.0100, 0.0225), (0.0060, 0.0290)], 0.0018)(p - at)
    shoots = join(bend([at + (0.001, 0, 0.026), at + (-0.004, -0.010, 0.044), at + (-0.016, -0.018, 0.060)], [0.0058, 0.0055, 0.0026]), bend([at + (-0.002, 0, 0.026), at + (0.007, -0.008, 0.038), at + (0.017, -0.013, 0.048)], [0.0048, 0.0046, 0.0024]))
    roots = join(*[bend([at + (np.cos(a) * 0.004, np.sin(a) * 0.004, -0.022), at + (np.cos(a) * 0.010, np.sin(a) * 0.010, -0.031), at + (np.cos(a) * 0.012, np.sin(a) * 0.012, -0.040)], [0.0028, 0.0024, 0.0020]) for a in np.arange(5) * 1.257 + 0.4])

    def papery(p, out):
        q = p - at
        a = np.arctan2(q[:, 1], q[:, 0])
        lines = np.sin(a * 17 + fractal(p * 30, SEED + 230, 2) * 2.0) * 0.5 + 0.5
        colour = mix("#8a5230", "#d9a262", 0.30 + lines * 0.45 + fractal(p * 55, SEED + 231, 3) * 0.4)
        colour = mix(colour, "#e9ddb8", smoothstep(0.014, 0.028, q[:, 2]) * 0.8)
        return colour, lines * 0.0008

    def details(p, out, colour, nearest):
        return face(p, colour, nearest == 0)

    button, brass = mole_buttons()
    moved_to = lambda solid: lambda p: solid(p + drop)
    parts = head + [
        (body, mole_paint(1)), (arms, mole_paint(2)), (moved_to(lambda p: worn(p)), cared(made_of(lambda p, out: dress(p + drop, out), 0.94), 0.6)), (both(hand), pink()), (join(both(nails), toes), CLAW), (feet, pink(1)),
        (onion, cared(made_of(papery, 0.58), 0.9)), (shoots, cared(brushed("#6d8a3c", "#b9cf74", seed=232), 1.0)), (roots, cared(plain("#e4d8bb", shine=0.8), 0.5)), (moved_to(button), brass),
    ]
    return figure(parts, (-0.130, -0.175, -0.025), (0.130, 0.115, 0.245), draft, details, -10, middle=(0, -0.010))


def molehill_open(draft):
    """The heap of the mole that looks out, on the same spot, when nobody is in. Its spade is left in it."""
    ground = join(cut(dug_out(0.062), ball((0.064, 0.060, 0.090), (0, 0.004, 0.034)), soft=0.010), clods(17, 0.118, 0.158, (0.0075, 0.0155), 225), clods(9, 0.080, 0.100, (0.0080, 0.0125), 226, 0.8), soft=0.006)
    way = lambda solid: moved(solid, (0.090, 0.050, 0.030), (0.25, 1, 0), 13)
    shaft, blade = stands(np.array([0, 0, 0.0]), np.array([-0.0020, 0.0100, 0.1750]))

    def soil(p, out):
        colour, relief = earthen(p, out)
        deep = smoothstep(0.066, 0.040, np.hypot(p[:, 0], p[:, 1] - 0.004)) * smoothstep(0.066, 0.020, p[:, 2])
        return mix(colour, "#120b07", deep * 0.88), relief

    parts = [(ground, cared(made_of(soil, 0.96), 0.4)), (way(shaft), wood()), (way(blade), cared(made_of(lambda p, out: brushed("#565c5e", "#9da3a1", (40, 40, 90), 0.0004, 215)(p, out), 0.44), 0.9))]
    return figure(parts, (-0.185, -0.185, -0.025), (0.195, 0.180, 0.275), draft, None, -6, soil=0.0, floor=-0.012)


def molehill_home(draft):
    """A hill that has been lived in for a while: grown over with moss, with a round way in under bent roots, and a flat stone before it."""
    way_in, slant = np.array([0.0, -0.138, 0.060]), turning((1, 0, 0), -20)

    def hill(p):
        a = np.arctan2(p[:, 1], p[:, 0])
        q = np.stack([p[:, 0] / (0.176 + 0.008 * np.sin(a * 3 + 1)), (p[:, 1] - 0.010) / (0.158 + 0.007 * np.sin(a * 4)), (p[:, 2] + 0.012) / 0.172], -1)
        return (np.sum(np.abs(q) ** 2.2, axis=1) ** (1 / 2.2) - 1) * 0.150 - fractal(p * 15, SEED + 240, 3) * 0.0075

    inside = lambda p: (p - way_in) @ slant
    hole = lambda p: np.maximum.reduce([0.012 - p[:, 2], np.hypot(inside(p)[:, 0], inside(p)[:, 2]) - 0.0520, np.abs(inside(p)[:, 1] - 0.030) - 0.075])
    # Two roots bend around the way in and cross above it.
    circle = lambda angles, wide, out: [way_in + slant @ np.array([np.sin(a) * wide, out, -np.cos(a) * wide]) for a in np.radians(angles)]
    frame = join(
        bend(circle((22, 65, 110, 155, 196), 0.0560, -0.002), [0.0120, 0.0108, 0.0100, 0.0092, 0.0060]),
        bend(circle((-20, -62, -108, -152, -205), 0.0590, -0.006), [0.0112, 0.0104, 0.0094, 0.0086, 0.0052]),
        bend(circle((150, 170, 186), 0.0660, -0.008) + [way_in + slant @ np.array([0.012, -0.030, 0.092])], [0.0070, 0.0062, 0.0052, 0.0036]), soft=0.004,
    )
    step = lambda p: egg((0.0560, 0.0340, 0.0140), (0.004, -0.170, 0.006))(p) + fractal(p * 20, SEED + 241, 3) * 0.004
    mat = clods(8, 0.150, 0.172, (0.0070, 0.0125), 242)
    stalks, caps = [], []
    for x, y, z, tall, size, lean in ((0.090, -0.082, 0.082, 0.044, 0.0205, 14), (0.112, -0.066, 0.068, 0.030, 0.0150, 24), (0.076, -0.104, 0.070, 0.022, 0.0118, 4)):
        foot = np.array([x, y, z])
        tip = foot + turning((0, 1, 0), lean) @ np.array([0, 0, tall])
        stalks.append(rod(foot, tip, size * 0.34, size * 0.26))
        caps.append(moved(cut(ball((size, size, size * 0.95)), lambda p, s=size: p[:, 2] + s * 0.12, soft=0.004), tip, (0, 1, 0), lean))

    def grown(p, out):
        ground, relief = earthen(p, out)
        tufts, blades = fractal(p * 62, SEED + 243, 3), fractal(p * 240, SEED + 244, 2, ridged=True)
        green = mix("#2e3b1b", "#72843f", 0.38 + fractal(p * 9, SEED + 238, 2) * 0.45 + tufts * 0.75 + blades * 0.38 + out[:, 2] * 0.10)
        # Bare where feet go in and out, and low down where it is still falling.
        near = np.hypot(inside(p)[:, 0], inside(p)[:, 2])
        moss = smoothstep(-0.10, 0.12, out[:, 2] - 0.10 + fractal(p * 13, SEED + 245, 3) * 0.75) * np.maximum(smoothstep(0.066, 0.084, near), smoothstep(-0.085, -0.050, p[:, 1])) * smoothstep(0.012, 0.034, p[:, 2])
        colour = mix(ground, green, moss)
        deep = inside(p)[:, 1]
        dark = smoothstep(0.0580, 0.0490, near) * smoothstep(0.000, 0.040, deep) * (deep < 0.112) * (p[:, 2] < 0.115)
        return mix(colour, "#120b07", dark * 0.94), relief * (1 - moss) + moss * (tufts * 0.0035 + blades * 0.0013 + 0.0015)

    def stone(p, out):
        worn, grain = fractal(p * 18, SEED + 246, 4), fractal(p * 95, SEED + 247, 2)
        return mix("#77736a", "#b3ac9c", 0.5 + worn * 0.55 + grain * 0.35), worn * 0.0018 + grain * 0.0005

    parts = [(cut(hill, hole, soft=0.012), cared(made_of(grown, 0.95), 0.35)), (frame, cared(brushed("#5a4130", "#9a7955", (60, 60, 60), 0.0014, 248, 0.80), 0.9)), (step, cared(made_of(stone, 0.86), 0.5)), (mat, cared(made_of(earthen, 0.96), 0.2)), (join(*stalks), cared(plain("#e6d8bb", shine=0.7), 0.6)), (join(*caps), cared(brushed("#9c5b35", "#d08e58", seed=249, shine=0.55), 0.9))]
    return figure(parts, (-0.205, -0.220, -0.025), (0.205, 0.190, 0.190), draft, None, 4, soil=0.0, floor=-0.012, size=1.4)


def detailed(look, shape, draft):
    if look == "molehill":
        return {"home": molehill_home, "open": molehill_open}[shape](draft)
    return {
        "lantern": hedgehog_awake, "asleep": hedgehog_asleep, "scarf": mouse_scarf, "reading": mouse_reading, "sipping": mouse_sipping, "umbrella": frog_umbrella, "fishing": frog_fishing,
        "looking": lambda draft: tortoise("looking", draft), "resting": lambda draft: tortoise("resting", draft),
        "spade": mole_spade, "peeking": mole_peeking, "bulb": mole_bulb,
    }[shape](draft)


run(FAMILIES, detailed, away=1.05)
