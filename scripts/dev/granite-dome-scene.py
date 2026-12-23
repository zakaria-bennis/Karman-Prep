"""Granite dome: Half Dome in Yosemite from the high side, from the US Geological Survey's 1 m laser survey (public
domain). Its rock is drawn at true size: water stains a metre or two wide, seams of peeling shells, grain; with scanned
firs, pines and boulders (Poly Haven, CC0). It took the place of a glacier that could not be made to look real.

    python scripts/dev/heights-land.py halfdome 37.7460 -119.5332
    python scripts/dev/heights-land.py halfdome 37.7460 -119.5332 fine CA_YosemiteNP_2019_D19/11 -1500 2300 -1500 2000
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium pine_sapling_medium
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 aerial_ground_rock autumn_field_puresky kloppenheim_02_puresky
    for l in day night; do python scripts/dev/granite-dome-scene.py $l /tmp/$l.exr 2560 1600 192; done
"""
import importlib
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 25.0, 1.0, 20.0
kit.start()
land = h.Land("halfdome", 1951, 1219, 237)
root = f"{kit.ASSETS}/halfdome"
land.layers.append((np.load(f"{root}/fine.npy"), json.load(open(f"{root}/fine.json"))))
land.foot = 0.0
land.foot = land.at(0.0, 0.0)
print("feet", land.foot, "m above the sea")


def steep(x, y, d=5.0):
    return np.hypot(land.at(x + d, y) - land.at(x - d, y), land.at(x, y + d) - land.at(x, y - d)) / 2 / d


def hollow(x, y, d):
    """How far a spot lies below the ground around it: where soil gathers, and trees."""
    return sum(land.at(x + d * a, y + d * b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1), (0.7, 0.7), (-0.7, 0.7), (0.7, -0.7), (-0.7, -0.7))) / 8 - land.at(x, y)


def soil(x, y):
    """Where trees can stand: hollows, seams and shelves; never the dome itself."""
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    keep = 0.9 * hollow(x, y, 9) + 0.32 * hollow(x, y, 32) + 0.55 * patches(x, y, 95, 5) + 0.35 * patches(x, y, 28, 6) - 2.6 * np.maximum(steep(x, y) - 0.42, 0) + 0.32 + 0.35 * smooth(2600, 3300, y)
    crown = smooth(2390, 2450, land.above(land.at(x, y))) * smooth(560, 420, np.hypot(x - 60, y - 2300))
    return smooth(-0.15, 0.55, keep) * (1 - crown)


def shells(x, y, z, p, n):
    """Granite peels like an onion: broad smooth sheets that end in one sharp step."""
    out = 0
    for apart, deep, seed in ((58, 2.6, 27), (23, 1.2, 28), (9, 0.5, 29)):
        turn = z * 0.85 + 0.30 * x - 0.22 * y + apart * (0.9 * patches(x, y, apart * 5, seed) + 0.16 * patches(x, y, apart * 1.2, seed + 9))
        step = (turn / apart) % 1
        out = out + deep * (step - smooth(0.965, 1.0, step)) * smooth(0.1, 0.8, patches(x, y, apart * 6, seed + 20))
    return out * smooth(0.02, 0.2, 1 - n[..., 2])


def granite():
    p = h.Paint("granite")
    up = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Normal"]).outputs[2]
    wall = p.ramp(up, 0.90, 0.62)
    # the rock: gray crystals, paler where a sheet has lately gone, warmer where iron has run
    c = p.mix(p.ramp(p.noise(26, 8, 0.6, 1), 0.36, 0.64), (0.132, 0.128, 0.124), (0.238, 0.230, 0.219))
    c = p.mix(p.sum("MULTIPLY", 0.55, p.ramp(p.noise(70, 6, 0.6, 2), 0.50, 0.68)), c, (0.27, 0.215, 0.155))
    c = p.mix(p.sum("MULTIPLY", 0.6, p.ramp(p.noise((34, 34, 90), 7, 0.62, 3), 0.56, 0.68)), c, (0.36, 0.348, 0.332))
    # lichen and shade in every small pit
    c = p.mix(1.0, c, p.ramp(p.noise(2.6, 10, 0.72, 4), 0.30, 0.66, 0.52, 1.28), "MULTIPLY")
    c = p.mix(1.0, c, p.ramp(p.noise(0.45, 6, 0.7, 5), 0.25, 0.75, 0.72, 1.25), "MULTIPLY")
    # water: thin black threads and broad gray ones, straight down, from where a seam lets it out
    from_seam = p.ramp(p.noise((48, 48, 70), 5, 0.6, 6), 0.36, 0.54, 0.25, 1.0)
    thin = p.ramp(p.noise((5.5, 5.5, 260), 7, 0.70, 7), 0.45, 0.53)
    broad = p.ramp(p.noise((24, 24, 520), 6, 0.62, 8), 0.44, 0.58)
    wet = p.sum("MULTIPLY", wall, p.sum("MULTIPLY", from_seam, p.sum("MAXIMUM", p.sum("MULTIPLY", 0.92, thin), p.sum("MULTIPLY", 0.80, broad))))
    c = p.mix(wet, c, (0.040, 0.042, 0.046))
    pale = p.sum("MULTIPLY", wall, p.sum("MULTIPLY", 0.4, p.ramp(p.noise((5.5, 5.5, 190), 5, 0.6, 9), 0.56, 0.66)))
    c = p.mix(pale, c, (0.40, 0.385, 0.36))
    # seams between the shells, and the upright joints that cut them
    seam = p.sum("MULTIPLY", p.ramp(p.noise(80, 4, 0.5, 10), 0.50, 0.62), p.cracks((120, 120, 40), 0.6, 11, 26.0))
    joint = p.sum("MULTIPLY", p.ramp(p.noise(55, 4, 0.5, 12), 0.54, 0.64), p.cracks((26, 26, 150), 0.35, 13, 7.0))
    small = p.sum("MULTIPLY", p.ramp(p.noise(22, 4, 0.5, 14), 0.54, 0.66), p.cracks(9.0, 0.16, 15, 4.0))
    split = p.sum("MAXIMUM", p.sum("MAXIMUM", seam, joint), p.sum("MULTIPLY", 0.8, small))
    c = p.mix(p.sum("MULTIPLY", 0.86, split), c, (0.030, 0.029, 0.027))
    # gravel, needles and thin soil on what is nearly level
    scan = p.scan("aerial_ground_rock", "diff", 14)
    duff = p.mix(0.5, p.tone(scan, 0.7, 0.42, (1.0, 0.92, 0.80)), (0.085, 0.066, 0.046))
    c = p.mix(p.number("soil"), c, duff)
    height = p.sum("ADD", p.sum("MULTIPLY", 0.9, p.noise(3.2, 9, 0.68, 16)), p.sum("MULTIPLY", 0.35, p.noise(0.6, 5, 0.65, 17)))
    height = p.sum("SUBTRACT", height, p.sum("MULTIPLY", 0.9, split))
    bump = p.node("ShaderNodeBump", 0.75, 0.85)
    p.put(height, bump.inputs["Height"])
    p.set(Base_Color=c, Roughness=0.82, Normal=bump.outputs[0])
    return p


