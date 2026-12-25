"""The clouds that still water shows: the higher sky in front of the camera, which the picture itself does not hold.

    python scripts/dev/places/mirror.py <name> <day's sky> <evening's sky>

Water is drawn with the clouds of one moment in it. For these to sail as the ones over the land do, a place's scene.ts divides
them out and lays them back where they stand by now (rice-terraces). Run it after places/sky.py, whose turn of the sky it uses.
Writes public/places/<name>/mirror.webp: 360 degrees around, straight ahead in its middle, from the horizon up; by day in its
upper half, in the evening in its lower one; a half is the sky's own light, more is a cloud. And tells plate.json how high it goes.
"""
import json
import os
import sys

import cv2
import numpy as np

import sky

HIGH, WIDE, TALL = 32., 1440, 128  # degrees up; the size of one half
DEEPEST = 1.0  # in logarithms of light


def main():
    name, *skies = sys.argv[1:]
    folder = os.path.join(sky.HERE, "../../../public/places", name)
    told = os.path.join(folder, "plate.json")
    info = json.load(open(told))
    halves = []
    for light, asset in zip(("day", "night"), skies):
        photo = cv2.imread(os.path.join(sky.ASSETS, asset, asset + ".hdr"), cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)[..., ::-1]
        photo = cv2.resize(photo.astype(np.float32), (2880, 1440), interpolation=cv2.INTER_AREA)
        lies = info["clouds"][light]
        right, up = np.meshgrid(((np.arange(WIDE) + .5) / WIDE - .5) * 360, (1 - (np.arange(TALL) + .5) / TALL) * HIGH)
        light_there = np.log(np.maximum(sky.sample(photo, right + lies["turn"], up + lies["lift"]), 1e-4)).astype(np.float32)
        around = np.concatenate([light_there] * 3, 1)
        own = sky.soft(around, 26 * WIDE / 360, 9 * TALL / HIGH)[:, WIDE:2 * WIDE]
        halves.append(np.clip((light_there - own) / DEEPEST * .5 + .5, 0, 1))
        print(f"  {light}: clouds of {np.abs(light_there - own).mean():.2f}, {(np.abs(light_there - own) > DEEPEST).mean():.1%} deeper than it holds")
    to = os.path.join(folder, "mirror.webp")
    cv2.imwrite(to, (np.concatenate(halves)[..., ::-1] * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    json.dump({**info, "mirror": HIGH}, open(told, "w"))
    print(f"  {to}: {os.path.getsize(to) // 1000} KB")


main()
