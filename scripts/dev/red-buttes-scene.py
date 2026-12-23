"""The red buttes: Eagle Mesa and its spire in the morning, from the open desert. The land is measured (Monument Valley,
Utah, one metre survey), and its walls are carved out of it as solid rock (deserts-rock.py); rock, sand and stones are
scanned, the dry brush is grown (deserts-brush.py). public/places/red-buttes/CREDITS.md names them all.

    python scripts/dev/deserts-kit.py land red-buttes red-buttes-near red-buttes-wide
    python scripts/dev/deserts-kit.py scans 4K Rock026
    A=scripts/dev/places/assets.py
    python $A 4k marble_cliff_02 marble_cliff_03 marble_cliff_04 rock_face rock_face_03 cliff_side red_sand red_laterite_soil_stones
    python $A 2k rustig_koppie_puresky rogland_moonlit_night      for the light; the skies one sees are 16k
    python $A 1k namaqualand_rocks_01 namaqualand_boulders_01 namaqualand_boulder_02 namaqualand_boulder_04
    for l in day night; do python scripts/dev/red-buttes-scene.py $l /tmp/buttes/red-buttes-$l.exr 2560 1600 192; done
    PLACE_SKY=<16k rustig_koppie_puresky.hdr>:150:0:0.42 PLACE_STARS=<rogland_moonlit_night.hdr>:-60:9 \
        python scripts/dev/deserts-plate.py red-buttes /tmp/buttes 2.6 1.5 25 1.0 1.0
"""
import importlib
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert, cliffs, brush = map(importlib.import_module, ("deserts-kit", "deserts-rock", "deserts-brush"))
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 2.6, 1.5, 25.0
kit.start()
land = desert.Land("red-buttes", 582196, 4098468, 237)


def wave(size, seed):
    """Slow unevenness over the ground, about -1 to 1, in patches `size` metres wide."""
    field = desert.soft((512, 512), 8, seed)
    return lambda x, y: desert.map_coordinates(field, [y / size * 20 % 512, x / size * 20 % 512], order=1, mode="grid-wrap")


# ---- what stands out of the desert, as solid rock: x and y from the eye, lowest height, size of a cube, foot of the walls
BLOCKS = {"mesa": (-985, -20, 2660, 3130, -30, 1.1, 96), "spire": (-240, 120, 1560, 1990, -8, 0.72, 122)}
round_ = lambda x, y: land.at(x, y) - (y / 1000) ** 2 * 0.067  # the Earth is round
skin = desert.red_rock("land")
for name, (x0, x1, y0, y1, low, cell, split) in BLOCKS.items():
    points, faces = cliffs.carve(name, round_, x0, x1, y0, y1, low, cell, split)
    px, py, pz = points.T
    steep = land.slope(px, py, 2.5) / 90
    solid = cliffs.solid(name, points, faces, [("steep", steep), ("patch", np.full(len(px), 0.6)), ("close", np.zeros(len(px)))])
    solid.data.materials.append(skin)


def under(x, y):
    """How far the plain sheet of land sinks below the carved rock."""
    deep = 0
    for x0, x1, y0, y1, *_ in BLOCKS.values():
        deep = np.maximum(deep, np.clip(np.minimum.reduce([x - x0, x1 - x, y - y0, y1 - y]) / 12, 0, 1))
    return deep * np.clip((land.slope(x, y, 4) - 12) / 14, 0.12, 1) * 9


# ---- the land: finest near the eye, and fine again where the mesa stands
fine = 1.35 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(4, 700, int(1300 * fine)), np.geomspace(701, 1200, int(350 * fine)), np.arange(1201, 4300, 3.2 / fine), np.geomspace(4300, 40000, 500)])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1700 * fine)), indexing="ij")
x = across * (y * 0.53 + 5)
z = round_(x, y) - under(x, y)
steep = land.slope(x, y, 1.5)
# a metre survey melts the ledges of the gullies: scanned rock gives them back, where it is steep and not too far
rough = np.clip((steep - 11) / 14, 0, 1) * np.clip((1500 - y) / 900, 0, 1)
for asset, metres, tall, flat in (("cliff_side", 31, 1.10, 1.9), ("rock_face_03", 8.5, 0.36, 2.4), ("marble_cliff_03", 3.6, 0.13, 1.5)):
    relief = desert.relief(asset, 2048)
    n = len(relief)
    z += rough * tall * desert.map_coordinates(relief, [(-(z * flat + y * 0.25) / metres * n) % n, (x + 0.6 * y) / metres * n % n], order=1, mode="grid-wrap")
patch, close_patch = wave(38, 3), wave(5, 4)

# ---- the brush: thick in some places and thin in others, big ones with small ones round them, sand caught at their feet
low_brush = wave(17, 11)


def flats(much, seed):
    own = wave(6.5, seed)
    return lambda x, y: np.clip((21 - land.slope(x, y)) / 9, 0, 1) * np.clip(much + 0.55 * low_brush(x, y) + 0.42 * own(x, y), 0.015, 1)


