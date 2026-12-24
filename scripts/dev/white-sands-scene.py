"""The white sands: a crest of white gypsum leading out toward the San Andres Mountains. The land is measured (White
Sands, New Mexico, one metre survey); the ripples and the sand are scanned (ambientCG, CC0), the yuccas grown.
public/places/white-sands/CREDITS.md names them all.

    python scripts/dev/deserts-kit.py land white-sands white-sands-near white-sands-wide
    python scripts/dev/deserts-kit.py scans 4K Ground061 Ground092A Ground093A
    python scripts/dev/places/assets.py 4k aerial_ground_rock
    python scripts/dev/places/assets.py 2k mpumalanga_veld_puresky rogland_moonlit_night
    for l in day night; do python scripts/dev/white-sands-scene.py $l /tmp/white/white-sands-$l.exr 2560 1600 192; done
    PLACE_SKY=<8k mpumalanga_veld_puresky.hdr>:100:1:0.5 PLACE_STARS=32.8:270:9:0.045:-60 \\
        python scripts/dev/deserts-plate.py white-sands /tmp/white 4.6 -3 30 1.35 0.8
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
EYE, PITCH, HALF = 4.6, -3.0, 30.0
kit.start()
land = desert.Land("white-sands", 380336, 3631503, 269.6, 0.6)

fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(5, 5000, int(2400 * fine)), np.geomspace(5010, 60000, int(900 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.62 + 6)
z = land.at(x, y)
z = z - (y / 1000) ** 2 * 0.067  # the Earth is round
steep = land.slope(x, y)
patch = desert.map_coordinates(desert.soft((512, 512), 14, 3), [y * 2.4 % 512, x * 2.4 % 512], order=1, mode="grid-wrap")
ripple = np.clip((31 - steep) / 8, 0, 1) * np.clip(0.75 + 0.3 * patch, 0.3, 1.15)
rock = np.clip((y - 9000) / 9000, 0, 1) * np.clip((z + (y / 1000) ** 2 * 0.067 - 12) / 60 + 0.4, 0, 1)
seen = importlib.import_module("deserts-truth").Seen("white-sands")
sand = desert.sheet("sand", x, y, z, [("true", seen.colour(land, x, y)), ("afar", np.clip((np.hypot(x, y) - 30) / 70, 0, 1) * ripple), ("ripple", ripple), ("which", np.clip(0.5 + patch * 1.4, 0, 1)), ("rock", rock)])

p = desert.Paint("sand")
WIND = 1.02
which = p.ramp(p.number("which"), (0.35, 0.0), (0.65, 1.0))
waves = p.mix(which, p.scan("Ground092A", "disp", 2.5, WIND, long=1.3), p.scan("Ground061", "disp", 2.9, WIND - 0.15, long=1.2))
colour = p.shade(p.scan("Ground092A", "diff", 2.5, WIND, long=1.3), 0.5, 0.30, 1.0)
colour = p.mix(1.0, colour, p.ramp(waves, (0.1, 0.90), (0.6, 1.0)), "MULTIPLY")
broad = p.scan("Ground093A", "disp", 47, 0.3)
colour = p.mix(0.5, colour, p.ramp(broad, (0.2, (0.86, 0.87, 0.89)), (0.8, (1.03, 1.02, 1.0))), "MULTIPLY")
stone = p.mix(0.8, p.colour("true"), p.ramp(p.shade(p.scan("aerial_ground_rock", "diff", 900, 0.4), 0.5, 0.0, 1.0), (0.05, 0.5), (0.4, 1.4)), "MULTIPLY")
p.put(p.mix(p.number("rock"), colour, stone), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.85
p.body.inputs["Specular IOR Level"].default_value = 0.2
wide = p.bump(broad, 0.02)
# broader ripples of coarser sand among the fine ones: what is left to see of them from far off
wide = p.bump(p.scan("Ground092A", "disp", 7.8, WIND + 0.1, long=1.6), 0.026, p.number("afar"), wide)
p.put(p.bump(waves, 0.021, p.number("ripple"), wide), p.body.inputs["Normal"])
sand.data.materials.append(p.m)

# soaptree yucca and a little dry brush: they stand where the sand has let them, mostly in the hollows
brush = importlib.import_module("deserts-brush")
field = desert.soft((512, 512), 10, 9)
grows = lambda x, y: np.clip((16 - land.slope(x, y)) / 8, 0, 1) * np.clip(desert.map_coordinates(field, [y / 1.8 % 512, x / 1.8 % 512], order=1, mode="grid-wrap") * 1.3 - 0.9, 0, 1)
desert.strew("yucca", brush.grow("yucca", 9, seed=3), land, 1.8, 14, 420, 0.60, 0.8, 2.1, 1.4, 0.05, grows, 0.10, seed=31)
# three yuccas near by, each on its own small hump of sand
near = np.array([[8.6, 21, 1.5], [10.4, 24.5, 1.0], [5.1, 33, 1.15]])
kit.scatter("yuccas near", brush.grow("yucca", 3, seed=8), np.c_[near[:, :2], land.at(*near[:, :2].T) - 0.04], near[:, 2], [1, 1, 1], 0.08)
desert.strew("brush", brush.grow("rabbitbrush", 6, seed=4) + brush.grow("ricegrass", 6, seed=5), land, 1.8, 16, 520, 0.60, 0.5, 1.2, 1.5, 0.05, grows, 0.10, seed=32)

if light == "night":
    desert.sky("rogland_moonlit_night", 60, 27, 1.9, (1, 1, 1), 0.24, soft=0.008)
else:
    desert.sky("mpumalanga_veld_puresky", 60, 17, 5.6, (1, 0.87, 0.72), 0.50, soft=0.0093)
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
