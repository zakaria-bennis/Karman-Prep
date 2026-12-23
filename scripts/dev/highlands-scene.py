"""The highlands: heather and wet rock under Buachaille Etive Mor, Glen Coe, on a clearing day in August (measured land).

    python scripts/dev/places/assets.py 1k <the plants named in public/places/highlands/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 lichen_rock leafy_grass rock_moss_set_01 rock_moss_set_02 qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 8k table_mountain_1_puresky
    python scripts/dev/highlands-scene.py day /tmp/day.exr 1920 1200 36      (then night)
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
EYE, PITCH, HALF = 1.25, 5.2, 29.0
kit.start()
land = m.Land(56.6555, -4.862, 236.0, zoom=12, half=15000, soft=0.7, tall=1.18)
lump, swell, blot, small = m.soft(12, 3), m.soft(28, 4), m.soft(9, 6), m.soft(5, 7)


def ground(x, y):
    """The measured moor, with the hags and hummocks a survey is too coarse for."""
    near = np.exp(-np.hypot(x, y) / 420)
    return land(x, y) + near * (m.over(lump, x, y, 34) * 0.16 + m.over(swell, x, y, 120) * 0.7 - BASE)


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
cliff = m.crags()
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 900, 350), np.geomspace(905, 4200, 900), np.geomspace(4230, 13000, 150)]), np.linspace(-1, 1, 1350), indexing="ij")
side = across * (ahead * 0.66 + 2)
z = ground(side, ahead)
steep = np.clip((m.slope(land, side, ahead, 30) - 27) / 17, 0, 1) * np.clip((ahead - 700) / 500, 0, 1)
rough = m.craggy(cliff, side, ahead, z, ((1700, 20), (700, 7), (290, 2.8), (120, 1.3)))
z += steep * rough
# hummocks, burns and old turf across the lower slopes
streak = 0.6 * m.over(small, side, ahead * 0.10 + 900, 900) + 0.5 * m.over(m.soft(4, 31), side + ahead * 0.05, ahead * 0.13, 1500)  # water runs down it
z += (1 - steep) * np.clip((ahead - 300) / 600, 0, 1) * (streak * 1.3 + m.over(small, side, ahead, 900) * 0.6)
scree = np.clip((m.slope(land, side, ahead, 60) - 19) / 9, 0, 1) * np.clip(streak * 0.8 + 0.25, 0, 1)
turf = m.sheet("land", side, ahead, z, [("scree", scree), ("steep", np.clip(steep + 0.018 * steep * rough, 0, 1)), ("blot", np.clip(0.5 + 0.24 * m.over(blot, side, ahead * 0.4, 3400) + 0.12 * streak + 0.10 * m.over(small, side, ahead, 900), 0, 1)), ("far", np.clip(ahead / 500, 0, 1))])
p = m.Paint("land")
fine, crack, coarse = p.relief("marble_cliff_05", 31, 2.1), p.relief("marble_cliff_05", 85, 0.4), p.relief("marble_cliff_05", 260, 1.1)
stone = p.tone(p.mix(0.5, p.scan("lichen_rock", "diff", 24, 0.3), p.scan("marble_cliff_05", "diff", 160, 1.3)), 0.5, 0.6, 0.60)
stone = p.mix(0.85, stone, p.ramp(p.sum("ADD", p.sum("MULTIPLY", coarse, 0.5), p.sum("MULTIPLY", crack, 0.5)), (0.36, 0.28), (0.62, 1.0)), "MULTIPLY")
moor = p.ramp(p.number("blot"), (0.22, (0.058, 0.036, 0.034)), (0.42, (0.066, 0.052, 0.024)), (0.6, (0.080, 0.072, 0.024)), (0.8, (0.070, 0.078, 0.022)))
moor = p.mix(1.0, moor, p.ramp(p.relief("leafy_grass", 26, 0.3), (0.3, 0.78), (0.7, 1.12)), "MULTIPLY")
moor = p.mix(1.0, moor, p.ramp(p.relief("marble_cliff_05", 310, 1.3), (0.3, 0.66), (0.7, 1.15)), "MULTIPLY")
loose = p.mix(p.relief("marble_cliff_05", 13, 0.7), (0.050, 0.047, 0.046, 1), (0.135, 0.125, 0.118, 1))
moor = p.mix(p.ramp(p.sum("ADD", p.number("scree"), p.sum("MULTIPLY", p.sum("SUBTRACT", fine, 0.5), 0.8)), (0.45, 0.0), (0.7, 0.9)), moor, loose)
gate = p.ramp(p.number("steep"), (0.03, 0.0), (0.2, 1.0))
edge = p.sum("ADD", p.number("steep"), p.sum("MULTIPLY", gate, p.sum("MULTIPLY", p.sum("SUBTRACT", p.sum("ADD", crack, fine), 1.0), 0.5)))
bare = p.ramp(edge, (0.42, 0.0), (0.66, 1.0))
p.put(p.mix(bare, moor, stone), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.85, 0.25
bump = p.node("ShaderNodeBump", p.sum("ADD", 0.06, p.sum("MULTIPLY", bare, 0.9)))
bump.inputs["Distance"].default_value = 1.9
p.put(p.sum("ADD", p.sum("ADD", crack, coarse), p.sum("MULTIPLY", fine, 0.5)), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- the moor at the eye's feet: heather, deer grass, moss between
HEATHER, FADED = (0.40, 0.19, 0.33), (0.40, 0.25, 0.29)
heather = m.leaves("wild_rooibos_bush", hue=0.52, sat=0.9, value=1.5, through=0.25, tips=(HEATHER, 0.95, 0.34))
pale = m.leaves("wild_rooibos_bush", hue=0.52, sat=0.8, value=1.4, through=0.25, tips=(FADED, 0.8, 0.40))
sedge = m.leaves("grass_medium_02", dry=0.45, hue=0.505, sat=0.95, value=1.8, straw=(0.50, 0.36, 0.14))
blade = m.leaves("grass_medium_01", dry=0.3, hue=0.508, sat=0.95, value=1.5, straw=(0.46, 0.34, 0.14))


def heath(lod, thin, big):
    g, f = m.plants, min(lod, 3)
    bush = g("wild_rooibos_bush", rf"bush_[a-e]_LOD{f}$" if f else r"bush_[a-e]$")
    return lambda: [(bush, heather, 13 * thin, 0.42 * big, 0.85 * big, 0.7), (bush, pale, 5 * thin, 0.4 * big, 0.75 * big, 0.6)]


def grass(lod, thin, big):
    g, f = m.plants, min(lod, 2)
    return lambda: [
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{f}"), blade, 62 * thin, 1.0 * big, 1.9 * big),
        (g("grass_medium_01", rf"01_tall_._LOD{f}"), blade, 30 * thin, 1.0 * big, 1.6 * big),
        (g("grass_medium_02", r"02_[cde]$"), sedge, 26 * thin, 0.9 * big, 1.5 * big, 0.5),
    ]


def gentle(x, y):
    """Patches lie flat: on steep rock they would hang in the air."""
    return (y < 600) | (m.slope(land, x, y, 30) < 33)


def heathery(x, y):
    near = m.over(blot, x, y, 95) * 0.7 + m.over(small, x, y, 40) * 0.5
    return np.where(y < 300, near, -m.over(blot, x, y * 0.4, 3400))


m.carpet("grass", [(1.1, 8, 0.6, 3, grass(0, 1, 1)), (8, 40, 1.6, 3, grass(1, 0.8, 1)), (40, 160, 3.6, 2, grass(2, 0.45, 1.2)), (160, 700, 10, 2, grass(2, 0.12, 1.9)), (700, 2300, 22, 2, grass(2, 0.018, 3.6))], ground, EYE, HALF, gentle)
m.carpet("heather", [(1.3, 9, 0.7, 3, heath(0, 1, 1)), (9, 45, 1.6, 3, heath(1, 0.9, 1)), (45, 170, 3.2, 2, heath(3, 0.55, 1.15)), (170, 800, 8, 2, heath(3, 0.12, 1.9)), (800, 2300, 22, 2, heath(3, 0.020, 3.4))], ground, EYE, HALF, lambda x, y: (heathery(x, y) > 0.05) & gentle(x, y))


# ---- rocks left by the ice
def stones(asset, only="LOD0|^(?!.*LOD)"):
    """Scanned stones a metre across, sitting on the ground."""
    import re

    with bpy.data.libraries.load(f"{kit.ASSETS}/{asset}/{asset}.blend") as (there, _):
        names = [n for n in there.objects if re.search(only, n)]
    found = [o for o in kit.grab(asset, names) if o.type == "MESH"]
    for o in found:
        co = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3) * np.array(o.scale)
        a, b = co.min(0), co.max(0)
        o.data.vertices.foreach_set("co", ((co - [*((a + b) / 2)[:2], a[2]]) / max(b - a)).astype("f4").ravel())
        o.data.update()
        o.scale, o.rotation_euler, o.parent = (1, 1, 1), (0, 0, 0), None
    return found


rocks = stones("rock_moss_set_01") + stones("rock_moss_set_02")
print(len(rocks), "rocks", [o.name for o in rocks][:20])
x, y = m.places(6, 900, 9, HALF, 5)
ok = rng.uniform(size=len(x)) < np.clip(0.10 - 0.05 * heathery(x, y), 0.01, 0.2)
x, y = x[ok], y[ok]
m.spread("rocks", rocks, x, y, ground, 0.5 + 1.9 * rng.uniform(size=len(x)) ** 3, None, 0.12, 0.6, 0.1)
for k, (x, y, size, turn) in enumerate(((-3.6, 6.6, 1.9, 0.4), (-5.6, 9.4, 2.6, 2.0), (4.7, 7.4, 1.7, 1.2), (7.9, 13.0, 3.0, 4.0), (-1.4, 12.5, 0.9, 3.0))):
    o = rocks[k * 3 % len(rocks)].copy()
    o.location, o.scale, o.rotation_euler = (x, y, float(ground([x], [y])[0]) - size * 0.12), (size,) * 3, (0.05, 0.06, turn)
    bpy.context.scene.collection.objects.link(o)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", 98, 24, 3.4, (0.62, 0.76, 1), 0.22, stars=False)
else:
    m.photographed("table_mountain_1_puresky", 98, 21, 5.4, (1, 0.84, 0.64), 1.05, clouds=-68)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
