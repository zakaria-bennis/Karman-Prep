"""Lays real filmed surf into the sea stacks' own sea (the founder, December 23: "Yes, use real film."). The rendered sea
gives the light and the dark mirrors of the rocks; the breaking waves, their foam and their motion are the film's.

    python scripts/dev/coasts-surf.py clip.mp4 /tmp/surf 660 960 673 695 15 3
    python scripts/dev/sea-stacks-film.py lay /tmp/surf day.exr day-sea.exr mask.png            (and the night)
    PLACE_MASK=mask.png PLACE_STARS=... python scripts/dev/places/plate.py sea-stacks day-sea.exr night-sea.exr 1.9 3.2 27 <day> <night>
    python scripts/dev/sea-stacks-film.py film /tmp/surf day day-sea.exr <day>                  (and the night)

`lay` puts the film's first picture into a render, before the camera of places/camera.py sees it; `film` sends every
picture of the film the same way and writes water-day.mp4 or water-night.mp4.
"""
import json
import os
import subprocess
import sys

import cv2
import numpy as np
import OpenEXR
from scipy.ndimage import gaussian_filter, gaussian_filter1d, minimum_filter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import camera  # noqa: E402

PITCH, HALF = 3.2, 27.0
HORIZON, EDGE = 45, 226  # the strip's rows: where its sea begins, and where it runs out on its sand
SCALE = 1.36 / 2560  # of the picture's width: as large as our sea is deep
FPS, MORE = 25, 1.2
OUT = "public/places/sea-stacks"


