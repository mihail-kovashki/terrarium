"""
Limbs for the wooden models: smooth paths with a thickness, grown together into
one solid, with a way to measure along and around each of them so that bark and
grain can follow. Used together with `solids.py`.
"""
import numpy as np

from kit import fractal, linear, smoothstep
from solids import _soft_min

FAR = 0.05


class Limb:
    """
    A path through points of x, depth, height and thickness. Its ends are flat.
    `slant` tilts the two end cuts, up or to both up and the side, and `form(angle, along)` changes the
    thickness round the limb.
    """

    def __init__(self, points, steps=160, slant=(0.0, 0.0), form=None):
        points = np.array(points, dtype=float)
        ends = np.vstack([2 * points[0] - points[1], points, 2 * points[-1] - points[-2]])
        at = np.linspace(0, len(points) - 1, steps)
        i = np.minimum(at.astype(int), len(points) - 2)
        t = (at - i)[:, None]
        a, b, c, d = (ends[i + k] for k in range(4))
        path = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3)
        self.centre, self.radius = path[:, :3], np.maximum(path[:, 3], 0.003)
        self.slant, self.form = [np.broadcast_to(s, 2) if np.ndim(s) else np.array([s, 0.0]) for s in slant], form
        self.along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(self.centre, axis=0), axis=1))]
        ahead = np.gradient(self.centre, axis=0)
        self.ahead = ahead / np.linalg.norm(ahead, axis=1, keepdims=True)
        # Carried along the path, so that bark never jumps around it. At first, up is as near to z as can be.
        first = self.ahead[0]
        up = np.array([0.0, 0.0, 1.0]) if abs(first[2]) < 0.9 else np.array([1.0, 0.0, 0.0])
        ups = []
        for forward in self.ahead:
            up = up - forward * (up @ forward)
            up /= np.linalg.norm(up)
            ups.append(up)
        self.up = np.array(ups)
        self.side = np.cross(self.ahead, self.up)

    @property
    def length(self):
        return self.along[-1]

    def place(self, along, angle=0.0, out=0.0):
        """The point at a distance along the limb, at an angle round it, and the directions there: out, round, ahead."""
        i = int(np.clip(np.searchsorted(self.along, along), 0, len(self.along) - 1))
        away = self.up[i] * np.cos(angle) + self.side[i] * np.sin(angle)
        round_ = self.side[i] * np.cos(angle) - self.up[i] * np.sin(angle)
        return self.centre[i] + away * (self.radius[i] + out), away, round_, self.ahead[i]

    def measure(self, p, keep=None):
        """How far each point is outside the limb, and where: along it, around it, and how far out."""
        keep = np.arange(len(self.centre)) if keep is None else keep
        nearest = np.empty(len(p), dtype=int)
        for start in range(0, len(p), 20000):
            part = p[start : start + 20000]
            gap = np.linalg.norm(part[:, None] - self.centre[keep][None], axis=2)
            nearest[start : start + 20000] = keep[np.argmin(gap - self.radius[keep], axis=1)]
        out = p - self.centre[nearest]
        forward = np.sum(out * self.ahead[nearest], 1)
        x, y = np.sum(out * self.up[nearest], 1), np.sum(out * self.side[nearest], 1)
        across, angle = np.hypot(x, y), np.arctan2(y, x)
        along = self.along[nearest] + forward
        radius = self.radius[nearest]
        if self.form:
            radius = radius * self.form(angle, along)
        (up0, side0), (up1, side1) = self.slant
        past = np.maximum(along - self.length + up1 * x + side1 * y, -along + up0 * x + side0 * y)
        # The way each cut looks.
        last = (along > self.length / 2)[:, None]
        toward = self.ahead[nearest] * np.where(last, 1, -1) + self.up[nearest] * np.where(last, up1, up0) + self.side[nearest] * np.where(last, side1, side0)
        toward /= np.linalg.norm(toward, axis=1, keepdims=True)
        return dict(
            outside=np.maximum(across - radius, past), along=along, angle=angle, across=across / radius,
            radius=radius, x=x, y=y, past=past, toward=toward, length=self.length,
        )

    def solid(self, p):
        """The limb as a solid. Far away it only says that it is far."""
        found = np.full(len(p), FAR)
        most = self.radius.max() * 1.4 + FAR
        low, high = p.min(0) - most, p.max(0) + most
        keep = np.flatnonzero(np.all((self.centre > low) & (self.centre < high), 1))
        if not len(keep):
            return found
        close = self.centre[keep]
        near = np.all((p > close.min(0) - most) & (p < close.max(0) + most), 1)
        if near.any():
            found[near] = np.minimum(self.measure(p[near], keep)["outside"], FAR)
        return found


