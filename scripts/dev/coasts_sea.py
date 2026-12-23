"""The water of every coast (coast, white-beach, ...): real waves, each length travelling at its own speed, summed at every point the camera sees.
Used by coasts_water.py. Everything repeats after LOOP seconds exactly, so the moving water can be a loop.
"""
import math

import numpy as np
from numba import njit, prange

LOOP = 12.0
G = 9.81
rng = np.random.default_rng(12)


def waves(swell, toward, wind=0.024, longest=12.0, count=620, turn=0.35, slow=1.0):
    """Rows of (kx, ky, speed, height, phase, length). `swell`: (length, height) pairs, the long waves from far away.
    `wind`: how rough the wind makes the rest (their mean square slope: 0.024 is a light breeze, 0.010 nearly calm). `slow`: under 1 where the
    water is so shallow that the long waves drag on the ground."""
    head = math.atan2(toward[1], toward[0])
    rows = []
    for length, high in swell:
        for _ in range(4):
            rows.append((length * rng.uniform(0.88, 1.13), head + rng.normal(0, 0.12), high / 4 * rng.uniform(0.6, 1.4)))
    small = []
    for length in np.exp(rng.uniform(math.log(0.03), math.log(longest), count)):
        spread = 0.40 + 0.40 * max(0.0, math.log(6 / length) / math.log(20))
        small.append((length, head + turn + rng.normal(0, spread), length**0.95 * abs(rng.normal(0, 1)) * min(1, (longest * 0.6 / length) ** 1.3)))
    slope = sum((2 * math.pi / n * a) ** 2 / 2 for n, _, a in small)
    rows += [(n, d, a * math.sqrt(wind / slope)) for n, d, a in small]
    out = []
    for length, a, high in rows:
        k = 2 * math.pi / length
        drag = slow if length > longest else 1.0
        speed = 2 * math.pi / LOOP * max(1, round(drag * math.sqrt(G * k * (1 + (0.017 / length) ** 2)) * LOOP / (2 * math.pi)))
        out.append((k * math.cos(a), k * math.sin(a), speed, high, rng.uniform(0, 2 * math.pi), length))
    return np.array(out)


def unseen(short, w):
    """How rough the water looks where its waves are too small to draw: from the slopes left out."""
    order = np.argsort(w[:, 5])
    slope = np.cumsum((w[order, 3] * 2 * np.pi / w[order, 5]) ** 2 / 2)
    left = np.interp(np.log(short * 1.8), np.log(w[order, 5]), slope, left=0)
    return np.clip(np.maximum(left, 1e-6) ** 0.25, 0.04, 0.5)


@njit(parallel=True, fastmath=True)
def surface(x, y, fine, calm, gust, w, time, pinch):
    """Where each point of the still water goes. `fine`: the shortest wave worth drawing there. `calm` and `gust`:
    how much of the swell and of the wind's waves is there, about 1."""
    n = x.size
    out = np.empty((n, 3), np.float32)
    for i in prange(n):
        dx, dy, dz = 0.0, 0.0, 0.0
        for j in range(len(w)):
            keep = (w[j, 5] / fine[i] - 1.0) * 0.5
            if keep <= 0:
                continue
            a = w[j, 3] * min(1.0, keep) * (calm[i] if w[j, 5] > 15 else gust[i])
            p = w[j, 0] * x[i] + w[j, 1] * y[i] - w[j, 2] * time + w[j, 4]
            k = 2 * np.pi / w[j, 5]
            s = np.sin(p) * a * pinch / k
            dx -= s * w[j, 0]
            dy -= s * w[j, 1]
            dz += np.cos(p) * a
        out[i, 0], out[i, 1], out[i, 2] = x[i] + dx, y[i] + dy, dz
    return out


# --- foam: made where the swell meets rock, then carried about by the water until it thins away
CELL = 0.06
WEST, EAST, SOUTH, NORTH = -30.0, 30.0, 3.0, 75.0  # the water that has foam: `region` sets it for each place


def region(west, east, south, north, cell):
    global WEST, EAST, SOUTH, NORTH, CELL
    WEST, EAST, SOUTH, NORTH, CELL = west, east, south, north, cell


