"""Puts one small water's two renders together and hands them to places/plate.py, the camera every place shares.

    python scripts/dev/streams-plate.py <place> <folder with day.exr night.exr>

It marks what is water, foam and leaves, and writes the current into noise.webp for src/lib/places/streams.ts. The
night's stars are a photographed sky (Poly Haven), another part of it for each place.
"""
import importlib
import os
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, maximum_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, f"{HERE}/places"]
import camera  # noqa: E402

ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
KEPT = f"{ASSETS}/_kept"
PLACES = {
    # eye, pitch, half; the water's map (x, y, cell); brightness by day and by night; stars: panorama, turn, lift, level
    "forest-stream": {"view": (1.55, -4.5, 29.0), "map": (-4.6, 0.2, 0.0175), "spray": {"shutter": 0.22, "thick": 0.6}, "bright": (2.3, 1.7), "stars": ("rogland_clear_night", 40, 14, 0.030)},
    "reed-pond": {"view": (1.55, 0.5, 31.0), "still": True, "bright": (1.4, 1.2), "stars": ("qwantani_night", 120, 12, 0.034)},
    "waterfall-pool": {"view": (1.6, 6.5, 31.0), "map": (-8.0, 1.0, 0.02), "lip": 7.6, "spray": {"shutter": 0.12, "thick": 0.6}, "fall": {"middle": 1.1, "wide": 0.62, "shutter": 0.10}, "bright": (1.6, 1.6), "stars": ("rogland_clear_night", 200, 20, 0.034)},
    "boulder-creek": {"view": (2.5, 0.5, 32.0), "map": (-7.0, 0.6, 0.055 / 3), "spray": {"shutter": 0.14, "thick": 1.3}, "bright": (1.5, 1.2), "stars": ("aarfontein_night", 60, 14, 0.034)},
    "autumn-brook": {"view": (0.95, 3.0, 31.0), "map": (-5.5, 1.0, 0.0175), "bright": (1.4, 1.3), "stars": ("rogland_moonlit_night", 300, 14, 0.034)},
}  # fmt: skip


def object_index(path):
    import OpenEXR

    for part in OpenEXR.File(path).parts:
        for key, channel in part.channels.items():
            if "Index" in f"{part.name() or ''}.{key}":
                return channel.pixels


def with_spray(folder, light, white, land_too=None):
    """Lays the white water over a render, lit as a white sheet is lit there, and writes it as <light>-wet.exr."""
    import OpenEXR

    c, where, land = camera.read(f"{folder}/{light}.exr")
    lit, _, _ = camera.read(f"{folder}/{light}-white.exr", 0)
    h, w = white.shape
    lit = np.stack([np.asarray(Image.fromarray(lit[..., k]).resize((w, h), Image.BILINEAR)) for k in range(3)], -1)
    soft = np.stack([gaussian_filter(lit[..., k], 5 * w / 1920) for k in range(3)], -1)
    c = c * (1 - white[..., None]) + (0.35 * lit + 0.65 * soft) * white[..., None]
    both = np.dstack([c, np.ones((h, w), "f4") if land is None else np.maximum(land, white)]).astype("f4")
    channels = {"V.Combined": np.ascontiguousarray(both)}
    channels |= {"V.Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
    OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(f"{folder}/{light}-wet.exr")


def main(name, folder):
    s = PLACES[name]
    eye, pitch, half = s["view"]
    _, where, _ = camera.read(f"{folder}/day.exr", 0)
    index = object_index(f"{folder}/day.exr")
    h, w = where.shape[:2]
    sky = np.abs(where).sum(-1) < 1e-3
    far = np.where(sky, 400.0, np.linalg.norm(where - [0, 0, eye], axis=-1))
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
        spray = None
        if "spray" in s:
            spray = importlib.import_module("streams-spray").cover(d, x0, y0, cell, far, eye, pitch, half, **s["spray"]).astype("f4")
            if "fall" in s:
                rock = np.load(f"{KEPT}/waterfall-rock.npz")
                falling = importlib.import_module("streams-spray").fall(rock, **s["fall"], far=np.where(sky, 1e5, far), eye=eye, pitch=pitch, half=half)
                spray = 1 - (1 - spray) * (1 - falling.astype("f4"))
            for light in ("day", "night"):
                with_spray(folder, light, spray)
        mask = np.where(water > 0.5, 0.5 + 0.5 * np.clip(look(d["white"]) if spray is None else spray * 1.15, 0, 1) * np.clip(water * 2 - 1, 0, 1), mask * (1 - water))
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
            falls = falling > 0.12 if spray is not None else (index > 7.5) & (index < 8.5)
            later = np.stack([where[..., 0], where[..., 1], where[..., 2] - np.sqrt(1.5 + 19.6 * np.maximum(s["lip"] - where[..., 2], 0)) * dt], -1)
            across, down = (np.where(falls, (q - p) / dt, f) for p, q, f in zip(one, on(later), (across, down)))
            grown = gaussian_filter(falls.astype("f4"), 1.2)
            mask = np.where(grown > 0.4, 0.5 + 0.5 * np.clip(grown * 1.6 - 0.6, 0, 1), mask)
            on_water |= falls
        near = distance_transform_edt(~on_water, return_distances=False, return_indices=True)
        across, down = across[tuple(near)], down[tuple(near)]
    Image.fromarray((np.clip(mask, 0, 1) * 255).astype("u1")).save(f"{folder}/mask.png")
    wet = "-wet" if "spray" in s else ""
    panorama, *turned = s["stars"]
    subprocess.run(
        [sys.executable, f"{HERE}/places/plate.py", name, f"{folder}/day{wet}.exr", f"{folder}/night{wet}.exr", *map(str, (eye, pitch, half, *s["bright"]))],
        env={**os.environ, "PLACE_MASK": f"{folder}/mask.png", "PLACE_STARS": ":".join([f"{ASSETS}/{panorama}/{panorama}.hdr", *map(str, turned)])},
        check=True,
    )  # fmt: skip
    path = f"public/places/{name}/noise.webp"
    noise = np.asarray(Image.open(path).convert("RGB")).copy()
    top = max(float(np.percentile(np.abs([across, down]), 99.7)), 1e-3)
    for k, f in ((1, across), (2, down)):
        small = np.asarray(Image.fromarray(gaussian_filter(f, 3 * w / 1920).astype("f4")).resize((512, 512), Image.BILINEAR))
        q = np.sign(small) * np.sqrt(np.clip(np.abs(small) / top, 0, 1))
        noise[..., k] = np.clip(128 + 127 * q, 0, 255).round()
    Image.fromarray(noise).save(path, lossless=True)
    print("CURRENT", round(top, 4), "  total", sum(os.path.getsize(f"public/places/{name}/{f}") for f in os.listdir(f"public/places/{name}")) // 1000, "KB")


main(*sys.argv[1:3])
