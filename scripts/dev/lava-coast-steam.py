"""The steam where the lava coast's lava meets the sea: air and steam worked out as they move (a wind, warm steam that rises in it
and turns, a wall it has to climb), then lit and seen from the picture's own camera. Our own, no film of anybody's.

    python scripts/dev/lava-coast-steam.py sim <render.exr> <folder> [metres a cell]     the air: <folder>/0000.npy ...
    python scripts/dev/lava-coast-steam.py see <render.exr> <folder> <wide>              the films' pictures: <folder>/see.npz
    python scripts/dev/lava-coast-steam.py mask <render.exr> <mask.png>                  what is water, for plate.py
    python scripts/dev/lava-coast-steam.py film <folder>                                  public/places/lava-coast/water-*.mp4, front.webp

A film holds no colours: by day how much steam covers (above) and how sunlit it is (below); in the evening a third picture under
these says how much of the lava's light it catches. scene.ts gives them their colours.
"""
import json
import math
import os
import subprocess
import sys
import time

import numpy as np
from numba import njit, prange
from scipy import fft

WEST, EAST, NEAR, FAR, HIGH = -100.0, 128.0, 205.0, 352.0, 96.0  # metres, as the camera sees them
WIND = (3.3, 2.9)  # the trade wind, from the east south east: to the right and away from us
FPS, LONG, OVER, SETTLE = 24, 14, 4, 34  # pictures a second, seconds until it repeats, how long its end melts into its beginning
HOT = 0.12  # the strongest light of the lava that a film can hold
STRONG = {7: 0.74}  # a mouth that steams more than its lava is wide: the small one at the right, or its steam is a loose puff
SHOWN = 800  # dots across the film: more would weigh more than a phone may load
FIRST = 250  # the film begins at this picture: its best one is the still
STEP = 1 / 8  # seconds between two states of the air; the pictures between are mixed along the wind
BOX = (0.17, 0.06, 0.96, 0.78)  # the part of the picture the films cover: left, top, right, bottom


@njit(parallel=True, fastmath=True)
def carry(q, u, v, w, dt, out, lo, hi):
    """Every cell takes what the air brings to it. lo, hi: the least and most that was near, for the second pass."""
    nz, ny, nx = q.shape
    for k in prange(nz):
        for j in range(ny):
            for i in range(nx):
                x = (i - u[k, j, i] * dt) % nx
                y = (j - v[k, j, i] * dt) % ny
                z = min(max(k - w[k, j, i] * dt, 0.0), nz - 1.001)
                a, b, c = int(x), int(y), int(z)
                fx, fy, fz = x - a, y - b, z - c
                a %= nx
                b %= ny
                a1, b1, c1 = (a + 1) % nx, (b + 1) % ny, c + 1
                e = q[c, b, a], q[c, b, a1], q[c, b1, a], q[c, b1, a1], q[c1, b, a], q[c1, b, a1], q[c1, b1, a], q[c1, b1, a1]
                out[k, j, i] = ((e[0] * (1 - fx) + e[1] * fx) * (1 - fy) + (e[2] * (1 - fx) + e[3] * fx) * fy) * (1 - fz) + ((e[4] * (1 - fx) + e[5] * fx) * (1 - fy) + (e[6] * (1 - fx) + e[7] * fx) * fy) * fz
                lo[k, j, i], hi[k, j, i] = min(e), max(e)


@njit(parallel=True, fastmath=True)
def mend(q, there, back, lo, hi):
    """MacCormack: carried there and back again shows what the carrying blurred."""
    for k in prange(q.shape[0]):
        for j in range(q.shape[1]):
            for i in range(q.shape[2]):
                there[k, j, i] = min(max(there[k, j, i] + 0.5 * (q[k, j, i] - back[k, j, i]), lo[k, j, i]), hi[k, j, i])


