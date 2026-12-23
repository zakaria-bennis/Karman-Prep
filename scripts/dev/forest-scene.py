"""The forest: scanned firs and pines (Poly Haven, CC0) on real mountains near Snoqualmie, Washington (public
elevation data). The worked example for scripts/dev/places/.

    curl -s https://elevation-tiles-prod.s3.amazonaws.com/skadi/N47/N47W122.hgt.gz | gunzip > $PLACE_ASSETS/N47W122.hgt
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01
    python scripts/dev/places/assets.py 2k kloppenheim_06_puresky qwantani_moonrise_puresky
    python scripts/dev/forest-scene.py day /tmp/day.exr 1920 1200 40       (seven minutes on four cores)
    python scripts/dev/forest-scene.py night /tmp/night.exr 1920 1200 40
    python scripts/dev/places/plate.py forest /tmp/day.exr /tmp/night.exr 33 -3.5 25
Look at 768 x 480 with 16 samples first: half a minute.
"""
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "places"))
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 33.0, -3.5, 25.0
kit.start()

# the land: where the camera stands in the tile (row, column) and its bearing
LAND = gaussian_filter(np.fromfile(f"{kit.ASSETS}/N47W122.hgt", ">i2").reshape(3601, 3601).astype("f4"), 0.8)
ROW, COL, BEARING = 2661, 2336, 4.74
EAST, NORTH = 30.9 * math.cos(math.radians(47.5)), 30.9


def ground(x, y):
    e = math.sin(BEARING) * y + math.cos(BEARING) * x
    n = math.cos(BEARING) * y - math.sin(BEARING) * x
    return map_coordinates(LAND, [ROW - n / NORTH, COL + e / EAST], order=3, mode="nearest", prefilter=False) - LAND[ROW, COL]


ahead, across = np.meshgrid(np.concatenate([np.linspace(-60, 400, 60), np.geomspace(410, 14000, 260)]), np.linspace(-1, 1, 320), indexing="ij")
side = across * (np.abs(ahead) * 0.75 + 120)
i = np.arange(ahead.size).reshape(ahead.shape)
faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
land = kit.mesh("land", np.stack([side, ahead, ground(side, ahead)], -1).reshape(-1, 3), faces)
soil = bpy.data.materials.new("soil")
soil.use_nodes = True
soil.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.035, 0.042, 0.018, 1)
soil.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
land.data.materials.append(soil)

clump = gaussian_filter(kit.rng.normal(size=(512, 512)), 6, mode="wrap")
clump /= clump.std()


def grow(name, trees, weights, start, end, apart, low, high):
    """Trees from `start` to `end` metres away, where the camera can see them."""
    rows = [np.stack([x := np.arange(-(y * 0.62 + 40), y * 0.62 + 40, apart), np.full(len(x), y)], -1) for y in np.arange(start, end, apart)]
    p = np.concatenate(rows)
    p += kit.rng.uniform(-0.5, 0.5, p.shape) * apart
    thick = map_coordinates(clump, [p[:, 1] / 22 % 512, p[:, 0] / 22 % 512], order=1, mode="wrap")
    keep = kit.rng.uniform(size=len(p)) < np.clip(0.93 + 0.22 * np.minimum(thick + 0.9, 0), 0.15, 1)
    p, thick = p[keep], thick[keep]
    z = ground(p[:, 0], p[:, 1])
    seen = np.ones(len(p), bool)
    for k in np.linspace(0.03, 0.97, 28):  # is a ridge in front?
        seen &= EYE + (z + 34 - EYE) * k > ground(p[:, 0] * k, p[:, 1] * k) - 2
    p, z, thick = p[seen], z[seen], thick[seen]
    size = kit.rng.normal((low + high) / 2, (high - low) / 3.2, len(p)) * (1 + 0.1 * np.clip(thick, -1.5, 1.5))
    kit.scatter(name, trees, np.stack([p[:, 0], p[:, 1], z - 0.4], -1), np.clip(size, low * 0.6, high * 1.15), weights)


def trees(level):
    return [t for kind in ("fir", "pine") for t in kit.grab(f"{kind}_tree_01", [f"{kind}_tree_01_{k}_LOD{level}" for k in "abc"])]


grow("near", kit.grab("fir_tree_01", [f"fir_tree_01_{k}_LOD0" for k in "abc"]), [1, 1, 1], 30, 150, 6.2, 1.0, 1.7)
mix = [3, 3, 3, 1, 1, 1]
grow("middle", trees(1), mix, 150, 520, 6.0, 1.1, 2.0)
far = trees(2)
grow("far", far, mix, 520, 2600, 6.6, 1.1, 2.0)
grow("farther", far, mix, 2600, 5200, 9.5, 1.4, 2.3)
grow("farthest", far, mix, 5200, 9500, 17, 2.0, 3.2)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", 84, 24, 1.2, (0.62, 0.76, 1), 0.5)
else:
    kit.sky("kloppenheim_06_puresky", 84, 24, 6.5, (1, 0.8, 0.56))
kit.render(out, width, height, samples, EYE, PITCH, HALF)
