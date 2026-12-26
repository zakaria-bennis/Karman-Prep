"""The land of the stone cones (scripts/dev/stone-cones-scene.py): soft volcanic tuff, cut by water.

A satellite's thirty metres show no cone. So the measured land gives the large shape, and here rain works on it: tables of pale tuff at the
valley's edge, crowds of cones in front of them, each with its own outline, and then many thousand years of running water, which cuts the
rills, folds the walls and joins the cones at the foot. Two rocks lie on one another, as they truly do: a soft cream one that wears to round
folds, and over it a harder rose brown one that stands up steep and pointed. Points lie on lines of sight, closer together near the eye.
"""
import math

import numba as nb
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


@nb.njit(cache=True)
def _flood(z, base):
    """Every spot drains to a lower one; a hollow fills until it spills. Gives the order from low to high, and who drains into whom."""
    rows, cols = z.shape
    n = rows * cols
    f = z.ravel()
    hz, hk, size = np.empty(n + 8, np.float32), np.empty(n + 8, np.int32), 0
    into, seen, order, count = np.full(n, -1, np.int32), np.zeros(n, np.uint8), np.empty(n, np.int32), 0
    flat = base.ravel()

    def push(v, k, size):
        i = size
        while i > 0:
            p = (i - 1) >> 1
            if hz[p] <= v:
                break
            hz[i], hk[i] = hz[p], hk[p]
            i = p
        hz[i], hk[i] = v, k
        return size + 1

    for k in range(n):
        r, c = k // cols, k % cols
        if flat[k] or r == 0 or c == 0 or r == rows - 1 or c == cols - 1:
            seen[k] = 1
            size = push(f[k], k, size)
    while size:
        v, k = hz[0], hk[0]
        size -= 1
        lz, lk, i = hz[size], hk[size], 0
        while True:
            j = 2 * i + 1
            if j >= size:
                break
            if j + 1 < size and hz[j + 1] < hz[j]:
                j += 1
            if hz[j] >= lz:
                break
            hz[i], hk[i] = hz[j], hk[j]
            i = j
        hz[i], hk[i] = lz, lk
        order[count] = k
        count += 1
        r, c = k // cols, k % cols
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                rr, cc = r + dr, c + dc
                if rr < 0 or cc < 0 or rr >= rows or cc >= cols:
                    continue
                q = rr * cols + cc
                if not seen[q]:
                    seen[q] = 1
                    into[q] = k
                    if f[q] <= v:
                        f[q] = v + 1e-4
                    size = push(f[q], q, size)
    return into, order


@nb.njit(cache=True)
def _rain(z, x, y, base, area, into, order, wear, steepest, m, dt):
    """One long spell of rain: water gathers downhill and cuts, and what is too steep for its rock falls."""
    rows, cols = z.shape
    f, X, Y, a = z.ravel(), x.ravel(), y.ravel(), area.copy().ravel()
    w, s = wear.ravel(), steepest.ravel()
    fixed = base.ravel()
    n = len(f)
    # the steepest way down, among those already lower in the order
    for k in range(n):
        if into[k] < 0:
            continue
        r, c = k // cols, k % cols
        best, way = -1.0, into[k]
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                rr, cc = r + dr, c + dc
                if (dr == 0 and dc == 0) or rr < 0 or cc < 0 or rr >= rows or cc >= cols:
                    continue
                q = rr * cols + cc
                drop = f[k] - f[q]
                if drop > 0:
                    g = drop / math.sqrt((X[k] - X[q]) ** 2 + (Y[k] - Y[q]) ** 2)
                    if g > best:
                        best, way = g, q
        into[k] = way
    for i in range(n - 1, -1, -1):
        k = order[i]
        if into[k] >= 0:
            a[into[k]] += a[k]
    for i in range(n):
        k = order[i]
        q = into[k]
        if q < 0 or fixed[k]:
            continue
        d = math.sqrt((X[k] - X[q]) ** 2 + (Y[k] - Y[q]) ** 2)
        cut = dt * w[k] * a[k] ** m / d
        new = (f[k] + cut * f[q]) / (1 + cut)
        most = f[q] + s[k] * d
        if new > most:
            new = most
        f[k] = min(new, f[k])
    return a.reshape(z.shape)


@nb.njit(cache=True, parallel=True)
def _creep(z, x, y, much, base):
    """Round what is soft: every spot moves a little toward the middle of its neighbours."""
    rows, cols = z.shape
    out = z.copy()
    for r in nb.prange(1, rows - 1):
        for c in range(1, cols - 1):
            if not base[r, c]:
                out[r, c] = z[r, c] + much[r, c] * ((z[r - 1, c] + z[r + 1, c] + z[r, c - 1] + z[r, c + 1]) / 4 - z[r, c])
    return out


