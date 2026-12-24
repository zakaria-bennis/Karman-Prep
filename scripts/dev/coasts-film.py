"""Turns a coast's rendered water into what the site plays, after plate.py has written the stills.

    export PLACE_MASK=/tmp/mask.png PLACE_DUSK=1
    python scripts/dev/coasts-film.py develop coast night /tmp/night.exr /tmp/night-2.exr    (and the day)
    python scripts/dev/coasts-film.py mask coast /tmp/film-day
    python scripts/dev/places/plate.py coast /tmp/day.exr /tmp/night.exr 23 -5.5 27 <day> <night>
    python scripts/dev/coasts-film.py film coast night /tmp/film-night <night brightness>    (and the day)
    python scripts/dev/coasts-film.py film coast day /tmp/day.exr <day brightness>    the still, until there is a film

`mask`: where water ever reaches, over the whole loop, softened at its edge. `film`: water-day.mp4 and
water-night.mp4, with the first second again at the end for the two players to change over in.
"""
import json
import os
import subprocess
import sys

import numpy as np
import OpenEXR
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, maximum_filter

FPS, LOOP, MORE = 12, 12, 1.2  # as in the scene and coasts_sea.py
OUT = f"public/places/{sys.argv[2]}"


# how each place is developed, as a photographer would: the brightest light it may keep (and where it starts to be
# held back), and how much its deepest shadows are lifted. The still and the film go through the same.
DEVELOP = {
    ("coast", "night"): dict(hold=0.10, most=0.62, lift=0.006),
    ("coast", "day"): dict(hold=9.0, most=9.9, lift=0.022),
    ("white-beach", "night"): dict(hold=0.20, most=0.55, lift=0.004),
    ("white-beach", "day"): dict(hold=9.0, most=9.9, lift=0.018),
    # moon: how far its colours fade to the blue-grey an eye sees by moonlight
    ("black-sand", "night"): dict(hold=0.12, most=0.34, lift=0.002, moon=0.62),
}

# a longer exposure, in frames: living light swells and sinks, it never switches on
EXPOSED = {("glow-lagoon", "night"): 6.0}


def developed(c, place, light):
    way = DEVELOP.get((place, light))
    if not way:
        return c
    bright = np.maximum(c.max(-1, keepdims=True), 1e-6)
    k, room = way["hold"], way["most"] - way["hold"]
    held = np.where(bright > k, k + room * (1 - np.exp(-(bright - k) / room)), bright)
    held = held + way["lift"] * np.exp(-held / (way["lift"] * 3))
    c = c * (held / bright)
    if moon := way.get("moon"):
        c = c * (1 - moon) + moon * (c * [0.2, 0.55, 0.25]).sum(-1, keepdims=True) * np.array([0.62, 0.86, 1.32], "f4")
    return c


def layer(path, word):
    for part in OpenEXR.File(path).parts:
        for key, channel in part.channels.items():
            if word in f"{part.name() or ''}.{key}" and "Noisy" not in key:
                return np.asarray(channel.pixels)
    raise KeyError(word)


if sys.argv[1] == "develop":  # develop <place> <day|night> <in.exr> <out.exr>, before plate.py
    parts = OpenEXR.File(sys.argv[4]).parts
    light_ = layer(sys.argv[4], "Combined").astype("f4")
    raw = next((np.asarray(v.pixels).astype("f4") for p in parts for k, v in p.channels.items() if "Noisy Image" in f"{p.name() or ''}.{k}"), None)
    was = light_[..., :3].max(-1, keepdims=True) + 1e-6
    light_[..., :3] = developed(light_[..., :3], sys.argv[2], sys.argv[3])
    where = np.stack([v.pixels for p in parts for k, v in sorted(p.channels.items()) if "Position" in k], -1)
    if sys.argv[2:4] == ["black-sand", "night"]:  # the photograph's stars are soft at this size: the site draws sharp ones
        sky = np.abs(where).reshape(*light_.shape[:2], -1).sum(-1) < 1e-3
        share = gaussian_filter(sky.astype("f4"), 14) + 1e-6
        dim = np.minimum(light_[..., :3], np.percentile(light_[sky][:, :3], 60, axis=0))
        smooth = np.dstack([gaussian_filter(dim[..., k] * sky, 14) / share for k in range(3)])
        smooth *= (0.34 + 0.58 * np.clip(np.arange(len(sky)) / (0.27 * len(sky)), 0, 1) ** 1.3)[:, None, None]  # darker overhead
        light_[..., :3] = np.where(sky[..., None], smooth, light_[..., :3])
    keep = {k: v.pixels for p in parts for k, v in p.channels.items() if "Position" in k or "Object Index" in k}
    if raw is not None:  # the grain goes the same way, so that camera.read can give it back
        raw[..., :3] *= (light_[..., :3].max(-1, keepdims=True) + 1e-6) / was
        keep["Noisy Image"] = raw
    OpenEXR.File({"compression": OpenEXR.ZIP_COMPRESSION, "type": OpenEXR.scanlineimage}, {"Combined": light_, **keep}).write(sys.argv[5])
