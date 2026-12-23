"""Puts one small water's renders together and hands them to places/plate.py.

    python scripts/dev/streams-plate.py <place> <folder with day.exr night.exr [day-air.exr night-air.exr]>

What each place needs (its camera, its haze, its brightness) is in the table below. It adds the shafts of light and the
haze over the sharp picture, marks what is water, foam and leaves, and writes the current into noise.webp for
src/lib/places/streams.ts. The night is turned blue and nearly grey, as an eye sees it.
"""
import os
import subprocess
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, maximum_filter

HERE = os.path.dirname(os.path.abspath(__file__))
KEPT = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "_kept")
DARK = 0.011  # night light: below about this much, it falls away to black
SHOULDER, LIMIT = 0.12, 0.30  # where it starts to lean over, and what it never passes
PLACES = {
    # eye, pitch, half; the water's map (x, y, cell); brightness, share of haze a metre, its colour, power of the shafts
    "forest-stream": {
        "night sky": 0.45, "day sky": 0.22,
        "view": (1.55, -4.5, 29.0), "map": (-4.6, 1.6, 0.0175),
        "day": (1.75, 0.0075, (0.34, 0.42, 0.38), 0.60), "night": (1.9, 0.012, (0.030, 0.036, 0.040), 0.8),
    },
    "reed-pond": {
        "view": (1.55, 0.5, 31.0), "still": True, "stars": True, "day sky": 0.72, "night sky": 0.50,
        "day": (1.5, 0.0016, (0.60, 0.54, 0.48), 0), "night": (0.85, 0.004, (0.026, 0.036, 0.052), 0),
    },
    "waterfall-pool": {
        "view": (1.6, 6.5, 31.0), "map": (-8.0, 1.0, 0.02), "lip": 7.6, "dark": 0.0, "night sky": 0.3,
        "day": (1.75, 0.0015, (0.42, 0.50, 0.50), 0.09), "night": (2.5, 0.002, (0.030, 0.036, 0.040), 0.10),
    },
    "boulder-creek": {
        "view": (2.5, 0.5, 32.0), "stars": True, "night sky": 0.45, "map": (-7.0, 2.0, 0.055 / 3),
        "quality": 88,
        "day": (1.42, 0.00005, (0.45, 0.60, 0.85), 0), "night": (1.15, 0.00006, (0.030, 0.036, 0.046), 0),
    },
    "autumn-brook": {
        "view": (0.95, 3.0, 31.0), "stars": True, "night sky": 0.35, "map": (-5.5, 1.0, 0.0175),
        "quality": 84,
        "day": (1.45, 0.0035, (0.62, 0.52, 0.34), 0.38), "night": (1.35, 0.004, (0.024, 0.034, 0.048), 0.36),
    },
}  # fmt: skip


def read(path):
    every = {f"{p.name() or ''}.{k}": c.pixels for p in OpenEXR.File(path).parts for k, c in p.channels.items()}
    get = lambda word: next(v for k, v in every.items() if word in k and "Noisy" not in k)  # noqa: E731
    index = next((v for k, v in every.items() if "Index" in k), None)
    return get("Combined")[..., :3].astype("f4"), np.stack([get("Position." + a) for a in "XYZ"], -1).astype("f4"), index


def stars(h, w):
    """Very many faint, a few brighter, fewer toward the ground."""
    r = np.random.default_rng(12)
    n, out = 1100, np.zeros((h, w, 3), "f4")
    y, x = h * 0.55 * r.uniform(0, 1, n) ** 1.3, r.uniform(0, w, n)
    power = np.minimum(0.016 * r.uniform(0.02, 1, n) ** -0.75, 0.4)
    tint = np.stack([r.uniform(0.75, 1.1, n), np.ones(n), r.uniform(0.85, 1.25, n)], -1)
    np.add.at(out, (y.astype(int), x.astype(int)), power[:, None] * tint)
    size = 0.62 * w / 1920
    return np.stack([gaussian_filter(out[..., k], size) for k in range(3)], -1) * (2 * np.pi * size**2 + 1)


