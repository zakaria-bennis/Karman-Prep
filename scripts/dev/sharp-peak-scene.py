"""Sharp peak: Mount Huntington in Alaska standing alone over a sea of lower mountains, from ArcticDEM's 2 m survey
(Polar Geospatial Center, CC BY 4.0) and the US Geological Survey's 5 m one (public domain). The snow lies where that
shape would hold it; the rock is drawn at true size. By night, the last light has just left all but its tip.

It stands in for the Matterhorn, whose free survey is too coarse: it draws the summit as a smooth cone.

    python scripts/dev/heights-land.py huntington 62.9680 -150.8997
    python scripts/dev/heights-land.py huntington 62.9680 -150.8997 fine arctic/0 -3600 3600 -2000 7200
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 snow_02 syferfontein_18d_clear_puresky qwantani_dusk_1_puresky
    for l in day night; do python scripts/dev/sharp-peak-scene.py $l /tmp/$l.exr 2560 1600 128; done
    python scripts/dev/heights-sky.py /tmp/day.exr /tmp/day2.exr <16k syferfontein_18d_clear_puresky.hdr> -1.5 18 80 5 0.24 1,0.98,1.03
    python scripts/dev/heights-sky.py /tmp/night.exr /tmp/night2.exr <16k qwantani_dusk_2_puresky.hdr> -1.5 18 163 5 0.17 0.78,0.95,1.16 0.35
    PLACE_DUSK=1 python scripts/dev/places/plate.py sharp-peak /tmp/day2.exr /tmp/night2.exr 14 -1.5 18 1.9 0.5
"""
import importlib
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 14.0, -1.5, 18.0
kit.start()
land = h.Land("huntington", -505, 5778, 171.4)
land.finer("huntington")


def snow(x, y, z, flat):
    """How sure the snow is here: above 0 it lies. Gullies and shelves hold it; ribs and the steepest walls shed it."""
    up = land.above(z)
    lie = np.interp(flat, [0.22, 0.36, 0.50, 0.66, 0.85], [-2.9, -1.9, -0.8, 0.35, 2.2])
    lie = lie + np.clip(land.hollow(x, y, 11) / 2.0, -2.0, 2.4) + np.clip(land.hollow(x, y, 36) / 9, -1.8, 2.2)
    return lie + 0.35 * patches(x, y, 300, 1) + 0.25 * patches(x, y, 60, 2) + np.interp(up, [500, 1100, 2000, 3600], [-2.4, -0.7, 0.05, 0.25])


last = {}


def deep(x, y, z, flat):
    """How well the land at large holds snow; worked out once for each sheet."""
    if last.get("of") is not z:
        last.update(of=z, lie=snow(x, y, z, flat))
    return last["lie"]


def ledges(x, y, z, p, n):
    """The beds this face is built of: they dip to one side, stand out as ledges, and hold the snow in long lines."""
    wall = 1 - smooth(0.66, 0.88, n[..., 2])
    tilt = z - 0.38 * x + 0.12 * y + 30 * patches(x, y, 420, 25) + 5 * patches(x, y, 70, 26)
    out = 0
    for apart, deep, seed in ((64, 9.0, 27), (24, 4.2, 28), (9, 1.8, 29)):
        step = (tilt / apart) % 1
        out = out + deep * (step - smooth(0.80, 1.0, step)) * smooth(-0.5, 0.7, patches(x, y, 330, seed))
    return out * wall


p = h.true_rock("granite", (0.055, 0.052, 0.050), (0.130, 0.121, 0.112), (0.185, 0.130, 0.088), (0.21, 0.198, 0.182), stains=0.5, scale=0.8)
cover = p.snowed(p.number("lie"))
white = p.mix(p.ramp(p.noise(40, 6, 0.6, 32), 0.35, 0.65), (0.74, 0.77, 0.80), (0.86, 0.87, 0.88))
# runnels where loose snow has slid, and the wind's own small waves
runs = p.sum("ADD", p.sum("MULTIPLY", 1.5, p.noise((5.5, 5.5, 130), 5, 0.6, 33)), p.sum("MULTIPLY", 0.22, p.noise((2.6, 2.6, 14), 5, 0.55, 34)))
height = p.node("ShaderNodeMix", cover, p.height, p.sum("ADD", 0.5, runs)).outputs[0]
p.finish(p.mix(cover, p.colour, white), height, 0.7, 0.7)
more = lambda x, y, z, flat: [("lie", deep(x, y, z, flat))]  # noqa: E731
sides = dict(raw=0.35, face=0.0, more=more, fill=0.01, quiet=lambda x, y, z, flat: 1 - 0.86 * smooth(0.2, 1.7, deep(x, y, z, flat)))
walls = dict(sides, calm=ledges, face=-0.06, rock=((8, "marble_cliff_05", 610), (4, "marble_cliff_01", 190)), blocks=((120, 13.0), (46, 8.0), (20, 5.0), (9, 2.6), (4.2, 1.2)))
h.mountains(land, "near", 260, 3900, HALF, p, eye=EYE, rows=1500, cols=1700, **walls)
# its face is seen nearly square on: rows close enough together to climb it in even steps
h.mountains(land, "peak", 3860, 6500, HALF, p, eye=EYE, rows=3400, cols=2500, **walls)
h.mountains(land, "behind", 6420, 12000, HALF, p, eye=EYE, rows=2400, cols=1800, **walls)
h.mountains(land, "range", 11900, 56000, HALF, p, eye=EYE, rows=2000, cols=1700, **dict(sides, rock=((24, "marble_cliff_03", 1100),), blocks=((190, 34), (85, 20), (38, 10)), more=lambda x, y, z, flat: [("lie", deep(x, y, z, flat) - 2.0)]))

if h.light == "night":
    kit.sky("qwantani_dusk_1_puresky", 128, 1.2, 1.9, (1, 0.40, 0.24), 0.13)
else:
    kit.sky("syferfontein_18d_clear_puresky", 44, 25, 5.2, (1, 0.93, 0.83), 0.32)
h.shoot(EYE, PITCH, HALF, clear=True)
