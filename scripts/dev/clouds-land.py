# The mountains of the sea of clouds (used by clouds-bake.py): a square of land that repeats without a seam,
# raised where the flight wants a summit and then worn down by running water and rockfall, which is what gives
# real mountains their branching ridges. x and y are in kilometres; the flight crosses the square again and
# again on a slant (one square across for every two along), so it is 71 km before it meets the same summit.
import numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter, map_coordinates

P = 32.0  # the square, km
WAY = np.array([1.0, 2.0]) / np.sqrt(5)  # where the flight is heading
RIGHT = np.array([WAY[1], -WAY[0]])
# each summit: how far along the flight, how far to its right, how hard it is pushed up, how wide
SUMMITS = [
    (5.0, 3.7, 1.00, 1.7), (12.5, -4.2, 1.30, 2.1), (15.0, -7.2, 0.8, 1.5), (21.0, 4.3, 0.85, 1.5),
    (28.5, -3.4, 0.80, 1.3), (36.5, 4.3, 1.35, 2.2), (39.5, 7.0, 0.9, 1.5), (46.0, -4.4, 1.10, 1.9),
    (54.0, 3.4, 0.85, 1.4), (61.5, -3.9, 1.05, 1.7), (68.0, 6.6, 0.75, 1.4), (50.5, -7.1, 0.7, 1.4),
]  # fmt: skip


def wrap(a):
    return (a + P / 2) % P - P / 2


def soft_noise(n, cells, rng):
    """Smooth noise on an n by n square that repeats."""
    r, g = rng.random((cells, cells)), np.arange(n) / n * cells
    i = g.astype(int)
    f = g - i
    f, j = f * f * f * (f * (f * 6 - 15) + 10), (i + 1) % cells
    top = r[np.ix_(i, i)] * (1 - f) + r[np.ix_(i, j)] * f
    return top * (1 - f[:, None]) + (r[np.ix_(j, i)] * (1 - f) + r[np.ix_(j, j)] * f) * f[:, None]


def layered(n, cells, rng, layers, fall=0.5):
    return sum(soft_noise(n, cells * 2**k, rng) * fall**k for k in range(layers)) / sum(
        fall**k for k in range(layers)
    )


@njit
def wear(h, up, fixed, cell, k, m, dt, steep, turns):
    """Water cuts down along its way to the sea, faster the more of it there is; what stands too steep falls."""
    n = h.shape[0]
    N = n * n
    H = h.ravel()
    down, far = np.empty(N, np.int64), np.empty(N)
    area, given, order = np.empty(N), np.empty(N, np.int32), np.empty(N, np.int64)
    for _ in range(turns):
        given[:] = 0
        for i in range(N):
            down[i], far[i] = i, cell
            if fixed.flat[i]:
                continue
            y, x = i // n, i % n
            best = 0.0
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    if a == 0 and b == 0:
                        continue
                    j = ((y + a) % n) * n + (x + b) % n
                    d = cell * (1.41421356 if a and b else 1.0)
                    s = (H[i] - H[j]) / d
                    if s > best:
                        best, down[i], far[i] = s, j, d
            if down[i] != i:
                given[down[i]] += 1
        # from the ridges down: every place after all that drain into it
        top = 0
        for i in range(N):
            area[i] = cell * cell
            if given[i] == 0:
                order[top] = i
                top += 1
        at = 0
        while at < top:
            i = order[at]
            at += 1
            j = down[i]
            if j != i:
                area[j] += area[i]
                given[j] -= 1
                if given[j] == 0:
                    order[top] = j
                    top += 1
        for q in range(top - 1, -1, -1):
            i = order[q]
            if fixed.flat[i]:
                continue
            j = down[i]
            z = H[i] + dt * up.flat[i]
            if j != i:
                c = k.flat[i] * dt * area[i] ** m / far[i]
                z = (z + c * H[j]) / (1 + c)
                z = min(z, H[j] + steep.flat[i] * far[i])
            H[i] = z
    return h


def bigger(h):
    """Twice as many places each way, still without a seam."""
    n = h.shape[0]
    p = np.fft.fftshift(np.fft.fft2(h))
    q = np.zeros((2 * n, 2 * n), complex)
    q[n // 2 : n // 2 + n, n // 2 : n // 2 + n] = p
    return np.fft.ifft2(np.fft.ifftshift(q)).real * 4


def land(size=2048):
    rng = np.random.default_rng(5)
    n = 512
    h = None
    while n <= size:
        g = (np.arange(n) + 0.5) / n * P
        X, Y = np.meshgrid(g, g)
        r = np.random.default_rng(3)
        wx = X + 1.5 * (layered(n, 16, r, 4) - 0.5) + 0.5 * (layered(n, 64, r, 3) - 0.5)
        wy = Y + 1.5 * (layered(n, 16, r, 4) - 0.5) + 0.5 * (layered(n, 64, r, 3) - 0.5)
        up = np.zeros((n, n))
        for s, l, much, wide in SUMMITS:
            c = WAY * s + RIGHT * l
            d = np.hypot(wrap(wx - c[0]), wrap(wy - c[1])) / wide
            up = np.maximum(up, much * np.exp(-d * d * 1.1))
        up *= 0.55 + 0.9 * layered(n, 40, r, 4)
        fixed = up < 0.03
        hard = layered(n, 32, r, 5)
        k = 0.55 + 0.9 * layered(n, 48, r, 4)
        steep = 1.0 + 2.2 * np.clip((hard - 0.35) / 0.3, 0, 1)
        steep *= 0.55 + 0.9 * layered(n, 128, r, 2 if n == 512 else 3, 0.8)
        if h is None:
            h = np.where(fixed, 0, 0.05 * rng.random((n, n)))
            turns = 260
        else:
            h = bigger(h)
            h = np.where(fixed, 0, np.maximum(h, 0) + 0.004 * rng.random((n, n)))
            turns = 60 if n == 1024 else 30
        h = wear(h.copy(), up * 3.2, fixed, P / n, k * 2.3, 0.42, 0.02, steep, turns)
        n *= 2
    return crags(h)


def crags(h):
    """Bends the straight lines the wearing leaves behind, and breaks the steep faces into ribs and ledges."""
    n = h.shape[0]
    r, cell = np.random.default_rng(8), P / n
    i, j = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
    a, b = (0.22 / cell * (layered(n, 128, r, 4, 0.6) - 0.5) for _ in range(2))
    h = map_coordinates(h, [i + a, j + b], order=1, mode="grid-wrap")
    gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * cell)
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * cell)
    slope = gaussian_filter(np.hypot(gx, gy), 0.05 / cell, mode="wrap")
    ribs = sum(
        0.55**k * (1 - np.abs(2 * layered(n, 96 * 2**k, r, 2) - 1) * 2.2) for k in range(4 if n > 1024 else 3)
    )
    ledges = np.sin(h * 46 + 9 * layered(n, 24, r, 3)) * 0.006
    h = gaussian_filter(h, 0.012 / cell, mode="wrap")
    return np.where(h > 0, np.maximum(h + np.clip(slope, 0, 1.6) * (0.026 * (ribs - 0.9) + ledges), 0), 0)
