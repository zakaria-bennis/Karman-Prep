"""The flower meadow: low in an alpine meadow in June, under the Wilder Kaiser in Tyrol (measured land).

    python scripts/dev/places/assets.py 1k <the plants named in public/places/flower-meadow/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 leafy_grass qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 8k sunflowers_puresky
    python scripts/dev/flower-meadow-scene.py day /tmp/day.exr 1920 1200 36      (then night)
    python scripts/dev/meadows-plate.py flower-meadow /tmp/day.exr /tmp/night.exr 0.66 2.6 30
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 0.66, 2.6, 30.0
kit.start()

land = m.Land(47.512, 12.350, 4.0, soft=1.7, tall=1.12)
lump, swell = m.soft(14, 3), m.soft(30, 4)


def ground(x, y):
    """The measured hill with the small rise and fall of turf on it."""
    near = np.exp(-np.hypot(x, y) / 260)
    level = near * 0.85 * (land([8.0], [60.0]) - land([-8.0], [60.0])) / 16  # it falls away to one side: less so here
    return land(x, y) - level * x + near * (m.over(lump, x, y, 34) * 0.08 + m.over(swell, x, y, 150) * 0.42 - BASE)


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])

# ---- the land: turf near by, woods and pastures, then rock
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.6, 2500, 500), np.geomspace(2510, 8500, 1150)]), np.linspace(-1, 1, 1600), indexing="ij")
side = across * (ahead * 0.68 + 2)
z = ground(side, ahead)
q = 14.0
slant = np.degrees(np.arctan(np.hypot(land(side + q, ahead) - land(side - q, ahead), land(side, ahead + q) - land(side, ahead - q)) / 2 / q))
cliff = m.crags()
steep = np.clip((slant - 38) / 14, 0, 1)
z += np.clip((slant - 43) / 16, 0, 1) * np.clip((ahead - 2300) / 1200, 0, 1) * np.clip((z - 150) / 650, 0.25, 1) * m.craggy(cliff, side, ahead, z, ((1500, 20), (640, 9), (270, 3.4), (120, 1.0)))
woody, patchy = m.soft(9, 6), m.soft(3.5, 7)


def wood(x, y):
    """Where trees stand: on the steeper sides and in strips between pastures, never close by nor very high."""
    h, near = land(x, y), np.hypot(x, y)
    s = np.degrees(np.arctan(np.hypot(land(x + q, y) - land(x - q, y), land(x, y + q) - land(x, y - q)) / 2 / q))
    want = (s - 15) / 16 + m.over(woody, x, y, 5200) * 0.55 + m.over(patchy, x, y, 2600) * 0.25
    return want - np.clip((s - 44) / 6, 0, 3) - np.clip((h - 760) / 180, 0, 3) - np.clip((520 - near) / 160, 0, 3)


turf = m.sheet("land", side, ahead, z, [("steep", steep), ("wood", np.clip(wood(side, ahead), 0, 1)), ("far", np.clip(ahead / 600, 0, 1)), ("high", np.clip((z - 250) / 500, 0, 1))])
p = m.Paint("land")
fine = p.relief("marble_cliff_05", 34, 2.1)
crack, coarse = p.relief("marble_cliff_05", 85, 0.4), p.relief("marble_cliff_05", 290, 1.1)
stone = p.mix(0.5, p.scan("marble_cliff_05", "diff", 130, 0.3), p.scan("marble_cliff_05", "diff", 420, 1.3))
stone = p.node("ShaderNodeBrightContrast", p.tone(stone, 0.5, 0.35, 1.05), 0.0, 0.18).outputs[0]
stone = p.mix(0.8, stone, p.ramp(p.sum("ADD", p.sum("MULTIPLY", coarse, 0.5), p.sum("MULTIPLY", crack, 0.5)), (0.36, 0.30), (0.62, 1.0)), "MULTIPLY")
grass = p.mix(p.relief("leafy_grass", 47), p.tone(p.scan("leafy_grass", "diff", 9), 0.5, 1.0, 0.9), p.tone(p.scan("leafy_grass", "diff", 31, 0.8), 0.49, 1.1, 1.1))
grass = p.mix(p.ramp(p.number("far"), (0.0, 0.35), (1.0, 1.0)), grass, (0.098, 0.112, 0.014, 1))
grass = p.mix(1.0, grass, p.ramp(p.relief("leafy_grass", 210, 0.3), (0.3, 0.72), (0.7, 1.1)), "MULTIPLY")
grass = p.mix(p.number("high"), grass, p.mix(p.relief("leafy_grass", 120, 2.0), (0.050, 0.052, 0.020, 1), (0.105, 0.100, 0.042, 1)))
floor = p.mix(p.ramp(p.number("wood"), (0.30, 0.0), (0.5, 1.0)), grass, (0.022, 0.034, 0.012, 1))
gate = p.ramp(p.number("steep"), (0.03, 0.0), (0.2, 1.0))
edge = p.sum("ADD", p.number("steep"), p.sum("MULTIPLY", gate, p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", crack, coarse), 1.0), 0.55)))
bare = p.ramp(edge, (0.32, 0.0), (0.52, 1.0))
p.put(p.mix(bare, floor, stone), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", p.sum("MULTIPLY", bare, 0.8))
bump.inputs["Distance"].default_value = 2.2
p.put(p.sum("ADD", p.sum("ADD", crack, coarse), p.sum("MULTIPLY", fine, 0.5)), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)


# ---- the woods
def grow(name, trees, weights, start, end, apart, low, high):
    x, y = m.places(start, end, apart, HALF, 40)
    keep = rng.uniform(size=len(x)) < np.clip((wood(x, y) - 0.28) * 2.6, 0, 0.94)
    x, y = x[keep], y[keep]
    keep = m.seen(x, y, land, EYE, 34)
    x, y = x[keep], y[keep]
    size = np.clip(rng.normal((low + high) / 2, (high - low) / 3, len(x)) * np.clip(1.15 - land(x, y) / 1800, 0.55, 1.1), low * 0.5, high * 1.2)
    m.spread(name, trees, x, y, land, size, weights, 0.6, 0.0, 0.03)


def firs(level):
    return [t for kind in ("fir",) for t in kit.grab(f"{kind}_tree_01", [f"{kind}_tree_01_{k}_LOD{level}" for k in "abc"])]


def saplings(level):
    return kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD{level}" for k in "abc"])


mix = [5, 5, 3]
near, far, young = firs(1), firs(2), saplings(1)
for some in (near, far, young):
    m.freshen(some, 0.488, 1.05, 1.7)
grow("wood", near, mix, 380, 900, 5.6, 0.8, 1.7)
grow("woods", far, mix, 900, 3200, 7.0, 0.8, 1.8)
grow("forest", far, mix, 3200, 7500, 11, 1.1, 2.0)
# young firs close the edges of the woods down to the ground, and stand about in the pasture
x, y = m.places(330, 2600, 6.5, HALF, 40)
want = wood(x, y)
ok = rng.uniform(size=len(x)) < np.where(want > 0.22, 0.8 * np.exp(-(((want - 0.40) / 0.22) ** 2)), 0.004)
x, y = x[ok], y[ok]
ok = m.seen(x, y, land, EYE, 8, 1)
tall = max(o.dimensions.z for o in young)
m.spread("young firs", young, x[ok], y[ok], land, rng.uniform(2.5, 15.0, ok.sum()) / tall, None, 0.2, 0.0, 0.03)

# ---- the meadow
green = dict(hue=0.512, sat=1.12, value=2.0, through=0.5)
blade, tuft = m.leaves("grass_medium_01", **green), m.leaves("grass_medium_02", dry=0.12, **green)
wide_blade = m.leaves("grass_bermuda_01", hue=0.508, sat=1.05, value=1.7)
herb = dict(value=1.35, through=0.35)
YELLOW, WHITE, VIOLET, BLUE = (1.0, 0.72, 0.02), (1.05, 1.02, 0.96), (0.52, 0.20, 0.72), (0.24, 0.30, 0.95)
M = {
    "daisy": m.leaves("flower_ursinia", patches=False, petals=(WHITE, 1.12), vary=0.4, **herb),
    "bell": m.leaves("flower_ursinia", patches=False, petals=(VIOLET, 1.12), vary=0.6, **herb),
    "gold": m.leaves("flower_stinkkruid", patches=False, vary=0.5, **herb),
    "dandelion": m.leaves("dandelion_01", patches=False, hue=0.49, vary=0.4, **herb),
    "celandine": m.leaves("celandine_01", patches=False, vary=0.4, **herb),
    "sorrel": m.leaves("shrub_sorrel_01", patches=False, vary=0.5, **herb),
    "spike": m.leaves("shrub_03", patches=False, hue=0.49, value=1.3),
}


def meadow(lod, thin=1.0, big=1.0):
    """What a square metre of it holds, at one closeness."""
    g, f = m.plants, min(lod, 2)
    return [
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{f}"), blade, 34 * thin, 1.1 * big, 1.9 * big),
        (g("grass_medium_01", rf"01_tall_._LOD{f}"), blade, 75 * thin, 1.0 * big, 1.8 * big),
        (g("grass_medium_02", r"02_[cde]$"), tuft, 9 * thin, 0.8 * big, 1.35 * big, 0.5),
        (g("grass_bermuda_01", r"01_medium"), wide_blade, 60 * thin, 1.5 * big, 3.0 * big),
    ]


def bloom(kind, lod, number, wide, low, high, seed, clump=0.6):
    asset, pattern = {
        "daisy": ("flower_ursinia", "_[abcd]_LOD"), "bell": ("flower_ursinia", "_[abcd]_LOD"), "gold": ("flower_stinkkruid", "_[abcd]_LOD"),
        "dandelion": ("dandelion_01", "_[abc]_LOD"), "celandine": ("celandine_01", "_[abcd]_LOD"), "sorrel": ("shrub_sorrel_01", "_[abcde]$"), "spike": ("shrub_03", "_[abcd]_LOD"),
    }[kind]  # fmt: skip
    kinds = m.plants(asset, pattern + (str(lod) if pattern.endswith("LOD") else ""))
    return m.patch(kind, [(kinds, M[kind], number, low, high, clump)], wide, 0.14, seed, True)


tiers = [(0.9, 7, 0.55, 0, 1.0, 1.0, 3), (7, 34, 1.5, 1, 0.85, 1.05, 3), (34, 150, 4.5, 2, 0.5, 1.2, 3), (150, 620, 11, 2, 0.13, 1.9, 2)]
for start, end, wide, lod, thin, big, kinds in tiers:
    x, y = m.places(start, end, wide * 1.22, HALF, wide)
    keep = m.seen(x, y, ground, EYE, 0.8, 0.3) & (wood(x, y) < 0.35)
    m.spread(f"grass {lod}", [m.patch("grass", meadow(lod, thin, big), wide, seed=k) for k in range(kinds)], x[keep], y[keep], ground, 1.0, None, 0.01 + wide * 0.004, wide=wide * 0.7)

# taller growth and small bushes break up the open ground
bush = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abcd"]) + kit.grab("searsia_burchellii", ["searsia_burchellii_medium_LOD2", "searsia_burchellii_small_LOD2"])
m.freshen(bush, 0.50, 1.1, 1.5)
x, y = m.places(75, 1500, 8, HALF, 20)
gather = m.over(m.soft(16, 21), x, y, 520) + 0.6 * m.over(m.soft(6, 22), x, y, 300)
ok = rng.uniform(size=len(x)) < np.clip((gather - 1.0) * 0.5, 0.003, 0.5)
x, y = x[ok], y[ok]
ok = m.seen(x, y, ground, EYE, 2, 0.5)
m.spread("bushes", bush, x[ok], y[ok], ground, rng.uniform(0.5, 1.15, ok.sum()), None, 0.1, 0.0, 0.05)
rank = [(m.plants("grass_medium_02", "02_[de]$"), tuft, 9, 1.6, 2.6), (m.plants("grass_medium_01", "01_tall_._LOD2"), blade, 40, 1.9, 2.9), (m.plants("nettle_plant", "tall_._LOD2"), m.leaves("nettle_plant", patches=False, hue=0.49, value=1.5), 7, 2.2, 3.6), (m.plants("shrub_03", "_[abcd]_LOD2"), M["spike"], 4, 1.2, 2.2)]
x, y = m.places(40, 700, 6, HALF, 10)
gather = m.over(m.soft(12, 23), x, y, 260)
ok = (rng.uniform(size=len(x)) < np.clip((gather - 0.45) * 0.8, 0.02, 0.85)) & m.seen(x, y, ground, EYE, 0.8, 0.3)
m.spread("tall growth", [m.patch("rank", rank, 3.2, 0.12, k, True) for k in range(3)], x[ok], y[ok], ground, 1.0, wide=2)

# flowers stand in drifts: each kind has its own map of where it likes to be
drift = {k: m.soft(26, 40 + i) for i, k in enumerate(M)}
for kind, number, low, high, like, close in (
    ("daisy", 14, 1.7, 2.8, 0.75, 0.9), ("gold", 14, 1.2, 1.9, 0.65, 0.8), ("bell", 11, 1.6, 2.7, 0.5, 0.9),
    ("dandelion", 9, 1.6, 2.3, 0.45, 0.6), ("celandine", 14, 1.8, 2.8, 0.45, 0.7), ("sorrel", 16, 2.6, 4.2, 0.3, 0.7), ("spike", 6, 0.8, 1.2, 0.2, 1.3),
):  # fmt: skip
    for start, end, wide, lod, thin in ((close, 9, 0.55, 0, 0.7), (9, 45, 1.6, 1, 0.45), (45, 420, 6.0, 2, 0.16)):
        x, y = m.places(start, end, wide * (1.2 if start < 9 else 0.8), HALF, wide)
        much = np.clip(0.42 + 0.34 * (m.over(drift[kind], x, y, 75) + like - 0.5), 0.04, 1)
        keep = (rng.uniform(size=len(x)) < much) & m.seen(x, y, ground, EYE, 0.8, 0.3) & (wood(x, y) < 0.35)
        if keep.any():
            m.spread(f"{kind} {lod}", [bloom(kind, lod, number * thin, wide, low, high, k) for k in range(2)], x[keep], y[keep], ground, 1.0, wide=wide * 0.7)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", 78, 25, 3.4, (0.62, 0.76, 1), 0.20, stars=False)
else:
    m.photographed("sunflowers_puresky", 74, 27, 6.0, (1, 0.86, 0.66), 0.8)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
