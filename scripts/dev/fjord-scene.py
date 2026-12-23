"""The fjord: Geirangerfjord in Norway, from the bend high above its end, after rain. Measured land (Kartverket's 10 m model
through AWS Terrain Tiles); scanned rock, moss, grass and trees (Poly Haven, CC0). public/places/fjord/CREDITS.md

    for l in day night; do python scripts/dev/fjord-scene.py $l /tmp/fjord/$l.exr 1920 1200 48; done
    python scripts/dev/lakes-plate.py fjord /tmp/fjord eye=426 pitch=-6.5 half=33 dusk=1 stars=0.4 day=1.95 night=0.46 soften=2.4
"""
import importlib
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 426.0, -6.5, 33.0

source = lakes.fine_tiles("geiranger-wide", 6.55, 61.98, 7.45, 62.25)
land = lakes.Land(source, 62.1186, 7.19418, 266, 0, 15000, 22000, near=-40, cell=9, smooth=1.7, shape=lambda z, x, y: lakes.drowned(z, z < 1.5, 9))
land.snows(1230, spread=600, more=0.04)
land.woods(660, steep=32, clumps=0.55, fade=260)
GRASS = (0.7, 0.24, (0.80, 1.0, 0.74))
paint = lakes.range_paint(0.42, (0.92, 0.98, 1.05), grass=GRASS, low=((0.006, 0.009, 0.004), (0.022, 0.028, 0.011)), wet=0.8)
lakes.hills(land, 26, 21500, 0.74, fine, 1.2, 1700, 2400).data.materials.append(paint)

pick = [7, 7, 7, 1, 1, 1]
near = lakes.trees(1)
lakes.tone(near, 0.72, 1.05, (0.80, 0.96, 0.96))  # wet and dark after the rain
lakes.grow("near", land, near, pick, 34, 700, 4.3, 0.55, 1.3, EYE, 0.7, most=0.97, full=5)
far = lakes.trees(2)
lakes.grow("middle", land, far, pick, 700, 3200, 4.6, 0.6, 1.3, EYE, 0.7, most=0.98, full=11)
lakes.grow("far", land, far, pick, 3200, 7500, 8.5, 0.8, 1.5, EYE, 0.7, most=0.97, full=5)

# waterfalls: down the steepest way from hanging valleys on the measured cliff
p = lakes.Paint("fall")
p.body.inputs["Base Color"].default_value = (0.80, 0.84, 0.88, 1)
p.body.inputs["Roughness"].default_value = 0.6
gy, gx = np.gradient(land.z, land.cell)
count = 0
for x0, y0, wide in ((900, 3050, 9), (985, 3090, 6), (1065, 3130, 7), (1500, 2350, 5)):
    way = [(x0, y0)]
    for _ in range(420):
        x, y = way[-1]
        dx, dy = (float(land.at(g, np.array([x]), np.array([y]))[0]) for g in (gx, gy))
        steep = np.hypot(dx, dy) + 1e-6
        if land.at(land.z, np.array([x]), np.array([y]))[0] < 2 or steep < 0.12:
            break
        way.append((x - dx / steep * 5, y - dy / steep * 5))
    if len(way) < 30:
        continue
    way = np.array(way)
    z = land.at(land.z, way[:, 0], way[:, 1]) + 5
    grow = wide * (0.45 + 0.9 * np.linspace(0, 1, len(way))) * (0.8 + 0.35 * lakes.soft(len(way), (6, 2), 3 + count))
    side = np.stack([-grow, grow]) * 0.5
    lakes.sheet("fall", way[:, 0] + side, np.stack([way[:, 1]] * 2) - 4, np.stack([z] * 2)).data.materials.append(p.m)
    count += 1
print("waterfalls", count)

# where one stands: a mossy ledge
rocks = lakes.rocks("rock_moss_set_01", "rock_moss_set_02")
lakes.tone(rocks, 0.6, 0.55, (0.95, 1.0, 1.0))
for k, (x, y, down, size, turn) in enumerate((
    (-5.6, 7.4, 5.0, 3.4, 0.3), (-3.6, 6.2, 4.3, 1.5, 1.9), (-8.4, 9.5, 5.0, 4.0, 4.0), (-0.4, 5.6, 4.0, 0.7, 2.8),
    (3.9, 6.0, 4.2, 1.2, 5.3), (6.0, 7.6, 4.9, 3.0, 0.9), (8.6, 9.8, 5.2, 4.2, 3.3),
)):  # fmt: skip
    lakes.place(rocks[k * 5 % len(rocks)], x, y, EYE - down, size, turn)
# a few small broad-leaved trees among the firs
leafy = kit.grab("tree_small_02", ["tree_small_02_LOD0"])[0]
lakes.tone([leafy], 0.8, 0.85, (0.92, 1.0, 0.86))
for x, y, size, turn in ((3.2, 12.5, 1.05, 0.4), (9.6, 15.5, 1.35, 2.2), (-5.8, 13.0, 0.9, 4.0), (6.4, 19.0, 1.3, 5.1)):
    lakes.place(leafy, x, y, float(land.at(land.z, np.array([x]), np.array([y]))[0]) - 0.2, size, turn)
earth, ledge_x, ledge_y, ledge = lakes.ledge(EYE, 3.45, 7.2, fine=fine)
p = lakes.Paint("ledge")
soil = p.node("ShaderNodeHueSaturation", None, 0.8, 0.20, 1.0, p.scan("aerial_grass_rock", "diff", 9.0)).outputs[0]
p.put(p.mix(1.0, soil, (0.75, 0.95, 0.6, 1), "MULTIPLY"), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
earth.data.materials.append(p.m)
n = 60000
i = rng.integers(0, ledge_x.size, n)
grass, often = lakes.grasses()
lakes.tone(grass, 1.0, 1.15, (0.95, 1.0, 0.8))
kit.scatter("grass", grass, np.stack([ledge_x.ravel()[i] + rng.uniform(-0.1, 0.1, n), ledge_y.ravel()[i] + rng.uniform(-0.1, 0.1, n), ledge.ravel()[i] - 0.02], -1), rng.uniform(0.7, 1.5, n), often, 0.2)

FJORD = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.3, (0.1, 0.3, 0.3)), (1.0, 0.0)), own=((0.0, 0.0), (0.3, (0.004, 0.026, 0.026)), (1.0, (0.003, 0.018, 0.022))))
lakes.deep(lakes.plain("floor", (0.1, 0.1, 0.1), look=FJORD), 24000)
lakes.lake(waves=((23.0, 0.3, 0.006), (71.0, -0.4, 0.006), (260.0, 0.15, 0.003)), rough=(0.05, 0.085), calm=0.55, gust=1.0, streak=(700, 1500), far=26000)

if light == "night":
    kit.sky("belfast_sunset_puresky", 15, 3, 0.0, (1, 0.6, 0.4), 0.9)
else:
    kit.sky("kloofendal_overcast_puresky", -104, 32, 11.0, (1, 0.86, 0.68), 0.5)
kit.render(*picture, EYE, PITCH, HALF)
lakes.memory()
