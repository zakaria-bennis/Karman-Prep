"""The savanna: umbrella trees in ripe grass before Kilimanjaro, from the Amboseli plain, late in the day (measured land).

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/savanna/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 withered_grass qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 8k evening_road_01_puresky
    python scripts/dev/savanna-scene.py day /tmp/day.exr 1920 1200 36      (then night)
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 3.1, 3.6, 28.0
kit.start()
land = m.Land(-2.66, 37.25, 160.0, zoom=11, half=60000, soft=0.7, tall=1.4)
lump, swell, blot, small = m.soft(12, 3), m.soft(28, 4), m.soft(9, 6), m.soft(5, 7)


def ground(x, y):
    """The measured plain, with the small rise and fall a survey is too coarse for."""
    near = np.exp(-np.hypot(x, y) / 1500)
    return land(x, y) + near * (m.over(lump, x, y, 60) * 0.09 + m.over(swell, x, y, 420) * 0.28 - BASE)


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 9000, 450), np.geomspace(9050, 58000, 850)]), np.linspace(-1, 1, 1250), indexing="ij")
side = across * (ahead * 0.62 + 2)
z = ground(side, ahead)
sea = land.sea / 1.4 + z / 1.4  # its true height above the sea
fall = m.hollow(land, side, ahead, 220) / 40
turf = m.sheet("land", side, ahead, z, [("sea", sea / 6000), ("fall", np.clip(0.5 + fall * 0.5, 0, 1)), ("far", np.clip(ahead / 700, 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 9000) + 0.16 * m.over(small, side, ahead, 2100), 0, 1))])
p = m.Paint("land")
straw = p.mix(0.5, p.scan("withered_grass", "diff", 7), p.scan("withered_grass", "diff", 29, 0.8))
plain = p.ramp(p.number("blot"), (0.25, (0.150, 0.098, 0.036)), (0.5, (0.215, 0.150, 0.055)), (0.75, (0.120, 0.100, 0.036)))
plain = p.mix(1.0, plain, p.ramp(p.relief("withered_grass", 160, 0.3), (0.3, 0.7), (0.7, 1.15)), "MULTIPLY")
plain = p.mix(p.ramp(p.number("far"), (0.0, 0.2), (0.7, 0.95)), straw, plain)
crack, coarse = p.relief("marble_cliff_05", 700, 0.4), p.relief("marble_cliff_05", 2600, 1.1)
stone = p.mix(p.relief("marble_cliff_05", 1500, 2.0), (0.060, 0.046, 0.040, 1), (0.130, 0.105, 0.088, 1))
tall = p.sum("ADD", p.number("sea"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", crack, coarse), 1.0), 0.035))
slopes = p.mix(p.ramp(tall, (0.27, 0.0), (0.32, 1.0)), plain, (0.028, 0.036, 0.018, 1))
slopes = p.mix(p.ramp(tall, (0.50, 0.0), (0.62, 1.0)), slopes, (0.085, 0.072, 0.045, 1))
slopes = p.mix(p.ramp(tall, (0.66, 0.0), (0.76, 1.0)), slopes, stone)
ice = p.sum("ADD", tall, p.sum("MULTIPLY", p.sum("SUBTRACT", p.number("fall"), 0.5), 0.14))
ice = p.sum("ADD", ice, p.sum("MULTIPLY", p.sum("SUBTRACT", p.relief("marble_cliff_05", 260, 0.9), 0.5), 0.05))
slopes = p.mix(p.ramp(ice, (0.885, 0.0), (0.905, 1.0)), slopes, (0.80, 0.83, 0.88, 1))
p.put(slopes, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", p.ramp(p.number("sea"), (0.3, 0.0), (0.6, 0.7)))
bump.inputs["Distance"].default_value = 14
p.put(p.sum("ADD", crack, coarse), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- ripe grass
gold = dict(hue=0.495, sat=0.8, value=1.35, through=0.45, straw=(0.50, 0.345, 0.155))
blade = m.leaves("grass_medium_01", dry=0.85, tips=((0.62, 0.46, 0.27), 0.7, 0.45), **gold)
tuft = m.leaves("grass_medium_02", dry=0.8, **gold)
fresh = m.leaves("grass_medium_01", dry=0.2, hue=0.50, sat=0.9, value=1.6, straw=(0.55, 0.38, 0.13))


def grass(lod, thin, big):
    g = m.plants
    return lambda: [
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), fresh, 30 * thin, 1.2 * big, 2.6 * big, 0.9),
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), blade, 22 * thin, 1.4 * big, 2.4 * big, 0.5),
        (g("grass_medium_01", rf"01_tall_._LOD{lod}"), blade, 80 * thin, 1.4 * big, 2.7 * big, 0.5),
        (g("grass_medium_02", r"02_[de]$"), tuft, 14 * thin, 1.2 * big, 2.1 * big, 0.6),
    ]


m.carpet("grass", [(1.6, 9, 0.6, 3, grass(0, 1, 1)), (9, 50, 1.7, 3, grass(1, 0.8, 1)), (50, 200, 4, 2, grass(2, 0.4, 1.25)), (200, 1100, 12, 2, grass(2, 0.10, 2.0))], ground, EYE, HALF)

# ---- umbrella trees: a jacaranda's branches, spread flat as an acacia's are
wide_tree = kit.grab("jacaranda_tree", ["jacaranda_tree_LOD1"])
m.freshen(wide_tree, 0.49, 1.0, 1.5)
thorn = kit.grab("island_tree_02", ["island_tree_02_LOD1"])


def flat_trees(name, trees, x, y, size, squash):
    at = m.spread(name, trees, np.asarray(x, "f8"), np.asarray(y, "f8"), ground, size, None, 0.15, 0.0, 0.02)
    s = np.empty(len(x) * 3, "f4")
    a = at.data.attributes["size"].data
    a.foreach_get("vector", s)
    s = s.reshape(-1, 3) * [1, 1, squash]
    a.foreach_set("vector", s.astype("f4").ravel())


umbrella = kit.grab("island_tree_02", ["island_tree_02_LOD0"])
m.freshen(umbrella, 0.495, 0.95, 1.5)
flat_trees("big tree", umbrella, [21.0], [60.0], np.array([3.3]), 0.80)
flat_trees("second", wide_tree, [-58.0, -74.0, -128.0, 96.0, -22.0, 40.0], [150.0, 168.0, 290.0, 215.0, 330.0, 380.0], np.array([0.95, 0.75, 1.0, 0.9, 0.95, 0.9]), 0.68)
x, y = m.places(260, 5200, 40, HALF, 60)
want = 0.24 + 0.16 * m.over(blot, x, y, 2600) + 0.05 * m.over(small, x, y, 900) + np.clip((y - 1200) / 9000, 0, 0.2)
ok = rng.uniform(size=len(x)) < np.clip(want, 0.004, 0.5)
flat_trees("trees", wide_tree, x[ok], y[ok], rng.uniform(0.6, 1.05, ok.sum()), 0.62)
x, y = m.places(90, 5200, 30, HALF, 60)
want = 0.06 + 0.09 * m.over(blot, x + 700, y, 2600) + 0.06 * m.over(small, x, y, 600)
ok = rng.uniform(size=len(x)) < np.clip(want, 0.002, 0.4)
flat_trees("thorn trees", thorn, x[ok], y[ok], rng.uniform(0.8, 1.6, ok.sum()), 0.85)
bush = kit.grab("searsia_burchellii", [f"searsia_burchellii_{k}_LOD2" for k in ("large", "medium", "small")])
x, y = m.places(35, 3500, 22, HALF, 40)
want = 0.07 + 0.10 * m.over(small, x, y, 420) + 0.05 * m.over(blot, x, y, 1500)
ok = rng.uniform(size=len(x)) < np.clip(want, 0.003, 0.4)
m.spread("bushes", bush, x[ok], y[ok], ground, rng.uniform(0.5, 1.2, ok.sum()), None, 0.1, 0.0, 0.05)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", 62, 24, 3.4, (0.62, 0.76, 1), 0.22, stars=False)
else:
    m.photographed("evening_road_01_puresky", 58, 10, 8.5, (1, 0.66, 0.34), 0.36, clouds=64)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
