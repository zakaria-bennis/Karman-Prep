"""White water as a camera records it. Bubbles and drops by the million are carried by the worked-out current, thrown up
where it breaks and falling freely where it drops; the picture gathers their paths for as long as the shutter is open.
Used by streams-plate.py: `cover` is how much of each dot is hidden by white water, 0 to 1.
"""
import numpy as np
from numba import njit, prange
from scipy.ndimage import gaussian_filter


@njit(cache=True)
def near(f, a, b):
    i, j = int(a), int(b)
    if i < 0 or j < 0 or i >= f.shape[0] - 1 or j >= f.shape[1] - 1:
        return 0.0
    s, t = a - i, b - j
    return (f[i, j] * (1 - t) + f[i, j + 1] * t) * (1 - s) + (f[i + 1, j] * (1 - t) + f[i + 1, j + 1] * t) * s


@njit(parallel=True, cache=True)
def gather(start, kick, born, life, size, top, u, v, wet, x0, y0, cell, far, eye, ca, sa, focal, shutter, dt, bands):
    """Follows every bubble; writes its light where it can be seen."""
    h, w = far.shape
    out = np.zeros((bands, h, w), np.float32)
    n = len(start)
    for band in prange(bands):
        for k in range(band * n // bands, (band + 1) * n // bands):
            x, y = start[k, 0], start[k, 1]
            z = near(top, (y - y0) / cell, (x - x0) / cell) + 0.002
            vx, vy, vz = kick[k]
            t = born[k]
            free = vz > 0.05
            ox = oy = -1.0
            while t < min(shutter, born[k] + life[k]):
                a, b = (y - y0) / cell, (x - x0) / cell
                if near(wet, a, b) < 0.3 and not free:
                    break
                s = near(top, a, b)
                if free or z > s + 0.02:  # in the air
                    vz -= 9.81 * dt
                    z += vz * dt
                    x += vx * dt
                    y += vy * dt
                    s = near(top, (y - y0) / cell, (x - x0) / cell)
                    if z < s:
                        z, vz, free = s, 0.0, False
                else:  # in the water: it takes up the current's own speed
                    r = min(1.0, dt * 14)
                    vx += (near(u, a, b) * 0.85 + 0.15 * kick[k, 0] - vx) * r
                    vy += (near(v, a, b) * 0.85 + 0.15 * kick[k, 1] - vy) * r
                    x += vx * dt
                    y += vy * dt
                    new = near(top, (y - y0) / cell, (x - x0) / cell)
                    if new < z - 0.05:  # it runs over an edge
                        vz = -0.3
                    else:
                        z = new
                t += dt
                if t < 0:
                    continue
                pz = z - eye
                ahead, up = ca * y + sa * pz, -sa * y + ca * pz
                if ahead < 0.5:
                    break
                px, py = x / ahead * focal + w / 2, h / 2 - up / ahead * focal
                if ox >= 0:
                    steps = int(max(abs(px - ox), abs(py - oy))) + 1
                    if steps < 200:
                        light = (size[k] * focal / ahead) ** 2 * dt / shutter / steps
                        d = np.sqrt(x * x + y * y + pz * pz)
                        for q in range(steps):
                            f = (q + 0.5) / steps
                            gx, gy = ox + (px - ox) * f - 0.5, oy + (py - oy) * f - 0.5
                            i, j = int(np.floor(gy)), int(np.floor(gx))
                            if i < 0 or j < 0 or i >= h - 1 or j >= w - 1 or d > far[i, j] * 1.012 + 0.05:
                                continue
                            s1, t1 = gy - i, gx - j
                            out[band, i, j] += light * (1 - s1) * (1 - t1)
                            out[band, i, j + 1] += light * (1 - s1) * t1
                            out[band, i + 1, j] += light * s1 * (1 - t1)
                            out[band, i + 1, j + 1] += light * s1 * t1
                ox, oy = px, py
    return out


def cover(d, x0, y0, cell, far, eye, pitch, half, shutter=0.25, n=2_500_000, thick=1.0, thrown=0.10, seed=4):
    """`shutter`: seconds. `thrown`: the share of drops that leave the water. `thick`: how dense the white is."""
    r = np.random.default_rng(seed)
    top, u, v, wet, white = (np.asarray(d[k], "f8") for k in ("top", "u", "v", "wet", "white"))
    rows, cols = white.shape
    y = y0 + np.arange(rows)[:, None] * cell
    speed = np.hypot(u, v)
    steep = np.hypot(*np.gradient(gaussian_filter(top, 1.0), cell))
    # it is born where the water breaks or races downhill, and in clots, never evenly
    clots = np.exp(1.1 * np.clip(gaussian_filter(r.normal(size=white.shape), 2.2) * 7.8, -2.5, 2.0))
    birth = (np.clip(white, 0, 1.2) ** 1.5 + 0.8 * np.clip(steep - 0.25, 0, 1.2) * np.clip(speed - 0.6, 0, 2)) * (wet > 0.5) * clots
    total = birth.sum() * cell**2
    p = (birth / np.maximum(y, 2.0) ** 1.4).ravel()  # more of them near the eye, each standing for less
    pick = r.choice(p.size, n, p=p / p.sum())
    i, j = np.unravel_index(pick, white.shape)
    start = np.stack([x0 + (j + r.uniform(-0.5, 0.5, n)) * cell, y0 + (i + r.uniform(-0.5, 0.5, n)) * cell], -1)
    share = np.maximum(start[:, 1], 2.0) ** 1.4
    share /= share.mean()
    base = np.stack([u[i, j], v[i, j]], -1)
    kick = np.zeros((n, 3))
    kick[:, :2] = base * r.normal(1, 0.15, (n, 1)) + r.normal(0, 0.05, (n, 2))
    up = r.uniform(size=n) < thrown * np.clip(white[i, j], 0, 1)
    kick[up, 2] = np.abs(r.normal(0, 0.75, up.sum())) * np.clip(speed[i, j][up], 0.5, 1.8)
    kick[up, :2] += r.normal(0, 0.35, (up.sum(), 2))
    life = r.exponential(0.30, n) + 0.05
    born = r.uniform(-0.9, shutter, n)
    h, w = far.shape
    focal, a = w / 2 / np.tan(np.radians(half)), np.radians(pitch)
    # each stands for this much white water: enough to hide the bed where it breaks hardest
    size = np.sqrt(share * total / n * 0.40 * thick) * r.uniform(0.6, 1.4, n)
    got = gather(start, kick, born, life, size, top, u, v, wet, x0, y0, cell, far, eye, np.cos(a), np.sin(a), focal, shutter, 1 / 240, 4).sum(0)
    return 1 - np.exp(-got)


@njit(parallel=True, cache=True)
def tumble(start, kick, born, size, front, fx, fz, fcell, far, eye, ca, sa, focal, shutter, dt, seeds, bands):
    """The same for a high fall: drops let go at the edge, falling, striking the rock where it stands out."""
    h, w = far.shape
    out = np.zeros((bands, h, w), np.float32)
    n = len(start)
    for band in prange(bands):
        np.random.seed(seeds[band])
        for k in range(band * n // bands, (band + 1) * n // bands):
            x, y, z = start[k]
            vx, vy, vz = kick[k]
            t, bounces, after = born[k], 0, 0.0
            ox = oy = -1.0
            while t < shutter:
                drag = 1 - 0.10 * abs(vz) * dt
                vz = (vz - 9.81 * dt) * drag
                x, y, z = x + vx * dt, y + vy * dt, z + vz * dt
                t += dt
                rock = near(front, (z - fz) / fcell, (x - fx) / fcell)
                if rock > 0 and y > rock - 0.02:  # it strikes a ledge: thrown out and aside, slower
                    y = rock - 0.03
                    vy = -abs(np.random.normal(0.0, 0.10 * abs(vz) + 0.15))
                    vx = vx * 0.5 + np.random.normal(0.0, 0.07 * abs(vz) + 0.05)
                    vz *= np.random.uniform(0.45, 0.85)
                    bounces += 1
                if z < 0.0:  # the pool throws some of it up again, once
                    if after > 0 or np.random.random() > 0.35:
                        break
                    after = 1.0
                    z, vz = 0.01, abs(np.random.normal(0.0, 1.5))
                    vx, vy = np.random.normal(0.0, 0.7), np.random.normal(-0.3, 0.7)
                if t < 0:
                    continue
                pz = z - eye
                ahead, up = ca * y + sa * pz, -sa * y + ca * pz
                px, py = x / ahead * focal + w / 2, h / 2 - up / ahead * focal
                if ox >= 0:
                    steps = int(max(abs(px - ox), abs(py - oy))) + 1
                    light = (size[k] * focal / ahead) ** 2 * dt / shutter / steps
                    d = np.sqrt(x * x + y * y + pz * pz)
                    for q in range(steps):
                        f = (q + 0.5) / steps
                        gx, gy = ox + (px - ox) * f - 0.5, oy + (py - oy) * f - 0.5
                        i, j = int(np.floor(gy)), int(np.floor(gx))
                        if i < 0 or j < 0 or i >= h - 1 or j >= w - 1 or d > far[i, j] + 0.45:
                            continue
                        s1, t1 = gy - i, gx - j
                        out[band, i, j] += light * (1 - s1) * (1 - t1)
                        out[band, i, j + 1] += light * (1 - s1) * t1
                        out[band, i + 1, j] += light * s1 * (1 - t1)
                        out[band, i + 1, j + 1] += light * s1 * t1
                ox, oy = px, py
    return out


def fall(d, middle, wide, far, eye, pitch, half, shutter=0.1, n=2_000_000, thick=1.0, seed=7):
    """`d`: the rock in front of which it falls (front, fx, fz, tops), as the scene saved it."""
    r = np.random.default_rng(seed)
    front, fx, fz, tops = (np.asarray(d[k], "f8") for k in ("front", "fx", "fz", "tops"))
    cell = fx[1] - fx[0]
    # it comes over in a few tongues, each pulsing: clots of drops let go together
    tongues = np.array([(-0.24, 0.13, 1.0), (0.06, 0.17, 1.6), (0.33, 0.10, 0.8), (0.62, 0.05, 0.18), (-0.58, 0.05, 0.14)])
    which = r.choice(len(tongues), n, p=tongues[:, 2] / tongues[:, 2].sum())
    aside = r.normal(0, 1, n)
    x = middle + wide * (tongues[which, 0] + tongues[which, 1] * aside) * 1.4
    seconds = 2.6
    born = r.uniform(-seconds, shutter, n)
    beat = gaussian_filter(r.normal(size=(len(tongues) * 9, 520)), (1.0, 2.2), mode="wrap")
    beat /= beat.std()
    row = which * 9 + np.clip(4 + aside * 2, 0, 8).astype(int)
    pulse = np.exp(0.75 * beat[row, ((born + seconds) / (seconds + shutter) * 519).astype(int)])
    top = np.interp(x, fx, tops)
    i = np.clip(((top - 0.12 - fz[0]) / (fz[1] - fz[0])).astype(int), 0, len(fz) - 1)
    j = np.clip(((x - fx[0]) / cell).astype(int), 0, len(fx) - 1)
    start = np.stack([x, np.minimum(front[i, j], 17.5) - 0.04 - 0.10 * r.uniform(size=n), top + r.uniform(-0.05, 0.05, n)], -1)
    kick = np.stack([r.normal(0, 0.07, n), -np.abs(r.normal(0.55, 0.16, n)), r.normal(-0.4, 0.15, n)], -1)
    h, w = far.shape
    focal, a = w / 2 / np.tan(np.radians(half)), np.radians(pitch)
    size = np.sqrt(9.0 * wide * thick * pulse / n) * r.uniform(0.6, 1.4, n)
    seeds = np.arange(4) + seed
    got = tumble(start, kick, born, size, front, fx[0], fz[0], cell, far, eye, np.cos(a), np.sin(a), focal, shutter, 1 / 300, seeds, 4).sum(0)
    return 1 - np.exp(-got)