def light_of(path, shape):
    """One picture of the film as light, laid where our sea is; everything else is empty."""
    h, w = shape
    strip = cv2.imread(path)[..., ::-1].astype("f4") / 255
    size = SCALE * w
    horizon = h / 2 + np.tan(np.radians(PITCH)) * w / 2 / np.tan(np.radians(HALF))
    move = np.array([[size, 0, (w - 1920 * size) / 2], [0, size, horizon - HORIZON * size]], "f4")
    big = cv2.warpAffine(strip, move, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    big = big + 0.5 * (big - cv2.GaussianBlur(big, (0, 0), 1.3 * w / 2560))  # what enlarging took from it
    c = np.maximum(big, 0) ** 2.2
    gray = c @ camera.LUMA
    common = np.maximum(np.median(gray, 1), 1e-4)[:, None]  # the clip was made on a dark day: its foam is white again
    c = c * (np.clip(gray / common, 1, 4) ** 0.55)[..., None]
    return c, horizon, horizon + (EDGE - HORIZON) * size



def lay(folder, given, out, mask):
    whole = OpenEXR.File(given)
    every = [(k, c) for p in whole.parts for k, c in p.channels.items()]
    get = lambda word, noisy=False: next(c.pixels for k, c in every if word in k and ("Noisy" in k) == noisy)  # noqa: E731
    ours = get("Combined")[..., :3].astype("f4")
    h, w = ours.shape[:2]
    sea = (get("Object Index").reshape(h, w) > 0.5).astype("f4")
    where = np.stack([get("Position." + a) for a in "XYZ"], -1)
    film, horizon, edge = light_of(f"{folder}/0000.png", (h, w))
    if float(np.median(ours)) > 0.1:  # by day: the shade in the rocks' cracks and under the trees is deep
        dark = np.where(((sea < 0.5) & (where[..., 1] > 60))[..., None], np.clip((ours @ camera.LUMA)[..., None] / 0.25, 0.05, 1) ** 0.25, 1)
    else:
        dark = 1.0
    # the mirrors of the rocks: how much darker our sea is there than in the open, row by row
    rows = np.arange(h)[:, None]
    sand = (np.abs(where[..., 2]) < 0.4) & (where[..., 1] > 1) & (sea < 0.5)
    level = (sea > 0.5) | sand
    ours_light = np.where(level, ours @ camera.LUMA, np.nan)
    with np.errstate(all="ignore"):
        clear = np.nanpercentile(ours_light, 72, axis=1)
    known = np.isfinite(clear)
    clear = np.interp(np.arange(h), np.flatnonzero(known), clear[known])
    clear = gaussian_filter1d(clear, h / 160)[:, None]
    weight = level.astype("f4")
    blur = (h / 260, w / 320)
    shade = gaussian_filter(np.nan_to_num(ours_light), blur) / np.maximum(gaussian_filter(weight, blur), 1e-3) / clear
    shade = np.clip(shade, 0.05, 1.0) ** 0.75
    # the film's colours moved to our sea's: the same light in both, row by row, and most of its own brown gone
    gray = (film @ camera.LUMA)[..., None]
    film = gray + (film - gray) * 0.45
    band = lambda a, b: slice(int(horizon + (edge - horizon) * a), int(horizon + (edge - horizon) * b))  # noqa: E731
    parts = (band(0.05, 0.3), band(0.72, 0.94))
    theirs = [np.median(film[p].reshape(-1, 3), 0) for p in parts]
    open_ = level & (np.abs(ours_light / clear - 1) < 0.25)
    mine = [np.median(ours[p][open_[p]].reshape(-1, 3), 0) for p in parts]
    middle = [horizon + (edge - horizon) * m for m in (0.18, 0.83)]
    share = np.clip((rows - middle[0]) / (middle[1] - middle[0]), 0, 1)[..., None]
    gain = (mine[0] / theirs[0]) * (1 - share) + (mine[1] / theirs[1]) * share
    print("gain", np.round(mine[0] / theirs[0], 2), np.round(mine[1] / theirs[1], 2))
    gain = gain * shade[..., None]
    # the rocks' feet: wet and dark above the water, and the swell breaking white on them
    r = np.random.default_rng(3)
    cloud = lambda a, b: (lambda n: n / n.std())(gaussian_filter(r.normal(size=(h, w)).astype("f4"), (a * w / 2560, b * w / 2560)))  # noqa: E731
    uneven = 0.6 * cloud(6, 30) + 0.4 * cloud(2, 5)
    z = where[..., 2] + 0.45 * uneven
    foot = (sea < 0.5) & (where[..., 1] > 60) & (where[..., 2] < 6)
    wet = np.where(foot, 1 - 0.55 * np.clip((3.2 - z) / 1.6, 0, 1), 1)[..., None]
    near = gaussian_filter((foot & (where[..., 2] < 0.8)).astype("f4"), (2.2 * w / 2560, 7 * w / 2560)) * (rows > horizon)
    torn = np.clip(0.5 + 0.35 * cloud(1.1, 2.6) + 0.35 * cloud(2.2, 9), 0, 1)  # foam is lace, never a sheet
    here = np.clip(0.45 + 0.6 * cloud(4, 45), 0, 1)  # and it comes in one place, then in another
    spray = np.where(foot, np.clip((0.55 * here - z + 0.35) / 0.5, 0, 1), np.clip(near * 2.6 * here - 0.15, 0, 1) * (sea > 0.5))
    spray = (spray * torn * (0.35 + 0.5 * here))[..., None].astype("f4")
    white = (mine[0] / mine[0].mean() * 0.5 + 0.5) * np.nanpercentile(ours_light, 97) * 1.25
    # it ends where its water is thinnest, along a line as uneven as any wave leaves
    x = np.arange(w)[None] / w
    ragged = sum(np.sin(x * f + p) * k for f, p, k in ((9, 1, 0.5), (23, 4, 0.3), (61, 2, 0.2)))
    down = (rows - horizon) / (edge - horizon)
    fade = np.clip((0.90 + 0.03 * ragged - down) / 0.17, 0, 1)
    fade = fade * fade * (3 - 2 * fade)
    still = minimum_filter(np.maximum(sea, sand), 3)  # a rock's edge stays the rock's
    share = (gaussian_filter(still, 0.7) * np.clip(still * 2 - 0.2, 0, 1) * fade * (rows > horizon - 1))[..., None].astype("f4")

    share = share * (1 - spray)
    for key, channel in every:
        if "Combined" in key or "Noisy Image" in key:
            pix = channel.pixels.astype("f4").copy()
            own = pix[..., :3] * dark * wet * (1 - spray) + white * spray
            pix[..., :3] = own * (1 - share) + (film * gain) * share
            channel.pixels = pix.astype(channel.pixels.dtype)
    whole.write(out)
    np.savez(out[:-4] + "-lay.npz", gain=gain.astype("f2"), share=share.astype("f2"), horizon=horizon, edge=edge)
    cv2.imwrite(mask, (share[..., 0] * 255).astype("u1"))



def play(folder, light, given, bright):
    kept = np.load(given[:-4] + "-lay.npz")
    gain, share = kept["gain"].astype("f4"), kept["share"].astype("f4")
    info = json.load(open(f"{OUT}/plate.json"))
    h, w = gain.shape[:2]
    top, bottom = int(kept["horizon"]) // 2 * 2 - 4, (int(kept["edge"]) + 8) // 2 * 2
    still = camera.read(given)[0] * bright
    night = light == "night"
    moonlit = camera.by_moon(still) if night else still
    shown = camera.develop(moonlit, 0.0 if night else 0.22)
    # what the camera did to the still, it does to the whole film: one gain, smooth, for every picture
    size = (h / 200, w / 200)
    ratio = [gaussian_filter(np.where(share[..., 0] > 0.3, a, 0), size) for a in ((shown @ camera.LUMA), (moonlit @ camera.LUMA))]
    ratio = (ratio[0] / np.maximum(ratio[1], 1e-6))[top:bottom, :, None]
    mid = 2.2 * np.median((still @ camera.LUMA)[(still @ camera.LUMA) > 1e-5])
    del still, moonlit
    count = len([f for f in os.listdir(folder) if f.endswith(".png")])
    seconds = count / FPS
    tall = bottom - top
    cmd = f"ffmpeg -y -v error -f rawvideo -pix_fmt rgb24 -s {w}x{tall} -r {FPS} -i - -an -vf scale=1920:{round(tall * 1920 / w / 2) * 2}:out_color_matrix=bt709:out_range=tv,format=yuv420p".split()
    cmd += "-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:v libx264 -preset slow -x264-params keyint=infinite:scenecut=0".split() + f"-b:v {os.environ.get('RATE', '560')}k -maxrate 1200k -bufsize 2400k".split()
    pictures = []
    for n in range(count):
        c = light_of(f"{folder}/{n:04d}.png", (h, w))[0][top:bottom]
        gray = (c @ camera.LUMA)[..., None]
        c = (gray + (c - gray) * 0.45) * gain[top:bottom] * bright
        if night:  # as camera.by_moon, with the whole picture's middle
            gray = (c @ camera.LUMA)[..., None]
            lit = np.clip(gray / mid, 0, 1) ** 0.7
            c = np.maximum(gray + (c - gray) * 0.55, 0) * (np.array(camera.SHADE, "f4") * (1 - lit) + np.array(camera.MOON, "f4") * lit)
        q = np.sqrt(np.clip(c * ratio / info["top"][light], 0, 1))
        pictures.append((q * 255 + 0.5).astype("u1"))
    for turn in (1, 2):
        last = ["-f", "null", "/dev/null"] if turn == 1 else ["-movflags", "+faststart", f"{OUT}/water-{light}.mp4"]
        pipe = subprocess.Popen(cmd + ["-pass", str(turn), "-passlogfile", f"{folder}/../pass-{light}", *last], stdin=subprocess.PIPE)
        for n in range(count + int(MORE * FPS)):
            pipe.stdin.write(pictures[n % count].tobytes())
        pipe.stdin.close()
        if pipe.wait():
            raise SystemExit("ffmpeg failed")
    info["water"] = {"band": [top / h, bottom / h], "seconds": seconds}
    json.dump(info, open(f"{OUT}/plate.json", "w"))
    print(light, w, tall, os.path.getsize(f"{OUT}/water-{light}.mp4") // 1000, "KB")


if sys.argv[1] == "lay":
    lay(*sys.argv[2:6])
else:
    play(*sys.argv[2:5], float(sys.argv[5]))
