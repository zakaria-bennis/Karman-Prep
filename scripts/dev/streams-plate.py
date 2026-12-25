"""Puts one small water's two renders together and hands them to places/plate.py, the camera every place shares.

    python scripts/dev/streams-plate.py <place> <folder with day.exr night.exr>

It marks what is water, foam and leaves, and writes the current into noise.webp for src/lib/places/streams.ts. The
night's stars are the real ones over each place (places/camera.py).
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
    # eye, pitch, half; the water's map (x, y, cell); brightness by day and by night; stars: latitude, facing, hour, moonlit, moon (camera.night_sky)
    "forest-stream": {"view": (1.55, -4.5, 29.0), "map": (-4.6, 0.2, 0.0175), "spray": "photo", "behind": 7.0, "open": 0.084, "middle": 1.45, "dim": 0.5, "balance": (1.05, 1.0, 0.87), "calm": [(0.55, 0.76, 0.76, 0.86)], "bright": (3.3, 1.9), "stars": (47.5, 150, 5.5, 0.045, -24)},
    "reed-pond": {"view": (1.55, 0.5, 31.0), "still": True, "open": 0.07, "bright": (1.7, 1.2), "stars": (52.5, 230, 21, 0.045, -38)},
    "moss-garden": {"view": (1.35, -3.5, 29.0), "still": True, "open": 0.08, "middle": 0.5, "bright": (1.7, 1.5), "stars": (35.0, 95, 20, 0.045, -40)},
    "stone-terraces": {"view": (4.2, -14.0, 31.0), "still": 9, "open": 0.07, "bright": (1.1, 1.4), "stars": (32.7, 0, 21, 0.045, -50)},
    "jungle-fall": {"view": (1.35, 8.0, 32.0), "map": (-10.5, 1.0, 0.03), "lip": 15.4, "wall": 24.0, "spray": "photo", "balance": (1.07, 1.0, 0.84), "behind": 11.5, "sheet": 0.62, "dim": 0.6, "wets": 0.4, "moss": 0.32, "open": 0.21, "middle": 2.1, "bright": (2.0, 1.6), "stars": (10.0, 90, 22, 0.045, -148)},
    "fern-stream": {"view": (0.85, 7.0, 34.0), "map": (-5.0, 0.6, 0.0175), "open": 0.08, "middle": 0.8, "balance": (1.04, 1.0, 0.92), "bright": (2.0, 1.6), "quality": (72, 66), "stars": (-38.0, 160, 14, 0.045, -14)},
    "marigold-creek": {"view": (0.95, -4.0, 31.0), "map": (-4.5, 0.7, 0.015), "open": 0.075, "bright": (1.5, 0.9), "quality": (74, 68), "stars": (58.0, 180, 21, 0.045, 20)},
    "lily-bridge": {"view": (1.45, -2.0, 30.0), "still": True, "stirs": 110, "open": 0.13, "middle": 1.3, "bright": (1.5, 2.6), "quality": (80, 74), "dusk": True},
    "waterfall-pool": {"view": (1.6, 6.5, 31.0), "map": (-8.0, 1.0, 0.02), "lip": 7.6, "spray": "photo", "behind": 11.5, "open": 0.13, "middle": 1.5, "sheet": 0.64, "moss": 0.55, "wets": 0.6, "balance": (1.10, 1.0, 0.86), "fall": {"middle": 1.1, "wide": 0.62, "shutter": 0.10, "thick": 0.35}, "bright": (1.6, 1.6), "stars": (45.0, 20, 1, 0.045, -75)},
    "boulder-creek": {"view": (2.5, 0.5, 32.0), "map": (-7.0, 0.6, 0.055 / 3), "spray": "photo", "behind": 5.5, "open": 0.07, "sheet": 0.34, "dim": 0.6, "balance": (1.05, 1.0, 0.88), "bright": (1.3, 1.2), "stars": (37.86, 152, 17.5, 0.045, 75)},
    "autumn-brook": {"view": (0.95, 3.0, 31.0), "map": (-5.5, 1.0, 0.0175), "open": 0.084, "middle": 0.55, "bright": (1.5, 0.72), "quality": (70, 64), "sky": (0.34, 0.42, 0.52), "stars": (44.0, 95, 2.5, 0.045, 27)},
}  # fmt: skip


def object_index(path):
    import OpenEXR

    for part in OpenEXR.File(path).parts:
        for key, channel in part.channels.items():
            if "Index" in f"{part.name() or ''}.{key}":
                return channel.pixels


def opened(c, floor, middle=0.0, most=8.0):
    """Words stand on these pictures, so by day no large part of one may be too dark. Light is given to whole dark areas,
    never to single dots: the blacks between leaves and under stones stay black, as when a photographer opens the shade."""
    # a phone shows only the middle strip, close up, with words over nearly all of it
    floor = floor * (1 + middle * np.exp(-(((np.arange(c.shape[1]) / c.shape[1] - 0.5) / 0.13) ** 2)))[None]
    around = gaussian_filter(np.minimum(np.maximum(c @ camera.LUMA, 0), 2 * floor), 55 * c.shape[1] / 1920)
    return c * np.clip(floor / around, 1, most)[..., None]


def finish(folder, light, s, white=None, tone=1.0, sheet=1.0, film=None):
    """Lays the white water over a render, lit as a white sheet is lit there, sets the camera for the day's shade, and
    writes it all as <light>-wet.exr."""
    import OpenEXR

    c, where, land = camera.read(f"{folder}/{light}.exr")
    h, w = c.shape[:2]
    if light == "night":  # by the moon, foam is gray: only what faces it is white
        sheet = sheet * s.get("dim", 1.0)
    if white is None:
        white = np.zeros(c.shape[:2], "f4")
    else:
        lit, _, _ = camera.read(f"{folder}/{light}-white.exr", 0)
        h, w = white.shape
        lit = np.stack([np.asarray(Image.fromarray(lit[..., k]).resize((w, h), Image.BILINEAR)) for k in range(3)], -1)
        soft = np.stack([gaussian_filter(lit[..., k], 5 * w / 1920) for k in range(3)], -1)
        c = c * (1 - white[..., None]) + (0.25 * lit + 0.75 * soft) * (white * tone * sheet)[..., None]
        for x0, y0, x1, y1 in s.get("calm", ()):  # bits of bright sky in a pool, true but hard to believe
            box = (slice(round(y0 * h), round(y1 * h)), slice(round(x0 * w), round(x1 * w)))
            around = np.stack([gaussian_filter(np.minimum(c[box][..., k], 0.3 * lit.mean()), 12 * w / 1920) for k in range(3)], -1)
            c[box] = np.where(white[box][..., None] > 0.05, c[box], np.minimum(c[box], 1.6 * around + 0.01))
        if film is not None:  # a film's first picture; what lies under it is kept for the rest (streams-film.py)
            a, b, clear = film
            under, light_ = c.copy(), (0.25 * lit + 0.75 * soft) * sheet
            c = c * (1 - a[..., None]) + (0.25 * lit + 0.75 * soft) * (a * b * sheet)[..., None]
            np.savez(f"{folder}/{light}-under.npz", under=under.astype("f2"), sheet=light_.astype("f2"), first=c.astype("f2"), clear=clear.astype("f2"))
            white = np.maximum(white, a)
        if "wets" in s:  # rock beside a fall is dark with its spray
            c = c * (1 - s["wets"] * np.clip(1.6 * gaussian_filter(white, 60 * w / 2560), 0, 1) * (1 - white))[..., None]
    if light == "day":  # a camera set for shade: the blue of the sky is taken out of what only the sky lights
        if "moss" in s:  # moss in shade is more olive than its scan
            extra = np.clip(c[..., 1] - np.maximum(c[..., 0], c[..., 2]), 0, None) * s["moss"]
            c = c + np.stack([0.62 * extra, -0.22 * extra, -0.35 * extra], -1)
        c = opened(c * np.array(s.get("balance", (1, 1, 1)), "f4"), s["open"] / s["bright"][0], s.get("middle", 0.0))
    if light == "day" and "sky" in s and land is not None:  # a sky against the sun, held back as by a dark glass
        c = c * (1 - (1 - land)[..., None] * (1 - np.array(s["sky"], "f4")))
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
    mask = np.clip(sway, 0, 1) * 0.4 * np.clip((s.get("stirs", 40) - far) / 25, 0, 1)
    if index is not None:  # what is built stands still, whatever hangs before it
        mask = mask * (1 - np.clip(1.6 * gaussian_filter((np.abs(index - 6) < 0.5).astype("f4"), 1.5), 0, 1))
    across = down = np.zeros((h, w), "f4")
    if s.get("still"):  # a pond: a mirror, with no current
        flat = np.abs(where[..., 2]) < 0.006 if s["still"] is True else np.abs(index - s["still"]) < 0.5
        pool = gaussian_filter((flat & ~sky & (leaf < 0.3)).astype("f4"), 0.8)
        # the soft rim of a leaf or a petal belongs to it, not to the water, or the ripples tear it to crumbs
        solid = gaussian_filter((pool < 0.5).astype("f4"), 1.2) > 0.5
        pool = np.where(distance_transform_edt(~solid) > np.clip(26 / far, 0.5, 5), pool, 0)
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
            tone, sheet, film, filmed = 1.0, 1.0, None, 0.0
            if s["spray"] == "photo":
                photo = importlib.import_module("streams-photo")
                spray, tone, falling = photo.cover(name, w, h)
                if photo.pieces(name, "film"):
                    film, filmed = photo.cover(name, w, h, "film"), photo.reach(name, w, h)
                    clear = gaussian_filter(((leaf < 0.3) | (far > s["behind"])).astype("f4"), 0.6)  # ferns that hang in front of it
                    if "lip" in s:
                        clear *= gaussian_filter((~sky & (far < s.get("wall", 18.6))).astype("f4"), 1.5) ** 2
                    film, filmed = (film[0] * clear, film[1], clear), filmed * clear
                sheet = s.get("sheet", 0.42)  # real white water returns well under half of what a white sheet does
            else:
                spray = importlib.import_module("streams-spray").cover(d, x0, y0, cell, far, eye, pitch, half, **s["spray"]).astype("f4")
            if "fall" in s:
                rock = np.load(f"{KEPT}/waterfall-rock.npz")
                drops = importlib.import_module("streams-spray").fall(rock, **s["fall"], far=np.where(sky, 1e5, far), eye=eye, pitch=pitch, half=half)
                spray, falling = (1 - (1 - f) * (1 - drops.astype("f4")) for f in (spray, falling))
            spray = spray * (~sky & ((leaf < 0.3) | (far > 11.5)))
            if "lip" in s:  # nothing hangs in the air above the edge
                spray = spray * gaussian_filter((~sky & (far < s.get("wall", 18.6))).astype("f4"), 1.5) ** 2
            for light in ("day", "night"):
                finish(folder, light, s, spray, tone, sheet, film)
        mask = np.where(water > 0.5, 0.5 + 0.5 * np.clip(look(d["white"]) if spray is None else spray * 1.15, 0, 1) * np.clip(water * 2 - 1, 0, 1), mask * (1 - water))
        if np.ndim(filmed := filmed if "spray" in s else 0.0):
            mask = np.maximum(mask, np.where(filmed > 0.02, 0.5 + 0.5 * filmed, 0))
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
            mask = np.where(grown > 0.4, np.maximum(mask, 0.5 + 0.5 * np.clip(grown * 1.6 - 0.6, 0, 1)), mask)  # never less than the film has: a gap would show the still
            on_water |= falls
        near = distance_transform_edt(~on_water, return_distances=False, return_indices=True)
        across, down = across[tuple(near)], down[tuple(near)]
    Image.fromarray((np.clip(mask, 0, 1) * 255).astype("u1")).save(f"{folder}/mask.png")
    if "spray" not in s:
        for light in ("day", "night"):
            finish(folder, light, s)
    subprocess.run(
        [sys.executable, f"{HERE}/places/plate.py", name, f"{folder}/day-wet.exr", f"{folder}/night-wet.exr", *map(str, (eye, pitch, half, *s["bright"]))],
        env={**os.environ, "PLACE_MASK": f"{folder}/mask.png", "PLACE_STARS": ":".join(map(str, s.get("stars", (45, 0, 0))))} | ({"PLACE_DUSK": "1"} if s.get("dusk") else {}),
        check=True,
    )  # fmt: skip
    wide, small = s.get("quality", (84, 78))  # leaves by the hundred thousand are heavy, and hide it best
    for light in ("day", "night"):  # rock and leaves hide what a sky would show
        for sort, quality in (("", wide), ("-small", small)):
            file = f"public/places/{name}/{light}{sort}.webp"
            Image.open(file).convert("RGB").save(file, quality=quality, method=6, use_sharp_yuv=True)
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
