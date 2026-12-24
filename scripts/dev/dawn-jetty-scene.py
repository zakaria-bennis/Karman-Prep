"""The jetty at dawn: an old rowing boat tied up on a still northern lake, floating mist and a far shore, in the first
peach light and in a pearl gray dusk. Boat and jetty are built in lakes_boat.py; trees and wood: Poly Haven, CC0.
public/places/dawn-jetty/CREDITS.md

    for l in day night; do python scripts/dev/dawn-jetty-scene.py $l /tmp/jetty/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py dawn-jetty /tmp/jetty eye=2.0 pitch=-1 half=31 day=1.7 night=1.0 swell=0.0006 sky=2847648:0:1.0:0.55 dusk=1 nightsky=34923674:1:0.62:0.20
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_boat as boats  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_trees  # noqa: E402
import lakes_water as water  # noqa: E402
from lakes_bank import Bank  # noqa: E402

kit = lakes.kit
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 2.0, -1.0, 31.0
DAY = 1.7, "2847648:0:1.0:0.55"  # as for lakes-plate.py: the water shows it
DUSK = 1.0, "34923674:1:0.62:0.20"

# ---- the jetty goes out on the right, the boat lies on its left
boats.jetty((4.3, 2.6), (1.9, 13.4))
boats.rowing_boat(-1.15, 9.6, 1.93)
c, s = np.cos(1.93), np.sin(1.93)
bow = np.array((-1.15 + 2.2 * c, 9.6 + 2.2 * s, 0.60))
boats.rope(bow, (1.55, 12.24, 0.72), 0.14)

# ---- the woods: only a far shore and a ridge behind it, soft in the mist (which the site draws)
trees = lakes_trees.clothed(lakes.trees(2), 3, 1)
lakes.tone(trees, 0.85, 0.75, (0.86, 1.0, 0.90))
for name, kinds, n, start, reach, x0, x1, high, size, seed, spread, bushes in (
    ("far shore", trees, 9000, 520, 170, -520, 520, 26.0, 1.0, 3, 1.0, 6000),
    ("last ridge", trees, 17000, 1100, 420, -1100, 1100, 80.0, 1.0, 4, 0.8, 0),
):
    land = Bank(name, start, reach, x0, x1, high, seed)
    land.trees(kinds, n, size, spread)
    if bushes:
        land.brush(bushes)

DARK = dict(left=((0.0, 0.0), (1.0, 0.0)), own=((0.0, (0.0035, 0.0050, 0.0050)), (1.0, (0.0035, 0.0050, 0.0050))))
lakes.deep(lakes.plain("floor", (0.05, 0.05, 0.04), look=DARK), 4000, -1.4)
surface = water.still(EYE, HALF, 23, wind=0, shortest=0.10, longest=2.6, breath=14.0, calm=0.05)
if light == "night":
    kit.sky("qwantani_dusk_2_puresky", 100, 6, 0.25, (0.92, 0.88, 1.0), 0.55)
    lakes_sky.mirrored(HALF, PITCH, DUSK[1], DUSK[0], night="dusk")
else:
    kit.sky("qwantani_morning_puresky", 58, 10, 6.4, (1, 0.76, 0.52), 0.95)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
scene = bpy.context.scene
scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
