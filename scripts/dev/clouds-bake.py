"""Everything the sea of clouds needs on the device: the two renders, and the shapes its moving clouds are made of.

    python scripts/dev/clouds-bake.py plates /tmp/day.exr /tmp/night.exr     (from clouds-scene.py)
    python scripts/dev/clouds-bake.py stars        the Milky Way, out of a photographed night
    python scripts/dev/clouds-bake.py land         where the mountains stand in the clouds, and their shadows
    python scripts/dev/clouds-bake.py clouds       soft noise, heaps and billows

Needs $PLACE_ASSETS with clouds-land.py's files; for the stars, assets.py 16k rogland_clear_night (450 MB). Writes public/places/clouds/. The numbers match clouds-scene.py and src/lib/places/clouds/.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter, map_coordinates, median_filter, minimum_filter
from scipy.spatial import cKDTree

OUT = "public/places/clouds"
ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
os.makedirs(OUT, exist_ok=True)
EYE, PITCH, HALF = 2450.0, -1.0, 25.0
AWAY, FROM, TURN = 6000.0, 38.0, 12.0
SUN_LEFT, SUN_HIGH, MOON_HIGH = 96.0, 9.0, 22.0
BASE = 1860.0  # where the clouds' tops lie, metres above the sea: zero for the clouds
NEAR, FAR = 2500.0, 62000.0  # the distances depth.webp runs between
AZIMUTH, LIFT, ROLL = 172.0, 34.0, 0.0  # where in the photographed night the camera looks
WIDE = 32000.0  # land.webp: this square, half of it left of the camera and half right


def save(name, a, quality=80, **more):
    a = np.clip(a, 0, 1) * 255
    Image.fromarray((a + np.random.default_rng(1).uniform(0, 1, a.shape)).clip(0, 255).astype("u1")).save(f"{OUT}/{name}", quality=quality, method=6, **more)


def unit(a):
    return (a - a.min()) / (a.max() - a.min())


def layers(path):
    import OpenEXR

    light = where = None
    for part in OpenEXR.File(path).parts:
        for key, channel in part.channels.items():
            name = f"{part.name() or ''}.{key}"
            if "Combined" in name:
                light = channel.pixels[..., :3].astype("f4")
            elif "Position" in name:
                where = where or {}
                where[key[-1]] = channel.pixels.astype("f4")
    if set(where) != set("XYZ"):
        raise SystemExit(f"no positions in {path}: {list(where)}")
    return light, np.stack([where[a] for a in "XYZ"], -1)


def bake_plates(day, night):
    """day.webp and night.webp: the square root of the light, over its brightest. depth.webp: red and green, how far
    each point is, in twelve bits (all 255 for the sky); near.webp, the same, soft, for the drifting view."""
    c, where = layers(day)
    h, w = c.shape[:2]
    far = np.linalg.norm(where - [0, 0, EYE], axis=-1)
    sky = np.abs(where).sum(-1) < 1e-3
    top = {}
    for name, light in (("day", c), ("night", layers(night)[0])):
        top[name] = float(np.percentile(light[~sky] if name == "night" else light, 99.8))
        save(f"{name}.webp", np.sqrt(np.clip(light / top[name], 0, 1)), 92)
    d = np.clip(np.log(np.where(sky, FAR, far).clip(NEAR, FAR) / NEAR) / np.log(FAR / NEAR), 0, 1)
    n = np.minimum((d * 4096).astype(int), 4095)
    code = np.stack([n >> 4, (n & 15) * 17, np.zeros_like(n)], -1)
    code[sky] = 255
    Image.fromarray(code.astype("u1")).save(f"{OUT}/depth.webp", lossless=True, method=6)
    small = d[: h // 4 * 4, : w // 4 * 4].reshape(h // 4, 4, w // 4, 4).min((1, 3))
    save("near.webp", gaussian_filter(minimum_filter(small, 7), 4), 90)
    json.dump({"width": w, "height": h, "top": top}, open(f"{OUT}/plate.json", "w"))


def photographed_night(path):
    """The upper half of a 16k .hdr, unpacked by hand: whole, it would not fit in memory."""
    from numba import njit

    @njit
    def unpack(d, at, h, w):
        out = np.empty((h, w, 4), np.uint8)
        for y in range(h):
            at += 4
            for c in range(4):
                x = 0
                while x < w:
                    n = int(d[at])
                    if n > 128:  # the same value, n - 128 times
                        out[y, x : x + n - 128, c] = d[at + 1]
                        x, at = x + n - 128, at + 2
                    else:
                        out[y, x : x + n, c] = d[at + 1 : at + 1 + n]
                        x, at = x + n, at + 1 + n
        return out

    raw = np.fromfile(path, "u1")
    head = raw[:2000].tobytes()
    size = head.index(b"\n\n") + 2
    start = head.index(b"\n", size) + 1
    _, h, _, w = head[size:start].split()
    p = unpack(raw, start, int(h) // 2 + 400, int(w))
    return p[..., :3] * np.ldexp(np.float32(1), p[..., 3].astype("i4") - 136)[..., None]


def bake_stars():
    """A real night, turned so that its Milky Way climbs from behind the mountains. The photograph's own brown glow is
    taken away and only stars and band are kept, for the site to lay on its own dark sky."""
    e = photographed_night(f"{ASSETS}/rogland_clear_night/rogland_clear_night.hdr")
    w, h, over = 1920, 600, 2
    half = math.tan(math.radians(HALF))
    X, Y = np.meshgrid((np.arange(w * over) + 0.5) / (w * over) * 2 - 1, (np.arange(h * over) + 0.5) / (1200 * over))
    d = np.stack([X * half, np.ones_like(X), (1 - Y * 2) * half * 1200 / w], -1)
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    roll, up, az = math.radians(ROLL), math.radians(LIFT), math.radians(AZIMUTH)
    x, y, z = d[..., 0], d[..., 1], d[..., 2]
    x, z = x * math.cos(roll) - z * math.sin(roll), x * math.sin(roll) + z * math.cos(roll)
    y, z = y * math.cos(up) - z * math.sin(up), y * math.sin(up) + z * math.cos(up)
    u = ((np.arctan2(x, y) + az) / math.tau % 1) * 16384 - 0.5
    v = (0.5 - np.arcsin(z) / math.pi) * 8192 - 0.5
    c = np.stack([map_coordinates(np.asarray(e[..., k]), [v, u], order=1) for k in range(3)], -1)
    c = c.reshape(h, over, w, over, 3).mean((1, 3))
    glow = np.stack([gaussian_filter(median_filter(c[..., k], 13), 3) for k in range(3)], -1)  # the sky without its stars
    points = np.clip(c - glow, 0, None)
    points = np.clip(points - 1.6 * np.median(points[points > 0]), 0, None)
    grey = glow.mean(-1)
    floor = gaussian_filter(np.percentile(grey, 8, axis=1), 40)[:, None]
    band = np.clip(grey - floor, 0, None)[..., None] * (0.35 * glow / grey[..., None] + 0.65)
    print("stars", np.percentile(points, [90, 99, 99.9]), "band", np.percentile(band, [50, 90, 99]))
    bright = 0.8 * np.clip(points - 0.42 * points.max(-1, keepdims=True).clip(0, 1), 0, None) ** 1.6 * (points.max(-1, keepdims=True) > 0.35)
    # each star again as one small round dot: the photograph's own are smeared by its lens
    peak = bright.max(-1)
    v, u = np.nonzero((peak == maximum_filter(peak, 7)) & (peak > 0.02))
    dots = np.zeros_like(bright)
    dots[v, u] = np.minimum(bright[v, u], 3)
    bright = np.stack([gaussian_filter(dots[..., k], 0.62) for k in range(3)], -1) * 2.4
    print(len(v), "stars")
    save("stars.webp", np.sqrt(np.clip(0.55 * bright / (1 + bright) + 0.6 * band, 0, 1)), 88)


def bake_land():
    """land.webp, seen from above, the camera in the middle of its near side: how high the mountains' shadow stands
    over the clouds by day (red) and by moonlight (green), and how close the land comes (blue)."""
    n, a = 1024, math.radians(FROM)
    cx, cy, b = AWAY * math.sin(a), AWAY * math.cos(a), a + math.pi + math.radians(TURN)
    land = {k: (np.load(f"{ASSETS}/clouds/{k}.npy"), json.load(open(f"{ASSETS}/clouds/{k}.json"))) for k in ("near", "far", "wide")}

    def ground(x, y):
        east, north = cx + y * math.sin(b) + x * math.cos(b), cy + y * math.cos(b) - x * math.sin(b)
        out = None
        for k, reach in (("wide", 9e9), ("far", 29000), ("near", 11500)):
            z, at = land[k]
            v = map_coordinates(z, [(at["north"] - north) / at["step"], (east - at["east"]) / at["step"]], order=1, mode="nearest")
            out = v if out is None else np.where(np.maximum(abs(east), abs(north)) < reach, v, out)
        out = out - (x * x + y * y) / 14.9e6 - BASE
        return np.where((x > -300) & (y < 4300), -600, out)  # the low ridge clouds-scene.py leaves out

    g = (np.arange(n) + 0.5) / n * WIDE
    x, y = np.meshgrid(g - WIDE / 2, g)
    z = ground(x, y)
    bands = []
    for high in (SUN_HIGH, MOON_HIGH):
        left, rise, level, t = math.radians(SUN_LEFT), math.tan(math.radians(high)), np.full((n, n), -600.0), 40.0
        while t * rise < 1600:
            level = np.maximum(level, ground(x - math.sin(left) * t, y + math.cos(left) * t) - t * rise)
            t += max(30, t * 0.02)
        bands.append((gaussian_filter(level, 1.5) - 50 + 600) / 2200)
    bands.append(gaussian_filter(np.clip((z + 260) / 420, 0, 1), 7))
    save("land.webp", np.stack(bands, -1).reshape(n // 2, 2, n // 2, 2, 3).mean((1, 3)), 95)


def soft_noise(n, cells, rng):
    """Smooth noise on an n by n square that repeats."""
    r, g = rng.random((cells, cells)), np.arange(n) / n * cells
    i = g.astype(int)
    f = g - i
    f, j = f * f * f * (f * (f * 6 - 15) + 10), (i + 1) % cells
    top = r[np.ix_(i, i)] * (1 - f) + r[np.ix_(i, j)] * f
    return top * (1 - f[:, None]) + (r[np.ix_(j, i)] * (1 - f) + r[np.ix_(j, j)] * f) * f[:, None]


def layered(n, cells, rng, layers, fall):
    return unit(sum(soft_noise(n, cells * 2**k, rng) * fall**k for k in range(layers)))


def heaps(n, rng):
    """Cloud tops seen from above: heaps, with smaller heaps growing out of them, and smaller ones on those."""
    out = np.zeros((n, n))
    for cells, size, sink in ((7, 0.80, 0.25), (17, 0.33, 0.55), (40, 0.14, 0.6), (92, 0.06, 0.6)):
        before = out.copy()
        c = (np.stack(np.meshgrid(np.arange(cells), np.arange(cells)), -1).reshape(-1, 2) + rng.random((cells**2, 2))) / cells
        for x, y in c:
            r = size / 7 * (0.55 + 0.75 * rng.random())
            k = int(r * n) + 1
            u, v = int(x * n), int(y * n)
            a, b = np.arange(v - k, v + k + 1), np.arange(u - k, u + k + 1)
            d2 = ((b[None] / n - x) ** 2 + (a[:, None] / n - y) ** 2) / r**2
            top = before[v % n, u % n] - sink * r + r * np.sqrt(np.maximum(0, 1 - d2))
            at = np.ix_(a % n, b % n)
            out[at] = np.where(d2 < 1, np.maximum(out[at], top), out[at])
    return unit(gaussian_filter(out, 1.0, mode="wrap"))


def puffs(n, rng):
    """A cube of small billows: round lumps with smaller lumps on them, packed close."""
    g = (np.arange(n) + 0.5) / n
    at = np.stack(np.meshgrid(g, g, g, indexing="ij"), -1).reshape(-1, 3)
    total = 0
    for cells, much in ((5, 1.0), (10, 0.5), (20, 0.26)):
        c = np.stack(np.meshgrid(*[np.arange(cells)] * 3, indexing="ij"), -1).reshape(-1, 3)
        d, _ = cKDTree(((c + rng.random(c.shape)) / cells) % 1, boxsize=1).query(at)
        total = total + much * (1 - np.minimum(d * cells, 1.2) ** 2 / 1.44)
    return unit(total.reshape(n, n, n))


def bake_clouds():
    rng = np.random.default_rng(21)
    save("dome.webp", heaps(1024, rng), 88)
    save("soft.webp", layered(1024, 5, rng, 8, 0.52), 86)
    # twelve slices across and eight down, each with its far side repeated around it so that none bleeds
    cube = np.pad(puffs(96, rng), ((0, 0), (8, 8), (8, 8)), mode="wrap")  # [z, y, x]
    save("puff.webp", np.concatenate([np.concatenate(list(cube[r * 12 : r * 12 + 12]), 1) for r in range(8)]), 90)


{"plates": bake_plates, "stars": bake_stars, "land": bake_land, "clouds": bake_clouds}[sys.argv[1]](*sys.argv[2:])
print({f: os.path.getsize(f"{OUT}/{f}") // 1000 for f in sorted(os.listdir(OUT))}, "KB")