def laid_over(small, near_small, near, h, w):
    """A soft small picture made as large as the sharp one, keeping to the sharp one's edges."""
    sh, sw = small.shape[:2]
    y, x = np.meshgrid((np.arange(h) + 0.5) * sh / h - 0.5, (np.arange(w) + 0.5) * sw / w - 0.5, indexing="ij")
    total, weight = np.zeros((h, w, 3), "f4"), np.zeros((h, w, 1), "f4")
    y0, x0 = np.floor(y).astype(int), np.floor(x).astype(int)
    for dy in (-1, 0, 1, 2):
        for dx in (-1, 0, 1, 2):
            a, b = np.clip(y0 + dy, 0, sh - 1), np.clip(x0 + dx, 0, sw - 1)
            k = np.exp(-((y - y0 - dy) ** 2 + (x - x0 - dx) ** 2) / 1.3)
            k = k * (0.004 + np.exp(-((np.log(near_small[a, b] / near) / 0.16) ** 2)))
            total += small[a, b] * k[..., None]
            weight += k[..., None]
    return total / weight


def main(name, folder):
    s = PLACES[name]
    eye, pitch, half = s["view"]
    day, where, index = read(f"{folder}/day.exr")
    h, w = day.shape[:2]
    sky = np.abs(where).sum(-1) < 1e-3
    far = np.where(sky, 400.0, np.linalg.norm(where - [0, 0, eye], axis=-1))
    for light in ("day", "night"):
        bright, thick, colour, shafts = s[light]
        c = day if light == "day" else read(f"{folder}/night.exr")[0]
        c = np.maximum(c, 0) * bright
        # what shows between trees at night is night sky, not a window
        # (and so are the leaf edges it shines through, or they would sparkle)
        edge = np.maximum(sky, np.clip(gaussian_filter(sky.astype("f4"), 1.6 * w / 1920) * 1.7, 0, 1) if light == "night" or s.get("day sky", 1) < 0.5 else 0)
        c = c * (1 + edge * (s.get(f"{light} sky", 1.0) - 1))[..., None]
        lost = np.exp(-thick * np.where(sky, 0 if thick < 0.005 else 140, np.minimum(far, 140 if thick > 0.001 else 9000)))[..., None]
        c = c * np.where(sky[..., None], np.maximum(lost, 0.35), lost) + np.array(colour) * (1 - lost)
        if os.path.exists(f"{folder}/{light}-air.exr"):
            air, spot, _ = read(f"{folder}/{light}-air.exr")
            none = np.abs(spot).sum(-1) < 1e-3
            deep = np.where(none, 400.0, np.linalg.norm(spot - [0, 0, eye], axis=-1))
            air = np.stack([gaussian_filter(np.maximum(air[..., k], 0), 0.8) for k in range(3)], -1)
            c = c + laid_over(air, deep, far, h, w) * shafts * bright
        if light == "night":
            grey = (c * [0.2, 0.55, 0.25]).sum(-1, keepdims=True)
            c = (grey * 0.72 + c * 0.28) * np.array([0.5, 0.72, 1.18])
            # true darks: what the moon does not reach is nearly black, and the sky deepens overhead
            level = c.max(-1, keepdims=True)
            dark = s.get("dark", DARK)
            c = c * np.where(sky[..., None], 1.0 if not dark else 0.62 + 0.75 * np.clip(np.arange(h)[:, None, None] / h, 0, 0.5), level / (level + dark + 1e-9))
            # the brightest places lean over softly, or the blue in them would clip first and leave yellow
            peak = c.max(-1, keepdims=True)
            c = c * np.where(peak > SHOULDER, (SHOULDER + (LIMIT - SHOULDER) * (1 - np.exp(-(peak - SHOULDER) / (LIMIT - SHOULDER)))) / np.maximum(peak, 1e-6), 1)
            if s.get("stars"):
                c = c + np.where(sky[..., None], stars(h, w), 0)
        channels = {"Combined": np.ascontiguousarray(c, "f4")}
        channels |= {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
        OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(f"{folder}/{light}-both.exr")

    # what is water, and how much of it is foam; what is leaf
    leaf = np.zeros((h, w), "f4") if index is None else (np.abs(index - 7) < 0.5).astype("f4")
    # a margin round the leaves moves with them, or their edges would tear against the sky
    sway = gaussian_filter(maximum_filter(leaf, 2 * round(9 * w / 1920) + 1), 7 * w / 1920)
    mask = np.clip(sway, 0, 1) * 0.4 * np.clip((40 - far) / 25, 0, 1)
    across = down = np.zeros((h, w), "f4")
    if s.get("still"):  # a pond: a mirror, with no current
        pool = gaussian_filter(((np.abs(where[..., 2]) < 0.002) & ~sky & (leaf < 0.3)).astype("f4"), 0.8)
        mask = np.where(pool > 0.5, 0.5, mask * (1 - pool))
    if "map" in s:
        files = [f"{KEPT}/{f}" for f in os.listdir(KEPT) if f.startswith(name + "-") and f.count("-") == name.count("-") + 2]
        d = np.load(max(files, key=os.path.getmtime))
        x0, y0, cell = s["map"]
        at = [(where[..., 1] - y0) / cell, (where[..., 0] - x0) / cell]
        look = lambda f: map_coordinates(np.asarray(f, "f4"), at, order=1, mode="constant", cval=0)  # noqa: E731
        water = (look(d["wet"]) > 0.35) & (np.abs(where[..., 2] - look(d["top"])) < 0.02) & ~sky & (leaf < 0.3)
        water = gaussian_filter(water.astype("f4"), 1.0)
        mask = np.where(water > 0.5, 0.5 + 0.5 * np.clip(look(d["white"]), 0, 1) * np.clip(water * 2 - 1, 0, 1), mask * (1 - water))
        # the current as it falls on the picture: where each point of water would be a moment later
        u, v = look(d["u"]), look(d["v"])
        slope = np.gradient(d["top"], cell)
        rise = look(slope[1]) * u + look(slope[0]) * v
        dt = 0.02
        a = np.radians(pitch)

        def on(p):
            p = p - [0, 0, eye]
            ahead = np.cos(a) * p[..., 1] + np.sin(a) * p[..., 2]
            up = -np.sin(a) * p[..., 1] + np.cos(a) * p[..., 2]
            k = 2 * np.tan(np.radians(half)) * np.maximum(ahead, 0.3)
            return p[..., 0] / k + 0.5, 0.5 - up / k * w / h

        one = on(where)
        two = on(where + np.stack([u, v, np.clip(rise, -3, 0.5)], -1) * dt)
        across, down = ((q - p) / dt for p, q in zip(one, two))
        on_water = water > 0.5
        across, down = np.where(on_water, across, 0), np.where(on_water, down, 0)
        if "lip" in s:  # the fall itself: marked 8 in the scene, and faster the lower it is
            falls = (index > 7.5) & (index < 8.5)
            down_ = np.stack([where[..., 0], where[..., 1], where[..., 2] - np.sqrt(1.5 + 19.6 * np.maximum(s["lip"] - where[..., 2], 0)) * dt], -1)
            across, down = (np.where(falls, (q - p) / dt, f) for p, q, f in zip(one, on(down_), (across, down)))
            grown = gaussian_filter(falls.astype("f4"), 1.2)
            mask = np.where(grown > 0.4, 0.5 + 0.5 * np.clip(grown * 1.6 - 0.6, 0, 1), mask)
            on_water |= falls
        near = distance_transform_edt(~on_water, return_distances=False, return_indices=True)
        across, down = across[tuple(near)], down[tuple(near)]
    Image.fromarray((np.clip(mask, 0, 1) * 255).astype("u1")).save(f"{folder}/mask.png")
    subprocess.run(
        [sys.executable, f"{HERE}/places/plate.py", name, f"{folder}/day-both.exr", f"{folder}/night-both.exr", str(eye), str(pitch), str(half), "1", "1"],
        env={**os.environ, "PLACE_MASK": f"{folder}/mask.png", "PLACE_DUSK": "1"}, check=True,
    )  # fmt: skip
    if "quality" in s:  # thousands of leaves weigh more than the page may carry
        for f in ("day", "night"):
            whole = Image.open(f"public/places/{name}/{f}.webp").convert("RGB")
            whole.save(f"public/places/{name}/{f}.webp", quality=s["quality"], method=6)
    path = f"public/places/{name}/noise.webp"
    noise = np.asarray(Image.open(path).convert("RGB")).copy()
    top = max(float(np.percentile(np.abs([across, down]), 99.7)), 1e-3)
    for k, f in ((1, across), (2, down)):
        small = np.asarray(Image.fromarray(gaussian_filter(f, 3).astype("f4")).resize((512, 512), Image.BILINEAR))
        q = np.sign(small) * np.sqrt(np.clip(np.abs(small) / top, 0, 1))
        noise[..., k] = np.clip(128 + 127 * q, 0, 255).round()
    Image.fromarray(noise).save(path, lossless=True)
    print("CURRENT", round(top, 4), "  total", sum(os.path.getsize(f"public/places/{name}/{f}") for f in os.listdir(f"public/places/{name}")) // 1000, "KB")


main(*sys.argv[1:3])