def sim(render, folder, cell):
    os.makedirs(folder, exist_ok=True)
    scene, land = json.load(open(render + ".json")), np.load(render + ".land.npz")
    nx, ny, nz = (fft.next_fast_len(int(n / cell), True) for n in (EAST - WEST, FAR - NEAR, HIGH))
    x, y, z = WEST + (np.arange(nx) + 0.5) * cell, NEAR + (np.arange(ny) + 0.5) * cell, (np.arange(nz) + 0.5) * cell
    c = lambda q, axis: np.clip(np.searchsorted(axis, q), 0, len(axis) - 1)  # noqa: E731
    ground = land["z"][c(y, land["y"])][:, c(x, land["x"])]
    solid = z[:, None, None] < np.maximum(ground, 0)[None]
    gen = np.random.default_rng(4)
    shape = (nz, ny, nx)
    print("cells", shape, flush=True)
    f = lambda: np.zeros(shape, "f4")  # noqa: E731
    u, v, w, steam, heat = f(), f(), f(), f(), f()
    one, two, lo, hi, lo2, hi2 = f(), f(), f(), f(), f(), f()
    # the wind is slower near the water, and never even
    prof = (0.55 + 0.45 * np.clip(z / 40, 0, 1))[:, None, None].astype("f4")
    X, Y = np.meshgrid(x, y)
    edge = np.minimum(np.minimum(X - WEST, EAST - X), np.minimum(Y - NEAR, FAR - Y))
    calm = (np.clip(1 - edge / 16, 0, 1) ** 2)[None].astype("f4")  # at the sides the wind is as it was, and no steam comes round
    roof = (np.clip((z - HIGH + 18) / 18, 0, 1) ** 2)[:, None, None].astype("f4")
    calm = np.maximum(calm, roof)
    wave = lambda n: 2 * np.pi * fft.fftfreq(n) if n != nx else 2 * np.pi * fft.rfftfreq(n)  # noqa: E731
    kx, ky, kz = 2 * np.pi * fft.rfftfreq(nx), 2 * np.pi * fft.fftfreq(ny), np.pi * np.arange(nz) / nz
    lap = ((2 * np.cos(kx) - 2)[None, None] + (2 * np.cos(ky) - 2)[None, :, None] + (2 * np.cos(kz) - 2)[:, None, None]).astype("f4")
    lap[0, 0, 0] = 1
    u += WIND[0] * prof / cell  # everything in cells a second
    v += WIND[1] * prof / cell
    # where it comes from: every mouth of the lava, broken into puffs as the waves reach it
    mouths = []
    for k_, (ex, ey, wide) in enumerate(scene["entries"]):
        wide = STRONG.get(k_, wide)
        for _ in range(4):
            mouths.append((ex + 1.5 + gen.normal(0, 2.2), ey - 2 + gen.normal(0, 1.6), 1.2 + 1.7 * wide * gen.uniform(0.6, 1.2), wide, gen.uniform(5, 11), gen.uniform(0, 6.3), gen.uniform(2, 4.5), gen.uniform(0, 6.3)))
    # noise that rolls through itself, its turns laid over one another
    from scipy.ndimage import gaussian_filter

    tile = (int(48 / cell),) * 3
    rolls = []
    for metres, much in ((3.2, 0.9), (1.5, 1.15)):
        q = [gaussian_filter(gen.normal(size=tile), metres / cell, mode="wrap") for _ in range(3)]
        d_ = lambda a, axis: np.roll(a, -1, axis) - np.roll(a, 1, axis)  # noqa: E731
        curl = [d_(q[2], 1) - d_(q[1], 0), d_(q[0], 0) - d_(q[2], 2), d_(q[1], 2) - d_(q[0], 1)]
        size_ = np.sqrt(sum((c_**2).mean() for c_ in curl) / 3)
        rolls.append([(c_ / size_ * much).astype("f4") for c_ in curl])
    index = [np.arange(n_) for n_ in shape]

    def swirl(t, which):
        got = 0
        for k, (field, (a, b_, c_)) in enumerate(zip(rolls, ((2.2, 3.1, 1.6), (3.4, 3.6, 2.6)))):  # carried up and along, near enough as the steam is
            z_, y_, x_ = ((index[i] - int(m * t / cell)) % tile[0] for i, m in enumerate((a, b_, c_)))
            got = got + field[which][np.ix_(z_, y_, x_)]
        return got

    # the wind that meets a wall climbs it: nothing at its foot turns back and creeps against the wind for long
    by_wall = (np.clip(gaussian_filter(solid.astype("f4"), 5.0 / cell) * 2.4, 0, 1) * ~solid).astype("f4")
    steps = int((SETTLE + LONG + OVER + 1) / STEP) + 1
    began = time.time()
    for n in range(steps):
        t = n * STEP
        # carry, with the air's speed in the middle of each cell: it is kept at their sides
        fresh = []
        uc, vc, wc = 0.5 * (u + np.roll(u, -1, 2)), 0.5 * (v + np.roll(v, -1, 1)), 0.5 * (w + np.concatenate([w[1:], 0 * w[:1]]))
        for q in (u, v, w, steam, heat):
            carry(q, uc, vc, wc, STEP, one, lo, hi)
            carry(one, uc, vc, wc, -STEP, two, lo2, hi2)
            mend(q, one, two, lo, hi)
            fresh.append(one.copy())
        u[:], v[:], w[:], steam[:], heat[:] = fresh
        # new steam
        for ex, ey, r, wide, slow, a, quick, b_ in mouths:
            much = 0.85 + 0.12 * math.sin(2 * math.pi * t / slow + a) + 0.10 * math.sin(2 * math.pi * t / quick + b_)
            i0, i1, j0, j1 = np.searchsorted(x, ex - 2 * r), np.searchsorted(x, ex + 2 * r) + 1, np.searchsorted(y, ey - 2 * r), np.searchsorted(y, ey + 2 * r) + 1
            k1 = int(9.0 / cell) + 1
            blob = np.exp(-((X[j0:j1, i0:i1] - ex) ** 2 + (Y[j0:j1, i0:i1] - ey) ** 2) / r**2)[None] * gen.uniform(0.3, 1.5, (k1, j1 - j0, i1 - i0)) * np.exp(-z[:k1] / 4.0)[:, None, None]
            steam[:k1, j0:j1, i0:i1] += (blob * much * STEP * (0.04 + 2.0 * wide**2.4)).astype("f4")
            heat[:k1, j0:j1, i0:i1] += (blob * much * STEP * (0.18 + 0.85 * wide)).astype("f4")
        # the sea it boils off is never still, nor is the air in a cloud: turns of 3 to 14 m that live a second or two
        busy = np.clip(steam * 5, 0, 1)
        for q, which in ((u, 0), (v, 1), (w, 2)):
            q += busy * swirl(t, which) * (STEP * 2.5 / cell)
        # it rises, and cools; its drops dry up
        w += heat * (3.0 / cell * STEP)
        heat *= math.exp(-STEP / 9.0)
        steam *= math.exp(-STEP / 15.0)
        steam -= steam * np.exp(-steam / 0.02) * (STEP / 5.0)  # what is thin goes first
        for q in (u, v, w):  # a little is lost at the scale of single cells, or they would fall out of step with one another
            for axis in (0, 1, 2):
                q += 0.05 * (np.roll(q, 1, axis) + np.roll(q, -1, axis) - 2 * q)
        # small turns that the cells would lose are given back
        g = lambda q, axis: 0.5 * (np.roll(q, -1, axis) - np.roll(q, 1, axis))  # noqa: E731
        a, b_, c_ = g(w, 1) - g(v, 0), g(u, 0) - g(w, 2), g(v, 2) - g(u, 1)
        size = np.sqrt(a * a + b_ * b_ + c_ * c_)
        gx, gy, gz = g(size, 2), g(size, 1), g(size, 0)
        long = np.sqrt(gx * gx + gy * gy + gz * gz) + 1e-3
        keep = 0.07 * STEP * np.clip(steam * 8, 0, 1) / long * 2.2
        u += keep * (gy * c_ - gz * b_)
        v += keep * (gz * a - gx * c_)
        w += keep * (gx * b_ - gy * a)
        # the wind at the sides, with gusts that come in from the east
        blown = WIND[0] / cell * prof
        u += np.maximum(0.35 * blown - u, 0) * (1.6 * STEP) + (blown - u) * (0.10 * STEP)
        w += np.maximum(2.6 / cell - w, 0) * by_wall * (0.9 * STEP)
        gust = 1 + 0.16 * math.sin(t / 3.1) + 0.12 * math.sin(t / 1.27 + 1)
        turn = 0.25 * np.sin(Y[None] / 17 + t / 2.3) * np.cos(z[:, None, None] / 13 - t / 3.7)
        u += (WIND[0] / cell * prof * (gust + turn) - u) * calm
        v += (WIND[1] / cell * prof * gust - v) * calm
        w -= w * calm
        steam *= 1 - calm * 0.5
        heat *= 1 - calm * 0.5
        for _ in range(2):  # no air goes through the wall, and none is lost
            for q in (u, v, w):
                q[solid] = 0
            div = np.empty(shape, "f4")
            div[:] = np.roll(u, -1, 2) - u + np.roll(v, -1, 1) - v
            div[:-1] += w[1:] - w[:-1]
            div[-1] -= w[-1]
            hat = fft.rfftn(fft.dct(div, 2, axis=0, workers=4), axes=(1, 2), workers=4) / lap
            hat[0, 0, 0] = 0
            p = fft.idct(fft.irfftn(hat, s=(ny, nx), axes=(1, 2), workers=4), 2, axis=0, workers=4).astype("f4")
            u -= p - np.roll(p, 1, 2)
            v -= p - np.roll(p, 1, 1)
            w[1:] -= p[1:] - p[:-1]
            w[0] = 0
        steam[solid] = 0
        steam *= (0.6 + 0.4 * np.clip((x + 92) / 14, 0, 1))[None, None].astype("f4")  # what an eddy carries out against the wind dries up
        np.clip(steam, 0, None, out=steam)
        if t >= SETTLE:
            m = n - int(SETTLE / STEP)
            np.savez(f"{folder}/{m:04d}.npz", steam=(np.sqrt(np.clip(steam, 0, 4) / 4) * 255 + 0.5).astype("u1"), u=(uc * 8).clip(-127, 127).astype("i1"), v=(vc * 8).clip(-127, 127).astype("i1"), w=(wc * 8).clip(-127, 127).astype("i1"))
        if n % 20 == 0:
            print(n, "of", steps, round(time.time() - began), "s, most", round(float(steam.max()), 2), "fastest", round(float(np.abs(w).max() * cell), 1), "m/s", flush=True)
    json.dump({"cell": cell, "count": steps - int(SETTLE / STEP)}, open(f"{folder}/air.json", "w"))


