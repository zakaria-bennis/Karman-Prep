"""The winter valley: high over Yosemite Valley after a night of snow (measured land): El Capitan on the left,
Cathedral Rocks on the right, a white forest far below. Scanned firs, pines, rock and snow;
public/places/winter-valley/CREDITS.md names them all.

    python scripts/dev/winter-land.py yosemite 37.7156 -119.6770 14,9000 12,40000
    python scripts/dev/places/assets.py 1k fir_tree_01
    python scripts/dev/places/assets.py 4k marble_cliff_05 marble_cliff_01 snow_02 kloofendal_38d_partly_cloudy_puresky qwantani_moonrise_puresky
    for l in day night; do python scripts/dev/winter-valley-scene.py $l /tmp/wv/$l.exr 1920 1200 64; done
"""
import importlib
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
kit.start()
w = importlib.import_module("winter-kit")
EYE, PITCH, HALF = 46.0, -1.5, 29.0
fine = 1.0 if width > 1200 else 0.5
land = w.Land("yosemite", 70, -300, -200, smooth=0.7)
land.level = land(0.0, 0.0)

rock = w.stone_and_snow("granite", 170, (0.84, 0.92, 1.0), 0.58)
bend = (0.42, 0.60, 0.72, 0.85)
w.mountains("valley", land, 25, 14000, HALF, 0.0013 / fine, int(2100 * fine), 1.0, 0.8, None, None, bend)[0].data.materials.append(rock.m)
distant = w.stone_and_snow("distant", 320, (0.84, 0.92, 1.0), 0.56)
w.mountains("behind", land, 14000, 38000, HALF, 0.003, 1400, 2.4, 1.2)[0].data.materials.append(distant.m)

# ---- the woods
patchy = w.soft((512, 512), (18, 7, 2), 4)


def wood(x, y, z):
    clump = w.map_coordinates(patchy, [y / 13 % 512, x / 13 % 512], order=1, mode="grid-wrap")
    much = 0.95 + (39 - w.slope(land, x, y)) / 16 + 0.55 * clump
    flat = w.slope(land, x, y, 60) < 2.2  # the meadows on the valley floor
    gap = w.map_coordinates(patchy, [y / 5 % 512, x / 5 % 512], order=1, mode="grid-wrap") > 1.05  # where old trees fell
    return np.where(gap, 0.12, 1) * np.clip(np.where(flat, 0.55 * clump - 0.1, much), 0, 0.96)


def grow(name, trees, weights, *a):
    w.grow(name, trees, weights, land, EYE, *a, wood, HALF)


ones = [1, 1, 1]
grow("near", w.firs(0, 1.5, slim=0.8), ones, 45, 130, 7.6, 0.6, 1.7)
grow("middle", w.firs(1, 1.4, slim=0.72), ones, 130, 520, 6.2, 0.5, 2.2)
far = w.firs(2, 1.4, slim=0.7)
grow("far", far, ones, 520, 2800, 7.0, 0.6, 2.5)
grow("farther", far, ones, 2800, 6000, 9.5, 0.9, 2.7)
grow("farthest", far, ones, 6000, 11000, 19, 2.0, 3.0)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", -84, 21, 2.8, (0.62, 0.76, 1), 0.22)
else:
    kit.sky("kloofendal_38d_partly_cloudy_puresky", -84, 15, 6.5, (1, 0.82, 0.62), 0.75)
    w.deepen_sky(1.5, 1.0, (0.92, 0.99, 1.10))
kit.bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
