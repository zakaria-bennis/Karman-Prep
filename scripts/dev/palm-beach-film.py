"""Real filmed water for the palm beach, seen from straight above (coasts_loop.py): waves run up pale sand and draw back.
Shown only as far as the water comes; the sand beyond, the palms and every shadow are our own.

    curl -L -o clip.mp4 https://www.pexels.com/download/video/4782594/
    F="python scripts/dev/palm-beach-film.py"
    $F cut clip.mp4 /tmp/palms/cut
    $F lay /tmp/palms/cut day.exr day-sea.exr mask.png <day>
    $F lay /tmp/palms/cut night.exr night-sea.exr mask.png <night> night
    PLACE_DUSK=1 PLACE_MASK=mask.png python scripts/dev/places/plate.py palm-beach day-sea.exr night-sea.exr 62 -90 27 1 1
    $F film /tmp/palms/cut day day-sea.exr        (and the night)
"""
import os
import sys

import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import camera  # noqa: E402
import coasts_loop as loops  # noqa: E402

blur = loops.blur
WIDE, UP, TALL, FPS = 2560, 200, 1240, 24  # the film as wide as the picture; its first rows fall off the top
OUT = "public/places/palm-beach"


def cut(clip, folder):
    os.makedirs(folder, exist_ok=True)
    film = cv2.VideoCapture(clip)
    rate, total = film.get(cv2.CAP_PROP_FPS), int(film.get(cv2.CAP_PROP_FRAME_COUNT))
    # the drone drifts by a hair: the rippled bed of the sea says how much
    fine = lambda c: (lambda g: g - blur(g, 12))(cv2.cvtColor(cv2.resize(c, (1280, 720), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype("f4"))[5:265, 300:600]  # noqa: E731
    window = cv2.createHanningWindow((300, 260), cv2.CV_32F)
    first, seen, n = None, [], 0
    kept = np.lib.format.open_memmap(f"{folder}/all.npy", "w+", "u1", (int(total * FPS / rate) + 2, UP + TALL, WIDE, 3))
    count = 0
    while True:
        ok, picture = film.read()
        if not ok:
            break
        if n % 6 == 0:
            small = fine(picture)
            first = small if first is None else first
            (dx, dy), sure = cv2.phaseCorrelate(first, small, window)
            if sure > 0.3 and abs(dx) < 8 and abs(dy) < 8:
                seen.append((n, dx, dy))
        n += 1
    seen = np.array(seen)
    path = [np.polyval(np.polyfit(seen[:, 0] / n, seen[:, k], 5), np.arange(n) / n) * 2 * WIDE / 2560 for k in (1, 2)]
    print("steadied by", len(seen), "looks; the drift", np.round([np.ptp(v) for v in path], 1), "dots")
    film = cv2.VideoCapture(clip)
    for k in range(n):
        ok, picture = film.read()
        if int(k * FPS / rate) < count:
            continue
        size = WIDE * 1.012 / picture.shape[1]
        move = np.array([[size, 0, -path[0][k] - WIDE * 0.006], [0, size, -path[1][k] - 8]], "f4")
        kept[count] = cv2.warpAffine(picture, move, (WIDE, UP + TALL), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
        count += 1
    # its camera kept changing its mind about the light: the dry sand at the foot, which never changes, says by how much
    dry = np.stack([np.median(c[-46:].reshape(-1, 3), 0) for c in kept[:count]]).astype("f4")
    dry = gaussian_filter1d(dry, 5, axis=0)
    for k in range(count):
        kept[k] = (kept[k].astype("f4") * (dry.mean(0) / dry[k]) + 0.5).clip(0, 255)
    loop = loops.close(kept[:count, UP:], folder, FPS, 8.5, 3.0, begin=BEGIN)
    del kept
    os.remove(f"{folder}/all.npy")
    loops.reach(loop, folder)


BEGIN = 3.4


def picture_of(folder, k, w):
    c = np.load(f"{folder}/loop.npy", mmap_mode="r")[k][..., ::-1].astype("f4") / 255
    return cv2.resize(c, (w, round(TALL * w / WIDE)), interpolation=cv2.INTER_AREA) ** 2.2


WET = np.array((0.17, 0.21, 0.24), "f4")  # how much of each colour wet sand keeps back


def foam(raw):
    """Where a picture of the film shows foam: as opaque as sand, but it has no colour."""
    bright = np.clip((raw.min(-1) - 0.20) / 0.16, 0, 1)
    return bright * np.clip((1.40 - raw[..., 0] / np.maximum(raw[..., 2], 1e-3)) / 0.22, 0, 1)


def lay(folder, given, out, mask, bright, night=False):
    whole = OpenEXR.File(given)
    every = [(k, c) for p in whole.parts for k, c in p.channels.items()]
    ours, where, _ = camera.read(given)
    h, w = ours.shape[:2]
    on = (next(c.pixels for k, c in every if "Object Index" in k and "Noisy" not in k).reshape(h, w) > 0.5).astype("f4")
    film = np.zeros((h, w, 3), "f4")
    strip = picture_of(folder, 0, w)
    tall = len(strip)
    film[:tall] = strip
    film[tall:] = strip[-1]
    wet = cv2.resize(np.load(f"{folder}/reach.npy").astype("f4"), (w, tall))
    wet = np.concatenate([wet, np.zeros((h - tall, w), "f4")])
    k = w / 2560
    share = blur(on, 0.8 * k) * wet
    # every shadow the palms throw, as the bare sand shows it: on water it is softer, for light comes up from the bed
    light = ours @ camera.LUMA
    open_ = float(np.percentile(light[on > 0.5], 80))
    shade = np.clip(blur((light * on).astype("f4"), 2.5 * k) / np.maximum(blur(on, 2.5 * k), 1e-3) / open_, 0.05, 1)
    shade = np.where(blur(on, 2.5 * k) > 0.02, np.clip((shade - 0.12) / 0.66, 0, 1), 1)
    dry = np.clip((film[..., 0] / np.maximum(film[..., 2], 1e-3) - 0.95) / 0.22, 0, 1)
    # our sand in the light and the colour of the sand it runs out on
    edge = (on > 0.5) & (wet > 0.35) & (wet < 0.65) & (shade > 0.95)
    band = (on > 0.5) & (wet < 0.02) & (shade > 0.95) & (np.arange(h)[:, None] < 0.86 * h)
    raw = film
    lamp = np.ones(3, "f4")
    if night:  # the film was taken at noon: it gets the light of our evening, most of it, before the two sands meet
        warm = np.median(ours[band], 0) / np.median(film[edge], 0)
        lamp = ((warm / (warm @ camera.LUMA)) ** 0.75).astype("f4")
        film = film * lamp
    tone = np.median(film[edge], 0) / np.median(ours[band], 0)
    print("tone", np.round(tone, 2), "film ends", round(float(np.argwhere(wet > 0.5)[:, 0].max() / h), 3))
    # on wet sand a shadow is what it is on ours, colour by colour: the sun's red goes, the sky's blue stays. Over water light
    # from the bed fills it
    smooth = np.stack([blur((ours[..., c] * on).astype("f4"), 2.5 * k) / np.maximum(blur(on, 2.5 * k), 1e-3) for c in range(3)], -1)
    bare = np.median(smooth[(on > 0.5) & (shade > 0.95) & (wet > 0.2)], 0)
    sandy = np.where((blur(on, 2.5 * k) > 0.02)[..., None], np.clip(smooth / bare / 0.94, 0.05, 1), 1)
    white = foam(raw)
    dry = blur(dry.astype("f4"), 9 * k)[..., None]
    white = blur(white.astype("f4"), 3 * k)[..., None]
    floor = np.array((0.42, 0.48, 0.55) if not night else (0.34, 0.38, 0.46), "f4")
    # on the white of the foam the camera would make cobalt of the sky's blue: there a shade is only a little cooler
    cool = np.minimum((sandy @ camera.LUMA)[..., None] * np.array((0.96, 1.0, 1.06), "f4"), 1)
    # and what a wave has just left is dark with water
    under = (floor + (1 - floor) * shade[..., None]) * (1 - dry) + sandy * (1 - WET) * dry
    soft = under * (1 - white) + cool * white
    level = float(tone.mean())
    sand = on[..., None] * (1 - share[..., None])
    ours = ours * level * (1 + sand * (tone / level - 1))
    laid = film * soft
    near = (on > 0.5)[..., None]
    rim = (share[..., None] * near * (share[..., None] > 0.6) * (shade > 0.9)[..., None]).astype("f4")
    size = 22 * k
    both = [sum(blur((v * rim).astype("f4"), size * n) * p for n, p in ((1, 1.0), (3, 0.03))) for v in (film, np.ones_like(film))]
    bare = (near * (shade > 0.9)[..., None]).astype("f4")
    own = blur((ours * bare).astype("f4"), size) / np.maximum(blur(np.repeat(bare, 3, -1), size), 1e-3)
    wash = np.clip(both[0] / np.maximum(both[1], 1e-5) / np.maximum(own, 1e-4), 0.5, 1.6)
    there = np.clip(blur(rim[..., 0], 60 * k) * 2.2, 0, 1)[..., None]
    ours = np.where(near, ours * (1 + there * (wash - 1)), ours)
    # above the highest wash the sand is still wet from the waves before: dark, in bows of its own, dry again a few steps up
    edge_ = np.array([np.argwhere(wet[:, x] > 0.5).max() for x in range(w)], "f4")
    x = np.arange(w) / k
    bows = 1 + 0.55 * np.abs(np.sin(x / 210 + 1.3 * np.sin(x / 530))) + 0.25 * np.sin(x / 91 + 2)
    up = (np.arange(h)[:, None] - gaussian_filter1d(edge_, 14 * k)[None]) / (62 * k * bows[None])
    damp = np.clip(1.25 - up, 0, 1) ** 0.8 * (up > -3) * on
    damp = blur(damp.astype("f4"), 2.2 * k)[..., None]
    ours = ours * (1 - damp * WET)
    done = ours * (1 - share[..., None]) + laid * share[..., None]
    done = done * bright
    gain, crest = under * lamp * bright, cool * lamp * bright
    for key, channel in every:
        if "Combined" in key or "Noisy Image" in key:
            pix = channel.pixels.astype("f4").copy()
            pix[..., :3] = done
            if pix.shape[-1] == 4:
                pix[..., 3] = 1
            channel.pixels = pix.astype(channel.pixels.dtype)
    whole.write(out)
    np.savez(out[:-4] + "-lay.npz", gain=gain.astype("f2"), crest=crest.astype("f2"), share=share.astype("f2"), bright=bright)
    cv2.imwrite(mask, (share * 255).astype("u1"))


def play(folder, light, given):
    import json

    kept = np.load(given[:-4] + "-lay.npz")
    gain, crest, share = (kept[n].astype("f4") for n in ("gain", "crest", "share"))
    top_ = json.load(open(f"{OUT}/plate.json"))["top"][light]
    still = camera.read(given, 0)[0]
    h, w = still.shape[:2]
    tall = min(round(TALL * w / WIDE), int(np.argwhere(share > 0.004)[:, 0].max()) + 2) // 2 * 2
    shown = camera.develop(still, 0.0 if light == "night" else 0.22)
    ratio = [blur(np.where(share > 0.3, a, 0).astype("f4"), w / 160) for a in (shown @ camera.LUMA, still @ camera.LUMA)]
    ratio = (ratio[0] / np.maximum(ratio[1], 1e-6))[:tall, :, None]
    count = len(np.load(f"{folder}/loop.npy", mmap_mode="r"))
    wide = 1600
    high = round(tall * wide / w / 2) * 2
    pictures = []
    for k in range(count):
        c = picture_of(folder, k, w)[:tall]
        white = blur(foam(c).astype("f4"), 3 * w / 2560)[..., None]  # the wave carries its foam over sand that was bare before
        c = c * (gain[:tall] * (1 - white) + crest[:tall] * white)
        q = np.sqrt(np.clip(c * ratio / top_, 0, 1))
        pictures.append((cv2.resize(q, (wide, high), interpolation=cv2.INTER_AREA) * 255 + 0.5).astype("u1"))
    for name, quality in (("day", 82), ("day-small", 74), ("night", 86), ("night-small", 80)):  # the film lies over half of it
        if name.startswith(light):
            cv2.imwrite(f"{OUT}/{name}.webp", cv2.imread(f"{OUT}/{name}.webp"), [cv2.IMWRITE_WEBP_QUALITY, quality])
    loops.write("palm-beach", light, folder, FPS, pictures, 0, tall, h, rate=int(os.environ.get("RATE", 700)), chroma=-6)


if sys.argv[1] == "cut":
    cut(*sys.argv[2:4])
elif sys.argv[1] == "lay":
    lay(*sys.argv[2:6], float(sys.argv[6]), "night" in sys.argv[7:])
else:
    play(*sys.argv[2:5])
