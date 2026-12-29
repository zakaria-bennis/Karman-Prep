"""A drop of heavy ink falling into still water, worked out in three dimensions: the water on a grid (Boussinesq flow,
kept free of sources by a Fourier step), the ink as millions of specks carried along by it. Each saved picture is how
much ink a line of sight crosses, which is just what a photograph of a water tank shows: thin sheets, darker where
they are seen edge on. Needs numpy, scipy, numba and pillow:
python3 scripts/dev/exam-scenes/color-in-water-flow.py <scratch folder> <drop|cloud> [specks in millions]"""
import sys
from pathlib import Path

import numpy as np
from numba import njit, prange, set_num_threads
from scipy import fft

set_num_threads(2)
N, TALL = 96, 2
SHAPE = (N * TALL, N, N)  # down, across, away from us
CELL = 1.0 / N


@njit(parallel=True, fastmath=True, cache=True)
def carry(v, old, dt, out):
    """Every point of the grid takes what the water brought it from upstream."""
    nz, ny, nx = v.shape[1:]
    for k in prange(nz):
        for j in range(ny):
            for i in range(nx):
                z = k - dt * v[0, k, j, i] * N
                y = j - dt * v[1, k, j, i] * N
                x = i - dt * v[2, k, j, i] * N
                kz, ky, kx = int(np.floor(z)), int(np.floor(y)), int(np.floor(x))
                fz, fy, fx = z - kz, y - ky, x - kx
                # cubic weights keep the small eddies that straight lines would smear
                for c in range(3):
                    total = 0.0
                    for a in range(-1, 3):
                        wa = weight(a, fz)
                        za = (kz + a) % nz
                        for b in range(-1, 3):
                            wb = wa * weight(b, fy)
                            yb = (ky + b) % ny
                            for d in range(-1, 3):
                                total += wb * weight(d, fx) * old[c, za, yb, (kx + d) % nx]
                    out[c, k, j, i] = total


@njit(fastmath=True, inline="always")
def weight(a, f):
    if a == -1:
        return ((2 - f) * f - 1) * f * 0.5
    if a == 0:
        return ((3 * f - 5) * f * f + 2) * 0.5
    if a == 1:
        return ((4 - 3 * f) * f + 1) * f * 0.5
    return (f - 1) * f * f * 0.5


@njit(fastmath=True, inline="always")
def at(v, c, z, y, x):
    nz, ny, nx = v.shape[1:]
    z, y, x = z * N, y * N, x * N
    kz, ky, kx = int(np.floor(z)), int(np.floor(y)), int(np.floor(x))
    fz, fy, fx = z - kz, y - ky, x - kx
    total = 0.0
    for a in range(2):
        for b in range(2):
            for d in range(2):
                w = (fz if a else 1 - fz) * (fy if b else 1 - fy) * (fx if d else 1 - fx)
                total += w * v[c, (kz + a) % nz, (ky + b) % ny, (kx + d) % nx]
    return total


@njit(parallel=True, fastmath=True, cache=True)
def drift(p, v, dt):
    for i in prange(p.shape[0]):
        z, y, x = p[i, 0], p[i, 1], p[i, 2]
        mz = z + 0.5 * dt * at(v, 0, z, y, x)
        my = y + 0.5 * dt * at(v, 1, z, y, x)
        mx = x + 0.5 * dt * at(v, 2, z, y, x)
        p[i, 0] = z + dt * at(v, 0, mz, my, mx)
        p[i, 1] = y + dt * at(v, 1, mz, my, mx)
        p[i, 2] = x + dt * at(v, 2, mz, my, mx)


@njit(fastmath=True, cache=True)
def heap(p, every, shape):
    """How much ink is in each cell."""
    out = np.zeros(shape, dtype=np.float32)
    for i in range(0, p.shape[0], every):
        z, y, x = p[i, 0] * N, p[i, 1] * N, p[i, 2] * N
        kz, ky, kx = int(np.floor(z)), int(np.floor(y)), int(np.floor(x))
        fz, fy, fx = z - kz, y - ky, x - kx
        for a in range(2):
            for b in range(2):
                for d in range(2):
                    w = (fz if a else 1 - fz) * (fy if b else 1 - fy) * (fx if d else 1 - fx)
                    out[(kz + a) % shape[0], (ky + b) % shape[1], (kx + d) % shape[2]] += w
    return out


@njit(fastmath=True, cache=True)
def look(p, v, wide):
    """The picture: ink along each line of sight, and how that ink moves (across, down)."""
    out = np.zeros((3, wide * TALL, wide), dtype=np.float32)
    for i in range(p.shape[0]):
        z, y = p[i, 0] * wide - 0.5, p[i, 1] * wide - 0.5
        kz, ky = int(np.floor(z)), int(np.floor(y))
        if kz < 0 or ky < 0 or kz >= wide * TALL - 1 or ky >= wide - 1:
            continue
        fz, fy = z - kz, y - ky
        across = down = 0.0
        if i % 8 == 0:
            across, down = 8 * at(v, 1, p[i, 0], p[i, 1], p[i, 2]), 8 * at(v, 0, p[i, 0], p[i, 1], p[i, 2])
        for a in range(2):
            for b in range(2):
                w = (fz if a else 1 - fz) * (fy if b else 1 - fy)
                out[0, kz + a, ky + b] += w
                out[1, kz + a, ky + b] += w * across
                out[2, kz + a, ky + b] += w * down
    return out


