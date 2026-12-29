"""Hands a desert's two renders to places/plate.py, which develops them as a camera would.

    PLACE_SKY="<day sky.hdr>:<turn>:<lift>:<level>" [PLACE_CALM="<land>:<day sky>:<land by night>:<night sky>"] \\
    PLACE_STARS="<latitude>:<facing>:<hour>[:<moonlit>[:<moon>]]" \\
    python scripts/dev/deserts-plate.py <name> <folder with <name>-day.exr and <name>-night.exr> \\
        <eye> <pitch> <half> <day> <night> [open]

PLACE_DUSK_SKY="<sky.hdr>:<turn>:<lift>:<level>[:<r>,<g>,<b>]" lays a photographed dusk behind the dark picture, in place of stars.
PLACE_MAP=1 packs the render's own map of leaves and water (its material index) into the depth picture's blue.

Both are rendered with a clear film. By day a photographed sky is laid behind the land: from the 16k photograph the clouds
are as sharp as the rock, which no sky inside the render can be. By night plate.py lays the real stars there. `open` (0
to 1) opens the day's deep shade, as one does with a photograph taken against the light; below 0 it deepens it.
"""
import functools
import os
import runpy
import sys

import cv2
import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, f"{HERE}/places")
import camera  # noqa: E402


MIRROR = bool(os.environ.get("PLACE_MIRROR"))  # still water lies in front, and is see-through as far as it reflects


def dry(sky, pitch, half):
    """A sky with nothing of it below the horizon: what still water mirrors is drawn by the scene's own shader, for it
    moves with the clouds and trembles; kept in the picture too, it would stay behind as a ghost."""
    height, width = sky.shape[:2]
    t, a = np.tan(np.radians(half)), np.radians(pitch)
    v = np.linspace(t * height / width, -t * height / width, height)
    return sky * (np.sin(a) + np.cos(a) * v >= 0)[:, None, None]