class Cones:
    """Crowds of them. No two have one outline: each has its own lobes, lean, waist and foot, and is broken by a few flat faces."""

    def __init__(self, seed):
        self.seed = seed

    def one(self, z, X, Y, u, lines, cx, cy, tall, wide, contact, sharp):
        """Raises one cone out of the grid `z`. contact: how far up it the harder rock begins (0 to 1)."""
        r = self.r
        reach = wide * 2.1
        a, b = np.searchsorted(lines, (cy - reach, cy + reach))
        if b - a < 4:
            return
        left, right = np.searchsorted(u, ((cx - reach) / cy, (cx + reach) / cy))
        if right - left < 4:
            return
        part = (slice(a, b), slice(max(left - 2, 0), right + 2))
        dx, dy = X[part] - cx, Y[part] - cy
        turn, slim = r.uniform(0, math.tau), r.uniform(0.62, 1.0)
        p, q = dx * math.cos(turn) + dy * math.sin(turn), (dy * math.cos(turn) - dx * math.sin(turn)) / slim
        way = np.arctan2(q, p)
        lobes = sum(r.uniform(0.02, 0.17) / k**0.45 * np.cos(k * way + r.uniform(0, math.tau)) for k in (1, 2, 3, 4, 5, 7, 9))
        out = np.hypot(p, q) / (wide * (1 + lobes))
        # rain has run down it: narrow flutes, deeper toward the foot, no two alike
        flutes = sum(r.uniform(0.3, 1.0) * np.abs(np.sin(k * way / 2 + r.uniform(0, math.tau) + 0.5 * np.sin(3 * way + r.uniform(0, math.tau)))) for k in r.integers(7, 27, 3)) / 3
        out = out * (1 + r.uniform(0.05, 0.22) * (0.6 - flutes) * np.clip(out, 0, 1))
        # its outline from the top down: how wide it is at each height. A blunt or a sharp tip, a belly, often a waist where the rocks meet, a flaring foot
        tip = r.uniform(0.03, 0.10) if sharp else r.uniform(0.14, 0.38)
        waist = contact + r.uniform(-0.03, 0.03)
        body = r.uniform(0.62, 0.88)  # how wide the harder rock is where it ends
        belly = r.uniform(0.60, 0.80)  # above half: it swells like a bullet; half: a straight cone
        neck = body * r.uniform(0.86, 1.10)
        knots = [(1.0, 0.0), (0.985, tip * 0.6), (0.94, tip + 0.03), (0.6 + 0.4 * waist, tip + 0.02 + body * belly * r.uniform(0.55, 0.8)), (0.3 + 0.7 * waist, body * (0.35 + 0.65 * belly)), (waist + 0.03, body), (waist - 0.02, neck)]
        if waist > 0.22:
            knots.append((0.55 * waist, neck * r.uniform(1.0, 1.14)))
        knots += [(0.07, 1.0 * r.uniform(0.95, 1.1)), (0.0, 1.45)]
        h, w = np.array(knots).T
        w = np.maximum.accumulate(w + np.arange(len(w)) * 1e-3)
        up = np.interp(out, w, h) * tall
        # slabs have fallen: flat faces, each steep, each its own way
        for _ in range(int(r.integers(1, 5))):
            to, lean, off = r.uniform(0, math.tau), math.tan(math.radians(r.uniform(66, 82))), r.uniform(0.22, 0.62) * wide
            face = (off - dx * math.cos(to) - dy * math.sin(to)) * lean + tall * r.uniform(0.25, 0.6)
            up = np.where(up > tall * 0.12, np.minimum(up, np.maximum(face, tall * 0.12)), up)
        # it leans on the ground it stands on
        self.stands[part] = np.maximum(self.stands[part], smooth(1.12, 0.85, out))
        z[part] = np.maximum(z[part], np.where(out < 1.45, self.foot[part] + up - 0.4, -1e9))

    def crowd(self, z, X, Y, u, lines, spots):
        self.foot = z.copy()
        if not hasattr(self, "stands"):
            self.stands = np.zeros(z.shape, "f4")
        for k, s in enumerate(spots):
            self.r = np.random.default_rng([self.seed, int(s[0] * 10) % 99991, int(s[1] * 10)])  # the same cone at the same spot, however fine the drawing
            self.one(z, X, Y, u, lines, *s)
        return z


def carve(z, X, Y, area, fixed, hard, soft_slope, hard_slope, wear, spells, dt, creep, m=0.42, say=True):
    """`hard`(z): 0 in the soft rock, 1 in the harder one above it."""
    z = z.astype("f4")
    for t in range(spells):
        into, order = _flood(z, fixed)
        top = hard(z)
        steep = (soft_slope + (hard_slope - soft_slope) * top).astype("f4")
        gathered = _rain(z, X, Y, fixed, area, into, order, (wear * (1 - 0.72 * top)).astype("f4"), steep, m, dt)
        z = _creep(z, X, Y, (creep * (1 - 0.85 * top)).astype("f4"), fixed)
        if say and t % 5 == 4:
            print("rain", t + 1, flush=True)
    return z, gathered


def stretched(z, lines, u, eye, rows, cols, ease=2.2):
    """The same land with its points where the camera looks: many on a face that stands toward it, few on ground seen flat or turned away."""
    down = np.gradient(z, axis=0) / np.gradient(lines)[:, None]
    seen = np.arctan2(z - eye, lines[:, None])
    turn = np.maximum(np.gradient(seen, axis=0) / np.gradient(np.log(lines))[:, None], 0)
    hidden = seen < np.maximum.accumulate(seen, 0) - 0.010
    weight = 0.12 + ease * turn + 0.32 * np.minimum(np.abs(down), 4)  # a face that falls away is seen from the side at its edge: too few points there, and it goes down in steps
    weight = np.where(hidden, 0.40 * weight, weight)
    k = z.shape[1] / 1500
    weight = gaussian_filter(weight, (2.5 * k, 7 * k))
    total = np.cumsum(weight * np.gradient(np.log(lines))[:, None], 0)
    total /= total[-1]
    want = np.linspace(0, 1, rows)
    at_cols = np.linspace(0, z.shape[1] - 1, cols)
    out = np.empty((rows, cols), "f4")
    i = np.arange(len(lines))
    for c, f in enumerate(at_cols):
        a, b = int(f), min(int(f) + 1, z.shape[1] - 1)
        out[:, c] = np.interp(want, total[:, a] * (1 - (f - a)) + total[:, b] * (f - a), i)
    return out, np.broadcast_to(at_cols[None], out.shape)


def read(field, at, order=1):
    return map_coordinates(field, at, order=order, mode="nearest", prefilter=order > 1)