def seed(kind: str, count: int, rng: np.random.Generator) -> tuple[np.ndarray, np.ndarray]:
    """The ink at the start, and the push it comes in with."""
    z, y, x = (np.indices(SHAPE).astype(np.float32) + 0.5) / N
    v = np.zeros((3, *SHAPE), dtype=np.float32)
    if kind == "drop":
        balls = [(0.17, 0.5, 0.5, 0.078, 0.75)]
    else:
        # a small pour: drops of several sizes close after each other
        balls = [(0.26, 0.50, 0.5, 0.072, 0.8), (0.15, 0.36, 0.46, 0.055, 0.7), (0.13, 0.64, 0.55, 0.058, 0.8), (0.04, 0.50, 0.44, 0.048, 0.9)]
    parts = []
    share = np.array([b[3] ** 3 for b in balls])
    share = share / share.sum() * 0.86
    for (bz, by, bx, r, push), s in zip(balls, share):
        n = int(count * s)
        d = rng.standard_normal((n, 3))
        d *= (rng.random(n) ** (1 / 3) / np.linalg.norm(d, axis=1))[:, None]
        # a drop is never quite round: its small unevenness decides where it breaks later
        way = np.arctan2(d[:, 2], d[:, 1])
        uneven = 1 + 0.035 * np.cos(5 * way + 0.4) + 0.02 * np.cos(8 * way + 2) + 0.012 * np.cos(3 * way)
        parts.append(d * r * uneven[:, None] + np.array([bz, by, bx]))
        far = np.sqrt((z - bz) ** 2 + (y - by) ** 2 + (x - bx) ** 2)
        v[0] += push * np.exp(-((far / r) ** 4))
    # the thread it leaves behind, up to the water's face
    n = int(count * 0.14)
    top = balls[0]
    u = rng.random(n)
    r = 0.011 * (0.7 + 0.5 * u) * np.sqrt(rng.random(n))
    way = rng.random(n) * 2 * np.pi
    sway = 0.012 * np.sin(u * 9)
    parts.append(np.stack([u * top[0], top[1] + sway + r * np.cos(way), top[2] + 0.6 * sway + r * np.sin(way)], 1))
    return np.concatenate(parts).astype(np.float32), v


def main(to: Path, kind: str, millions: float) -> None:
    rng = np.random.default_rng(3)
    p, v = seed(kind, int(millions * 1e6), rng)
    kz, ky = (fft.fftfreq(n, CELL) * 2 * np.pi for n in SHAPE[:2])
    kx = fft.rfftfreq(N, CELL) * 2 * np.pi
    kz, ky, kx = np.meshgrid(kz, ky, kx, indexing="ij")
    k2 = (kz**2 + ky**2 + kx**2).astype(np.float32)
    k2[0, 0, 0] = 1
    ks = np.stack([kz, ky, kx]).astype(np.float32)
    thick, weight_ = 5.5e-4, 5.0
    # still water is never quite still
    v += 0.002 * rng.standard_normal(v.shape).astype(np.float32)

    def settle(v, dt):
        f = fft.rfftn(v, axes=(1, 2, 3), workers=2)
        f -= ks * ((ks * f).sum(0) / k2)
        f *= np.exp(-thick * k2 * dt)
        # slowly the whole tank comes to rest
        return fft.irfftn(f, SHAPE, axes=(1, 2, 3), workers=2).astype(np.float32)

    v = settle(v, 0.02)
    full = (p.shape[0] / 8) * 1.0
    dt, clock, saved = 0.0175, 0.0, 0
    times = np.concatenate([np.linspace(0.1, 1.0, 7), np.linspace(1.2, 4.8, 17)])
    out = np.empty_like(v)
    while saved < len(times):
        ink = heap(p, 8, SHAPE)
        # ink per cell, 1 where it is pure
        ink *= (4 / 3 * np.pi * 0.078**3 * N**3) / full
        carry(v, v, dt, out)
        v, out = out, v
        v[0] += dt * weight_ * np.minimum(ink, 1.5)
        v = settle(v, dt)
        out = np.empty_like(v)
        drift(p, v, dt)
        clock += dt
        if clock >= times[saved]:
            np.save(to / f"{kind}{saved:02d}.npy", (look(p, v, 480) / p.shape[0] * 480 * 480).astype(np.float32))
            print(kind, saved, round(clock, 2), "deepest", round(float(np.percentile(p[:, 0], 99)), 2), "fastest", round(float(np.abs(v).max()), 2), flush=True)
            saved += 1


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 6)
