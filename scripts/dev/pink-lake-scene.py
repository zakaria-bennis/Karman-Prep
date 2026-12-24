"""The pink lake: a shallow salt lake coloured by its own algae, behind a shore of white salt that has dried in plates and grown
into crystals; on a clear morning and under the moon. Salt, water and dunes are made here; far bushes: Poly Haven, CC0.
public/places/pink-lake/CREDITS.md

    for l in day night; do python scripts/dev/pink-lake-scene.py $l /tmp/pink/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py pink-lake /tmp/pink eye=4.2 pitch=-6.5 half=33 day=0.95 night=1.7 swell=0.012 sky=767991:1:1:0.65 stars=-33.9:160:18:0.045:-60
"""
import importlib
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_autumn as woods  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_survey as survey  # noqa: E402
import lakes_water as water  # noqa: E402

kit, rng, Paint = lakes.kit, lakes.rng, lakes.Paint
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 4.2, -6.5, 33.0
DAY = 0.95, "767991:1:1:0.65"  # as for lakes-plate.py: the water shows it

# ---- the shore: it runs out in tongues, and the brine stands in every hollow
def endless(n, sizes, seed):
    """Gentle noise that runs on without an edge."""
    r, total = np.random.default_rng(seed), 0
    for k, s in enumerate(sizes):
        f = gaussian_filter(r.normal(size=(n, n)), s, mode="wrap")
        total = total + f / f.std() * 0.6**k
    return total / total.std()


soft_one, soft_two, grainy = endless(900, (46, 18), 4), endless(900, (9, 3.5), 5), endless(1200, (2.4, 1.0), 6)


def noise(field, x, y, per):
    n = field.shape[0]
    return map_coordinates(field, [y * per % n, x * per % n], order=1, mode="grid-wrap").astype("f4")


def salt(x, y):
    """The height of the salt, and how near the rim of a plate a point lies (1 on it)."""
    # plates half a yard wide, bent by a little noise so that no edge is straight
    wx, wy = x + 0.10 * noise(soft_two, x, y, 60), y + 0.10 * noise(soft_two, x + 31, y + 7, 60)
    near = cKDTree(SEEDS).query(np.stack([wx, wy], -1).reshape(-1, 2), k=2, workers=-1)[0].reshape(*x.shape, 2)
    rim = np.exp(-(((near[..., 1] - near[..., 0]) / 0.050) ** 2))
    shore = 12.5 + 3.4 * noise(soft_one, x, 0 * y, 22) + 0.05 * x
    slope = (shore - y) * 0.016
    lie = np.where(slope > 0, slope, slope * 0.7) + 0.030 * noise(soft_one, x, y, 60) + 0.010 * noise(soft_two, x, y, 90)
    crust = np.clip((lie + 0.030) / 0.05, 0, 1)
    z = lie + crust * (0.030 * rim * np.clip(0.6 + 0.4 * noise(soft_two, x, y, 130), 0.1, 1.6) + 0.0022 * noise(grainy, x, y, 260) * (0.4 + 1.6 * rim) + 0.0009 * noise(grainy, x, y, 700))
    return np.maximum(z, -0.35), rim * crust


SEEDS = np.stack(np.meshgrid(np.arange(-60, 60, 0.62), np.arange(3, 73, 0.62)), -1).reshape(-1, 2)
SEEDS = SEEDS + rng.uniform(-0.29, 0.29, SEEDS.shape)
y, across = np.meshgrid(1 / np.linspace(1 / 6.0, 1 / 70, int(1700 * fine)), np.linspace(-1, 1, int(2000 * fine)), indexing="ij")
x = across * (y * 0.80 + 0.8)
z, rim = salt(x, y)
crystals = lakes.sheet("salt", x, y, z, [("rim", rim)])
p = Paint("salt")
level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
at = p.node("ShaderNodeNewGeometry").outputs["Position"]
blot = p.node("ShaderNodeTexNoise", at, None, 1.7, 7.0, 0.62).outputs[0]
fine_ = p.node("ShaderNodeTexNoise", at, None, 85.0, 4.0, 0.7).outputs[0]
white = p.mix(p.ramp(blot, (0.35, 0.0), (0.70, 1.0)), (0.80, 0.775, 0.76, 1), (0.70, 0.60, 0.575, 1))
white = p.mix(p.sum("MULTIPLY", p.number("rim"), 0.8), white, (0.88, 0.875, 0.87, 1))
wet = p.ramp(p.sum("ADD", p.sum("MULTIPLY", level, 12.0), 0.35), (0.35, 1.0), (0.85, 0.0))
c = p.mix(wet, white, (0.72, 0.52, 0.50, 1))
#: the brine: salmon where it is shallow, rose and then raspberry where it deepens
deep = p.sum("MULTIPLY", level, -4.0)
c = p.mix(1.0, c, p.ramp(deep, (0.0, (1.0, 1.0, 1.0)), (0.10, (0.95, 0.70, 0.69)), (0.45, (0.78, 0.40, 0.45)), (1.0, (0.62, 0.25, 0.32))), "MULTIPLY")
p.put(c, p.body.inputs["Base Color"])
p.put(p.mix(wet, p.mix(p.number("rim"), (0.55, 0.55, 0.55, 1), (0.34, 0.34, 0.34, 1)), (0.16, 0.16, 0.16, 1)), p.body.inputs["Roughness"])
p.body.inputs["Specular IOR Level"].default_value = 0.5
p.body.inputs["Subsurface Weight"].default_value = 0.25
p.body.inputs["Subsurface Radius"].default_value = (0.02, 0.013, 0.011)
b = p.node("ShaderNodeBump")
b.inputs["Distance"].default_value, b.inputs["Strength"].default_value = 0.004, 0.8
p.put(fine_, b.inputs["Height"])
p.put(b.outputs[0], p.body.inputs["Normal"])
crystals.data.materials.append(p.m)
# the bottom farther out
y, across = np.meshgrid(np.geomspace(69.5, 1500, 60), np.linspace(-1, 1, 40), indexing="ij")
lakes.sheet("bottom", across * y * 0.85, y, np.full(y.shape, -0.35)).data.materials.append(p.m)

