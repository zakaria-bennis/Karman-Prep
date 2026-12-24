"""Puts a corner that was rendered again into the whole picture.

    PLACE_PART=0.7,1,0.6,1 python scripts/dev/fern-gully-scene.py day /tmp/part.exr 1920 1200 90
    python scripts/dev/woods-patch.py /tmp/day.exr.clear.exr /tmp/part.exr.clear.exr 0.7,1,0.6,1    (and .air.exr, and the edges)
"""
import sys

import OpenEXR

whole, corner = OpenEXR.File(sys.argv[1]), OpenEXR.File(sys.argv[2])
left, right, bottom, top = map(float, sys.argv[3].split(","))
for a, b in zip(whole.parts, corner.parts):
    for k, channel in a.channels.items():
        h, w = channel.pixels.shape[:2]
        at = (slice(round((1 - top) * h) + 2 * (top < 1), round((1 - bottom) * h) - 2 * (bottom > 0)),
              slice(round(left * w) + 2 * (left > 0), round(right * w) - 2 * (right < 1)))
        channel.pixels[at] = b.channels[k].pixels[at]
whole.write(sys.argv[1])
