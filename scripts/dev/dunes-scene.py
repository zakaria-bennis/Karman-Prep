"""The dunes: a great dune and its hollow, late in the day. The shapes are measured (Great Sand Dunes, Colorado, one
metre survey); the ripples and the sand are scanned (ambientCG, CC0). public/places/dunes/CREDITS.md names them all.

    python scripts/dev/deserts-kit.py land dunes dunes-near
    python scripts/dev/deserts-kit.py scans 4K Ground093A Ground097 Ground098
    python scripts/dev/places/assets.py 8k evening_road_01_puresky qwantani_moonrise_puresky
    for l in day night; do python scripts/dev/dunes-scene.py $l /tmp/dunes/dunes-$l.exr 1920 1200 72; done
    python scripts/dev/deserts-plate.py dunes /tmp/dunes 11 -3 30 1.1 0.7
"""
import importlib
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 11.0, -3.0, 30.0
kit.start()
land = desert.Land("dunes", 451644, 4182381, 8.1, 0.25)

fine = 1.0 if width > 1200 else 0.5
x, y = desert.fan(6, 7600, int(2600 * fine), int(1900 * fine), 0.62, 6)
z = land.at(x, y)
steep = land.slope(x, y)
slow = desert.soft((512, 512), 14, 3)
patch = desert.map_coordinates(slow, [y * 2.2 % 512, x * 2.2 % 512], order=1, mode="wrap")
again = desert.map_coordinates(slow, [y * 5.3 % 512, x * 5.3 % 512 + 200], order=1, mode="wrap")
# ripples everywhere but on the slip faces, where sand slides, and fainter here and there
ripple = np.clip((33 - steep) / 6, 0, 1) * np.clip(0.72 + 0.3 * patch, 0.45, 1.15)
sand = desert.sheet("sand", x, y, z, [("afar", np.clip((np.hypot(x, y) - 45) / 90, 0, 1) * ripple), ("ripple", ripple), ("which", np.clip(0.5 + patch * 1.4, 0, 1)), ("other", np.clip(0.5 + again * 1.4, 0, 1))])

p = desert.Paint("sand")
WIND = 0.62  # the ripples lie across the wind
# two scans at sizes that never fall together again, each strong where the other is weak
lay = (("Ground097", 1.55, WIND), ("Ground098", 1.90, WIND - 0.16), ("Ground097", 2.65, WIND + 0.13))
which = p.ramp(p.number("which"), (0.35, 0.0), (0.65, 1.0))
other = p.ramp(p.number("other"), (0.35, 0.0), (0.65, 1.0))
waves, colour = [p.mix(other, p.mix(which, *(p.scan(a, w, m, t, long=1.5) for a, m, t in lay[:2])), p.scan(lay[2][0], w, *lay[2][1:], long=1.5)) for w in ("disp", "diff")]
broad = p.scan("Ground093A", "disp", 61, 0.3)
colour = p.mix(0.35, colour, p.ramp(broad, (0.2, (0.80, 0.77, 0.74)), (0.8, (1.08, 1.06, 1.03))), "MULTIPLY")
colour = p.shade(colour, 0.488, 1.22, 0.88)
p.put(colour, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.9
p.body.inputs["Specular IOR Level"].default_value = 0.15
wide = p.bump(p.scan("Ground093A", "disp", 23, 1.1), 0.012)
# broader ripples of coarser sand among the fine ones: what is left to see of them from far off
wide = p.bump(p.scan("Ground098", "disp", 7.4, WIND + 0.1, long=1.6), 0.034, p.number("afar"), wide)
p.put(p.bump(waves, 0.019, p.number("ripple"), wide), p.body.inputs["Normal"])
sand.data.materials.append(p.m)

if light == "night":
    desert.sky("qwantani_moonrise_puresky", 75, 14.5, 3.4, (0.66, 0.78, 1), 0.30)
else:
    desert.sky("evening_road_01_puresky", 75, 15, 8.5, (1, 0.73, 0.47), 0.52)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