def photographed(photo, width, height, pitch, half, turn, lift, level):
    """The same view into a photographed sky. `turn`: which way it faces, in degrees; `lift`: how far above its own
    horizon the view's stands; `level`: how bright its middle is."""
    p = cv2.imread(photo, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[..., ::-1].astype("f4")
    t = np.tan(np.radians(half))
    x, z = np.meshgrid(np.linspace(-t, t, width), np.linspace(t * height / width, -t * height / width, height))
    a = np.radians(pitch + lift)
    y, z = np.cos(a) - np.sin(a) * z, np.sin(a) + np.cos(a) * z
    lon, lat = np.arctan2(x, y) + np.radians(turn), np.arctan2(z, np.hypot(x, y))
    h, w = p.shape[:2]
    across, down = ((lon / np.pi / 2 + 0.5) % 1 * w - 0.5).astype("f4"), ((0.5 - lat / np.pi) * h - 0.5).astype("f4")
    c = np.maximum(cv2.remap(p, across, down, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP), 0)
    return c * level / np.median(c @ camera.LUMA)


every_star = camera.stars


def stars_by_moon(*view, **more):
    """A desert's moon is bright, and its stars are few: the faint ones sink into the lit air, those anyone knows by
    name stand out, drawn out a little while the shutter was open, and between them lies every size there is."""
    steps = (2.2, 3.0, 3.8, 4.8, 6.0, 7.2, 9.3)
    upto = [every_star(*view, **more | {"faintest": f, "seconds": float(os.environ.get("PLACE_SHUTTER", 25))}) for f in steps]
    wide, whole = view[0] / 2560, 0
    for k, (spread, strength) in enumerate(((0.8, 2.3), (0.7, 2.0), (0.6, 1.7), (0.5, 1.4), (0.45, 1.1), (0.35, 0.8), (0, 0.55))):
        these = upto[k] - (upto[k - 1] if k else 0)
        if k > 2:  # a place far from any lamp shows more of the small ones
            strength *= float(os.environ.get("PLACE_SMALL", 1))
        whole = whole + strength * (gaussian_filter(these, (spread * wide, spread * wide, 0)) if spread else these)
        if k < 3:  # and the brightest have a faint skirt
            whole = whole + 0.22 * gaussian_filter(these, (2.6 * wide, 3.4 * wide, 0))
    return calm(whole, 1.7)  # their own warm and cold colours, which the lit air would drown


camera.stars = stars_by_moon

def calm(c, much):
    """The camera all places share makes colours stronger (src/lib/places/camera.ts). Low light on red ground is strong
    already: `much` below 1 takes that much back beforehand, or it would come out as no eye has seen it."""
    gray = (c @ camera.LUMA)[..., None]
    return gray + (c - gray) * much


# more of the render's own grain than elsewhere: smooth sand has nothing else to show that a sensor saw it
camera.read = functools.partial(camera.read, grain=float(os.environ.get("PLACE_GRAIN", 0.35)))
# moonlight on pale ground has one colour from end to end; the shared one turns yellow where it falls full on sand
camera.by_moon = functools.partial(camera.by_moon, colour=(0.97, 1.0, 1.05))
on_land, on_sky, by_moon, night_air = map(float, os.environ.get("PLACE_CALM", "1:1:1:1").split(":"))
name, folder = sys.argv[1:3]
eye, pitch, half, by_day, by_night = map(float, sys.argv[3:8])
shade = float(sys.argv[8]) if len(sys.argv) > 8 else 0

c, where, land = camera.read(f"{folder}/{name}-day.exr")
far = np.linalg.norm(where, axis=-1, keepdims=True)
where = where * np.minimum(1, 50000 / np.maximum(far, 1))  # farther land would count as sky
if shade:
    gray = (c @ camera.LUMA)[..., None]
    level = 0.16 / by_day / (gray + 0.004)
    c = c * (np.clip(level, 1, 8) ** shade if shade > 0 else np.clip(level, 0.6, 5) ** shade)
c = calm(c, on_land)
if MIRROR:  # how much every point of the water reflects, for the scene's shader (the depth picture's blue)
    row = np.arange(land.shape[0])[:, None] / land.shape[0]
    level = 0.5 + np.tan(np.radians(pitch)) / np.tan(np.radians(half)) * land.shape[1] / land.shape[0] / 2
    os.environ["PLACE_MASK"] = f"{folder}/mirror.png"
    Image.fromarray((np.clip((1 - land) * (row > level), 0, 1) * 255).astype("u1")).save(os.environ["PLACE_MASK"])
    c = np.ascontiguousarray(c[..., :3])
if land is not None:
    photo, turn, lift, level = os.environ["PLACE_SKY"].split(":")
    h, w = land.shape
    sky = photographed(photo, w, h, pitch, half, float(turn), float(lift), float(level) / by_day)
    sky = dry(sky, pitch, half) if MIRROR else sky
    c = c + (1 - land[..., None]) * calm(sky, on_sky)
if os.environ.get("PLACE_MAP"):  # the render's own map of its materials for the page: 1 what wind moves, 2 water; the rest stands still
    kind = next(v.pixels for p in OpenEXR.File(f"{folder}/{name}-day.exr").parts for k, v in p.channels.items() if "Material Index" in k or "IndexMA" in k)
    os.environ["PLACE_MASK"] = f"{folder}/map.png"
    Image.fromarray(np.select([kind == 1, kind == 2], [255, 0], 128).astype("u1")).save(os.environ["PLACE_MASK"])
channels = {"Combined": np.ascontiguousarray(c, "f4")}
channels |= {"Position." + a: np.ascontiguousarray(where[..., k]) for k, a in enumerate("XYZ")}
OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(f"{folder}/both-day.exr")
day, night = f"{folder}/both-day.exr", f"{folder}/{name}-night.exr"
dusk = os.environ.get("PLACE_DUSK_SKY")  # <photo>:<turn>:<lift>:<level>[:<r>,<g>,<b>]: the dark picture is no night but a dusk
if dusk:
    os.environ["PLACE_DUSK"] = "1"
    os.environ.setdefault("PLACE_STARS", "0:0:0")
    photo, *numbers = dusk.split(":")
    shift = np.array([*map(float, numbers.pop().split(","))], "f4") if "," in numbers[-1] else 1
    camera.night_sky = lambda w, h, pitch, half, *_: calm(photographed(photo, w, h, pitch, half, *map(float, numbers)) * shift, night_air)
    if by_moon != 1:  # the last light lies on everything alike: pale sand takes no more colour from it than the trees on it do
        with OpenEXR.File(night) as whole:
            header, channels = whole.header(), {k: v.pixels.copy() for k, v in whole.channels().items()}
        key = next(k for k in channels if "Combined" in k)
        channels[key][..., :3] = calm(channels[key][..., :3].astype("f4"), by_moon)
        night = f"{folder}/both-night.exr"
        OpenEXR.File(header, channels).write(night)
elif by_moon != 1:  # moonlight is hard: bright where it falls, and only a little blue in what it does not reach
    with OpenEXR.File(night) as whole:
        header, channels = whole.header(), {k: v.pixels.copy() for k, v in whole.channels().items()}
    key = next(k for k in channels if "Combined" in k)
    c = channels[key].astype("f4")
    gray = (c[..., :3] @ camera.LUMA)[..., None]
    away = np.linalg.norm(camera.read(f"{folder}/{name}-night.exr")[1], axis=-1, keepdims=True)
    c[..., :3] = calm(c[..., :3], by_moon * np.exp(-np.minimum(away, 5000) / 4000)) * np.array((0.93, 1.0, 1.10), "f4")
    c[..., :3] *= np.clip(gray / np.percentile(gray[c[..., 3] > 0.5], 80), 0.02, 3) ** float(os.environ.get("PLACE_HARD", 0.25))
    channels[key] = c
    true_sky = camera.night_sky
    stars = camera.stars
    camera.stars = lambda *view, **more: calm(stars(*view, **more), 1 / night_air)  # only the air is calmed
    drawn = lambda *view: calm(true_sky(*view), night_air)
    camera.night_sky = (lambda *view: dry(drawn(*view), *view[2:4])) if MIRROR else drawn
    night = f"{folder}/calm-night.exr"
    OpenEXR.File({"type": OpenEXR.scanlineimage}, channels).write(night)
# a place may weigh 4 MB with its four still pictures, and one visit load 2.6. Each picture is packed once, from the light
# itself, at the highest quality that fits its room: what packing takes from the dark parts is what makes them look drawn
ROOM = {"day": 780_000, "night": 780_000, "day-small": 440_000, "night-small": 440_000}
plain_save = Image.Image.save


def snug(self, file, *rest, **how):
    kind = os.path.basename(str(file))[: -len(".webp")]
    if kind not in ROOM or not str(file).endswith(".webp"):
        return plain_save(self, file, *rest, **how)
    room = ROOM[kind] * float(os.environ.get("PLACE_ROOM", 1))  # below 1 for a picture full of flowers
    for quality in (98, 96, 94, 92, 90, 88, 85, 82, 78, 74, 70, 66, 62):
        plain_save(self, file, quality=quality, method=6, use_sharp_yuv=True)
        if os.path.getsize(file) <= room:
            break
    print(f"{kind} at quality {quality} {os.path.getsize(file) // 1000} KB", flush=True)


Image.Image.save = snug
sys.argv = ["plate.py", name, day, night, *map(str, (eye, pitch, half, by_day, by_night))]
runpy.run_path(f"{HERE}/places/plate.py", run_name="__main__")  # in this process, for the stars above
