# Works out the forest's hills once, so a browser only has to plant and draw them (src/lib/places/forest/).
# One square of land, 3200 m a side, that repeats in both directions without a seam: rain wears valleys into
# rising ground, and soil creep rounds the ridges, as on real wooded hills. Writes public/places/forest/
# height.bin (metres, each as its step from its neighbours, zlib).
# Usage: python scripts/dev/forest-land.py [preview.png]   (needs numpy, numba and pillow; under a minute)
import heapq
import os
import sys
import zlib

import numpy as np
from numba import njit
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), "../../public/places/forest")
os.makedirs(OUT, exist_ok=True)
SIZE, FULL, STEP = 3200.0, 512, 0.05  # a height is STEP * n


def layered(n, cells, seed, layers, fall=0.5):
    """Soft noise that repeats across the square."""
    total = np.zeros((n, n))
    for k in range(layers):
        c = cells * 2**k
        r = np.random.default_rng(seed + k).random((c, c))
        g = np.arange(n) / n * c
        i = g.astype(int)
        f = g - i
        f, j = f * f * f * (f * (f * 6 - 15) + 10), (i + 1) % c
        top = r[np.ix_(i, i)] * (1 - f) + r[np.ix_(i, j)] * f
        low = r[np.ix_(j, i)] * (1 - f) + r[np.ix_(j, j)] * f
        total += (top * (1 - f[:, None]) + low * f[:, None] - 0.5) * fall**k
    return total


@njit(boundscheck=True)  # without the check, numba 0.68 crashes here
def wear(z, base, rise, cell, dt, steps, k, creep):
    n = z.shape[0]
    total = n * n
    di = np.array([-1, -1, -1, 0, 0, 1, 1, 1])
    dj = np.array([-1, 0, 1, -1, 1, -1, 0, 1])
    far = np.array([1.4142, 1.0, 1.4142, 1.0, 1.0, 1.4142, 1.0, 1.4142]) * cell
    for _ in range(steps):
        # every place drains to a river, over the lowest lip where it must
        to = np.full(total, -1)
        gap = np.ones(total)
        order = np.empty(total, np.int64)
        seen = np.zeros(total, np.bool_)
        heap = [(0.0, 0)]
        heap.pop()
        for a in range(total):
            if base[a // n, a % n]:
                heapq.heappush(heap, (z[a // n, a % n], a))
                seen[a] = True
        m = 0
        while heap:
            h, a = heapq.heappop(heap)
            order[m] = a
            m += 1
            i, j = a // n, a % n
            for d in range(8):
                b = ((i + di[d]) % n) * n + (j + dj[d]) % n
                if not seen[b]:
                    seen[b] = True
                    to[b] = a
                    gap[b] = far[d]
                    heapq.heappush(heap, (max(z[b // n, b % n], h + 1e-4), b))
        # steepest way down where there is one
        for a in range(total):
            if to[a] < 0:
                continue
            i, j = a // n, a % n
            best = (z[i, j] - z[to[a] // n, to[a] % n]) / gap[a]
            for d in range(8):
                p, q = (i + di[d]) % n, (j + dj[d]) % n
                s = (z[i, j] - z[p, q]) / far[d]
                if s > best and s > 0:
                    best, to[a], gap[a] = s, p * n + q, far[d]
        order = np.argsort(z.ravel())
        area = np.full(total, cell * cell)
        for m in range(total - 1, -1, -1):
            a = order[m]
            if to[a] >= 0:
                area[to[a]] += area[a]
        for m in range(total):
            a = order[m]
            if to[a] < 0:
                continue
            i, j = a // n, a % n
            f = k * dt * area[a] ** 0.45 / gap[a]
            z[i, j] = (z[i, j] + rise[i, j] * dt + f * z[to[a] // n, to[a] % n]) / (1 + f)
        r = creep * dt / (cell * cell)
        times = int(r / 0.2) + 1
        for _ in range(times):
            y = z.copy()
            for i in range(n):
                for j in range(n):
                    if not base[i, j]:
                        near = y[i - 1, j] + y[(i + 1) % n, j] + y[i, j - 1] + y[i, (j + 1) % n]
                        z[i, j] += r / times * (near - 4 * y[i, j])
    return z


def bigger(a):
    """Twice as fine, still without a seam."""
    n = a.shape[0]
    wide = np.pad(a, 4, mode="wrap").astype(np.float32)
    img = Image.fromarray(wide).resize((2 * (n + 8),) * 2, Image.BICUBIC)
    return np.array(img)[8:-8, 8:-8].astype(np.float64)


def rivers(n):
    """Three streams that wind across the square, and join themselves on the other side."""
    base = np.zeros((n, n), np.bool_)
    t = np.linspace(0, 1, n * 8, endpoint=False)
    w = 2 * np.pi * t
    for at, a, b, c in ((0.14, 0.060, 0.030, 0.4), (0.47, 0.075, 0.024, 2.6), (0.80, 0.055, 0.034, 4.5)):
        x = at + a * np.sin(w + c) + b * np.sin(3 * w + 2 * c) + 0.012 * np.sin(7 * w + c)
        base[(x * n).astype(int) % n, (t * n).astype(int)] = True
    return base


n = 128
z = 40 + 30 * layered(n, 3, 5, 5)
for steps in (120, 60, 24):
    cell = SIZE / n
    rise = 0.085 * (1 + 1.1 * layered(n, 2, 60, 3))
    base = rivers(n)
    z[base] = 0
    z = wear(z, base, rise, cell, 10.0, steps, 0.0042, 1.7)
    if n < FULL:
        z = bigger(z)
        n *= 2
z = z + 5 * layered(n, 16, 90, 4) * np.clip(z / 60, 0, 1)
z -= z.min()
print("highest", z.max().round(), "typical", np.percentile(z, [5, 25, 50, 75, 95]).round())

q = np.round(z / STEP).astype(np.int32)
p = np.pad(q, ((1, 0), (1, 0)))
step = (q - p[:-1, 1:] - p[1:, :-1] + p[:-1, :-1]).astype("<i2")
halves = step.view(np.uint8).reshape(-1, 2)
with open(os.path.join(OUT, "height.bin"), "wb") as f:
    f.write(zlib.compress(np.concatenate([halves[:, 0], halves[:, 1]]).tobytes(), 9))
print("height.bin", os.path.getsize(os.path.join(OUT, "height.bin")) // 1024, "KB")

if len(sys.argv) > 1:
    gy, gx = np.gradient(np.tile(z, (2, 2)), SIZE / FULL)
    lit = (0.42 + 0.7 * gx + 0.2 * gy) / np.sqrt(1 + gx * gx + gy * gy)
    Image.fromarray((np.clip(lit, 0, 1) ** 0.6 * 255).astype(np.uint8)).save(sys.argv[1])
