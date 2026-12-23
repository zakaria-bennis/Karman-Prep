# The shape of the river gorge behind the portals (src/lib/places/river/), worked out once: where the rock is.
# One unit is about ten metres. x is across, s is along the river (it repeats every P), z is up, water is 0.
# Rock lies in beds: every bed has its own thickness, hardness and set-back, and is broken into blocks along
# the river. Used by river-bake.py; run that, not this.
import numpy as np
from numba import njit, prange

P = 128.0

@njit(cache=True)
def h1(i, seed):
    """A fixed random number, 0 to 1, for a whole number."""
    n = (i * 374761393 + seed * 668265263) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 16)) * 2246822519) & 0xFFFFFFFF
    return ((n ^ (n >> 13)) & 0xFFFFFF) / 16777216.0


@njit(cache=True)
def h2(i, j, seed):
    return h1(i + j * 7919, seed)


@njit(cache=True)
def n1(s, cells, seed):
    """Smooth noise along the river that repeats after `cells` steps, 0 to 1."""
    x = s / P * cells
    i = int(np.floor(x))
    f = x - i
    f = f * f * f * (f * (f * 6 - 15) + 10)
    return h1(i % cells, seed) * (1 - f) + h1((i + 1) % cells, seed) * f


@njit(cache=True)
def n2(s, z, cells, seed):
    """The same, along the river and up (or across)."""
    x = s / P * cells
    i, j = int(np.floor(x)), int(np.floor(z))
    f, g = x - i, z - j
    f = f * f * f * (f * (f * 6 - 15) + 10)
    g = g * g * g * (g * (g * 6 - 15) + 10)
    a, b = i % cells, (i + 1) % cells
    return (h2(a, j, seed) * (1 - f) + h2(b, j, seed) * f) * (1 - g) + (
        h2(a, j + 1, seed) * (1 - f) + h2(b, j + 1, seed) * f
    ) * g