def solid(clouds):
    """Where rock stands out of the water, from the scans' own points (each n x 3)."""
    high = np.full((int(round((NORTH - SOUTH) / CELL)), int(round((EAST - WEST) / CELL))), -9.0, "f4")
    for p in clouds:
        r, c = ((p[:, 1] - SOUTH) / CELL).astype(int), ((p[:, 0] - WEST) / CELL).astype(int)
        ok = (r >= 0) & (c >= 0) & (r < high.shape[0]) & (c < high.shape[1])
        np.maximum.at(high, (r[ok], c[ok]), p[ok, 2])
    return high


@njit(parallel=True, fastmath=True)
def field(xs, ys, w, time):
    """On a coarse grid: height, upward speed, and the water's own to and fro."""
    out = np.zeros((4, len(ys), len(xs)), np.float32)
    for r in prange(len(ys)):
        for c in range(len(xs)):
            for j in range(len(w)):
                p = w[j, 0] * xs[c] + w[j, 1] * ys[r] - w[j, 2] * time + w[j, 4]
                k = np.sqrt(w[j, 0] ** 2 + w[j, 1] ** 2)
                a, b = w[j, 3] * np.cos(p), w[j, 3] * w[j, 2]
                out[0, r, c] += a
                out[1, r, c] += b * np.sin(p)
                out[2, r, c] += a * w[j, 2] * w[j, 0] / k
                out[3, r, c] += a * w[j, 2] * w[j, 1] / k
    return out


def eddies(count=90, small=0.9):
    """Slow turning in the water, which draws foam out into threads."""
    rows = []
    for _ in range(count):
        length = math.exp(rng.uniform(math.log(small), math.log(small * 9)))
        k, a = 2 * math.pi / length, rng.uniform(0, 2 * math.pi)
        rows.append((k * math.cos(a), k * math.sin(a), 2 * math.pi / LOOP * rng.integers(-3, 4), 0.07 * length**0.4 / k, rng.uniform(0, 6.28)))
    return np.array(rows)


@njit(parallel=True, fastmath=True)
def swirl(xs, ys, e, time):
    out = np.zeros((2, len(ys), len(xs)), np.float32)
    for r in prange(len(ys)):
        for c in range(len(xs)):
            for j in range(len(e)):
                s = np.sin(e[j, 0] * xs[c] + e[j, 1] * ys[r] - e[j, 2] * time + e[j, 4]) * e[j, 3]
                out[0, r, c] += s * e[j, 1]
                out[1, r, c] -= s * e[j, 0]
    return out


