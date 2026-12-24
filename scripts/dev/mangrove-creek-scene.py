"""The mangrove creek: a green tunnel of red mangroves on their arched roots, over water that mirrors every one of them, at
noon and in the gray of a storm. The trees are grown in lakes_swamp.py; bark and the trees behind: Poly Haven, CC0.
public/places/mangrove-creek/CREDITS.md

    for l in day night; do python scripts/dev/mangrove-creek-scene.py $l /tmp/creek/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py mangrove-creek /tmp/creek eye=1.25 pitch=5 half=33 day=2.2 night=1.9 swell=0.02 sky=29450760:1:0.95:0.7 dusk=1 nightsky=31362791:0:0.42:0.75
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_autumn as woods  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_swamp as swamp  # noqa: E402
import lakes_water as water  # noqa: E402

kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 1.25, 5.0, 33.0
DAY = 2.2, "29450760:1:0.95:0.7"  # as for lakes-plate.py: the water shows it
DUSK = 1.9, "31362791:0:0.42:0.75"


def creek(y):
    """The middle of the creek and half its width: it bends away, and opens to the light at its end."""
    return 2.6 * np.sin(y / 15 + 0.3) - 0.8, np.interp(y, [0, 12, 30, 60, 90], [5.2, 4.6, 4.0, 4.2, 7.0])


skin = swamp.bark("mangrove bark", (1.0, 0.86, 0.74), 1.0, 0.8)
# trees that reach to the right, for the left bank, and to the left for the right one
kinds = [[swamp.mangrove(f"mangrove_{side}_{k}", 100 + 10 * side + k, tall, skin, roots, (way * reach, 0.0)) for k, (tall, roots, reach) in enumerate(((6.8, 14, 2.6), (5.4, 11, 1.7), (7.6, 13, 3.4), (4.6, 12, 1.0)))] for side, way in ((0, 1), (1, -1))]
trees = 0
for side, sign in ((0, -1), (1, 1)):
    for row, (back, apart, start) in enumerate(((0.5, 2.3, 4.6), (2.9, 2.6, 5.2), (5.6, 3.2, 6.0))):
        y = start + (0.8 if side else 0.0)
        while y < 88:
            middle, half = creek(y)
            x = middle + sign * (half + back + rng.normal(0, 0.35))
            size, turn = rng.uniform(0.85, 1.18), rng.normal(0, 0.45)
            for part in kinds[side][rng.integers(4)]:
                swamp.stand(part, x, y, size, turn)
            trees += 1
            y += apart * rng.uniform(0.75, 1.3) * (1 + y / 90)
print("trees", trees, flush=True)
GREENS = np.array(((0.060, 0.092, 0.032), (0.085, 0.120, 0.038), (0.105, 0.140, 0.045)))
n = 2600
y = 6 + 130 * rng.uniform(size=n)
sign = rng.choice((-1, 1), n)
middle, half = creek(y)
x = middle + sign * (half + 8 + 22 * rng.uniform(size=n))
woods.broad("behind", (x, y, 0 * x, rng.uniform(5, 9.5, n)), GREENS[rng.integers(0, 3, n)] * rng.uniform(0.7, 1.3, (n, 1)))
# beyond its mouth the far shore of the lagoon
x = rng.uniform(-260, 260, 900)
y = 330 + rng.uniform(0, 30, 900)
woods.broad("far shore", (x, y, 0 * x - 2.2, rng.uniform(6, 12, 900)), GREENS[rng.integers(0, 3, 900)] * rng.uniform(0.7, 1.3, (900, 1)))

# ---- the bed: pale mud and sand, seen through a foot or two of green water
y, across = np.meshgrid(np.geomspace(1.2, 900, int(420 * fine)), np.linspace(-1, 1, int(420 * fine)), indexing="ij")
x = across * (y * 0.8 + 5)
middle, half = creek(np.minimum(y, 90))
off = np.abs(x - middle) / half
rough = lakes.soft((400, 400), (8, 3), 5)[(y * 5 % 400).astype(int), (x * 5 % 400).astype(int)]
floor = np.where(y < 95, -0.95 * np.clip(1.35 - off, 0, 1) ** 0.6 - 0.06 + 0.03 * rough, -1.6)
mud = lakes.Paint("mud")
mud.put(mud.node("ShaderNodeHueSaturation", None, 0.45, 0.13, 1.0, mud.scan("dry_river_pebbles", "diff", 2.4)).outputs[0], mud.body.inputs["Base Color"])
GREEN = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.03, (0.38, 0.40, 0.22)), (0.08, (0.05, 0.07, 0.03)), (0.2, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.03, (0.003, 0.005, 0.0025)), (0.08, (0.0045, 0.0080, 0.0038)), (0.2, (0.0045, 0.0085, 0.0045)), (1.0, (0.0055, 0.0100, 0.0050))))
lakes.wetted(mud, look=GREEN)
lakes.sheet("bed", x, y, floor).data.materials.append(mud.m)
water.still(EYE, HALF, 19, wind=0.00030, shortest=0.12, longest=3.2, breath=6.0, calm=0.05)
if light == "night":
    kit.sky("kloofendal_overcast_puresky", -40, 40, 0.2, (0.92, 1.0, 0.95), 0.50)
    lakes_sky.mirrored(HALF, PITCH, DUSK[1], DUSK[0], night="dusk")
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -28, 57, 7.5, (1, 0.94, 0.84), 1.0)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
scene = bpy.context.scene
scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
