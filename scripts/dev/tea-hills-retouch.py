"""Takes one tree out of the finished drawings of the tea hills: a lopped oak on the middle knoll whose stem is thinner than a dot, so
that its crown hung in the air (both physics judges, December 26). The hill beside it is laid over it, colour and distance alike.

    python scripts/dev/tea-hills-retouch.py /tmp/day.exr /tmp/night.exr      changes the files; only for drawings 2560 wide
"""
import sys

import numpy as np
import OpenEXR

LEFT, RIGHT, TOP, BOTTOM, FROM = 1038, 1064, 910, 982, -30  # where it stands, and how far to the side the hill is taken from
for file in sys.argv[1:]:
    drawn = OpenEXR.File(file, separate_channels=True)
    for part in drawn.parts:
        for one in part.channels.values():
            p = one.pixels
            if p.shape[1] != 2560:
                raise SystemExit("made for a drawing 2560 dots wide")
            old, new = p[TOP:BOTTOM, LEFT:RIGHT].astype("f8"), p[TOP:BOTTOM, LEFT + FROM : RIGHT + FROM].astype("f8")
            y, x = np.mgrid[0 : BOTTOM - TOP, 0 : RIGHT - LEFT]
            edge = np.clip(np.minimum(np.minimum(x, RIGHT - LEFT - 1 - x), np.minimum(y, BOTTOM - TOP - 1 - y)) / 4, 0, 1)
            p[TOP:BOTTOM, LEFT:RIGHT] = (old + (new - old) * edge).astype(p.dtype)
    drawn.write(file)
    print(file, "one tree less")