@njit(parallel=True, fastmath=True)
def shade(d, dx, dy, dz, thick):
    """How much steam the light has come through at every cell, for light that travels along (dx, dy, dz), in cells."""
    nz, ny, nx = d.shape
    tau = np.zeros((nz, ny, nx), np.float32)
    for k in prange(nz):
        for j in range(ny):
            for i in range(nx):
                sum_, far = 0.0, 1.0
                for n in range(16):  # steps that grow: near steam counts finely, far steam roughly
                    x, y, z = i - dx * far, j - dy * far, k - dz * far
                    long = 0.7 + 0.22 * far
                    a, b, c = int(x + 0.5), int(y + 0.5), int(z + 0.5)
                    if x < 0 or y < 0 or z < 0 or a >= nx or b >= ny or c >= nz:
                        break
                    sum_ += d[c, b, a] * long
                    far += long
                tau[k, j, i] = sum_ * thick
    return tau


@njit(parallel=True, fastmath=True)
def embers(d, lamps, cell, thick):
    """The light of the lava at every fourth cell, dimmed by the steam it has come through."""
    nz, ny, nx = d.shape
    out = np.zeros((nz, ny, nx), np.float32)
    for k in prange(nz):
        for j in range(ny):
            for i in range(nx):
                got = 0.0
                for m in range(len(lamps)):
                    ax, ay, az = lamps[m, 0] - i, lamps[m, 1] - j, lamps[m, 2] - k
                    r = np.sqrt(ax * ax + ay * ay + az * az) + 1e-3
                    sum_ = 0.0
                    for n in range(10):
                        t = (n + 0.5) / 10
                        a, b, c = int(i + ax * t), int(j + ay * t), int(k + az * t)
                        if 0 <= a < nx and 0 <= b < ny and 0 <= c < nz:
                            sum_ += d[c, b, a]
                    got += lamps[m, 3] / ((r * cell) ** 2 + 30.0) * np.exp(-0.30 * sum_ * r / 10 * thick)
                out[k, j, i] = got
    return out


