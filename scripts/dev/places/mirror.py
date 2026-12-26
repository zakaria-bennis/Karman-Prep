"""The clouds that still water shows: the higher sky in front of the camera, which the picture itself does not hold.

    python scripts/dev/places/mirror.py <name> <day's sky> <evening's sky>

Water is drawn with the clouds of one moment in it. For these to sail as the ones over the land do, they are taken out of the
packed pictures here (calm), and a place's scene.ts lays them back where they stand by now (rice-terraces). How much of a
point of water shows sky is kept in depth.webp: its blue goes from .8, none, to 1. Run it once after each plate.py and
places/sky.py, whose turn of the sky it uses: what is taken out once must not be taken out again, so it then refuses.
"--drawn-calm": the water was drawn under a sky without clouds (red-tundra), and the pictures stay as they are.
Writes public/places/<name>/mirror.webp: 360 degrees around, straight ahead in its middle, from the horizon up; by day in its
upper half, in the evening in its lower one; a half is the sky's own light, more is a cloud. And tells plate.json how high it goes.
"""
import json
import os
import sys

import cv2
import numpy as np
from PIL import Image

import sky

HIGH, WIDE, TALL = 32., 2880, 256  # degrees up; the size of one half
SMALL, GOOD = 1920, {"day": 90, "night": 94}  # as plate.py
DEEPEST = 1.4  # in logarithms of light (scene.ts multiplies by it)

MUD = {"day": .60, "night": .36}  # what the bottom of a pool gives besides the sky; the same in scene.ts


def soften(a, share, across, down):
    """Blurred, but only among the dots that count."""
    top, all_ = (cv2.GaussianBlur(v, (0, 0), across, sigmaY=down) for v in (a * share[..., None], share))
    return top / np.maximum(all_, 1e-4)[..., None]


def calm(folder, info, halves):
    """The pictures again, with the clouds taken out of the pools: under them every pool is one even sheen."""

    def read(name):
        return (cv2.imread(f"{folder}/{name}.webp")[..., ::-1].astype("f4") / 255) ** 2

    depth = cv2.imread(f"{folder}/depth.webp")[..., ::-1].copy()
    day = read("day")
    tall, wide = day.shape[:2]
    wet = np.clip((cv2.resize(depth[..., 2].astype("f4") / 255, (wide, tall)) - .55) / .25, 0, 1)
    blue = np.clip((day[..., 2] / np.maximum(day[..., 0], 1e-3) - .62) / .18, 0, 1)
    shows = (blue * blue * (3 - 2 * blue) * wet * wet * (3 - 2 * wet)).astype("f4")
    # a bank in the shade is blue too, but far darker than the water at its foot
    grey = day @ np.array([.25, .60, .15], "f4")
    near = soften(day, shows * grey, 70, 40) @ np.array([.25, .60, .15], "f4")
    shows *= np.clip((grey / np.maximum(near, 1e-4) - .40) / .25, 0, 1)
    # where each dot looks: scene.ts, mirrored()
    half, pitch = np.radians(info["half"]), np.radians(info["pitch"])
    x, y = np.meshgrid(((np.arange(wide) + .5) / wide * 2 - 1) * np.tan(half), (1 - (np.arange(tall) + .5) / tall * 2) * np.tan(half) * tall / wide)
    ahead, up = np.cos(pitch) - y * np.sin(pitch), np.sin(pitch) + y * np.cos(pitch)
    to, high = np.arctan2(x, ahead), np.arcsin(np.clip(-up / np.sqrt(x * x + y * y + 1), -1, 1))
    column = ((to / 2 / np.pi + .5) * WIDE - .5).astype("f4")
    row = (np.clip(1 - high / np.radians(HIGH), .01, .99) * TALL - .5).astype("f4")
    _, pools, box, _ = cv2.connectedComponentsWithStats((shows > .3).astype("u1"))
    for light, half_ in zip(("day", "night"), halves):
        c = day if light == "day" else read("night")
        sky_ = np.exp((cv2.remap(half_.astype("f4"), column, row, cv2.INTER_LINEAR) * 2 - 1) * DEEPEST)
        bare = c / (sky_ + MUD[light]) * (1 + MUD[light])
        for k in range(1, len(box)):
            a, b, w, h, many = box[k]
            if many < 60:
                continue
            here = np.s_[max(b - 8, 0):b + h + 8, max(a - 8, 0):a + w + 8]
            share = shows[here] * (cv2.dilate((pools[here] == k).astype("u1"), np.ones((5, 5), "u1")) > 0)
            # seedlings and ripples are finer than any cloud: they stay, on the sheen of the whole pool
            fine = np.clip((c[here] / np.maximum(soften(c[here], share, 5, 5), 1e-4)).mean(-1, keepdims=True), .25, 1.15)
            off = fine - 1
            fine = 1 + np.sign(off) * np.maximum(np.abs(off) - .06, 0)  # fainter than that is the drawn sky's own: an edge that would stay
            sheen = soften(bare[here], share, 160, 60) * fine
            bare[here] += (sheen - bare[here]) * (share[..., None] > 0)
        c = c + (bare - c) * shows[..., None]
        whole = Image.fromarray((np.sqrt(np.clip(c, 0, 1)) * 255 + .5).astype("u1"))
        whole.save(f"{folder}/{light}.webp", quality=GOOD[light], method=6, use_sharp_yuv=True)
        whole.resize((SMALL, round(SMALL * tall / wide)), Image.LANCZOS).save(f"{folder}/{light}-small.webp", quality=92 if light == "night" else 88, method=6, use_sharp_yuv=True)
    told = cv2.resize(shows, depth.shape[1::-1], interpolation=cv2.INTER_AREA)
    water = depth[..., 2] / 255.
    depth[..., 2] = (np.where(water > .55, np.minimum(water, .8) + .2 * told * (water >= .78), water) * 255 + .5).astype("u1")
    Image.fromarray(depth).save(f"{folder}/depth.webp", lossless=True, method=6)