@njit(cache=True)
def step(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# the beds, from below the river to above the rim: thick hard ones between runs of thin ones
def beds():
    r = np.random.default_rng(21)
    edge, setback, face, hard = [-4.0], [], [], []
    while edge[-1] < 24:
        if r.random() < 0.40:
            for _ in range(r.integers(1, 3)):
                edge.append(edge[-1] + r.uniform(0.9, 2.3))
                setback.append(r.uniform(0.15, 0.9))
                face.append(r.uniform(-0.12, 0.04))
                hard.append(1.0)
        else:
            for _ in range(r.integers(2, 6)):
                edge.append(edge[-1] + r.uniform(0.14, 0.5))
                setback.append(r.uniform(0.0, 0.14))
                face.append(r.uniform(-0.05, 0.16))
                hard.append(r.uniform(0.0, 0.5))
    return [np.array(a) for a in (edge, setback, face, hard)]


EDGE, SETBACK, FACE, HARD = beds()

@njit(cache=True)
def middle(s):
    k = 2 * np.pi / P
    return 4.6 * np.sin(k * s + 0.4) + 2.3 * np.sin(3 * k * s + 1.9) + 0.8 * np.sin(5 * k * s + 4.0)


@njit(cache=True)
def bend(s):
    """Which way the river turns, about -1 to 1: positive toward +x."""
    k = 2 * np.pi / P
    c = 4.6 * np.sin(k * s + 0.4) + 9 * 2.3 * np.sin(3 * k * s + 1.9) + 25 * 0.8 * np.sin(5 * k * s + 4.0)
    return -c / 30.0


@njit(cache=True)
def slope(s):
    k = 2 * np.pi / P
    return k * (
        4.6 * np.cos(k * s + 0.4) + 3 * 2.3 * np.cos(3 * k * s + 1.9) + 5 * 0.8 * np.cos(5 * k * s + 4.0)
    )


@njit(cache=True)
def narrow(s):
    """1 where the walls pinch the river and it runs white."""
    return step(0.62, 0.80, n1(s, 11, 301))


@njit(cache=True)
def foot(s, side):
    """How far from the middle the wall stands at the water."""
    return 2.5 + 1.5 * n1(s, 14, 310 + side) - 0.95 * narrow(s) + 0.5 * bend(s) * (1 if side else -1) * -1


@njit(cache=True)
def rim(s, side):
    return 9.6 + 3.6 * n1(s, 7, 320 + side) + 1.6 * n1(s, 19, 330 + side)


@njit(cache=True)
def lip(s, side):
    """How far from the middle the wall's top stands, without its beds and blocks."""
    return foot(s, side) + 3.0 + 2.6 * n1(s, 10, 340 + side)


@njit(cache=True)
def tilt(s, z):
    """Height within the beds: they dip and wander a little along the river."""
    k = 2 * np.pi / P
    return z + 1.1 * np.sin(k * s + 1.0) + 0.45 * np.sin(2 * k * s + 2.0)


@njit(cache=True)
def blocks(s, cells, seed, jit):
    """Broken into blocks along the river: which block, and how far to its nearest edge."""
    x = s / P * cells
    i = int(np.floor(x))
    a0 = i + jit * (h1((i) % cells, seed) - 0.5)
    a1 = i + 1 + jit * (h1((i + 1) % cells, seed) - 0.5)
    if x < a0:
        i -= 1
        a1 = a0
        a0 = i + jit * (h1((i) % cells, seed) - 0.5)
    elif x >= a1:
        i += 1
        a0 = a1
        a1 = i + 1 + jit * (h1((i + 1) % cells, seed) - 0.5)
    return i % cells, min(x - a0, a1 - x) * P / cells


@njit(cache=True)
def setbacks(s):
    """How far each bed stands back from the river here, on top of those below it."""
    back = np.zeros(len(SETBACK))
    for k in range(1, len(back)):
        q = n1(s, 26, 400 + (k * 13) % 97)
        back[k] = back[k - 1] + 1.35 * SETBACK[k - 1] * step(0.30, 0.72, q)
    return back


@njit(cache=True)
def wall(s, z, side, back):
    """How far from the middle the rock face is, at this place along the river and this height."""
    hz = max(0.0, z)
    H = rim(s, side)
    zb = tilt(s, z) + 0.07 * (n2(s, z * 0.8, 90, 78) - 0.5)
    lean = (z / H) * 1.5
    w = foot(s, side) + lean
    # buttresses and bays, deeper toward the top; side gullies cut right through
    up = 0.35 + 0.65 * min(1.3, hz / 8.0)
    w += up * (3.2 * (n1(s + 0.35 * z, 20, 350 + side) - 0.5) + 1.7 * (n1(s - 0.2 * z, 46, 352 + side) - 0.5))
    g = n1(s, 9, 360 + side)
    cut = abs(n1(s + 0.5 * np.sin(z * 0.5), 15, 362 + side) - 0.5) * 2
    w += 4.2 * step(0.50, 0.85, g) * np.exp(-cut * 5.0) * min(1.2, hz / 7.0)
    # the beds
    k = max(0, np.searchsorted(EDGE, zb) - 1)
    soft = 0.10 if HARD[k - 1] > 0.6 else 0.05
    w += back[k - 1] + (back[k] - back[k - 1]) * step(EDGE[k], EDGE[k] + soft, zb)
    thick = EDGE[k + 1] - EDGE[k]
    inb = (zb - EDGE[k]) / thick
    w += FACE[k]
    # cracks lean and wander
    sc = s + 0.10 * z + 0.45 * (n2(s, z * 0.5, 64, 79) - 0.5)
    sc = sc % P
    if HARD[k] > 0.6:
        b, e = blocks(sc, 74, 500 + side + (k // 2) * 7, 0.85)
        w += 0.62 * (h2(b, k // 2, 510 + side) - 0.5)
        if h2(b, k, 512 + side) < 0.13:
            w += 0.55 * step(0.25, 0.5, inb + 0.6 * (h2(b, k, 513) - 0.5))
        w += 0.42 * np.exp(-((e / 0.075) ** 2)) * step(0.35, 0.8, h2(b, k, 514))
        b2, e2 = blocks(sc, 210, 520 + side + k * 7, 0.8)
        w += 0.16 * (h2(b2, k, 530 + side) - 0.5) + 0.10 * np.exp(-((e2 / 0.04) ** 2))
        # rounded top edge, undercut foot
        w += 0.10 * step(0.86, 1.0, inb) ** 2 + 0.07 * (1 - step(0.0, 0.08, inb))
    else:
        b, e = blocks(sc, 190, 540 + side + k * 7, 0.9)
        w += 0.24 * (h2(b, k, 550 + side) - 0.5) + 0.12 * np.exp(-((e / 0.05) ** 2))
        w += 0.05 * (1 - step(0.0, 0.25, inb))
    # weathering
    w += 0.30 * (n2(s, z * 1.1, 140, 80 + side) - 0.5) + 0.15 * (n2(s, z * 2.6, 330, 82 + side) - 0.5)
    w += 0.07 * (n2(s, z * 6.0, 800, 84 + side) - 0.5)
    # the edge of the plateau is worn round
    t = max(0.0, (z - (H - 1.3)) / 1.3)
    return w + 1.1 * t * t


@njit(cache=True)
def bed(s, x):
    """The river bed and its gravel bars; x is from the middle, + to the right."""
    b, nr = bend(s), narrow(s)
    half = 1.55 + 0.35 * n1(s, 12, 600) - 0.45 * nr  # half the water's width
    mid = 0.75 * max(-1.0, min(1.0, b * 1.6)) * -1  # the deep water keeps to the outside of the bend
    q = (x - mid) / half
    deep = (0.42 + 0.5 * n1(s, 17, 602) + 0.35 * abs(b)) * (1 - 0.68 * nr)
    z = -deep * (1 - q * q) if abs(q) < 1 else 0.17 * (abs(q) - 1) * half
    bump = 0.16 * (n2(s, x * 1.1 + 40, 100, 604) - 0.5) + 0.07 * (n2(s, x * 3.0 + 40, 300, 605) - 0.5)
    rough = n2(s, x * 7.0 + 40, 900, 606)
    return min(z, 0.42) + bump + 0.035 * rough + nr * 0.24 * max(0.0, n2(s, x * 2.2 + 40, 260, 607) - 0.55)


@njit(cache=True)
def scree(s, u, side):
    """Fallen rock heaped against the wall's foot."""
    a = step(0.50, 0.80, n1(s, 17, 610 + side)) * (0.8 + 2.6 * n1(s, 31, 612 + side))
    d = foot(s, side) + 0.55 - u
    z = a - 0.72 * d
    lump = n2(s, u * 2.2 + 90, 260, 614 + side)
    return z + 0.34 * (lump - 0.5) + 0.16 * (n2(s, u * 5.5 + 90, 640, 616 + side) - 0.5) - 0.1


@njit(cache=True)
def plateau(s, u, side):
    H = rim(s, side)
    d = max(0.0, u - lip(s, side))
    return (
        H
        + 0.16 * d
        + 1.8 * (n2(s, u * 0.22 + 60, 26, 620 + side) - 0.5) * min(1.0, d / 3)
        + 0.5 * (n2(s, u * 0.8 + 60, 100, 622 + side) - 0.5)
    )


@njit(cache=True)
def solid(s, u, z, side, back):
    """How far inside the rock (or gravel) this place is; negative in the air."""
    s = s % P
    r = min(u - wall(s, z, side, back), (plateau(s, u, side) - z) * 0.8)
    if z < 4.2:
        r = max(r, (scree(s, u, side) - z) * 0.8)
    if z < 1.0:
        r = max(r, bed(s, u if side else -u) - z)
    return r


# The mesh: a fan of rays from the air above the river outward into the rock. Ray t (0 at the middle of the
# river, 1 far out on the plateau) at place s starts at (c0 foot + c1 lip + c2, e1 rim + e2) and runs along
# (dx, dz); what is kept is how far along it the rock begins.
def rays(n):
    t = (np.arange(n) + 0.5) / n
    bedT, wallT = 0.17, 0.83
    a = np.clip(t / bedT, 0, 1)
    b = np.clip((t - bedT) / (wallT - bedT), 0, 1)
    c = np.clip((t - wallT) / (1 - wallT), 0, 1)
    f = np.zeros((n, 7))  # c0 c1 c2 e1 e2 dx dz
    f[:, 0] = np.where(t < bedT, a, 1 - b)
    f[:, 1] = np.where(t < bedT, 0, b)
    f[:, 2] = 0.05 * a + 0.6 * b + 13.0 * c**1.7
    f[:, 3] = b
    f[:, 4] = -0.15 + 0.35 * b + 2.0 * c**1.7
    s1 = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))
    toWall = s1((t - bedT + 0.07) / 0.17)
    toTop = s1((t - wallT + 0.08) / 0.17)
    ang = np.deg2rad(90 - 62 * toWall + 57 * toTop)
    f[:, 5], f[:, 6] = np.cos(ang), -np.sin(ang)
    reach = 1.6 + 3.2 * s1((t - bedT) / 0.2)  # how far back into the air each ray starts
    return f, reach


@njit(parallel=True, cache=True)
def cast(F, reach, rows, side):
    n = F.shape[0]
    out = np.zeros((rows, n), np.float32)
    for j in prange(rows):
        s = (j + 0.5) / rows * P
        c0, c1, H = foot(s, side), lip(s, side), rim(s, side)
        back = setbacks(s)
        for i in range(n):
            f = F[i]
            x0, z0 = f[0] * c0 + f[1] * c1 + f[2], f[3] * H + f[4]
            r, end = -reach[i], 9.0
            while r > -9 and solid(s, x0 + f[5] * r, z0 + f[6] * r, side, back) > 0:
                r -= 0.4
            before = -1.0
            while r < end:
                v = solid(s, x0 + f[5] * r, z0 + f[6] * r, side, back)
                if v > 0:
                    break
                before = v
                r += max(0.03, min(0.5, -v * 0.4))
            lo, hi = r - max(0.03, min(0.5, -before * 0.4)), r
            for _ in range(9):
                m = 0.5 * (lo + hi)
                if solid(s, x0 + f[5] * m, z0 + f[6] * m, side, back) > 0:
                    hi = m
                else:
                    lo = m
            out[j, i] = hi
    return out
