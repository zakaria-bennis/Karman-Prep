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
    PLACE_SKY=<16k rustig_koppie_puresky.hdr>:150:2.5:0.42 PLACE_STARS=37.02:252:19.6:0.045:-124 \
        python scripts/dev/deserts-plate.py red-buttes /tmp/buttes 2.3 2.6 25 1.0 1.0 -0.2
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
EYE, PITCH, HALF = 2.3, 2.6, 25.0
kit.start()
land = desert.Land("red-buttes", 582656, 4097574, 252)


def wave(size, seed):
    """Slow unevenness over the ground, about -1 to 1, in patches `size` metres wide."""
    field = desert.soft((512, 512), 8, seed)
    return lambda x, y: desert.map_coordinates(field, [y / size * 20 % 512, x / size * 20 % 512], order=1, mode="grid-wrap")


# ---- what stands out of the desert, as solid rock: x and y from the eye, lowest height, size of a cube, foot of the walls, how wide its slabs are
BLOCKS = {"mesa": (-850, 160, 2530, 3150, -28, 1.15, 174, (66, 21)), "spire": (235, 660, 1650, 2010, -4, 0.75, 200, (27, 10))}
round_ = lambda x, y: land.at(x, y) - (y / 1000) ** 2 * 0.067  # the Earth is round
skin = desert.red_rock("land")
seen = importlib.import_module("deserts-truth").Seen("red-buttes")
for name, (x0, x1, y0, y1, low, cell, split, joints) in BLOCKS.items():
    points, faces = cliffs.carve(name, round_, x0, x1, y0, y1, low, cell, split, joints=joints)
    px, py, pz = points.T
    steep = land.slope(px, py, 2.5) / 90
    solid = cliffs.solid(name, points, faces, [("steep", steep), ("patch", np.full(len(px), 0.6)), ("close", np.zeros(len(px))), ("true", seen.colour(land, px, py))])
    solid.data.materials.append(skin)


def under(x, y):
    """How far the plain sheet of land sinks below the carved rock."""
    deep, below = 0, 0
    for x0, x1, y0, y1, low, *_ in BLOCKS.values():
        below = np.maximum(below, np.minimum.reduce([x - x0, x1 - x, y - y0, y1 - y, 6 * (round_(x, y) - low)]) > 4)
        deep = np.maximum(deep, np.clip(np.minimum.reduce([x - x0, x1 - x, y - y0, y1 - y, round_(x, y) - low - 3]) / 12, 0, 1))
    return np.maximum(deep * np.clip((land.slope(x, y, 4) - 12) / 14, 0.12, 1) * 9, 0.45 * below)


# ---- the land: finest near the eye, and fine again where the mesa stands
fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(4, 700, int(1300 * fine)), np.geomspace(701, 1200, int(200 * fine)), np.arange(1201, 4300, 5 / fine), np.geomspace(4300, 40000, 350)])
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
# slopes step down in their own beds, hard ones standing out over soft
step, tone = cliffs.beds()
shift = 0.9 * wave(26, 71)(x, y) + 0.35 * wave(4, 72)(x, y)
ledge = np.clip((steep - 9) / 9, 0, 1) * np.clip((1700 - y) / 500, 0, 1) * np.clip((y - 12) / 20, 0, 1)
z = z + ledge * 0.85 * (step(z + shift) - z - shift)
bed = tone(z + shift)
# the dry washes, from the shape of the land itself
drained = np.full(x.shape, 0.0, "f4")
for key, every, least in (("red-buttes", 1, 4.3), ("red-buttes-near", 2, 3.5)):
    field, west, north, metres = desert.survey(key)
    field = np.nan_to_num(field[::every, ::every], nan=float(np.nanmin(field)))
    run = np.clip((cliffs.washes(field, metres * every) - least) / 1.1, 0, 1)
    e, n = land.spot(x, y)
    here = desert.map_coordinates(run, [(north - n) / metres / every - 0.5, (e - west) / metres / every - 0.5], order=1, mode="constant")
    drained = np.maximum(drained, here)
drained *= np.clip((16 - steep) / 8, 0, 1)

# ---- the brush: thick in some places and thin in others, big ones with small ones round them, sand caught at their feet
low_brush = wave(17, 11)


lane, side_lane = wave(46, 12), wave(19, 13)


def bare(x, y):
    """Winding lanes and pans of open sand between the brush, where water runs and cattle walk: 0 there, 1 in the brush."""
    return np.clip((np.abs(lane(x, y)) - 0.16) / 0.30, 0, 1) * np.clip((np.abs(side_lane(x, y)) - 0.05) / 0.22, 0.12, 1)


def flats(much, seed):
    own = wave(6.5, seed)
    return lambda x, y: bare(x, y) * np.clip((21 - land.slope(x, y)) / 9, 0, 1) * np.clip(much - 0.12 + 0.62 * low_brush(x, y) + 0.45 * own(x, y), 0.01, 1)


