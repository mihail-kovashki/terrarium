"""
Solids described by distance, for models that are more than a rough ball.

A solid is a function from points (an N by 3 array) to how far each is outside
it, negative within. They are combined with the functions below, and `carve`
turns the result into a finely divided mesh to give relief and colour to.
Heights are z here, because Blender's up is z.
"""
import bpy
import numpy as np
import openvdb

from kit import coloured, only


def _norm(v):
    return np.linalg.norm(v, axis=-1)


# Shapes, all around the origin unless told otherwise.


def ball(radius, at=(0, 0, 0)):
    """A ball, or an egg when the radius has three parts."""
    r = np.broadcast_to(np.array(radius, float), 3)
    return lambda p: (_norm((p - at) / r) - 1) * r.min()


def box(half, at=(0, 0, 0), round=0.0):
    half = np.array(half, float) - round

    def field(p):
        q = np.abs(p - at) - half
        return _norm(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - round

    return field


def rod(a, b, start, end=None):
    """A rounded rod from a to b, getting thicker or thinner along the way."""
    a, b = np.array(a, float), np.array(b, float)
    end = start if end is None else end

    def field(p):
        t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        return _norm(p - a - t[:, None] * (b - a)) - (start + (end - start) * t)

    return field


def tube(points, radii):
    """A rod through many points."""
    parts = [rod(points[i], points[i + 1], radii[i], radii[i + 1]) for i in range(len(points) - 1)]
    return join(*parts)


def turned(profile, sharp=0.0):
    """What a lathe makes: a solid from (radius, height) points, from the bottom to the top. It is closed on the axis."""
    line = np.array(profile, float)
    line = np.vstack([[0, line[0, 1]], line, [0, line[-1, 1]]])

    def field(p):
        q = np.stack([np.hypot(p[:, 0], p[:, 1]), p[:, 2]], -1)
        nearest, inside = np.full(len(q), np.inf), np.zeros(len(q), bool)
        for a, b in zip(line[:-1], line[1:]):
            edge = b - a
            t = np.clip((q - a) @ edge / max(edge @ edge, 1e-12), 0, 1)
            nearest = np.minimum(nearest, _norm(q - a - t[:, None] * edge))
            crosses = (a[1] > q[:, 1]) != (b[1] > q[:, 1])
            with np.errstate(divide="ignore", invalid="ignore"):
                inside ^= crosses & (q[:, 0] < edge[0] * (q[:, 1] - a[1]) / edge[1] + a[0])
        return np.where(inside, -nearest, nearest) - sharp

    return field


def ring(radius, thick, at=(0, 0, 0)):
    return lambda p: np.hypot(np.hypot(p[:, 0] - at[0], p[:, 1] - at[1]) - radius, p[:, 2] - at[2]) - thick


def prism(sides, radius, low, high, round=0.0):
    """An upright column with flat sides."""
    angles = (np.arange(sides) + 0.5) * 2 * np.pi / sides
    out = np.stack([np.cos(angles), np.sin(angles)], -1)

    def field(p):
        flat = (p[:, :2] @ out.T).max(-1) - radius * np.cos(np.pi / sides) + round
        tall = np.maximum(low - p[:, 2], p[:, 2] - high) + round
        q = np.stack([flat, tall], -1)
        return _norm(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - round

    return field


def below(normal, depth):
    """Everything on the inner side of a flat cut."""
    n = np.array(normal, float)
    n /= np.linalg.norm(n)
    return lambda p: p @ n - depth


# Combining them. `soft` rounds the seam over about that distance.


def _soft_min(a, b, soft):
    if soft <= 0:
        return np.minimum(a, b)
    h = np.maximum(soft - np.abs(a - b), 0) / soft
    return np.minimum(a, b) - h * h * soft / 4


def join(*solids, soft=0.0):
    def field(p):
        d = solids[0](p)
        for solid in solids[1:]:
            d = _soft_min(d, solid(p), soft)
        return d

    return field


def common(*solids, soft=0.0):
    def field(p):
        d = solids[0](p)
        for solid in solids[1:]:
            d = -_soft_min(-d, -solid(p), soft)
        return d

    return field


def cut(solid, *holes, soft=0.0):
    return common(solid, *[(lambda p, hole=hole: -hole(p)) for hole in holes], soft=soft)


def shell(solid, thick):
    """Only a skin of the solid, on its inner side."""
    return lambda p: np.abs(solid(p) + thick / 2) - thick / 2


# Moving them.


def turning(axis, degrees):
    a, (x, y, z) = np.radians(degrees), np.array(axis, float) / np.linalg.norm(axis)
    k = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]])
    return np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k


