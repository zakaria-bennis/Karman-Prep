"""The winter valley: high over Yosemite Valley after a night of snow (measured land): El Capitan on the left,
Cathedral Rocks on the right, a white forest far below. Scanned firs, pines, rock and snow;
public/places/winter-valley/CREDITS.md names them all.

    python scripts/dev/winter-land.py yosemite 37.7156 -119.6770 14,9000 12,40000 trees,11,7500,2.5 11:CA_YosemiteNP_2019_D19,1,8000,2
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_02 marble_cliff_05 snow_02 qwantani_moonrise_puresky; ... 8k rustig_koppie_puresky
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
w, t = importlib.import_module("winter-kit"), importlib.import_module("winter-trees")
EYE, PITCH, HALF = 46.0, -1.5, 29.0
fine = 1.0 if width > 1200 else 0.5
land = w.Land("yosemite", 70, -300, -200)
land.level = land(0.0, 0.0)

rock = w.bare_rock("granite", 82, (0.93, 0.97, 1.0), 0.82, 0.6, 0.35)
hold = (0.56, 0.70, 0.82)
w.true_mountains("valley", land, 25, 7600, HALF, 0.0016 / fine, int(1900 * fine), 0.0, hold=hold, relief_=0.8, gullies=1.0, edge=2.2, walls=int(14 * fine)).data.materials.append(rock.m)
distant = w.bare_rock("distant", 240, (0.93, 0.97, 1.0), 0.80, 0.6, 0.35)
w.true_mountains("behind", land, 7600, 38000, HALF, 0.0022, 1700, 0.1, relief_=2, gullies=1.0, edge=2.2).data.materials.append(distant.m)

# ---- the woods: every tree near where one stands, by an aerial photograph in infrared; between them, open snow
stands = t.photographed("yosemite", land)
wood = lambda x, y, z: np.where(t.slope(land, x, y, 6) > 58, 0.0, stands(x, y))  # noqa: E731


# the trees one can tell apart are grown bough by bough
GROWN = [t.grown_firs(k) for k in ((1.0, 0.5) if width > 1200 else (0.6, 0.4))]
PINES, KINDS = t.wild(t.firs(1, 1.2, ("pine",)), 1), {}  # the finest scans have two to six million faces: never those


def grow(name, level, load, *a):
    """Firs in their skirts and pines of every age, and here and there a dead one."""
    if level < 2:
        trees = [*GROWN[level], *PINES, *t.snags(1)]
        return t.grow(name, trees, [2.0] * 4 + [0.5, 2.0] + [0.9] * len(PINES) + [0.25] * 2, land, EYE, *a, wood, HALF)
    if level not in KINDS:  # from afar a forest is a closed dark cover, its snow in the light on the crowns only
        KINDS[level] = t.grown_firs(0.22, 0.5) + t.wild(t.firs(2, 0.7, ("pine",)), 2) + t.snags(2)
    trees = KINDS[level]
    n = len(trees) - 2
    t.grow(name, trees, [2.0] * 4 + [0.5, 2.0] + [1.0] * (n - 6) + [0.02 * n] * 2, land, EYE, *a, wood, HALF)


grow("near", 0, 1.2, 45, 130, 7.0, 0.5, 2.3)
grow("middle", 1, 1.1, 130, 520, 6.4, 0.3, 2.7)
grow("far", 2, 1.0, 520, 3000, 6.2, 0.3, 2.7)
grow("farther", 2, 1.0, 3000, 7000, 9.0, 0.8, 3.0)
# the old giants, a head taller than the rest, one here and one there
grow("giants", 2, 1.0, 420, 5000, 17, 2.2, 4.0)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", -78, 22, 4.2, (1, 0.97, 0.92), 0.2)
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
    w.air(42000, (0.017, 0.038, 0.068))
else:
    kit.sky("rustig_koppie_puresky", -84, 14, 9.0, (1, 0.80, 0.58), 1.1)
    w.one_sun(1.5)
    w.deepen_sky(0.60)  # the page's camera adds the colour
    w.air(75000, (0.33, 0.41, 0.53), (0.72, 0.64, 0.55), -62)
kit.bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
