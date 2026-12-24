"""The lily lake: giant water lilies on a still backwater of the rainforest, in the first sun and in the green dusk. Trees: Poly
Haven, CC0; the lilies, palms and shore plants are modelled in lakes_jungle.py. public/places/lily-lake/CREDITS.md

    for l in day night; do python scripts/dev/lily-lake-scene.py $l /tmp/lily/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py lily-lake /tmp/lily eye=2.1 pitch=-1.5 half=31 day=1.7 night=1.0 swell=0.02 sky=531756:1:1:0.6 dusk=1 nightsky=4978430:0:0.60:0.90:0.9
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
import lakes_jungle as jungle  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_water as water  # noqa: E402

kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 2.1, -1.5, 31.0
DAY = 1.7, "531756:1:1:0.6"  # as for lakes-plate.py: the water shows it
DUSK = 1.0, "4978430:0:0.60:0.90:0.9"

# ---- the backwater: wide where one floats, narrowing to a bend far off
wander = lakes.soft(4096, (60, 22, 8), 3)


def inland(x, y):
    """Metres from the water's edge, below zero on the lake."""
    middle = 7 * np.sin(y / 46 + 0.6) - 3
    half = np.interp(y, [0, 25, 70, 120, 165, 210], [26, 24, 20, 14, 9, -6])
    side = np.where(x > middle, 0, 2000)
    return np.abs(x - middle) - half + 2.6 * np.interp((y * 9 + side) % 4095, np.arange(4096), wander)


def ground(x, y):
    d = inland(x, y)
    return np.where(d < 0, np.maximum(d * 0.35, -3.0), 0.05 + 2.4 * (1 - np.exp(-d / 9)))


y, across = np.meshgrid(np.geomspace(1.5, 420, int(700 * fine)), np.linspace(-1, 1, int(700 * fine)), indexing="ij")
x = across * (y * 0.75 + 6)
soil = lakes.Paint("soil")
soil.put(soil.node("ShaderNodeHueSaturation", None, 0.7, 0.11, 1.0, soil.scan("leafy_grass", "diff", 1.6)).outputs[0], soil.body.inputs["Base Color"])
soil.body.inputs["Roughness"].default_value = 0.9
TEA = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.03, (0.30, 0.22, 0.10)), (0.10, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.03, (0.004, 0.0035, 0.0015)), (1.0, (0.0022, 0.0030, 0.0020))))
lakes.wetted(soil, look=TEA)
lakes.sheet("ground", x, y, ground(x, y)).data.materials.append(soil.m)
lakes.deep(soil.m, 2000, -3.0)


# ---- the forest around it, in the greens of many kinds of tree
GREENS = np.array(((0.056, 0.095, 0.030), (0.085, 0.125, 0.038), (0.120, 0.155, 0.050), (0.042, 0.072, 0.030), (0.150, 0.150, 0.055), (0.150, 0.110, 0.055)))


def spots(n, near, far, low, high):
    """Places on the land between two distances, `low` to `high` metres from the water."""
    y = near + (far - near) * rng.uniform(size=n) ** 1.15
    x = rng.uniform(-1, 1, n) * (y * 0.70 + 8)
    d = inland(x, y)
    keep = (d > low) & (d < high)
    return x[keep], y[keep], d[keep]


def greens(n):
    return GREENS[rng.choice(len(GREENS), n, p=(0.30, 0.26, 0.17, 0.17, 0.06, 0.04))] * rng.uniform(0.7, 1.3, (n, 1))


x, y, d = spots(5200, 16, 300, 1.5, 70)
tall = np.clip(rng.normal(8, 2.6, len(x)) + 15 * (1 - np.exp(-d / 11)), 5, 30)
woods.broad("forest", (x, y, ground(x, y), tall), greens(len(x)))
x, y, d = spots(3800, 13, 240, -0.4, 5)
woods.broad("edge", (x, y, ground(x, y), rng.uniform(1.6, 5.2, len(x))), greens(len(x)))
palms = [jungle.palm(f"palm_{k}", 40 + k, tall, long=long, clump=clump) for k, (tall, long, clump) in enumerate(((12.0, 2.9, 3), (15.0, 3.3, 1), (8.0, 3.2, 1), (10.0, 2.6, 4)))]
x, y, d = spots(1500, 14, 230, -0.3, 16)
jungle.alive("palms", palms, x, y, ground(x, y) - 0.1, rng.uniform(0.75, 1.55, len(x)), [3, 4, 2, 3], 0.06)
paddles = [jungle.broadleaf(f"paddle_{k}", 60 + k, high, leaves) for k, (high, leaves) in enumerate(((2.0, 9), (2.8, 11), (1.4, 8), (2.3, 13)))]
x, y, d = spots(6500, 12, 130, -0.8, 3.2)
jungle.alive("paddles", paddles, x, y, ground(x, y) - 0.05, rng.uniform(0.6, 1.4, len(x)), [3, 2, 3, 2], 0.18)
hanging = [jungle.liana(f"liana_{k}", 80 + k) for k in range(3)]
x, y, d = spots(260, 18, 120, 0.2, 5)
jungle.alive("lianas", hanging, x, y, rng.uniform(5, 11, len(x)), rng.uniform(0.6, 1.1, len(x)), [1, 1, 1], 0.03)


# ---- the lilies: crowded at both sides, with a lane of open water winding through
def lane(y):
    return 1.2 + 3.4 * np.sin(y / 11 + 0.4) * np.clip(y / 12, 0, 1)


def afloat():
    while True:
        y = 1 / rng.uniform(1 / 75, 1 / 3.3)
        x = rng.uniform(-1, 1) * (y * 0.72 + 1.2)
        if inland(np.array(x), np.array(y)) < -1.0 and abs(x - lane(y)) > (0.9 + 0.05 * y) * rng.uniform(0.7, 1.6):
            return x, y


leaves = jungle.without_overlap(330, np.clip(rng.normal(0.86, 0.24, 330), 0.26, 1.28), afloat, rng, 0.99)
x, y, size = leaves.T
jungle.alive("lilies", jungle.pads(), x, y, rng.uniform(0.0, 0.02, len(x)), size, [4, 4, 3, 3, 4, 2, 4, 2], 0.012)
buds = [jungle.bloom("bloom_0", 1), jungle.bloom("bloom_1", 2, 0.85), jungle.bloom("bloom_2", 3, 0.35)]
which = rng.permutation(len(x))[:9]
a, away = rng.uniform(0, 6.3, len(which)), size[which] + 0.24
jungle.alive("blooms", buds, x[which] + np.cos(a) * away, y[which] + np.sin(a) * away, np.zeros(len(which)) - 0.02, rng.uniform(0.85, 1.25, len(which)), [3, 2, 2], 0.12)
# three where one looks first
jungle.alive("first blooms", buds, np.array([-1.35, 2.75, -3.4]), np.array([4.9, 6.6, 8.2]), np.zeros(3) - 0.02, np.array([1.15, 1.1, 1.2]), [3, 2, 2], 0.1)

water.still(EYE, HALF, 24, wind=0.00022, shortest=0.10, longest=2.4, breath=9.0, calm=0.05)
if light == "night":
    kit.sky("qwantani_dusk_2_puresky", 24, 6, 0.3, (0.9, 0.95, 0.75), 1.0)
    lakes_sky.mirrored(HALF, PITCH, DUSK[1], DUSK[0], night="dusk")
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 24, 50, 6.6, (1, 0.93, 0.80), 0.85)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
scene = bpy.context.scene
scene.render.use_simplify, scene.cycles.texture_limit_render = True, "2048"
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
