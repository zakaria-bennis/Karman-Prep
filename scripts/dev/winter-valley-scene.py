"""The winter valley: high over Yosemite Valley after a night of snow (measured land): El Capitan on the left,
Cathedral Rocks on the right, a white forest far below. Scanned firs, pines, rock and snow;
public/places/winter-valley/CREDITS.md names them all.

    python scripts/dev/winter-land.py yosemite 37.7156 -119.6770 14,9000 12,40000 11:CA_YosemiteNP_2019_D19,1,8000,2
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_02 marble_cliff_05 snow_02 kloofendal_38d_partly_cloudy_puresky qwantani_moonrise_puresky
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
land = w.Land("yosemite", 70, -300, -200)
land.level = land(0.0, 0.0)

rock = w.bare_rock("granite", 82, (0.93, 0.97, 1.0), 0.82, 0.6, 0.35)
hold = (0.56, 0.70, 0.82)
w.true_mountains("valley", land, 25, 7600, HALF, 0.0011 / fine, int(2700 * fine), -0.15, hold=hold, relief_=0.8).data.materials.append(rock.m)
distant = w.bare_rock("distant", 240, (0.93, 0.97, 1.0), 0.80, 0.6, 0.35)
w.true_mountains("behind", land, 7600, 38000, HALF, 0.0022, 1700, 0.1, relief_=2).data.materials.append(distant.m)

# ---- the woods: closed forest with shade between its crowns, or open snow with a few trees; hardly anything between
patchy = w.soft((512, 512), (18, 7, 2), 4)
look = lambda x, y, wide: w.map_coordinates(patchy, [y / wide % 512, x / wide % 512], order=1, mode="grid-wrap")  # noqa: E731


def wood(x, y, z):
    steep = w.slope(land, x, y, 8)
    flat = w.slope(land, x, y, 60) < 2.2  # the meadows on the valley floor
    closed = 0.9 + 0.8 * look(x, y, 15) - np.clip((steep - 33) / 7, 0, 4) - np.where(flat, 1.6, 0)
    gap = look(x, y, 4.3) > 1.25  # where old trees fell
    return np.where(steep > 52, 0.0, np.where(gap, 0.10, np.interp(closed, [0.0, 0.35], [0.035, 0.97])))


def grow(name, level, load, *a):
    """Firs, slim young firs and pines of every age, and here and there a dead one."""
    trees = w.firs(level, load, ("fir", "young", "pine"), 0.82) + w.snags(level)
    w.grow(name, trees, [4, 3, 4, 3, 3, 2, 2, 2, 2, 0.35, 0.35], land, EYE, *a, wood, HALF)


grow("near", 0, 1.35, 45, 130, 6.6, 0.55, 1.6)
grow("middle", 1, 1.25, 130, 520, 5.4, 0.45, 1.9)
grow("far", 2, 1.2, 520, 3000, 5.8, 0.5, 2.0)
grow("farther", 2, 1.2, 3000, 6000, 7.6, 0.7, 2.2)
grow("farthest", 2, 1.2, 6000, 11000, 14, 1.4, 2.6)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", -84, 23, 3.6, (0.80, 0.88, 1), 0.16)
else:
    kit.sky("kloofendal_38d_partly_cloudy_puresky", -84, 15, 6.5, (1, 0.82, 0.62), 0.75)
    w.deepen_sky(1.15)
kit.bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
