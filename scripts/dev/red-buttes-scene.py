"""The red buttes: Eagle Mesa and its spire in the morning, from the open desert. The land is measured (Monument Valley,
Utah, one metre survey); rock, sand, stones and plants are scanned. public/places/red-buttes/CREDITS.md names them all.

    python scripts/dev/deserts-kit.py land red-buttes red-buttes-near red-buttes-wide
    python scripts/dev/places/assets.py 4k marble_cliff_02 marble_cliff_03 marble_cliff_04 rock_face rock_face_03 cliff_side red_sand \
        red_laterite_soil_stones
    python scripts/dev/places/assets.py 8k wasteland_clouds_puresky qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 1k wild_rooibos_bush searsia_burchellii grass_medium_02 namaqualand_rocks_01 \
        namaqualand_boulders_01
    for l in day night; do python scripts/dev/red-buttes-scene.py $l /tmp/buttes/red-buttes-$l.exr 1920 1200 72; done
    python scripts/dev/deserts-plate.py red-buttes /tmp/buttes 2.6 1.5 25 0.95 0.85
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
EYE, PITCH, HALF = 2.6, 1.5, 25.0
kit.start()
land = desert.Land("red-buttes", 582196, 4098468, 237)

# ---- the land: fine near the eye, and fine again where the mesa's walls stand
fine = 1.0 if width > 1200 else 0.5
rows = np.concatenate([np.geomspace(4, 700, int(1300 * fine)), np.geomspace(701, 1200, int(350 * fine)), np.arange(1201, 4300, 1.6 / fine), np.geomspace(4300, 40000, 700)])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.53 + 5)
z = land.at(x, y) - (y / 1000) ** 2 * 0.067  # the Earth is round
steep = land.slope(x, y, 1.5)
slow = desert.soft((512, 512), 12, 3)
# a metre survey melts the ledges of the gullies: scanned rock gives them back, where it is steep and not too far
rough = np.clip((steep - 11) / 14, 0, 1) * np.clip((1500 - y) / 900, 0, 1)
for asset, metres, tall in (("cliff_side", 31, 0.85), ("rock_face_03", 8.5, 0.26), ("marble_cliff_03", 3.6, 0.10)):
    relief = desert.relief(asset, 2048)
    n = len(relief)
    z += rough * tall * desert.map_coordinates(relief, [(-(z * 1.9 + y * 0.25) / metres * n) % n, (x + 0.6 * y) / metres * n % n], order=1, mode="grid-wrap")
patch = desert.map_coordinates(slow, [y / 5 % 512, x / 5 % 512], order=1, mode="wrap")
ground = desert.sheet("land", x, y, z, [("steep", steep / 90), ("patch", 0.5 + patch * 0.25), ("close", np.clip((420 - y) / 300, 0, 1))])

ground.data.materials.append(desert.red_rock("land"))

# ---- what grows on it, as thick as it does there: low brush on the flats, bunches of dry grass, stones
def flats(x, y):
    dry = desert.map_coordinates(slow, [y / 2.2 % 512, x / 2.2 % 512 + 90], order=1, mode="wrap")
    return np.clip((17 - land.slope(x, y)) / 8, 0, 1) * np.clip(0.42 + 0.75 * dry, 0.04, 1)


rooibos = desert.models("wild_rooibos_bush")
round_ = desert.models("searsia_burchellii", keep=lambda n: "LOD0" in n and "large" not in n)
grass = desert.models("grass_medium_02", keep=lambda n: n[-1] in "bcde")
stones = desert.models("namaqualand_rocks_01") + desert.models("namaqualand_boulders_01")
desert.strew("grass", grass, land, 260, 5, 110, 0.52, 0.5, 1.2, where=flats, seed=1)
desert.strew("low brush", rooibos, land, 45, 7, 260, 0.52, 0.45, 1.15, where=flats, seed=2)
desert.strew("brush", round_, land, 22, 9, 500, 0.52, 0.11, 0.36, 1.6, where=flats, seed=6)
desert.strew("far brush", round_[-1:] + rooibos[:1], land, 8, 260, 2200, 0.52, 0.2, 0.5, where=flats, seed=3)
desert.strew("stones", stones, land, 130, 5, 90, 0.52, 0.2, 1.0, 5, 0.1, seed=5, lean=0.3)

if light == "night":
    desert.sky("qwantani_moonrise_puresky", 112, 24, 2.4, (0.66, 0.78, 1), 0.24)
else:
    desert.sky("wasteland_clouds_puresky", 112, 20, 9.5, (1, 0.78, 0.55), 0.5, turn=-150)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
