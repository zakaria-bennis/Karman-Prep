"""Puts the true distances into a picture taken with a lens (woods-kit.lens), whose own are blurred with it.

    python scripts/dev/<name>-scene.py where /tmp/where.exr 2560 1600 1
    python scripts/dev/woods-where.py /tmp/day.exr /tmp/where.exr
"""
import sys

import OpenEXR

picture, where = OpenEXR.File(sys.argv[1]), OpenEXR.File(sys.argv[2])
true = {k[-1]: c.pixels for p in where.parts for k, c in p.channels.items() if "Position" in f"{p.name()}{k}"}
for p in picture.parts:
    for k, c in p.channels.items():
        if "Position" in f"{p.name()}{k}":
            c.pixels[:] = true[k[-1]]
picture.write(sys.argv[1])
