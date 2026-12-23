"""The great canyon: the Grand Canyon as measured, from Hopi Point on the south rim, looking down the river to the
west. Rock is scanned and lies in the canyon's own beds: white Kaibab at the rim, red Supai and Redwall, the grey-green
shelf of the Tonto, dark Vishnu schist by the river.

    python scripts/dev/great-canyon-scene.py day /tmp/day.exr 1920 1200 40
"""
import math
import os
import sys
import time

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canyons_kit as canyon  # noqa: E402
import scene_kit as kit  # noqa: E402

began = time.time()
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
E, N, BEARING, UP, PITCH, HALF = 395990.0, 3992830.0, 300.0, 5.0, -8.0, 31.0
FINE_SURVEYS = ["AZ_GrandCanyonNP_2019_B19", "AZ_CentralCoconino_B22"]
TILES = ["n37w113", "n37w112", "n37w114", "n36w113"]


def sheet(name, west, south, east, north, step, far):
    box = (E - west, N - south, E + east, N + north)
    box = tuple(round(v / 10) * 10 for v in box)
    return canyon.survey(f"grand-{name}", box, step, 26912, FINE_SURVEYS, TILES), box, step, far


ground = canyon.Ground(E, N, BEARING, [
    sheet("near", 1700, 500, 700, 1800, 1, 1500),
    sheet("middle", 7000, 3000, 2500, 7000, 3, 6000),
    sheet("far", 24000, 9000, 9000, 22000, 9, 20000),
    sheet("wide", 62000, 30000, 20000, 60000, 40, 1e9),
])
kit.start()
EYE = float(ground(np.zeros(1), np.zeros(1))[0]) + UP
print("eye", EYE, round(time.time() - began), "s", flush=True)

# heights above the sea where one bed of rock gives way to the next, as geologists have them here
BEDS = (
    (0, (0.130, 0.098, 0.088)),  # Vishnu schist
    (1075, (0.215, 0.145, 0.100)),  # Tapeats sandstone
    (1135, (0.275, 0.205, 0.135)),  # Bright Angel shale: the Tonto shelf
    (1260, (0.330, 0.215, 0.140)),  # Muav limestone
    (1345, (0.345, 0.185, 0.118)),  # Redwall limestone
    (1500, (0.330, 0.165, 0.105)),  # Supai: red ledges
    (1540, (0.390, 0.220, 0.140)),
    (1600, (0.305, 0.150, 0.098)),
    (1650, (0.400, 0.235, 0.155)),
    (1690, (0.300, 0.142, 0.092)),
    (1790, (0.325, 0.140, 0.085)),  # Hermit shale
    (1868, (0.500, 0.390, 0.265)),  # Coconino sandstone: the pale band
    (1965, (0.390, 0.300, 0.210)),  # Toroweap
    (2040, (0.450, 0.370, 0.265)),  # Kaibab limestone
)
SCANS = {k: canyon.relief(k, 1024) for k in ("marble_cliff_03", "marble_cliff_06")}


def land(name, start, end, rows, cols):
    p, seen = canyon.fan(ground, EYE, HALF, start, end, int(rows / fine), int(cols / fine))
    n = canyon.facing(p)
    far = np.hypot(p[..., 0], p[..., 1])
    steep = np.clip((0.86 - gaussian_filter(n[..., 2], 1.2)) / 0.26, 0, 1)
    size = np.clip(np.log(far / 500) / math.log(9), 0, 2)
    z0 = p[..., 2] + far**2 / 14.9e6
    warp = canyon.noise(kit.rng, p.shape[:2], (110, 40, 12)) * 9
    # the rock's own breaks, laid larger the farther off it is
    a, b = SCANS.values()
    deep = np.zeros(far.shape, "f4")
    for k, wide in enumerate((60, 260, 1200)):
        w = np.clip(1 - np.abs(size - k), 0, 1)
        q = canyon.bent(kit.rng, p, wide)
        deep += w * wide * (0.045 * canyon.laid(a, q, n, wide) + 0.034 * canyon.laid(b, q, n, wide * 0.43))
    p = p + n * (deep * (0.22 + 1.05 * steep))[..., None]
    rock = canyon.beds(z0 + warp + deep * 0.6, BEDS)
    # slopes are covered with what fell from above, and with low grey-green scrub
    above = canyon.beds(z0 + warp + 45, BEDS)
    slope = 0.38 * rock + 0.32 * above + 0.30 * np.array([0.29, 0.215, 0.145])
    scrub = np.clip(0.45 + 0.35 * canyon.noise(kit.rng, p.shape[:2], (40, 12, 4)), 0, 1) * np.clip((n[..., 2] - 0.72) / 0.2, 0, 1)
    slope = slope * (1 - 0.55 * scrub[..., None]) + np.array([0.135, 0.122, 0.072]) * 0.55 * scrub[..., None]
    tint = slope * (1 - steep[..., None]) + rock * steep[..., None]
    canyon.shell(name, p, seen, tint=tint, steep=steep, size=size).data.materials.append(rockface)


