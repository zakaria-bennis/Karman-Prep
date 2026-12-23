"""The green hills: on a hillside among the round green hills of Sumadija, Serbia, on a May morning (measured land).

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/green-hills/CREDITS.md>
    python scripts/dev/places/assets.py 2k leafy_grass qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 8k rustig_koppie_puresky
    python scripts/dev/green-hills-scene.py day /tmp/day.exr 1920 1200 36      (then night)
"""
import importlib
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 1.7, -0.5, 27.0
kit.start()
land = m.Land(44.0955, 20.2484, 24.0, half=12000, soft=2.2, tall=1.5)
lump = m.soft(14, 3)
wild, blot, small = m.soft(16, 5), m.soft(9, 6), m.soft(5, 7)


def ground(x, y):
    return land(x, y) + np.exp(-np.hypot(x, y) / 200) * m.over(lump, x, y, 30) * 0.06


ahead, across = np.meshgrid(np.concatenate([np.geomspace(1.0, 400, 300), np.geomspace(404, 11500, 1100)]), np.linspace(-1, 1, 1200), indexing="ij")
side = across * (ahead * 0.63 + 3)
z = ground(side, ahead)
# slips, cattle steps and old gullies that a survey is too coarse for
z += np.clip((ahead - 150) / 500, 0, 1) * (m.over(wild, side, ahead + z, 1500) * 1.1 + m.over(small, side * 0.6, ahead + z * 2, 420) * 0.36 + m.over(small, side * 0.5, ahead + z * 3, 130) * 0.10)
damp = np.clip(m.hollow(land, side, ahead) / 7, -1, 1)
steep = np.clip((m.slope(land, side, ahead) - 8) / 18, 0, 1)
turf = m.sheet("land", side, ahead, z, [("damp", damp * 0.5 + 0.5), ("steep", steep), ("far", np.clip(ahead / 900, 0, 1)), ("wild", np.clip(0.5 + 0.28 * m.over(wild, side, ahead, 5200) + 0.12 * m.over(small, side, ahead, 1900), 0, 1))])
p = m.Paint("land")
one, two = p.scan("leafy_grass", "diff", 11), p.scan("leafy_grass", "diff", 47, 0.8)
blades = p.mix(0.5, one, two)
tone = p.ramp(p.number("wild"), (0.25, (0.066, 0.108, 0.013)), (0.5, (0.098, 0.140, 0.017)), (0.75, (0.150, 0.158, 0.027)))
tone = p.mix(p.ramp(p.number("damp"), (0.45, 0.0), (0.85, 1.0)), tone, (0.040, 0.082, 0.014, 1))
tone = p.mix(1.0, tone, p.ramp(p.relief("leafy_grass", 160, 0.3), (0.3, 0.74), (0.7, 1.12)), "MULTIPLY")
tone = p.mix(1.0, tone, p.ramp(p.relief("leafy_grass", 33, 1.3), (0.3, 0.72), (0.7, 1.15)), "MULTIPLY")
p.put(p.mix(p.ramp(p.number("far"), (0.0, 0.3), (0.7, 0.94)), blades, tone), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", 0.55)
bump.inputs["Distance"].default_value = 0.6
p.put(p.sum("ADD", p.relief("leafy_grass", 21), p.relief("leafy_grass", 75, 0.6)), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- grass on the slope at the eye's feet, and on across the nearest hills
green = dict(hue=0.512, sat=1.1, value=2.0, through=0.5)
blade, tuft = m.leaves("grass_medium_01", **green), m.leaves("grass_medium_02", dry=0.12, **green)
wide_blade = m.leaves("grass_bermuda_01", hue=0.508, sat=1.05, value=1.7)


def grass(lod, thin, big):
    g = m.plants
    return lambda: [
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), blade, 34 * thin, 1.1 * big, 1.9 * big),
        (g("grass_medium_01", rf"01_tall_._LOD{lod}"), blade, 75 * thin, 1.1 * big, 2.0 * big),
        (g("grass_medium_02", r"02_[cde]$"), tuft, 12 * thin, 0.9 * big, 1.6 * big, 0.5),
        (g("grass_bermuda_01", r"01_medium"), wide_blade, 50 * thin, 1.5 * big, 3.2 * big),
    ]


m.carpet("grass", [(1.2, 9, 0.6, 3, grass(0, 1, 1)), (9, 45, 1.7, 3, grass(1, 0.8, 1)), (45, 170, 5, 3, grass(2, 0.45, 1.2)), (170, 700, 11, 2, grass(2, 0.12, 1.9))], ground, EYE, HALF)


# ---- trees: a few alone, small woods in the hollows
def deciduous(level):
    return kit.grab("island_tree_01", [f"island_tree_01_LOD{level}"]) + kit.grab("island_tree_02", [f"island_tree_02_LOD{level}"])


def wood(x, y):
    """How much a spot wants trees: hollows, stream lines and north sides, in patches."""
    return m.hollow(land, x, y) / 9 + 0.75 * m.over(blot, x, y, 3600) + 0.3 * m.over(small, x, y, 1100) - 0.75


x, y = m.places(150, 6500, 8.5, HALF, 30)
want = wood(x, y)
ok = (rng.uniform(size=len(x)) < np.clip(want * 2.4, 0, 0.92)) | (rng.uniform(size=len(x)) < 0.0016)
x, y = x[ok], y[ok]
ok = m.seen(x, y, land, EYE, 14, 2)
x, y = x[ok], y[ok]
crowns = deciduous(1)
m.freshen(crowns, 0.52, 1.15, 3.0)
m.spread("trees", crowns, x, y, land, rng.uniform(1.8, 4.2, len(x)) * np.clip(0.75 + 0.3 * wood(x, y), 0.7, 1.15), [3, 2], 0.3, 0.0, 0.05)
# one stands alone on the near slope
alone = kit.grab("island_tree_01", ["island_tree_01_LOD0"])
m.freshen(alone, 0.51, 1.1, 1.9)
m.spread("alone", alone, np.array([19.5]), np.array([58.0]), ground, 2.5, None, 0.3, 0.0, 0.0)
bush = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abc"]) + kit.grab("searsia_burchellii", ["searsia_burchellii_medium_LOD2"])
m.freshen(bush, 0.525, 1.15, 2.1)
x, y = m.places(60, 4000, 9, HALF, 20)
ok = rng.uniform(size=len(x)) < np.clip(wood(x, y) * 1.2 + 0.1, 0.0008, 0.5)
x, y = x[ok], y[ok]
ok = m.seen(x, y, land, EYE, 4, 1)
m.spread("bushes", bush, x[ok], y[ok], land, rng.uniform(0.9, 2.0, ok.sum()), None, 0.2, 0.0, 0.05)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", -64, 22, 3.2, (0.62, 0.76, 1), 0.20, stars=False)
else:
    m.photographed("rustig_koppie_puresky", -64, 16, 6.0, (1, 0.82, 0.58), 1.5)
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