r = np.random.default_rng(21)
mounds = np.stack([r.uniform(-1, 1, 9500) * 37, 10.5 + 57 * r.uniform(0, 1, 9500)], -1)
mounds = mounds[r.uniform(size=9500) < flats(0.80, 31)(*mounds.T)]
wide = 0.22 + 1.45 * r.uniform(size=len(mounds)) ** 2.8
# a clump right at one's feet, and small ones before it
feet = np.array([[3.35, 9.3, 1.25], [4.1, 8.9, 1.05], [4.75, 10.0, 1.45], [2.6, 10.1, 0.6], [1.7, 9.2, 0.42], [-1.1, 10.4, 0.5], [-4.6, 11.0, 1.1], [-3.8, 10.2, 0.55], [0.4, 11.6, 0.8]])
mounds, wide = np.concatenate([mounds, feet[:, :2]]), np.concatenate([wide, feet[:, 2]])
lift, crumbs = np.zeros_like(z), np.zeros_like(z)
near = rows < 70
# runnels and low waves in the sand itself
z += np.clip((60 - y) / 30, 0, 1) * (0.022 * wave(1.6, 81)(x, y) - 0.03 * np.clip(1 - np.abs(wave(7, 82)(x, y)) * 5, 0, 1))
for (mx, my), w in zip(mounds, wide):
    part = near & (np.abs(rows - my) < 3 * w)
    away = (x[part] - mx) ** 2 + (y[part] - my) ** 2
    lift[part] = np.maximum(lift[part], 0.21 * w * np.exp(-away / (0.62 * w) ** 2))
    crumbs[part] = np.maximum(crumbs[part], np.exp(-away / (0.50 * w) ** 2))
z += lift + 0.035 * close_patch(x, y) * np.clip((70 - y) / 30, 0, 1)
# in the lanes the wind has combed the sand into ripples a hand wide, that fork and run out
comb = 0.9 * y + 0.35 * x + 0.22 * wave(3.1, 83)(x, y) + 0.07 * wave(0.9, 84)(x, y)
z += 0.0065 * np.sin(comb * 52) * np.clip(wave(8, 85)(x, y) * 1.6 + 0.1, 0, 1) * np.clip((34 - y) / 14, 0, 1) * np.clip(1 - crumbs * 2, 0, 1)


class Drawn:
    """The ground as it is drawn, mounds and all: a stone laid at the height of the survey would lie buried in it."""

    slope = staticmethod(land.slope)

    @staticmethod
    def at(x, y):
        row = np.interp(y, rows, np.arange(len(rows)))
        return desert.map_coordinates(z, [row, (np.asarray(x) / (y * 0.53 + 5) + 1) / 2 * (z.shape[1] - 1)], order=1, mode="nearest")


ground = desert.sheet("land", x, y, z, [("steep", steep / 90), ("patch", 0.5 + patch(x, y) * 0.25), ("close", np.clip((420 - y) / 300, 0, 1)), ("bed", bed), ("wash", drained), ("crumbs", crumbs), ("true", seen.colour(land, x, y))])
ground.data.materials.append(skin)

kinds = {k: brush.grow(k, 13, seed=n + 1) for n, k in enumerate(("blackbrush", "rabbitbrush", "sage", "snakeweed", "ricegrass", "juniper", "skeleton", "yucca"))}
big = kinds["blackbrush"] + kinds["rabbitbrush"] + kinds["sage"][:4] + kinds["skeleton"][:4] + kinds["yucca"][:3]
base = Drawn.at(*mounds.T) - 0.09 * wide
kit.scatter("mounded brush", big, np.c_[mounds, base], wide, [2.0] * 13 + [1.6] * 13 + [1.5] * 4 + [1.2] * 4 + [0.9] * 3, 0.16)
for name, count, near_, far_, low, high, power, much in (
    ("blackbrush", 24, 66, 900, 0.22, 1.7, 2.8, 0.66), ("rabbitbrush", 15, 64, 900, 0.25, 1.4, 2.4, 0.55), ("sage", 22, 50, 700, 0.18, 1.1, 2.2, 0.60),
    ("snakeweed", 230, 8, 300, 0.35, 1.6, 1.7, 0.56), ("ricegrass", 420, 8, 260, 0.3, 1.3, 1.5, 0.56)):  # fmt: skip
    desert.strew(name, kinds[name], Drawn, count, near_, far_, 0.52, low, high, power, 0.02, flats(much, 40 + int(count)), 0.12, seed=int(count * 7))