@njit(fastmath=True)
def read(q, x, y, z):
    a, b, c = int(x), int(y), int(z)
    fx, fy, fz = x - a, y - b, z - c
    return ((q[c, b, a] * (1 - fx) + q[c, b, a + 1] * fx) * (1 - fy) + (q[c, b + 1, a] * (1 - fx) + q[c, b + 1, a + 1] * fx) * fy) * (1 - fz) + (
        (q[c + 1, b, a] * (1 - fx) + q[c + 1, b, a + 1] * fx) * (1 - fy) + (q[c + 1, b + 1, a] * (1 - fx) + q[c + 1, b + 1, a + 1] * fx) * fy) * fz


@njit(fastmath=True)
def grain(c, px, py, pz):
    """The crumbs at a place, their pattern running round."""
    n = c.shape[0]
    a, b, k = int(np.floor(px)), int(np.floor(py)), int(np.floor(pz))
    fx, fy, fz = px - a, py - b, pz - k
    a, b, k = a % n, b % n, k % n
    a1, b1, k1 = (a + 1) % n, (b + 1) % n, (k + 1) % n
    return ((c[k, b, a] * (1 - fx) + c[k, b, a1] * fx) * (1 - fy) + (c[k, b1, a] * (1 - fx) + c[k, b1, a1] * fx) * fy) * (1 - fz) + (
        (c[k1, b, a] * (1 - fx) + c[k1, b, a1] * fx) * (1 - fy) + (c[k1, b1, a] * (1 - fx) + c[k1, b1, a1] * fx) * fy) * fz


