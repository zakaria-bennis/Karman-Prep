"""The sea of clouds: Mount Shuksan and Mount Baker as measured (clouds-land.py), seen from the northeast, their snow
where a photograph from the air has it and where that shape would hold it, their rock drawn at true size. The clouds
are not in this picture: they move, so the site draws them (src/lib/places/clouds/).

    python scripts/dev/clouds-land.py
    python scripts/dev/heights-land.py clouds 48.8309 -121.6030 photo 3 -3500 5500 -3500 5500
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 syferfontein_6d_clear_puresky
    for l in day night; do python scripts/dev/clouds-scene.py $l /tmp/$l.exr 2560 1600 128; done
    python scripts/dev/heights-sky.py /tmp/day.exr /tmp/day2.exr <16k syferfontein_18d_clear_puresky.hdr> -1 25 80 5 0.30 1,0.97,1.0
    PLACE_STARS="48.8:230:20.4:0.045:-96" python scripts/dev/places/plate.py clouds /tmp/day2.exr /tmp/night.exr 2450 -1 25 1.4 1.3
    python scripts/dev/clouds-bake.py depth /tmp/day.exr
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 2450.0, -1.0, 25.0  # metres above the sea, degrees
AWAY, FROM, TURN = 6000.0, 38.0, 12.0  # the camera: how far from Shuksan, its bearing from there, how far it looks past it
SUN_LEFT, SUN_HIGH, MOON_HIGH = 96.0, 9.0, 22.0
kit.start()
a = math.radians(FROM)
land = h.Land("clouds", AWAY * math.sin(a), AWAY * math.cos(a), FROM + 180 + TURN)
land.foot = 0.0  # heights from the sea, not from the feet: the camera stands on nothing
# a low ridge right of the camera would only just break the clouds, now and then: leave it out
land.change = lambda x, y, z: np.where((x > -300) & (y < 4300), 600, z)
seen = land.aerial("clouds")


def snow(x, y, z, flat):
    """How sure the snow is here: above 0 it lies. Glaciers where the photograph shows them; gullies and shelves hold it."""
    lie = np.interp(flat, [0.22, 0.36, 0.50, 0.66, 0.85], [-3.4, -2.9, -2.2, -0.9, 1.6])
    lie = lie + np.clip(land.hollow(x, y, 14) / 2.5, -2.0, 2.4) + np.clip(land.hollow(x, y, 45) / 10, -1.8, 2.2)
    inside = smooth(400, 900, y) * (1 - smooth(8200, 9000, y))
    return lie + 1.0 * smooth(0.34, 0.60, seen(x, y)[..., :3].min(-1)) * inside + 0.35 * patches(x, y, 300, 1) + 0.25 * patches(x, y, 60, 2)


p = h.true_rock("schist", (0.062, 0.060, 0.058), (0.142, 0.134, 0.124), (0.190, 0.138, 0.094), (0.22, 0.208, 0.192), stains=0.5, scale=0.8)
cover = p.snowed(p.number("lie"))
white = p.mix(p.ramp(p.noise(40, 6, 0.6, 32), 0.35, 0.65), (0.74, 0.77, 0.80), (0.86, 0.87, 0.88))
runs = p.sum("ADD", p.sum("MULTIPLY", 1.5, p.noise((5.5, 5.5, 130), 5, 0.6, 33)), p.sum("MULTIPLY", 0.22, p.noise((2.6, 2.6, 14), 5, 0.55, 34)))
p.finish(p.mix(cover, p.colour, white), p.blend(cover, p.height, p.sum("ADD", 0.5, runs)), 0.7, 0.7)
beds = h.split((70, 12.0, (0.34, 0.1, 1), 61), (26, 5.0, (0.34, 0.1, 1), 62), (9, 1.8, (0.34, 0.1, 1), 63), (95, 12.0, (1, 0.3, 0.1), 64), (34, 4.5, (1, -0.2, 0.1), 65), (12, 1.6, (1, 0.1, 0), 66), sway=14, wall=(0.66, 0.88))
sides = dict(raw=0.3, fill=0.01, more=lambda x, y, z, flat: [("lie", snow(x, y, z, flat))], quiet=lambda x, y, z, flat: 1 - 0.86 * smooth(0.2, 1.7, snow(x, y, z, flat)))
walls = dict(sides, calm=beds, face=-0.06, rock=((6, "marble_cliff_05", 610), (3, "marble_cliff_01", 190)), blocks=((100, 5.0), (40, 4.5), (17, 3.0), (7, 1.5)))
h.mountains(land, "near", 2600, 8200, HALF, p, eye=EYE, rows=3400, cols=2500, **walls)
h.mountains(land, "behind", 8150, 14000, HALF, p, eye=EYE, rows=1400, cols=1900, **walls)
h.mountains(land, "far", 13900, 60000, HALF, p, eye=EYE, rows=2000, cols=2000, **dict(sides, rock=((20, "marble_cliff_03", 1100),), blocks=((190, 24), (85, 15), (38, 8))))

if h.light == "night":
    kit.sky("syferfontein_6d_clear_puresky", SUN_LEFT, MOON_HIGH, 1.9, (0.98, 1.0, 0.98), 0.12)
else:
    kit.sky("syferfontein_6d_clear_puresky", SUN_LEFT, SUN_HIGH, 5.5, (1, 0.74, 0.46), 0.7)
h.shoot(EYE, PITCH, HALF, clear=True)
