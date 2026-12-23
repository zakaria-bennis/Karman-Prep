"""The glacier lagoon: Hooker Lake under Aoraki / Mount Cook, New Zealand, with ice adrift. Measured land (Land Information
New Zealand's 8 m model through AWS Terrain Tiles); scanned rock and gravel (Poly Haven, CC0). The ice has the shapes of
scanned boulders and cliffs. public/places/glacier-lagoon/CREDITS.md

    for l in day night; do python scripts/dev/glacier-lagoon-scene.py $l /tmp/lagoon/$l.exr 1920 1200 48; done
    python scripts/dev/lakes-plate.py glacier-lagoon /tmp/lagoon eye=2.3 pitch=6 half=33 dusk=1 stars=0 day=1.4 night=0.42 soften=0.8
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import map_coordinates

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
kit, rng, Paint = lakes.kit, lakes.rng, lakes.Paint
light, picture, fine = lakes.begin()
EYE, PITCH, HALF = 2.3, 6.0, 33.0

source = lakes.fine_tiles("cook", 169.95, -43.80, 170.32, -43.48)


def lagoon(z, x, y):
    return lakes.drowned(z, (z < 1.5) | ((y < 90) & (np.abs(x) < 70)), 8, 0.5)


land = lakes.Land(source, -43.6872, 170.1036, 14, 874.5, 8000, 14500, near=-80, cell=8, smooth=0.7, tall=1.12, shape=lagoon)
land.snows(760, spread=800, steep=47, more=0.22)
lakes.hills(land, 60, 14000, 0.76, fine, 1.0, 1700, 1700).data.materials.append(lakes.range_paint(0.33, (0.93, 0.98, 1.06), grass=(0.45, 0.50, (1.05, 0.98, 0.84)), scale=0.8))

MILK = dict(
    left=((0.0, (1.0, 1.0, 1.0)), (0.03, (0.72, 0.80, 0.78)), (0.1, (0.20, 0.28, 0.28)), (0.25, 0.0), (1.0, 0.0)),
    own=((0.0, 0.0), (0.03, (0.030, 0.052, 0.052)), (0.1, (0.075, 0.150, 0.155)), (0.25, (0.085, 0.185, 0.200)), (1.0, (0.080, 0.180, 0.200))),
)
# the shore: grey gravel the glacier ground, wet at the edge
wander = lakes.soft(4096, (130, 45, 15), 2)


def edge(x):
    sides = np.clip((np.abs(x - 1.5) - 5) / 9, 0, 1)
    return 8.2 + 0.7 * np.interp((x + 60) * 30, np.arange(4096), wander) + 7.0 * sides**1.4


def bed(x, y):
    q = y - edge(x)
    return np.where(q < 0, -q * 0.085, np.maximum(-0.07 * q - 0.004 * q * q, -9.0))


pebble = lakes.height_picture("ganges_river_pebbles")
y, across = np.meshgrid(1 / np.linspace(1 / 3.6, 1 / 80, int(1100 * fine)), np.linspace(-1, 1, int(1500 * fine)), indexing="ij")
x = across * (y * 0.8 + 1.5)
patch = np.clip(0.5 + lakes.soft((512, 512), (9,), 3) * 0.8, 0, 1)
which = map_coordinates(patch, [y * 9 % 512, x * 9 % 512], order=1, mode="wrap")
rise = lakes.lay(pebble, x, y, 1.5) * which + lakes.lay(pebble, x * 0.8 + y * 0.6, y * 0.8 - x * 0.6, 2.3) * (1 - which)
gravel = lakes.sheet("gravel", x, y, bed(x, y) + (rise - 0.5) * 0.06, [("which", which)])
p = Paint("gravel")
c = p.mix(p.number("which"), p.scan("ganges_river_pebbles", "diff", 2.3, 0.6435, False), p.scan("ganges_river_pebbles", "diff", 1.5, 0, False))
p.put(p.node("ShaderNodeHueSaturation", None, 0.35, 0.62, 1.0, c).outputs[0], p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.8
lakes.wetted(p, look=MILK, colour=1.0, value=0.8)
gravel.data.materials.append(p.m)
lakes.deep(p.m, 14000)
small = lakes.stones("rock_07", look=MILK) + lakes.stones("rock_09", look=MILK) + lakes.stones("namaqualand_boulder_05", look=MILK)
n = 3800
sy = 1 / rng.uniform(1 / 30, 1 / 4, n)
sx = rng.uniform(-1, 1, n) * (sy * 0.8 + 1)
size = 0.05 + 0.42 * rng.uniform(size=n) ** 5
kit.scatter("stones", small, np.stack([sx, sy, bed(sx, sy) - size * 0.12], -1), size, [1] * len(small), 0.3)
big = lakes.stones("boulder_01", look=MILK) + lakes.stones("namaqualand_boulder_04", look=MILK)
for k, (px, py, s, turn) in enumerate(((-6.8, 9.8, 1.7, 0.3), (-9.2, 13.5, 2.6, 2.0), (7.9, 10.6, 1.3, 4.0), (10.6, 15.0, 2.4, 5.2), (-4.6, 8.0, 0.6, 1.0))):
    lakes.place(big[k % 2], px, py, float(bed(np.array(px), np.array(py))) - s * 0.15, s, turn)

# the ice: scanned shapes, clear and blue inside, white where the sun has worked on it, with the glacier's own dirt in bands
shapes = lakes.rocks("boulder_01", "namaqualand_boulder_02", "namaqualand_boulder_03", "namaqualand_boulder_04", "coast_rocks_05", "namaqualand_boulder_06")
for o in shapes:
    for m in {m for m in o.data.materials if m and not m.get("ice")}:
        m["ice"] = True
        p = Paint("", m)
        b = p.body
        scan = b.inputs["Base Color"].links[0].from_socket
        dark = p.node("ShaderNodeRGBToBW", scan).outputs[0]
        where = p.node("ShaderNodeNewGeometry")
        level = p.node("ShaderNodeSeparateXYZ", where.outputs["Position"]).outputs[2]
        up = p.node("ShaderNodeSeparateXYZ", where.outputs["Normal"]).outputs[2]
        band = p.node("ShaderNodeTexNoise", None, None, 1.0, 5.0)
        flat = p.node("ShaderNodeMapping", where.outputs["Position"])
        flat.inputs["Scale"].default_value = (0.12, 0.12, 1.1)
        p.put(flat.outputs[0], band.inputs["Vector"])
        dirt = p.sum("MULTIPLY", p.ramp(band.outputs[0], (0.50, 0.0), (0.63, 0.85)), p.ramp(dark, (0.10, 1.0), (0.45, 0.2)))
        ice = p.mix(p.ramp(up, (0.15, 0.0), (0.75, 1.0)), (0.52, 0.71, 0.80, 1), (0.84, 0.88, 0.91, 1))
        ice = p.mix(p.ramp(level, (0.0, 1.0), (0.45, 0.0)), ice, (0.42, 0.62, 0.69, 1))
        p.put(p.mix(dirt, ice, (0.10, 0.105, 0.11, 1)), b.inputs["Base Color"])
        b.inputs["Subsurface Weight"].default_value = 0.7
        b.inputs["Subsurface Radius"].default_value = (0.45, 0.80, 1.0)
        b.inputs["Subsurface Scale"].default_value = 0.7
        for key, v in (("Roughness", 0.32), ("IOR", 1.31), ("Metallic", 0.0)):
            for k in list(b.inputs[key].links):
                p.t.links.remove(k)
            b.inputs[key].default_value = v
for k, px, py, s, sunk, turn, lean in (
    (4, -15.0, 44.0, 15.0, 0.20, 0.4, (0.10, 0.15)), (2, 21.0, 62.0, 19.0, 0.22, 2.6, (0.0, -0.12)), (0, 5.5, 31.0, 4.2, 0.24, 1.0, (0.2, 0.1)), (5, -5.0, 78.0, 9.0, 0.26, 3.9, (0.1, 0.0)),
    (1, 40.0, 125.0, 24.0, 0.15, 0.9, (0.12, 0.1)), (4, -48.0, 135.0, 30.0, 0.20, 4.4, (0.0, 0.2)), (3, 8.0, 170.0, 20.0, 0.26, 5.5, (0.1, 0.1)), (2, -12.0, 260.0, 38.0, 0.24, 2.0, (0.05, 0.1)),
    (0, 74.0, 300.0, 40.0, 0.2, 3.0, (0.2, 0.0)), (5, -120.0, 330.0, 42.0, 0.24, 0.2, (0.0, 0.1)), (0, -3.2, 19.5, 1.5, 0.30, 4.0, (0.3, 0.2)), (3, 12.5, 26.0, 2.6, 0.30, 2.0, (0.1, 0.3)),
):  # fmt: skip
    lakes.place(shapes[k], px, py, -s * sunk, s, turn, lean)
# the crumbs: in loose drifts where the wind has pushed them, most of them small, a few flat floes
n = 5200
py = 13 * (650 / 13) ** rng.uniform(size=n)
px = rng.uniform(-0.7, 0.7, n) * py
drift = map_coordinates(lakes.soft((300, 300), (14, 5, 2), 21), [np.log(py) * 62 % 300, px / py * 60 % 300], order=1, mode="wrap")
keep = drift > 1.15 + 0.5 * rng.uniform(size=n)
px, py = px[keep], py[keep]
size = (0.05 + 1.0 * rng.uniform(size=len(px)) ** 7) * np.clip(py / 34, 0.6, 7)
kit.scatter("bits", shapes, np.stack([px, py, -size * 0.31], -1), size, [1] * len(shapes), 0.5)

# stones fallen from the walls, down to the water
drop = lakes.rocks("namaqualand_boulder_02", "namaqualand_boulder_04", "coast_rocks_05", "boulder_01")
lakes.tone(drop, 0.25, 0.55, (0.94, 0.98, 1.05))
n = 16000
y = 100 * (2600 / 100) ** rng.uniform(size=n)
x = rng.uniform(-0.75, 0.75, n) * y
h = land.at(land.z, x, y)
keep = (h > 1.5) & (h < 420) & (land.at(land.slant, x, y) < 37)
x, y, h = x[keep], y[keep], h[keep]
size = 0.8 + 9 * rng.uniform(size=len(x)) ** 6
kit.scatter("fallen", drop, np.stack([x, y, h - size * 0.2], -1), size, [1] * len(drop), 0.3)

lakes.lake(waves=((2.4, 0.3, 0.0030), (8.0, -0.4, 0.0028), (37.0, 0.15, 0.0014)), rough=(0.012, 0.060), calm=0.50, gust=1.8, streak=(260, 80), far=14000)

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", 150, 6, 0.0, (1, 0.6, 0.5), 0.55)
else:
    kit.sky("kloofendal_overcast_puresky", 75, 28, 4.2, (1, 0.93, 0.84), 0.8)
kit.render(*picture, EYE, PITCH, HALF)
lakes.memory()
