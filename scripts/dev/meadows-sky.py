"""The cloud strips of the open land: places/sky.py, with two things more.

    python scripts/dev/meadows-sky.py <name> <hdri> [day|night] [--down 9] [sky.py's own options]      (then the stills)

Saved finer: a faint evening cloud pressed small comes out as squares in our strong colours. And with --down, the strip's last
row goes on that many degrees below the horizon: sky.py ends it 3 degrees down, and a view that looks deeper between two
hills saw it start again from its top, as a hard line.
"""
import json
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "places"))
import sky  # noqa: E402

down = 0.0
if "--down" in sys.argv:
    i = sys.argv.index("--down")
    down = float(sys.argv[i + 1])
    del sys.argv[i : i + 2]
write = cv2.imwrite


def finer(path, image, how=()):
    return write(path, image, [cv2.IMWRITE_WEBP_QUALITY, 101 if path.endswith("-base.webp") else 100])


cv2.imwrite = finer
sky.main()
if down:
    name, light = sys.argv[1], "night" if "night" in sys.argv[2:] else "day"
    folder = os.path.join(HERE, "../../public/places", name)
    file, path = os.path.join(folder, "plate.json"), os.path.join(folder, f"sky-{light}.webp")
    info, strip = json.load(open(file)), cv2.imread(path)
    lies = info["clouds"][light]
    each = (lies["high"] - lies["low"]) / strip.shape[0]
    more = max(int(round((lies["low"] + down) / each)), 0)
    lies["low"] = round(lies["low"] - more * each, 3)
    finer(path, np.concatenate([strip, np.repeat(strip[-1:], more, 0)]))
    json.dump(info, open(file, "w"))
    print(f"  down to {lies['low']}")
