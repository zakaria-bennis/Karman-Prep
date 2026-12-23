"""The fjord: Geirangerfjord in Norway, from the bend high above its end, after rain. Measured land (Kartverket's 10 m model
through AWS Terrain Tiles); scanned rock, moss, grass and trees (Poly Haven, CC0). public/places/fjord/CREDITS.md

    for l in day night; do python scripts/dev/fjord-scene.py $l /tmp/fjord/$l.exr 1920 1200 48; done
    python scripts/dev/lakes-plate.py fjord /tmp/fjord eye=426 pitch=-6.5 half=33 dusk=1 stars=0.4
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 426.0, -6.5, 33.0

source = lakes.fine_tiles("geiranger-wide", 6.55, 61.98, 7.45, 62.25)
land = lakes.Land(source, 62.1186, 7.19418, 266, 0, 15000, 22000, near=-40, cell=9, smooth=0.8, shape=lambda z, x, y: np.where(z < 1.5, -25, z))
land.snows(1420, spread=700, more=-0.02)
land.woods(620, steep=46, clumps=0.34, fade=260)
GRASS = ((0.030, 0.046, 0.014), (0.072, 0.092, 0.030))
paint = lakes.range_paint(0.30, (0.92, 0.98, 1.05), grass=GRASS)
lakes.hills(land, 26, 21500, 0.74, fine, 1.0, 1700, 1900).data.materials.append(paint)

pick = [3, 3, 3, 2, 2, 2]
lakes.grow("near", land, lakes.trees(1), pick, 60, 700, 7.5, 0.5, 1.1, EYE, 0.7, most=0.6)
far = lakes.trees(2)
lakes.grow("middle", land, far, pick, 700, 3200, 9.0, 0.6, 1.2, EYE, 0.7, most=0.8)
lakes.grow("far", land, far, pick, 3200, 7500, 14.0, 0.8, 1.5, EYE, 0.7, most=0.85)

# waterfalls: down the steepest way from hanging valleys on the measured cliff
p = lakes.Paint("fall")
p.body.inputs["Base Color"].default_value = (0.80, 0.84, 0.88, 1)
p.body.inputs["Roughness"].default_value = 0.6
gy, gx = np.gradient(land.z, land.cell)
count = 0
for x0, y0, wide in ((900, 3050, 9), (985, 3090, 6), (1065, 3130, 7), (1160, 3165, 5), (-1350, 3000, 6), (1500, 2350, 5)):
    way = [(x0, y0)]
    for _ in range(420):
        x, y = way[-1]
        dx, dy = float(land.at(gx, x, y)), float(land.at(gy, x, y))
        steep = np.hypot(dx, dy) + 1e-6
        if land.at(land.z, x, y) < 2 or steep < 0.12:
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
rocks = [o for n in ("rock_moss_set_01", "rock_moss_set_02") for o in kit.grab(n, [f"{n}_rock{k:02d}" for k in (range(1, 7) if n[-1] == "1" else range(7, 14))])]
for o in rocks:
    co = np.empty(len(o.data.vertices) * 3, "f4")
    o.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    o.data.vertices.foreach_set("co", ((co - [*((co.min(0) + co.max(0)) / 2)[:2], co.min(0)[2]]) / np.ptp(co, 0).max()).astype("f4").ravel())
    o.data.update()
for k, (x, y, down, size, turn) in enumerate((
    (-4.6, 6.2, 4.0, 4.6, 0.3), (-2.0, 5.2, 4.0, 2.6, 1.9), (-7.4, 9.0, 4.6, 5.0, 4.0), (0.6, 5.0, 4.1, 2.0, 2.8),
    (3.0, 5.4, 4.2, 2.4, 5.3), (5.6, 7.0, 4.2, 4.4, 0.9), (8.0, 9.6, 5.0, 4.8, 3.3), (1.8, 6.6, 4.9, 2.8, 1.2), (-0.8, 6.8, 5.0, 3.0, 4.6),
)):  # fmt: skip
    lakes.place(rocks[k * 5 % len(rocks)], x, y, EYE - down, size, turn)
ledge_x, ledge_y = np.meshgrid(np.linspace(-14, 14, 160), np.linspace(1.5, 13, 80))
ledge = EYE - 3.45 - 0.09 * (ledge_y - 3) - np.clip(ledge_y - 7.2 - 0.05 * ledge_x**2, 0, 9) * 1.1 + 0.16 * lakes.soft(ledge_x.shape, (12, 5, 2), 6)
earth = lakes.sheet("ledge", ledge_x, ledge_y, ledge)
p = lakes.Paint("ledge")
p.put(p.scan("aerial_grass_rock", "diff", 9.0), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
earth.data.materials.append(p.m)
n = 2600
i = rng.integers(0, ledge_x.size, n)
grass = kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tiny_c", "tiny_d", "tiny_e", "tiny_f")])
kit.scatter("grass", grass, np.stack([ledge_x.ravel()[i] + rng.uniform(-0.1, 0.1, n), ledge_y.ravel()[i] + rng.uniform(-0.1, 0.1, n), ledge.ravel()[i] - 0.02], -1), rng.uniform(0.7, 1.5, n), [1] * len(grass), 0.2)

FJORD = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.3, (0.1, 0.3, 0.3)), (1.0, 0.0)), own=((0.0, 0.0), (0.3, (0.006, 0.040, 0.040)), (1.0, (0.005, 0.034, 0.040))))
lakes.deep(lakes.plain("floor", (0.1, 0.1, 0.1), look=FJORD), 24000)
lakes.lake(waves=((23.0, 0.3, 0.012), (71.0, -0.4, 0.012), (260.0, 0.15, 0.006)), rough=(0.10, 0.17), calm=0.47, gust=1.4, streak=(700, 1500), far=26000)

if light == "night":
    kit.sky("belfast_sunset_puresky", -6, 3, 0.0, (1, 0.6, 0.4), 0.9)
else:
    kit.sky("kloofendal_overcast_puresky", 48, 30, 2.2, (1, 0.90, 0.76), 1.0)
kit.render(*picture, EYE, PITCH, HALF)
lakes.memory()