@njit(parallel=True, fastmath=True)
def march(d, sun, up, ember, ways, stop, eye, west, near, cell, thick, crumbs, gone, share, to_sun):
    """Through the steam from the eye, as far as the land: how much covers, how sunlit, how lit by the lava. What is smaller than a
    cell goes along with the steam: `gone` says how far the air has carried every place, counted from two moments in turn."""
    nz, ny, nx = d.shape
    h, w = stop.shape
    out = np.zeros((3, h, w), np.float32)
    for r in prange(h):
        for c in range(w):
            dx, dy, dz = ways[r, c]
            through, s, e = 1.0, 0.0, 0.0
            t = near / dy + cell * ((r * 0.7548 + c * 0.5698) % 1.0)
            pace = 0.6 * cell
            while t < stop[r, c] and through > 0.004:
                x, y, z = (dx * t - west) / cell - 0.5, (dy * t - near) / cell - 0.5, (dz * t + eye) / cell - 0.5
                if y > ny - 2 or z > nz - 2:
                    break
                if y > 0 and x > 0 and x < nx - 2:
                    zz = max(z, 0.0)
                    q = read(d, x, y, zz)
                    if q > 0.0008:
                        g, turned = 0.0, 0.0
                        hx, hy, hz = min(x / 2, gone.shape[4] - 2.0), min(y / 2, gone.shape[3] - 2.0), min(zz / 2, gone.shape[2] - 2.0)
                        for i in range(2):
                            px = (x * cell - read(gone[i, 0], hx, hy, hz) + 31.0 * i) * 0.80
                            py = (y * cell - read(gone[i, 1], hx, hy, hz) + 17.0 * i) * 0.80
                            pz = (z * cell - read(gone[i, 2], hx, hy, hz)) * 0.80
                            here = grain(crumbs, px, py, pz) + 0.60 * grain(crumbs, px * 2.6 + 9, py * 2.6, pz * 2.6)
                            # the side of a crumb that is turned to the sun is bright, the other dim
                            sunny = grain(crumbs, px + to_sun[0], py + to_sun[1], pz + to_sun[2]) + 0.60 * grain(crumbs, px * 2.6 + 9 + to_sun[0], py * 2.6 + to_sun[1], pz * 2.6 + to_sun[2])
                            g += share[i] * here
                            turned += share[i] * (here - sunny)
                        # dense steam is only dented; what is thin is torn, and thins out to nothing: no smooth rim
                        thin = np.exp(-q / 0.16)
                        q = max(q * (1 + (0.55 + 0.75 * thin) * g) - 0.004 - 0.034 * thin * (1.0 - min(g, 1.0)), 0.0)
                        lost = 1 - np.exp(-q * thick * pace)
                        ts, tu = read(sun, x, y, zz), read(up, x, y, zz)
                        # light goes on through steam: it is never black inside
                        lit = 0.60 * np.exp(-1.5 * ts) + 0.26 * np.exp(-0.35 * ts) + 0.14 * np.exp(-0.06 * ts)
                        air = 0.6 * np.exp(-0.7 * tu) + 0.4 * np.exp(-0.12 * tu)
                        relief = min(max(1 + 0.30 * turned, 0.45), 1.45)
                        s += through * lost * (0.68 * lit + 0.32 * air) * relief
                        e += through * lost * read(ember, x, y, zz) * (0.75 + 0.25 * relief)
                        through *= 1 - lost
                t += pace
            out[0, r, c] = 1 - through
            out[1, r, c] = s
            out[2, r, c] = e
    return out