# ---- loose crystals and broken plates along the edge
cube = []
for k in range(4):
    r = np.random.default_rng(90 + k)
    a, t = np.meshgrid(np.linspace(0, 2 * np.pi, 15), np.linspace(0, np.pi, 9))
    round_ = np.stack([np.sin(t) * np.cos(a), np.sin(t) * np.sin(a), np.cos(t)], -1)
    hard = np.sign(round_) * np.abs(round_) ** 0.45 * (1 + 0.22 * np.sin(round_ @ r.normal(0, 4, 3) + r.uniform(0, 6)))[..., None]
    hard *= r.uniform(0.6, 1.0, 3)
    o = lakes.sheet(f"crystal_{k}", hard[..., 0], hard[..., 1], hard[..., 2] * 0.8, [("rim", np.ones(a.shape))])
    o.data.materials.append(p.m)
    bpy.context.scene.collection.objects.unlink(o)
    cube.append(o)
n = 26000
y = 1 / rng.uniform(1 / 30, 1 / 6.0, n)
x = rng.uniform(-1, 1, n) * (y * 0.75 + 0.6)
z, rim = salt(x[None], y[None])
z, rim = z[0], rim[0]
keep = (z > -0.02) & (rng.uniform(size=n) < 0.02 + 0.9 * rim**2)
x, y, z = x[keep], y[keep], z[keep]
size = 0.003 + 0.012 * rng.uniform(size=len(x)) ** 4
kit.scatter("crystals", cube, np.stack([x, y, z + size * 0.2], -1), size, [1, 1, 1, 1], 0.6)

# ---- beyond the water a pale beach, low dunes and their bushes
side = np.linspace(-1400, 1400, 700)
ahead = np.linspace(620, 1500, 260)
y, x = np.meshgrid(ahead, side, indexing="ij")
dune = endless(700, (30, 12, 5), 12)
rise = np.clip((y - 640 - 40 * noise(dune, x, 0 * y, 0.12)) / 380, 0, 1)
z = -0.6 + 34 * rise**1.2 * (0.55 + 0.45 * noise(dune, x, y, 0.25)) + 2.5 * np.clip((y - 640) / 25, 0, 1)
sand = lakes.plain("sand", (0.62, 0.55, 0.45), look=dict(left=((0.0, (1, 1, 1)), (1.0, 0.0)), own=((0.0, 0.0), (1.0, 0.0))))
lakes.sheet("dunes", x, y, z).data.materials.append(sand)
n = 9000
i, j = rng.integers(20, 259, n), rng.integers(0, 700, n)
keep = (z[i, j] > 3.0) & (noise(dune, x[i, j], y[i, j], 0.5) > rng.uniform(-1.3, 0.6, n))
i, j = i[keep], j[keep]
OLIVE = np.array(((0.075, 0.095, 0.042), (0.105, 0.115, 0.055), (0.060, 0.075, 0.040)))
woods.broad("bushes", (x[i, j] + rng.uniform(-2, 2, len(i)), y[i, j], z[i, j] - 0.3, rng.uniform(1.6, 5.5, len(i))), OLIVE[rng.integers(0, 3, len(i))] * rng.uniform(0.7, 1.3, (len(i), 1)))

water.still(EYE, HALF, 29, wind=0.00035, shortest=0.08, longest=2.6, breath=22.0, calm=0.04)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", 60, 36, 1.9, (0.90, 0.95, 1.0), 0.28)
    survey.night_air(-60)
else:
    kit.sky("qwantani_morning_puresky", 74, 24, 4.6, (1, 0.90, 0.78), 0.75)
    # moving water runs the clouds together from side to side
    clouds = lakes_sky.laid((800, 1280), HALF, PITCH, DAY[1])
    lakes_sky.mirrored(HALF, PITCH, gaussian_filter(clouds, (5, 40, 0), mode="nearest"), DAY[0])
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