def main():
    drawn = "--drawn-calm" in sys.argv
    name, *skies = [a for a in sys.argv[1:] if a != "--drawn-calm"]
    folder = os.path.join(sky.HERE, "../../../public/places", name)
    told = os.path.join(folder, "plate.json")
    info = json.load(open(told))
    if "mirror" in info:
        sys.exit("the clouds are out of these pictures already: pack them again first (plate.py, sky.py)")
    halves = []
    for light, asset in zip(("day", "night"), skies):
        photo = cv2.imread(os.path.join(sky.ASSETS, asset, asset + ".hdr"), cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[..., ::-1]
        photo = cv2.resize(photo.astype(np.float32), (5760, 2880), interpolation=cv2.INTER_AREA)
        photo = cv2.GaussianBlur(photo, (0, 0), .01, sigmaY=3)  # a fifth of a degree: ripples draw what they show up and down
        lies = info["clouds"][light]
        right, up = np.meshgrid(((np.arange(WIDE) + .5) / WIDE - .5) * 360, (1 - (np.arange(TALL) + .5) / TALL) * HIGH)
        light_there = np.log(np.maximum(sky.sample(photo, right + lies["turn"], up + lies["lift"]), 1e-4)).astype(np.float32)
        around = np.concatenate([light_there] * 3, 1)
        own = sky.soft(around, 26 * WIDE / 360, 9 * TALL / HIGH)[:, WIDE:2 * WIDE]
        halves.append(np.clip((light_there - own) / DEEPEST * .5 + .5, 0, 1))
        print(f"  {light}: clouds of {np.abs(light_there - own).mean():.2f}, {(np.abs(light_there - own) > DEEPEST).mean():.1%} deeper than it holds")
    to = os.path.join(folder, "mirror.webp")
    cv2.imwrite(to, (np.concatenate(halves)[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 94])
    if not drawn:
        calm(folder, info, halves)
    json.dump({**info, "mirror": HIGH}, open(told, "w"))
    print(f"  {to}: {os.path.getsize(to) // 1000} KB")


main()