rockface = canyon.stone("rock", (("marble_cliff_03", 26), ("marble_cliff_06", 110), ("marble_cliff_03", 520)),
                        (("aerial_ground_rock", 24), ("coast_land_rocks_01", 130), ("coast_land_rocks_01", 640)), 0.85)
land("land", 3.0, 60000, 2600, 2100)
# the whole of the land, plain and a little lower, for the shadows of what the picture does not show
sx, sy = np.meshgrid(np.linspace(-1, 1, 500), np.concatenate([np.linspace(-6000, 0, 150), np.geomspace(30, 40000, 500)]))
sx = sx * (9000 + np.maximum(sy, 0))
sz = ground(sx, sy) - np.maximum(6, 0.006 * np.hypot(sx, sy))
shade = canyon.shell("shade", np.stack([sx, sy, sz], -1).astype("f4"), np.hypot(sx, sy) > 260)
shade.visible_camera = shade.visible_diffuse = shade.visible_glossy = False
print("land", round(time.time() - began), "s", flush=True)

# junipers and scrub on every slope that holds soil, as far as one can be made out
bushes = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abc"])
small = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "def"])


def soil(x, y, z, level):
    clump = 0.5 + 0.5 * np.sin(x / 41 + 2 * np.sin(y / 67)) * np.sin(y / 53 + 2 * np.sin(x / 71))
    return np.clip((level - 0.60) / 0.16, 0, 1) * (0.25 + 0.75 * clump) * np.clip((z - 1150) / 500, 0.25, 1)


canyon.scrub("junipers", bushes, ground, HALF, 14, 2800, 8.0, 1.2, 3.0, kit.rng, soil)
canyon.scrub("scrub", small, ground, HALF, 8, 1500, 4.4, 0.6, 1.8, kit.rng, soil)

# the rim underfoot: broken limestone at both sides, and one old tree
warm = ((1.04, 0.95, 0.80), 0.25, 1.05)
cliff = canyon.scan("namaqualand_cliff_02", ["namaqualand_cliff_02_LOD1"], *warm)[0]
face = canyon.scan("rock_face_02", ["rock_face_02"], *warm)[0]
blocks = [canyon.scan(f"namaqualand_boulder_0{k}", [f"namaqualand_boulder_0{k}_LOD1"], *warm)[0] for k in (2, 3, 4)]
canyon.put(cliff, (-15.5, 19, EYE - 14.2), (0, 2, 38), 1.25)
canyon.put(face, (-10.6, 14.0, EYE - 12.6), (0, 0, 60), 1.6)
canyon.put(cliff, (18.5, 21, EYE - 17.0), (0, -3, -42), 1.2)
canyon.put(blocks[2], (-9.4, 15.5, EYE - 7.4), (4, 8, 50), 1.15)
canyon.put(blocks[1], (-12.2, 17.0, EYE - 6.4), (0, 0, 140), 1.0)
canyon.put(blocks[0], (14.8, 19.5, EYE - 9.6), (0, 0, 20), 1.3)
old = kit.grab("island_tree_02", ["island_tree_02_LOD1"])[0]
canyon.put(old, (-10.9, 19.0, EYE - 5.6), (0, 10, 200), 1.25)
for x, y, z, k, size in ((-10.5, 17, 7.0, 0, 0.9), (13.6, 20, 9.3, 1, 1.0), (16.6, 21, 9.0, 2, 1.2), (-8.0, 14.6, 8.1, 2, 0.7)):
    canyon.put(kit.grab("searsia_lucida", [f"searsia_lucida_{'abc'[k]}_LOD0"])[0], (x, y, EYE - z), (0, 0, 70 * k), size)

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", 62, 10.5, 4.2, (1, 0.38, 0.14), 0.15)
    canyon.tinted_sky((0.72, 0.84, 1.25))
else:
    kit.sky("kloppenheim_06_puresky", 112, 27, 6.5, (1, 0.83, 0.62), 0.6)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