def moved(solid, by=(0, 0, 0), axis=(0, 0, 1), degrees=0.0, size=1.0):
    """Sized, then turned about the axis, then moved."""
    m = turning(axis, degrees)
    return lambda p: solid(((p - by) @ m) / size) * size


def around(solid, times, start=0.0):
    """Repeated around the upright axis. The solid stands on the positive x side."""
    step = 2 * np.pi / times

    def field(p):
        angle = np.arctan2(p[:, 1], p[:, 0]) - np.radians(start)
        folded = angle - step * np.round(angle / step)
        r = np.hypot(p[:, 0], p[:, 1])
        return solid(np.stack([r * np.cos(folded), r * np.sin(folded), p[:, 2]], -1))

    return field


def bent(solid, shift):
    """Moves the points before measuring, to warp a solid. `shift` gives an N by 3 array."""
    return lambda p: solid(p + shift(p))


# Making the mesh.


def carve(solid, low, high, fine=0.0035, divide=1, draft=False):
    """
    The surface of a solid, looked for between the corners low and high. `fine`
    is the size of its squares before they are divided. Returns the object, its
    points and the way out at each of them.
    """
    if draft:
        divide = max(divide - 1, 0)
    low, high = np.array(low, float) - 3 * fine, np.array(high, float) + 3 * fine
    count = np.ceil((high - low) / fine).astype(int) + 1
    ys, zs = (low[k] + fine * np.arange(count[k]) for k in (1, 2))
    plane = np.stack(np.meshgrid(ys, zs, indexing="ij"), -1).reshape(-1, 2)
    distance = np.empty(count, np.float32)
    for i in range(count[0]):
        p = np.c_[np.full(len(plane), low[0] + fine * i), plane]
        distance[i] = solid(p).reshape(count[1], count[2])
    grid = openvdb.FloatGrid(float(3 * fine))
    grid.copyFromArray(np.clip(distance, -3 * fine, 3 * fine))
    points, faces = grid.convertToQuads(0.0)
    mesh = bpy.data.meshes.new("detailed")
    points = points * fine + low
    # Seen from outside, every square has to go round the same way.
    a, b, c, d = (points[faces[:, k]] for k in range(4))
    if np.sum(np.cross(c - a, d - b) * (a + b + c + d)) < 0:
        faces = faces[:, ::-1]
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    obj = bpy.data.objects.new("detailed", mesh)
    bpy.context.collection.objects.link(obj)
    only(obj)
    if divide:
        modifier = obj.modifiers.new("fine", "SUBSURF")
        modifier.levels = divide
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    return (obj, *surface(obj))


def surface(obj):
    mesh = obj.data
    points, out = np.empty(len(mesh.vertices) * 3), np.empty(len(mesh.vertices) * 3)
    mesh.vertices.foreach_get("co", points)
    mesh.vertices.foreach_get("normal", out)
    return points.reshape(-1, 3), out.reshape(-1, 3)


def finish(obj, points, colour):
    """Gives the mesh its final points and its colours, in linear light from 0 to 1."""
    obj.data.vertices.foreach_set("co", np.asarray(points, float).ravel())
    coloured(obj.data, np.clip(colour, 0, 1))
    return obj