# stubble, seedlings and tufts, thickest round the feet of the bushes
stubble = kinds["ricegrass"] + kinds["snakeweed"]
i = np.repeat(np.arange(len(mounds)), 7)
by = mounds[i] + r.normal(0, 0.75, (len(i), 2)) * wide[i, None]
kit.scatter("tufts by the brush", stubble, np.c_[by, Drawn.at(*by.T)], r.uniform(0.18, 0.75, len(i)), [1] * len(stubble), 0.15)
desert.strew("stubble", stubble, Drawn, 520, 6, 60, 0.52, 0.08, 0.34, 1.6, 0.0, flats(0.42, 91), 0.15, seed=91)
# a few junipers stand by themselves
alone = np.array([[13.5, 58, 1.15], [17.2, 66, 0.85], [-21, 92, 1.2], [44, 150, 1.3], [-4, 128, 0.95]])
kit.scatter("junipers alone", kinds["juniper"], np.c_[alone[:, :2], Drawn.at(*alone[:, :2].T) - 0.05], alone[:, 2], [1] * 13, 0.05)
desert.strew("far brush", [v[0] for v in kinds.values()][:3], land, 24, 880, 3000, 0.52, 0.7, 2.1, 1.7, 0.05, flats(0.5, 51), seed=3)
# dead twigs and straw blown about on the sand
litter = brush.grow("litter", 8, seed=9)
i = np.repeat(np.arange(len(mounds)), 11)
fell = mounds[i] + r.normal(0, 0.52, (len(i), 2)) * wide[i, None]
base = Drawn.at(*fell.T) + 0.004
kit.scatter("litter under the brush", litter, np.c_[fell, base], r.uniform(0.5, 1.4, len(i)), [1] * 8, 0.12)
desert.strew("litter", litter, Drawn, 1500, 5, 70, 0.52, 0.4, 1.3, 1.5, 0.0, lambda x, y: np.clip(0.30 + 0.6 * low_brush(x, y), 0.06, 1), 0.05, seed=77)
desert.strew("junipers", kinds["juniper"], land, 0.16, 90, 2600, 0.52, 0.45, 1.25, 1.2, 0.03, flats(0.30, 52), seed=8)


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
desert.strew("gravel", stones, Drawn, 1500, 5, 60, 0.52, 0.03, 0.16, 2.5, 0.2, lambda x, y: np.clip(0.18 + 0.8 * rubble(x, y), 0.03, 1), 0.4, seed=4)
desert.strew("stones", stones, Drawn, 300, 5, 130, 0.52, 0.10, 0.9, 5, 0.15, lambda x, y: np.clip(0.25 + 0.6 * rubble(x, y), 0.05, 1), 0.3, seed=5)
# desert pavement: chips of the mesa's own beds, dark ones with varnish on them, pale ones freshly broken
chip = [desert.clod(70 + k, desert.pebble(f"chip {k}", tone, "rock_face_03"), flat) for k, (tone, flat) in enumerate((((0.34, 0.15, 0.10), 0.5), ((0.17, 0.095, 0.08), 0.62), ((0.74, 0.46, 0.32), 0.42), ((0.42, 0.19, 0.12), 0.7), ((0.22, 0.13, 0.11), 0.36), ((0.80, 0.62, 0.48), 0.55), ((0.28, 0.13, 0.095), 0.45), ((0.50, 0.27, 0.19), 0.6)))]
paved = wave(5.5, 62)
desert.strew("pavement", chip, Drawn, 5200, 5, 34, 0.52, 0.014, 0.15, 3.2, 0.15, lambda x, y: np.clip(0.10 + 1.3 * paved(x, y) + 0.4 * rubble(x, y), 0.03, 1), 0.4, seed=64)
desert.strew("slabs", chip, Drawn, 13, 7, 60, 0.52, 0.16, 0.95, 3.4, 0.22, lambda x, y: np.clip(0.2 + 0.9 * paved(x, y), 0.05, 1), 0.22, seed=65)
# two ledges of bedrock come through the sand and break up where they do
ledges = np.array([[2.4, 11.6], [3.0, 12.1], [3.7, 12.3], [-4.4, 14.6], [-5.3, 15.2], [-3.6, 14.9]])
desert.feet("broken ledges", chip, ledges, Drawn, 6, 0.55, 0.35, 1.35, 0.0, seed=66, lean=0.10)
desert.feet("off the ledges", chip, ledges, Drawn, 130, 1.3, 0.025, 0.30, 0.1, seed=67)
fallen = lambda x, y: np.clip((land.slope(x, y, 5) - 9) / 14, 0, 1) * np.clip((58 - land.slope(x, y, 5)) / 10, 0, 1) * np.clip(0.35 + 0.6 * rubble(x, y), 0, 1)
desert.strew("broken rock", stones + blocks, Drawn, 26, 45, 420, 0.52, 0.12, 1.1, 4, 0.2, fallen, 0.6, seed=14)
desert.strew("fallen blocks", blocks, land, 2.6, 60, 1300, 0.52, 0.4, 4.0, 5, 0.25, fallen, 0.5, seed=15)
desert.strew("great blocks", blocks, land, 1.5, 1300, 3050, 0.52, 1.8, 14.0, 4.5, 0.25, fallen, 0.5, seed=16)

if light == "night":
    # the sun has just gone behind us, to the left: the last warm light, without an edge, and blue from above
    desert.sky("rosendal_park_sunset_puresky", 124, 9, 1.4, (1, 0.60, 0.44), 0.32, soft=0.85, tint=(1.0, 0.98, 1.10))
else:
    desert.sky("rosendal_park_sunset_puresky", 124, 8, 11.0, (1, 0.60, 0.32), 0.9, soft=0.0093)
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