def foam(high, w, times, step=0.0625, strong=1.0, reach=2.4, fade=0.24, churn=1.0, keep_at=None):
    """For each of these moments of the loop: how much foam (thick is 1), and how far the water has carried it, in
    two staggered copies, so that its lace can be drawn as fine as the picture needs. Repeats every LOOP seconds. Each is handed to `keep_at` as
    soon as it is ready: together they would fill the memory."""
    import cv2
    from scipy.ndimage import distance_transform_edt, gaussian_filter

    rows, cols = high.shape
    rock = high > 0.0
    away = gaussian_filter(distance_transform_edt(~rock).astype("f4") * CELL, 2)
    gy, gx = np.gradient(gaussian_filter(away, 6), CELL)
    at = lambda n, big, low: low + (np.arange(0, n, big) + big / 2) * CELL
    full = lambda a: cv2.resize(a, (cols, rows), interpolation=cv2.INTER_LINEAR)
    long, e = w[w[:, 5] > 5], eddies(small=max(0.9, CELL * 12))
    C, R = np.meshgrid(np.arange(cols, dtype="f4"), np.arange(rows, dtype="f4"))
    edge, near = np.exp(-away / (0.15 * reach)), np.exp(-away / reach)
    turns = int(round(LOOP / step))
    part = turns // 6  # the lace starts afresh this often, before it is pulled out of shape
    now = np.zeros((rows, cols), "f4")
    trail = [np.zeros((rows, cols, 2), "f4") for _ in range(2)]
    for n in range(-2 * turns, turns):
        t = n * step
        up, rise, u, v = (full(q) for q in field(at(cols, 14, WEST), at(rows, 14, SOUTH), long, t))
        a, b = (full(q) for q in swirl(at(cols, 5, WEST), at(rows, 5, SOUTH), e, t))
        hit = strong * np.clip(rise * 1.3 + up * 0.5, 0, 1.4 / strong)
        push = hit * near * 1.2
        u, v = u * 0.55 + a * churn * (0.5 + 0.9 * near) + gx * push, v * 0.55 + b * churn * (0.5 + 0.9 * near) + gy * push
        mx, my = (C - u * (step / CELL)).astype("f4"), (R - v * (step / CELL)).astype("f4")
        move = lambda q: cv2.remap(q, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        now = np.clip(move(now) * (1 - step * fade) + (edge * hit * 3.4 + near**2 * np.clip(hit - 0.35, 0, 1) * 1.5) * step, 0, 1.5)
        now[rock] = 0
        for i in (0, 1):
            trail[i] = move(trail[i]) + np.dstack([u, v]).astype("f4") * step
            if (n + i * part // 2) % part == 0:
                trail[i][:] = 0
        if n >= 0:
            for q in times:
                if t - 1e-6 <= q % LOOP < t + step - 1e-6:
                    keep_at(q, now.astype("f2"), trail[0].astype("f2"), trail[1].astype("f2"), (n % part) / part)
    return away.astype("f2")


def read(grid, x, y, outside=0.0):
    import cv2

    c, r = ((x - WEST) / CELL - 0.5).astype("f4"), ((y - SOUTH) / CELL - 0.5).astype("f4")
    n = 30000
    pad = -len(c) % n
    c, r = (np.pad(q, (0, pad), constant_values=-99).reshape(-1, n) for q in (c, r))
    got = cv2.remap(np.asarray(grid, "f4"), c, r, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(outside,) * 4)
    return got.reshape(-1, *np.shape(grid)[2:])[: len(x)]


def bubbles(size=6.0):
    """The look of foam on water, `size` metres square and repeating: 1 on the threads, 0 in the holes between them."""
    from scipy.ndimage import gaussian_filter
    from scipy.spatial import cKDTree

    n, gen = 1536, np.random.default_rng(8)
    y, x = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
    bend = lambda size: (lambda q: q / q.std())(gaussian_filter(gen.normal(size=(n, n)), size, mode="wrap"))
    total = np.zeros((n, n))
    for count, share, pull in ((130, 1.0, 26), (700, 0.75, 12), (4200, 0.6, 5), (24000, 0.62, 1.5)):
        spots = gen.random((count, 2)) * n
        gap = n / math.sqrt(count)
        d, _ = cKDTree(spots, boxsize=n).query(np.stack([(y + bend(gap * 0.6) * pull) % n, (x + bend(gap * 0.6) * pull) % n], -1).reshape(-1, 2), 2, workers=-1)
        wall = 1 - np.clip((d[:, 1] - d[:, 0]).reshape(n, n) / gap / 0.55, 0, 1)
        total = np.maximum(total, wall**1.6 * share * np.clip(0.75 + 0.3 * bend(gap * 1.4), 0.2, 1.1))
    return np.clip(total + 0.06 * bend(1.5), 0, 1.1).astype("f4")


def cover(state, web, x, y, size=6.0, soft=1.25):
    """How white the water is at each point: solid where the foam is thick, threads where it is thin."""
    import cv2

    much = read(state[0], x, y)
    lace, whole = 0, 0
    for i in (0, 1):
        moved = read(state[1 + i], x, y)
        age = (state[3] + i * 0.5) % 1
        share = 1 - abs(age * 2 - 1) + 1e-3
        c, r = (((q - moved[:, k] + 3.1 * i) % size) / size * web.shape[0] for k, q in enumerate((x, y)))
        n = 30000
        pad = -len(c) % n
        c, r = (np.pad(q, (0, pad)).reshape(-1, n).astype("f4") for q in (c, r))
        lace = lace + share * cv2.remap(web, c, r, cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP).ravel()[: len(x)]
        whole += share
    lace /= whole
    # froth: grain everywhere, solid only where it is fresh, fading softly to nothing
    grain = np.clip(0.25 + 0.95 * lace, 0, 1.1)
    return np.clip(np.clip(much * soft, 0, 1) ** 1.25 * grain + np.clip(much * soft - 0.75, 0, 0.5), 0, 1), much
