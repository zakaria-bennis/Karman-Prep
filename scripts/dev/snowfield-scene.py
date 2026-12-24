"""The snowfield: low on the Juneau Icefield in Alaska (measured land), wind-carved snow running out to one lone
peak, with the sun nearly down. Scanned snow and rock; public/places/snowfield/CREDITS.md names them all.

    python scripts/dev/winter-land.py taku 58.70 -134.25 12,24000 10,60000
    python scripts/dev/places/assets.py 2k snow_field_aerial
    python scripts/dev/places/assets.py 4k marble_cliff_05 marble_cliff_01 snow_02 mpumalanga_veld_puresky syferfontein_0d_clear_puresky
    python scripts/dev/winter-kit.py ambient 2K Snow008A Snow006
    for l in day night; do python scripts/dev/snowfield-scene.py $l /tmp/sf/$l.exr 1920 1200 64; done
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
EYE, PITCH, HALF = 1.3, 1.8, 26.0
fine = 1.0 if width > 1200 else 0.5
land = w.Land("taku", 1, -1900, -3300, smooth=1.2)
land.level = land(0.0, 0.0)

meet = lambda x, y, z: z - 8 * np.clip((3000 - y) / 1000, 0, 1)  # noqa: E731    under the near snow, where they meet
rock = w.stone_and_snow("peaks", 150, dark=0.34)
w.mountains("peaks", land, 1500, 16000, HALF, 0.0014 / fine, int(2000 * fine), 1.3, 0.1, meet)[0].data.materials.append(rock.m)
distant = w.stone_and_snow("distant", 320, dark=0.4)
w.mountains("behind", land, 16000, 50000, HALF, 0.003, 1400, 2.4, 1.0)[0].data.materials.append(distant.m)

# ---- the snow at our feet: what the wind cuts, at every size, all along one direction
drifts, ripple, pits, grain = w.relief("snow_field_aerial"), w.relief("Snow008A"), w.relief("Snow006"), w.relief("snow_02", coarse=120)
WIND = 0.42
broad = w.gaussian_filter(drifts, 16, mode="wrap")  # only its wide shapes: the small ones have scans of their own
y = np.concatenate([1 / np.linspace(1 / 2.6, 1 / 700, int(2000 * fine)), np.geomspace(712, 3200, int(200 * fine))])
y, across = np.meshgrid(y, np.linspace(-1, 1, int(2300 * fine)), indexing="ij")
x = across * (y * 0.56 + 1.2)
z = land(x, y, 3)
z += 0.8 * w.lay(broad, x, y, 190, WIND, 1.8) + 0.20 * np.clip(1.15 - y / 260, 0.1, 1) * w.lay(broad, x + 31, y, 44, WIND + 0.1, 2.4)
calm = np.clip(1.2 - y / 100, 0.05, 1)  # far off, seen edge on, they would stand up like teeth
z += calm * (0.13 * w.lay(ripple, x, y, 13, WIND, 2.6) + 0.045 * w.lay(ripple, x + 4, y, 5.1, WIND + 0.08, 2.2))
z += np.clip(1.4 - y / 40, 0, 1) * (0.006 * w.lay(pits, x, y, 2.6, WIND) + 0.002 * w.lay(grain, x, y, 2.0))
middle = len(z[0]) // 2
z -= z[: int(60 * fine), middle - 100 : middle + 100].max() - 0.05
ground = w.sheet("snow", x, y, z)
p = w.snow_paint(w.Paint("snow"))
p.set(Normal=p.bump(p.scan("snow_02", "height", 1.1), 0.012, 0.7))
ground.data.materials.append(p.m)

if light == "night":
    kit.sky("syferfontein_0d_clear_puresky", 34, 1.5, 0.0, (1, 0.6, 0.5), 0.13)
    w.deepen_sky(1.1, 1.0, (0.70, 0.85, 1.12))
else:
    kit.sky("mpumalanga_veld_puresky", 58, 5.5, 5.0, (1, 0.72, 0.46), 0.9)
kit.bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
