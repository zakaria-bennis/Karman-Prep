"""The land of the rice terraces (scripts/dev/rice-terraces-scene.py): a hillside dug into level steps, each held by a wall of
earth with a trodden rim, and parted into paddies. Looked at from across a hollow, so the walls face us and every pool
lies under open sky.

    python scripts/dev/meadows-paddies.py look /tmp/look.jpg      its bare shape in a few seconds, without Blender
    python scripts/dev/meadows-paddies.py water /tmp/day.exr /tmp/water.png      where the picture shows water, for
                                                                                PLACE_MASK of places/plate.py
"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates

EYE, PITCH, HALF = 60.0, -10.5, 25.0
THERE, TALL, LIFT = (23.0855, 102.7986, 240.0), 1.0, -300.0  # the spot whose ridges stand behind it (its bearing), and how far below us they lie
LEFT, RIGHT, NEAR, FAR, CELL = -150.0, 150.0, 62.0, 270.0, float(os.environ.get("PLACE_CELL", 0.1))  # 0.3 for a quick look
FOLDER = os.environ.get("PLACE_KEPT", "/tmp")


def soft(size, seed, wide=1024):
    n = gaussian_filter(np.random.default_rng(seed).normal(size=(wide, wide)), size, mode="wrap")
    return (n / n.std()).astype("f4")


def over(field, x, y, metres):
    n = len(field)
    return map_coordinates(field, [np.asarray(y) / metres * n % n, np.asarray(x) / metres * n % n], order=1, mode="grid-wrap")


blot, small, tiny = soft(18, 26), soft(10, 7), soft(5, 8)


def bend(t, k):
    """0 before 0 and t after it, with a soft corner k metres wide."""
    return k * np.logaddexp(0, t / k)


def crest(x):
    return 214 + 0.10 * x + 9 * over(blot, x, 0 * x + 40, 700)


def free(x, y):
    """The hillside before anyone dug it: up from the hollow to its crest, noses and gullies side by side, then away."""
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    # three broad noses stand out of the slope, each its own size, leaning as they come down
    lean = x + 0.42 * (y - 150)
    weave = 21 * np.exp(-(((lean - 22) / 24) ** 2)) + 15 * np.exp(-(((lean + 62) / 19) ** 2)) + 17 * np.exp(-(((lean - 96) / 21) ** 2)) - 9
    weave = weave + 6.5 * over(blot, x, y * 0.35 + 100, 460) + 0.5 * over(small, x + 50, y * 0.6, 420)
    top = 20 + 0.085 * x + 2.0 * over(blot, x + 300, 0 * x, 1500)
    up = (y + weave * np.clip((crest(x) + 30 - y) / 90, 0, 1) - 74) / (crest(x) - 74)
    h = top * up + 0.035 * over(small, x, y, 210)
    h = h + 0.95 * np.sin(h * 0.9 + 1.6 * over(blot, x, y + 300, 1100))  # broad shelves between steep flights
    return h - 0.62 * bend(y - crest(x) - 7, 5)


def seam(x, y):
    """The bushy gully that nobody dug, 0 to 1: water comes down there."""
    middle = -39 + 0.34 * (y - 150) + 5 * over(blot, y, 0 * y + 500, 420)
    wide = 3.4 + 1.3 * over(small, y, 0 * y + 70, 260)
    return np.clip(1.6 - np.abs(x - middle) / np.maximum(wide, 1.5), 0, 1)


def wild(x, y):
    """Where nobody dug: over the crest, and the gully."""
    return np.maximum(np.clip((y - crest(x) - 5 - 2 * over(small, x, y, 260)) / 2.5, 0, 1), seam(x, y))


LEVEL = np.linspace(-70, 70, 60001)
EDGES = np.cumsum(np.r_[0, np.clip(np.random.default_rng(6).lognormal(np.log(0.95), 0.42, 160), 0.38, 2.3)]) - 60  # no two steps are equally high
COUNT = np.interp(LEVEL, EDGES, np.arange(len(EDGES)))


def tidy(n, least):
    """No step may close on itself as an island or a hole smaller than `least` square metres: nobody digs those."""
    for k in range(n.min() + 1, n.max() + 1):
        for higher in (True, False):
            part, many = label((n >= k) if higher else (n < k))
            sizes = np.bincount(part.ravel())
            few = sizes < least / CELL**2
            few[0] = False
            if few.any():
                n[few[part]] = k - 1 if higher else k
    return n


def merge(n, x, y):
    """Where two walls come too close for a bullock to turn, the step between them was given up: one tall wall, till they part again."""
    least = np.clip(0.95 + 0.45 * over(small, x + 30, y, 900), 0.45, 1.9)
    for k in range(n.max(), n.min(), -1):
        me = n == k
        if not me.any():
            continue
        rows, cols = np.flatnonzero(me.any(1)), np.flatnonzero(me.any(0))
        box = slice(max(rows[0] - 30, 0), rows[-1] + 31), slice(max(cols[0] - 30, 0), cols[-1] + 31)
        inside = distance_transform_edt(me[box]) * CELL
        wide = inside > least[box]
        away = distance_transform_edt(~wide) * CELL if wide.any() else np.full(wide.shape, 99.0)
        n[box][me[box] & (away > least[box] * 1.25)] = k - 1
    return n


def slid(x, y):
    """Where rain has brought a wall down, 0 to 1: the earth lies as a tongue in the paddy below."""
    return np.clip((over(small, x + 200, y * 1.2 + 50, 150) - 1.45) / 0.8, 0, 1)


class Paddies:
    """Read with a call: the height of the ground; `field(key, x, y)`: foot (metres into the water, below 0 on land), rise (how much
    wall), rim (how much of the trodden top), own (a number for each paddy, 0 to 1), row (metres from the paddy's lower wall, evened
    out: rice is planted along it)."""

    def __init__(self):
        kept = f"{FOLDER}/paddies-{CELL}.npz"
        if not os.path.exists(kept) or os.path.getmtime(kept) < os.path.getmtime(os.path.abspath(__file__)):
            np.savez(kept, **self.dig())
        self.f = dict(np.load(kept))

    def dig(self):
        x, y = np.meshgrid(np.arange(LEFT, RIGHT, CELL, "f4"), np.arange(NEAR, FAR, CELL, "f4"))
        n = tidy(np.floor(np.interp(free(x, y), LEVEL, COUNT)).astype("i2"), 45)
        n = tidy(merge(n, x, y), 30)
        # where a low wall parts one paddy of a step from the next: each step has its own places for them
        r = np.random.default_rng(9)
        apart, shift = r.uniform(17, 46, 200), r.uniform(0, 1, 200)
        c = np.round((x + 7 * over(blot, x + 300, y, 600)) / apart[n] + shift[n]).astype("i2")
        # no two neighbours on a step keep their water at one height
        level = (EDGES[n] + 0.24 * np.minimum(np.diff(EDGES)[n], np.diff(EDGES)[n - 1]) * np.sin((n * 5.0 + c * 3.0) * 78.233)).astype("f4")
        fallen = slid(x, y).astype("f4")
        slump = (0.06 * over(small, x + 5, y, 62) + 0.035 * over(tiny, x, y, 24) + 0.025 * over(tiny, x + 9, y, 8)) * np.clip(0.8 + 0.7 * over(blot, x + 70, y, 800), 0.15, 2.2)  # rain and feet: no edge keeps its line
        lump = over(small, x, y, 95)
        out = {k: np.zeros(x.shape, "f4") for k in ("z", "foot", "rise", "rim", "row")}
        side = lambda a: np.pad(a[:, 1:] != a[:, :-1], ((0, 0), (0, 1)))
        parted = side(c) & ~side(n)

        def step(k):
            me = n == k
            if not me.any():
                return
            rows, cols = np.flatnonzero(me.any(1)), np.flatnonzero(me.any(0))
            box = slice(max(rows[0] - 30, 0), rows[-1] + 31), slice(max(cols[0] - 30, 0), cols[-1] + 31)
            far = lambda there: gaussian_filter(distance_transform_edt(~there).astype("f4") * CELL if there.any() else np.full(there.shape, 99, "f4"), 1.1)
            up, low, part = far(n[box] > k), far(n[box] < k), far(parted[box] & me[box])
            here, down = level[box], fallen[box]
            higher = n[box] > k
            at = distance_transform_edt(~higher, return_distances=False, return_indices=True) if higher.any() else None
            above = np.maximum(here[tuple(at)], here + 0.2) if higher.any() else here + 1
            s, l = slump[box], lump[box]
            wide = np.clip(0.10 + (0.20 + 0.08 * l) * (above - here) + down * (0.7 + 1.1 * (above - here)) + s, 0.20, 3.2)
            t = np.clip(1 - up / wide, 0, 1)
            rise = 0.35 * t * t * (3 - 2 * t) + 0.65 * t ** (1 + 0.8 * down)  # cut straight with a hoe; hollow where it slid
            broad = np.clip(0.40 + 0.20 * l + s, 0.30, 1.25) * (1 - 0.45 * down)  # here a footpath, there a hand of earth
            rim = np.clip((broad - low) / 0.18, 0, 1)
            rim = np.maximum(rim, np.clip((broad * 0.8 - part) / 0.22, 0, 1))
            rim = rim * rim * (3 - 2 * rim)
            high = 0.15 + 0.03 * l + 0.5 * s * 0.4
            z = here + (above - here + high) * rise + high * rim * (1 - rise)
            z = z + down * rise * (1 - rise) * (0.5 * s + 0.12)
            row = gaussian_filter(np.where(me[box], np.minimum(low, 60), 0), 0.9 / CELL) / np.maximum(gaussian_filter(me[box].astype("f4"), 0.9 / CELL), 0.05)
            foot = np.minimum(np.minimum(low - broad, part - broad * 0.8), up - wide)
            for key, v in (("z", z), ("foot", foot), ("rise", rise), ("rim", rim), ("row", row)):
                out[key][box][me[box]] = v[me[box]]

        with ThreadPoolExecutor(3) as pool:  # each step writes only its own ground
            list(pool.map(step, range(n.min(), n.max() + 1)))
        out["own"] = (np.abs(np.sin((n * 13.0 + c * 7.0) * 12.9898) * 43758.5453) % 1).astype("f4")
        w = wild(x, y).astype("f4")
        rough = free(x, y) + 0.16 * over(tiny, x, y, 30) + 0.10 * over(small, x, y, 45) - 1.5 * seam(x, y)
        out["z"] = (out["z"] * (1 - w) + rough * w).astype("f4")
        out["foot"] = np.where(w > 0.02, np.minimum(out["foot"], -3 * w), out["foot"]).astype("f4")
        out["wild"] = w
        return out

    def field(self, key, x, y, order=1):
        at = [(np.asarray(y) - NEAR) / CELL, (np.asarray(x) - LEFT) / CELL]
        return map_coordinates(self.f[key], at, order=order, mode="nearest")

    def __call__(self, x, y):
        x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
        inside = (x > LEFT) & (x < RIGHT - 1) & (y > NEAR) & (y < FAR - 1)
        past = np.maximum(y - FAR + 1, 0)  # free() is a formula: far outside its own hill it climbs into the sky
        return np.where(inside, self.field("z", x, y), free(np.clip(x, LEFT - 20, RIGHT + 20), np.minimum(y, FAR - 1)) - 0.7 * past)


def look(out):
    """The view from the camera, each column marched over the land: walls, water, and which part of the sky each pool shows."""
    from PIL import Image

    p, t, (w, h) = Paddies(), np.tan(np.radians(HALF)), (960, 600)
    d = np.geomspace(66, 262, 3600)
    y, x = np.meshgrid(d, np.linspace(-1, 1, w) * t, indexing="ij")
    x = x * y
    z = p(x, y)
    foot, rise, wood = p.field("foot", x, y), p.field("rise", x, y), p.field("wild", x, y)
    gx, gy = np.gradient(z, axis=1) / np.gradient(x, axis=1), np.gradient(z, axis=0) / np.gradient(y, axis=0)
    lit = np.clip((gx * 0.6 - gy * 0.45 + 0.6) / np.sqrt(1 + gx * gx + gy * gy), 0.1, 1)[..., None]
    down = np.arctan2(EYE - z, np.hypot(x, y))
    shine = 0.04 + 0.96 * (1 - np.sin(down)) ** 5
    c = np.where((foot > 0)[..., None], np.stack([0.10 + shine, 0.09 + shine, 0.08 + 1.05 * shine], -1), np.where((rise > 0.02)[..., None], (0.42, 0.25, 0.14), (0.30, 0.36, 0.13)) * lit)
    c = np.where((wood > 0.4)[..., None], np.array((0.10, 0.17, 0.05)) * lit, c)
    a, v = np.radians(PITCH), z - EYE
    row = h / 2 - (v * np.cos(a) - y * np.sin(a)) / (y * np.cos(a) + v * np.sin(a)) / t * w / 2
    img, top = np.zeros((h, w, 3)), np.full(w, h)
    img[:] = np.linspace(0.95, 0.75, h)[:, None, None] * np.array((0.9, 0.95, 1.0))
    for i in range(len(d)):
        r = np.clip(np.round(row[i]).astype(int), 0, h)
        for q in np.flatnonzero(r < top):
            img[r[q] : top[q], q] = c[i, q]
        top = np.minimum(top, r)
    Image.fromarray((np.clip(img, 0, 1) ** (1 / 1.6) * 255).astype("u1")).save(out, quality=92)
    print("water share", (foot > 0).mean().round(2))


def water(picture, out):
    """White where the picture shows open water: over a pool, and neither a clod nor a blade standing in it."""
    from PIL import Image

    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
    import camera

    p, at = Paddies(), camera.read(picture, grain=0)[1]
    x, y, z = at[..., 0], at[..., 1], at[..., 2]
    here = (y > NEAR) & (y < FAR - 1) & (np.abs(x) < RIGHT - 1)
    wet = here & (p.field("foot", x, y) > 0.02) & (np.abs(z - p(x, y)) < 0.05)
    Image.fromarray((wet * 255).astype("u1")).save(out)
    print("water", f"{wet.mean():.0%} of the picture")


if __name__ == "__main__":
    {"look": look, "water": water}[sys.argv[1]](*sys.argv[2:])