elif sys.argv[1] == "mask":
    seen = 0
    for n in range(0, LOOP * FPS, 6):
        seen = np.maximum(seen, layer(f"{sys.argv[3]}/{n:04d}.exr", "Object Index") > 0.5)
    h, w = seen.shape[:2]
    whole = np.zeros((round(w * 0.625), w), "f4")
    whole[-h:] = seen.reshape(h, w)
    # rock beside the water moves in and out of it, so the film covers a little of that too
    soft = gaussian_filter(maximum_filter(whole, 5), 1.5)
    soft[: len(whole) - h + 3] = 0
    soft[len(whole) - h + 3 :] *= np.clip(np.arange(h - 3) / 6, 0, 1)[:, None]
    Image.fromarray((np.clip(soft, 0, 1) * 255).astype("u1")).save(os.environ["PLACE_MASK"])
    print(h, w, float(seen.mean()))
else:
    info = json.load(open(f"{OUT}/plate.json"))
    light, given, bright = sys.argv[3], sys.argv[4], float(sys.argv[5])
    still = given.endswith(".exr")  # until this light's water is rendered: the still, standing
    first = layer(given if still else f"{given}/0000.exr", "Combined")
    if still:
        first = first[round(first.shape[0] * info["water"]["band"][0]) :]
    h, w = (n // 2 * 2 for n in first.shape[:2])
    if not still:
        run = np.stack([layer(f"{given}/{n:04d}.exr", "Combined")[:h, :w, :3].astype("f2") for n in range(LOOP * FPS)])
        if long := EXPOSED.get((sys.argv[2], light)):
            for row in range(h):
                run[:, row] = gaussian_filter1d(run[:, row].astype("f4"), long, axis=0, mode="wrap")
    cmd = f"ffmpeg -y -v error -f rawvideo -pix_fmt rgb24 -s {w}x{h} -r {FPS} -i - -an -vf scale=out_color_matrix=bt709:out_range=tv,format=yuv420p".split()
    cmd += "-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:v libx264 -preset veryslow -x264-params keyint=infinite:scenecut=0".split() + f"-b:v {160 if still else 690}k -maxrate 1100k -bufsize 2000k".split()
    for turn in (1, 2):
        last = ["-f", "null", "/dev/null"] if turn == 1 else ["-movflags", "+faststart", f"{OUT}/water-{light}.mp4"]
        notes = f"{os.path.dirname(given)}/pass-{light}"
        pipe = subprocess.Popen(cmd + ["-pass", str(turn), "-passlogfile", notes, *last], stdin=subprocess.PIPE)
        for n in range(int((LOOP + MORE) * FPS)):
            c = first if still else run[n % (LOOP * FPS)]
            c = developed(c[:h, :w, :3].astype("f4"), sys.argv[2], light) * bright
            q = np.sqrt(np.clip(c / info["top"][light], 0, 1))
            pipe.stdin.write((q * 255 + 0.5).astype("u1").tobytes())
        pipe.stdin.close()
        if pipe.wait():
            raise SystemExit("ffmpeg failed")
    print(light, w, h, os.path.getsize(f"{OUT}/water-{light}.mp4") // 1000, "KB")
    if not still:
        info["water"] = {"band": [1 - h / round(w * 0.625), 1], "seconds": LOOP}
        json.dump(info, open(f"{OUT}/plate.json", "w"))