r = np.random.default_rng(21)
mounds = np.stack([r.uniform(-1, 1, 4200) * 37, 10.5 + 57 * r.uniform(0, 1, 4200)], -1)
mounds = mounds[r.uniform(size=4200) < flats(0.62, 31)(*mounds.T)]
wide = 0.40 + 1.15 * r.uniform(size=len(mounds)) ** 1.8
lift = np.zeros_like(z)
near = rows < 70
for (mx, my), w in zip(mounds, wide):
    part = near & (np.abs(rows - my) < 3 * w)
    lift[part] += 0.13 * w * np.exp(-((x[part] - mx) ** 2 + (y[part] - my) ** 2) / (0.62 * w) ** 2)
z += lift + 0.035 * close_patch(x, y) * np.clip((70 - y) / 30, 0, 1)
ground = desert.sheet("land", x, y, z, [("steep", steep / 90), ("patch", 0.5 + patch(x, y) * 0.25), ("close", np.clip((420 - y) / 300, 0, 1))])
ground.data.materials.append(skin)

kinds = {k: brush.grow(k, 6, seed=n + 1) for n, k in enumerate(("blackbrush", "rabbitbrush", "sage", "snakeweed", "ricegrass", "juniper"))}
big = kinds["blackbrush"] + kinds["rabbitbrush"][:4] + kinds["sage"][:2]
base = land.at(*mounds.T) + 0.035 * close_patch(*mounds.T) + 0.05 * wide
kit.scatter("mounded brush", big, np.c_[mounds, base], wide, [2] * 6 + [2] * 4 + [1] * 2, 0.10)
for name, count, near_, far_, low, high, power, much in (
    ("blackbrush", 15, 66, 900, 0.40, 1.6, 1.9, 0.55), ("rabbitbrush", 12, 64, 900, 0.4, 1.4, 1.6, 0.50), ("sage", 8, 50, 700, 0.4, 1.3, 1.6, 0.46),
    ("snakeweed", 95, 8, 260, 0.35, 1.5, 1.7, 0.46), ("ricegrass", 170, 8, 220, 0.3, 1.3, 1.5, 0.46)):  # fmt: skip
    desert.strew(name, kinds[name], land, count, near_, far_, 0.52, low, high, power, 0.02, flats(much, 40 + int(count)), 0.12, seed=int(count * 7))
desert.strew("far brush", [v[0] for v in kinds.values()][:3], land, 13, 880, 3000, 0.52, 0.7, 2.1, 1.7, 0.05, flats(0.5, 51), seed=3)
# dead twigs and straw blown about on the sand
litter = brush.grow("litter", 6, seed=9)
desert.strew("litter", litter, land, 420, 5, 60, 0.52, 0.4, 1.3, 1.5, 0.0, lambda x, y: np.clip(0.30 + 0.6 * low_brush(x, y), 0.06, 1), 0.05, seed=77)
desert.strew("junipers", kinds["juniper"], land, 0.10, 70, 2600, 0.52, 0.45, 1.25, 1.2, 0.03, flats(0.30, 52), seed=8)


# ---- stones: rubble on the slopes and below the walls, and a few on the flats, all of the same red rock
def reddened(things):
    for o in things:
        for slot in o.material_slots:
            for n in list(slot.material.node_tree.nodes):
                if n.type == "BSDF_PRINCIPLED" and "red" not in slot.material:
                    p, was = desert.Paint("stone", slot.material), n.inputs["Base Color"].links[0].from_socket
                    p.put(p.mix(0.72, was, p.mix(1.0, p.mix(0.5, was, (0.5, 0.5, 0.5)), (0.56, 0.21, 0.115), "MULTIPLY")), n.inputs["Base Color"])
                    slot.material["red"] = True
    return things


stones = reddened(desert.models("namaqualand_rocks_01") + desert.models("namaqualand_boulders_01"))
blocks = reddened(desert.models("namaqualand_boulder_02", metres=1.0) + desert.models("namaqualand_boulder_04", metres=1.0))
rubble = wave(24, 61)
desert.strew("stones", stones, land, 260, 5, 110, 0.52, 0.06, 0.9, 6, 0.15, lambda x, y: np.clip(0.25 + 0.6 * rubble(x, y), 0, 1), 0.3, seed=5)
fallen = lambda x, y: np.clip((land.slope(x, y, 5) - 9) / 14, 0, 1) * np.clip((58 - land.slope(x, y, 5)) / 10, 0, 1) * np.clip(0.35 + 0.6 * rubble(x, y), 0, 1)
desert.strew("fallen blocks", blocks, land, 1.6, 60, 1300, 0.52, 0.4, 4.0, 5, 0.25, fallen, 0.5, seed=15)
desert.strew("great blocks", blocks, land, 0.42, 1300, 3050, 0.52, 1.6, 9.0, 5, 0.25, fallen, 0.5, seed=16)

if light == "night":
    desert.sky("rogland_moonlit_night", 97, 32, 3.3, (0.95, 0.97, 1), 0.26, soft=0.008)
else:
    desert.sky("rustig_koppie_puresky", 97, 27, 7.0, (1, 0.90, 0.77), 0.80, soft=0.0093)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