def grown(limbs, soft=0.02, share=9.0):
    """All the limbs as one solid, with the joints between them rounded, though by no more than a share of the thinner limb."""

    def field(p):
        d = np.full(len(p), FAR)
        for limb in limbs:
            d = _soft_min(d, limb.solid(p), min(soft, limb.radius.max() * share))
        return d

    return field


def reach(limbs, more=0.02):
    """The corners of the space the limbs need."""
    low = np.min([(limb.centre - limb.radius[:, None]).min(0) for limb in limbs], 0) - more
    high = np.max([(limb.centre + limb.radius[:, None]).max(0) for limb in limbs], 0) + more
    return low, high


def dressed(limbs, p, out, finish, blend=0.006):
    """
    Relief and colour everywhere, from `finish(k, m, p, out)` for each limb. The
    bark of one limb runs into the next over about the distance `blend`.
    """
    weights, measured = np.zeros((len(limbs), len(p))), []
    for k, limb in enumerate(limbs):
        most = limb.radius.max() * 1.5 + 0.03
        near = np.flatnonzero(np.all((p > limb.centre.min(0) - most) & (p < limb.centre.max(0) + most), 1))
        m = limb.measure(p[near])
        weights[k, near] = np.exp(-np.clip(m["outside"], -0.05, 0.2) / blend) + 1e-12
        measured.append((near, m))
    weights /= np.maximum(weights.sum(0), 1e-12)
    relief, colour = np.zeros(len(p)), np.zeros((len(p), 3))
    for k, (near, m) in enumerate(measured):
        good = weights[k, near] > 0.003
        at = near[good]
        if len(at):
            part = {key: value[good] if isinstance(value, np.ndarray) else value for key, value in m.items()}
            r, c = finish(k, part, p[at], out[at])
            relief[at] += r * weights[k, at]
            colour[at] += c * weights[k, at][:, None]
    return relief, colour, weights


def wrapped(m, twist=0.0, stretch=1.0, even=0.0):
    """A place for noise that follows the limb: round it, and stretched along it."""
    angle = m["angle"] + twist * m["along"]
    size = m["radius"] * (1 - even) + 0.08 * even
    return np.stack([np.cos(angle) * size, np.sin(angle) * size, m["along"] / stretch], -1)


def face(m, out, soft=0.015):
    """Where the surface is a cut or broken end of the limb."""
    return smoothstep(0.6, 0.85, np.sum(out * m["toward"], 1)) * smoothstep(-soft, -soft / 3, m["past"])


def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[:, None]


def ramp(t, *codes):
    """A colour from a row of them, evenly spaced from 0 to 1."""
    colours = np.array([linear(code) for code in codes])
    at = np.clip(t, 0, 1) * (len(codes) - 1)
    i = np.minimum(at.astype(int), len(codes) - 2)
    return colours[i] + (colours[i + 1] - colours[i]) * (at - i)[:, None]


def mossy(p, out, seed, amount=0.0, up=0.6, size=8.0):
    """Moss where it would settle. Gives how much, its relief and its colour."""
    patch = fractal(p * size, seed, 4) * 1.3 + out[:, 2] * up + amount
    moss = smoothstep(0.55, 0.80, patch)
    clumps = np.clip(np.abs(fractal(p * 48 + fractal(p * 30, seed + 1, 2)[:, None] * 0.4, seed + 2, 2)) * 2.6, 0, 1)
    tufts = fractal(p * 130, seed + 3, 2)
    colour = ramp(0.15 + clumps * 0.5 + tufts * 0.5, "#1f2d16", "#465c2c", "#76904b")
    return moss, moss * (0.004 + clumps * 0.007 + tufts * 0.003), colour


def soiled(colour, p, seed, height=0.03, much=0.5, code="#3d2d22"):
    """A stain where it has lain in the soil."""
    drift = fractal(p * 9, seed, 3) * 0.03
    return mix(colour, linear(code), smoothstep(height, height - 0.06, p[:, 2] + drift) * much)