def see(render, folder, wide, which=None):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
    import camera

    scene, air = json.load(open(render + ".json")), json.load(open(folder + "/air.json"))
    cell = air["cell"]
    _, where, _ = camera.read(render, 0)
    h, w = where.shape[:2]
    eye = scene["eye"]
    x0, x1, y0, y1 = int(BOX[0] * w), int(BOX[2] * w), int(BOX[1] * h), int(BOX[3] * h)
    tall = int(wide * (y1 - y0) / (x1 - x0)) // 2 * 2
    c, r = x0 + (np.arange(wide) + 0.5) / wide * (x1 - x0), y0 + (np.arange(tall) + 0.5) / tall * (y1 - y0)
    p = math.radians(scene["pitch"])
    half = math.tan(math.radians(scene["half"]))
    vx, vz = np.meshgrid((c / w * 2 - 1) * half, (1 - r / h * 2) * half * h / w)
    ways = np.stack([vx, math.cos(p) - math.sin(p) * vz, math.sin(p) + math.cos(p) * vz], -1)
    ways = (ways / np.linalg.norm(ways, axis=-1, keepdims=True)).astype("f4")
    at = where[r.astype(int)][:, c.astype(int)]
    stop = np.where(np.abs(at).sum(-1) < 1e-3, 9e4, np.linalg.norm(at - [0, 0, eye], axis=-1)).astype("f4")
    gen = np.random.default_rng(9)
    from scipy.ndimage import gaussian_filter, median_filter, zoom

    stop = np.where(stop > 8e4, stop, median_filter(stop, 7))  # a ledge is no reason for a hole in the steam

    crumbs = sum((lambda q: q / q.std())(gaussian_filter(gen.normal(size=(96,) * 3), s_, mode="wrap")) * a for s_, a in ((2.4, 0.55), (1.2, 0.42), (0.65, 0.26))).astype("f4")
    left, high = math.radians(106), math.radians(38)
    sun = np.array([math.sin(left) * math.cos(high), -math.cos(left) * math.cos(high), -math.sin(high)])  # the way it travels
    land = np.load(render + ".land.npz")
    nz_, ny_, nx_ = np.load(f"{folder}/0000.npz")["steam"].shape
    near_ = lambda n_, start, axis: np.clip(np.searchsorted(axis, start + (np.arange(n_) + 0.5) * cell), 0, len(axis) - 1)  # noqa: E731
    ground = land["z"][near_(ny_, NEAR, land["y"])][:, near_(nx_, WEST, land["x"])]
    solid = ((np.arange(nz_) + 0.5) * cell)[:, None, None] < np.maximum(ground, 0)[None]
    free = gaussian_filter((~solid).astype("f4"), 1.6)
    lamps = []
    for ex, ey, q in scene["entries"]:
        for up_, much in ((1.0, 1.0), (6.0, 0.5), (13.0, 0.35)):
            lamps.append(((ex + 1.5 * (up_ > 2) - WEST) / cell / 4, (ey + 2.0 * (up_ > 2) - NEAR) / cell / 4, up_ / cell / 4, much * q))
    lamps = np.array(lamps)
    thick = 0.95
    frames = which if which is not None else range(int((LONG + OVER) * FPS))
    got = np.zeros((len(frames), 3, tall, wide), "f2")
    began = time.time()
    held = {}

    def state(m):
        if m not in held:
            f = np.load(f"{folder}/{m:04d}.npz")
            held[m] = [(f["steam"].astype("f4") / 255) ** 2 * 4, *(f[k].astype("f4") / 8 for k in "uvw")]
            for old in [k for k in held if k < m - 2]:
                del held[old]
        return held[m]

    one, two, lo, hi = (None,) * 4
    half_ = tuple(k // 2 for k in (nz_, ny_, nx_))
    gone, fresh = (np.zeros((2, 3, *half_), "f4") for _ in range(2))
    a_, b_ = np.empty(half_, "f4"), np.empty(half_, "f4")
    last, LIVES = -1, 2.4  # seconds: then the crumbs are pulled out of shape, and new ones have taken over
    if which is not None:
        last = None

    def carried(i):
        """One picture on: how far the air has brought what is here now."""
        _, u, v, w_ = state(int(i / FPS / STEP + 1e-6))
        speed = [q[: half_[0] * 2, : half_[1] * 2, : half_[2] * 2].reshape(half_[0], 2, half_[1], 2, half_[2], 2).mean((1, 3, 5)) / 2 for q in (u, v, w_)]
        for k in range(2):
            if (i + k * int(LIVES * FPS) // 2) % int(LIVES * FPS) == 0:
                gone[k] = 0
            for axis in range(3):
                carry(gone[k, axis], *speed, 1 / FPS, fresh[k, axis], a_, b_)
                fresh[k, axis] += speed[axis] * (2 * cell / FPS)
        gone[:] = fresh

    for n, i in enumerate(frames):
        t = i / FPS
        for k in range(max(0, i - int(LIVES * FPS)) if last is None or i - last > 60 else last + 1, i + 1):
            carried(k)
        last = i
        ages = [((i + k * int(LIVES * FPS) // 2) % int(LIVES * FPS)) / int(LIVES * FPS) for k in range(2)]
        share = np.array([1 - abs(a * 2 - 1) for a in ages]) + 1e-3
        share /= np.sqrt((share**2).sum())
        m = int(t / STEP + 1e-6)
        part = t / STEP - m
        d, u, v, w_ = state(m)
        if part > 1e-3:  # between two states: this one carried on, the next carried back
            e, u2, v2, w2 = state(m + 1)
            if one is None:
                one, two, lo, hi = (np.empty_like(d) for _ in range(4))
            carry(d, u, v, w_, part * STEP, one, lo, hi)
            carry(e, u2, v2, w2, -(1 - part) * STEP, two, lo, hi)
            d = one * (1 - part) + two * part
        # the cells of the wall are coarse: the steam beside them reaches on to the rock that is really seen
        soft_ = gaussian_filter(d, 1.6) / np.maximum(free, 0.12)
        d = np.where(solid, soft_ * np.clip(free * 2.2, 0, 1), d)
        ts, tu = shade(d, *sun, thick * cell), shade(d, 0.0, 0.0, -1.0, thick * cell)
        nz, ny, nx = (k // 4 * 4 for k in d.shape)
        small = d[:nz, :ny, :nx].reshape(nz // 4, 4, ny // 4, 4, nx // 4, 4).mean((1, 3, 5))
        em = zoom(embers(small, lamps, cell * 4, thick * cell * 4), 4, order=1, grid_mode=True, mode="nearest")
        full = np.zeros_like(d)
        full[:nz, :ny, :nx] = em
        got[n] = march(d, ts, tu, full, ways, stop, eye, WEST, NEAR, cell, thick, crumbs, gone, share, -sun * 1.1)
        if n % 24 == 0:
            print(n, "of", len(frames), round(time.time() - began), "s", flush=True)
    np.savez(f"{folder}/see.npz", got=got)
    return got


def film(folder, quality=(25, 25)):
    """Its end melts into its beginning; and one second more, for the second player to take over in (loop.ts)."""
    from PIL import Image
    from scipy.ndimage import gaussian_filter

    out = "public/places/lava-coast"
    got = np.load(f"{folder}/see.npz")["got"]
    n, over = LONG * FPS, OVER * FPS
    h, w = got.shape[2:]

    patch = gaussian_filter(np.random.default_rng(3).normal(size=(h, w)), 34)
    patch = np.argsort(np.argsort(patch, None)).reshape(h, w) / patch.size  # 0 to 1, evenly

    # between the two columns no lava reaches the sea: what an eddy leaves lying at the wall's foot there dries up
    gy, gx = np.meshgrid((np.arange(h) + 0.5) / h, (np.arange(w) + 0.5) / w, indexing="ij")
    loose = 1 - np.hypot((gx - 0.436) / 0.052, (gy - 0.88) / 0.17)
    loose = np.clip(loose * 2.2, 0, 1)
    loose = (loose * loose * (3 - 2 * loose)).astype("f4")

    def picture(k):
        i = (k + FIRST) % n
        f = got[i].astype("f4")
        if i < over:
            t = np.clip(i / over * 1.9 - 0.9 * patch, 0, 1)  # one patch after another, or the whole cloud would look exposed twice
            t = t * t * (3 - 2 * t)
            f = f * t + got[i + n].astype("f4") * (1 - t)
        f *= 1 - loose
        much = f[0]
        wide = [gaussian_filter(q, 5) for q in f]
        lit, hot = ((f[j] + 0.08 * wide[j]) / (much + 0.08 * wide[0] + 1e-3) for j in (1, 2))  # as bright as the steam itself is, to beyond its edge
        for q in (much,):
            for a in (0, 1):  # it is gone before the film ends at any side but the lowest
                g = np.linspace(0, 1, q.shape[a])
                fade = np.clip(np.minimum(g if a else 1, 1 - g if a else 1) / 0.04, 0, 1) if a else np.clip(g / 0.05, 0, 1)
                q *= fade[None, :] if a else fade[:, None]
        return much, np.clip(lit, 0, 1), np.sqrt(np.clip(hot / HOT, 0, 1))

    makers = []
    for light, planes, crf in (("day", 2, quality[0]), ("night", 3, quality[1])):
        makers.append((planes, subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "gray", "-s", f"{w}x{h * planes}", "-r", str(FPS), "-i", "-", "-an", "-vf", f"scale={SHOWN}:{round(h * SHOWN / w / 2) * 2 * planes}:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-preset", "veryslow", "-crf", str(crf), "-x264-params", "keyint=infinite:scenecut=0", "-movflags", "+faststart", f"{out}/water-{light}.mp4"], stdin=subprocess.PIPE)))
    for k in range(n + int(1.2 * FPS)):
        f = picture(k)
        sheet = (np.concatenate(f) * 255 + 0.5).astype("u1")
        for planes, m in makers:
            m.stdin.write(sheet[: h * planes].tobytes())
        if k == 0:  # until the film plays, and where a phone refuses to play it
            Image.fromarray(sheet).save(f"{out}/front.webp", quality=88, method=6)
    for _, m in makers:
        m.stdin.close()
        m.wait()
    info = json.load(open(f"{out}/plate.json"))
    info["front"] = list(BOX)
    info["water"] = {"band": [2, 3], "seconds": LONG}  # below the picture: scene.ts lays the film on itself
    json.dump(info, open(f"{out}/plate.json", "w"))
    print({q: os.path.getsize(f"{out}/{q}") // 1000 for q in ("water-day.mp4", "water-night.mp4", "front.webp")}, "KB", (w, h))


def mask(render, to):
    """What is water in the picture, white on black (plate.py, PLACE_MASK)."""
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
    import camera
    from PIL import Image
    from scipy.ndimage import gaussian_filter, median_filter

    _, where, _ = camera.read(render, 0)
    level = where[..., 2] + (where[..., 0] ** 2 + where[..., 1] ** 2) / 14.9e6
    sea = (np.abs(where).sum(-1) > 1e-3) & (level < 0.8)
    Image.fromarray((gaussian_filter(median_filter(sea.astype("f4"), 5), 0.8) * 255).astype("u1")).save(to)


if __name__ == "__main__":
    if sys.argv[1] == "sim":
        sim(sys.argv[2], sys.argv[3], float((sys.argv[4:] or ["1.2"])[0]))
    if sys.argv[1] == "see":
        see(sys.argv[2], sys.argv[3], int(sys.argv[4]), [int(k) for k in sys.argv[5].split(",")] if sys.argv[5:] else None)
    if sys.argv[1] == "film":
        film(sys.argv[2], tuple(map(int, sys.argv[3].split(","))) if sys.argv[3:] else (25, 25))
    if sys.argv[1] == "mask":
        mask(sys.argv[2], sys.argv[3])