paint = granite()
more = lambda x, y, z, flat: [("soil", soil(x, y) * smooth(0.62, 0.86, flat))]  # noqa: E731
sides = dict(raw=1.0, face=0.0, more=more, calm=shells, fill=0.01)
near = dict(sides, rock=((0.9, "marble_cliff_05", 60), (0.4, "marble_cliff_03", 17)))
h.mountains(land, "ridge", 60, 1500, HALF, paint, rows=2400, cols=2300, **near)
h.mountains(land, "dome", 1492, 2720, HALF, paint, rows=3000, cols=2600, **dict(sides, rock=((0.7, "marble_cliff_05", 70), (0.35, "marble_cliff_01", 24))))
h.mountains(land, "valley", 2690, 14000, HALF, paint, rows=2400, cols=1900, **dict(sides, rock=((5, "marble_cliff_03", 420), (2.5, "marble_cliff_01", 190))))
h.mountains(land, "range", 13900, 50000, HALF, paint, rows=800, cols=1500, **dict(sides, rock=((16, "marble_cliff_03", 1300),)))

if h.ONLY != "land":
    greens = ((0.75, 0.62, (0.80, 0.98, 0.78)), (0.62, 0.48, (0.86, 1.0, 0.86)), (0.85, 0.78, (0.94, 1.0, 0.66)))
    young = [o for o in h.whole("fir_sapling_medium") if o.name.split(".")[0][:-5].endswith(("m_a", "m_b", "m_c"))]
    firs, pines = h.conifers(1, ("fir",)), h.conifers(1, ("pine",))
    wood = lambda x, y, z: np.clip(1.5 * soil(x, y) ** 1.3 - 0.02, 0, 0.98)  # noqa: E731
    mid = h.dyed(firs, greens) + h.dyed(pines, greens[:2])
    share = [3] * (3 * len(firs)) + [2] * (2 * len(pines))
    h.slim(h.grow(land, "firs", mid, share, 70, 1250, 4.0, 0.35, 1.25, HALF, EYE, wood, 22, 0.6), 0.55, 0.85)
    h.grow(land, "young firs", h.dyed(young, greens[:2]), [1] * (2 * len(young)), 60, 700, 4.6, 0.3, 1.4, HALF, EYE, lambda x, y, z: wood(x, y, z) * 0.5, 6, 0.2)
    far = h.dyed(h.conifers(2, ("fir",)), greens) + h.dyed(h.conifers(2, ("pine",)), greens[:2])
    h.slim(h.grow(land, "far firs", far, share, 1250, 4200, 5.0, 0.4, 1.2, HALF, EYE, wood, 22, 0.8), 0.6, 0.9)
    h.slim(h.grow(land, "farthest firs", far, share, 4200, 13000, 9.5, 0.8, 1.6, HALF, EYE, wood, 22, 0.8), 0.7, 1.0)
    stones = h.boulders(0.22, 0.62, (1.0, 0.98, 0.95))
    lie = lambda x, y, z: smooth(0.75, 0.45, steep(x, y)) * smooth(-0.6, 1.6, patches(x, y, 34, 40)) * 0.7  # noqa: E731
    h.grow(land, "boulders", stones, [1] * len(stones), 60, 1400, 4.4, 0.5, 2.8, HALF, EYE, lie, 2, 0.25, 0.5)
    h.grow(land, "blocks", stones, [1] * len(stones), 1400, 2700, 7.0, 1.5, 5.5, HALF, EYE, lie, 3, 0.6, 0.5)

if h.light == "night":
    kit.sky("kloppenheim_02_puresky", 74, 27, 1.9, (0.80, 0.90, 1), 0.16)
else:
    kit.sky("autumn_field_puresky", 78, 31, 5.4, (1, 0.93, 0.82), 0.55)
h.shoot(EYE, PITCH, HALF, clear=True)
