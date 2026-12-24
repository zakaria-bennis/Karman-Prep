"""Lone volcano: Mount Hood in Oregon from the west (US Geological Survey, 3 m, public domain), standing alone over
its forests, with scanned rock, snow, firs, heath and flowers (Poly Haven, CC0).

    python scripts/dev/heights-land.py hood 45.3735 -121.6959 15 6
    python scripts/dev/heights-land.py hood 45.3735 -121.6959 photo 2.5 -7300 1500 -4500 4500
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium grass_medium_01 grass_medium_02 periwinkle_plant wild_rooibos_bush
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_03 marble_cliff_05 snow_02 aerial_grass_rock gray_rocks aerial_rocks_04 wasteland_clouds_puresky kloppenheim_02_puresky
    for l in day night; do python scripts/dev/lone-volcano-scene.py $l /tmp/$l.exr 2560 1600 80; done
    python scripts/dev/heights-sky.py /tmp/day.exr /tmp/d.exr <16k>/wasteland_clouds_puresky.hdr 1.5 28 -110 6 0.30 1.02,0.95,1.02 0.7
    PLACE_STARS="45.4:87:18:0.045:-82" python scripts/dev/places/plate.py lone-volcano /tmp/d.exr /tmp/night.exr 1.8 1.5 28 1.7 1.9
    python scripts/dev/places/sky.py lone-volcano wasteland_clouds_puresky
"""
import importlib
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = 1.8, 1.5, 28.0
kit.start()
a, b = math.radians(267), math.radians(87)


def rolling(x, y, z):
    return z + (1 - smooth(100, 400, y)) * (0.4 * patches(x, y, 26, 3) + 0.12 * patches(x, y, 7, 4)) * smooth(0, 20, np.hypot(x, y))


land = h.Land("hood", 7000 * math.sin(a) + 60 * math.sin(b) + 80 * math.cos(b), 7000 * math.cos(a) + 60 * math.cos(b) - 80 * math.sin(b), 87, change=rolling)
print("feet", land.foot, "m above the sea")
seen = land.aerial("hood")


def snow(x, y, z, flat):
    """Above 0 it lies: glaciers and old snow in the gullies, more the higher it is, never on the ribs between."""
    up = land.above(z) + 60 * patches(x, y, 500, 1)
    lie = np.interp(flat, [0.40, 0.58, 0.74, 0.90], [-1.8, -0.6, 0.25, 1.1]) + np.clip(land.hollow(x, y, 26) / 5, -1.6, 1.6) + np.clip(land.hollow(x, y, 80) / 18, -1.3, 1.3)
    c = seen(x, y)
    # where the photograph from the air has it, white in the sun and blue in the shade
    white = np.maximum(smooth(0.34, 0.52, c[..., :3].min(-1)), smooth(1.5, 2.3, c[..., 2] / (c[..., 0] + 0.004))) * smooth(1650, 1850, up)
    return 0.7 * lie - 1.0 + 2.6 * white + 0.3 * patches(x, y, 120, 2) + np.interp(up, [1750, 2100, 2500, 3200], [-4.5, -1.3, 0.1, 0.9])


def tree_line(x, y, z):
    return 1 - smooth(1560, 1880, land.above(z) + 70 * patches(x, y, 260, 5) + 45 * patches(x, y, 80, 6))


def green(x, y, z, flat):
    """Leaves of any kind, as the infrared photograph finds them."""
    return smooth(0.62, 0.86, flat) * smooth(0.02, 0.16, seen(x, y)[..., 3])


p = h.true_rock("lava", (0.080, 0.070, 0.064), (0.175, 0.152, 0.134), (0.215, 0.125, 0.082), (0.23, 0.205, 0.182), stains=0.35, scale=0.7)
# ash and scree where it is less steep; needles and moss under the trees
ash = p.mix(p.ramp(p.noise(60, 8, 0.65, 40), 0.35, 0.65), (0.105, 0.092, 0.082), (0.195, 0.172, 0.150))
photo, there = p.above(land)
ash = p.mix(p.sum("MULTIPLY", 0.75, there), ash, p.tone(photo, 1.05, 1.15))
ash = p.mix(1.0, ash, p.ramp(p.noise(2.2, 8, 0.72, 41), 0.28, 0.70, 0.55, 1.25), "MULTIPLY")
c = p.mix(p.ramp(p.number("steep"), 0.34, 0.20), p.colour, ash)
moss = p.tone(p.mix(0.5, p.scan("aerial_grass_rock", "diff", 26), p.scan("aerial_grass_rock", "diff", 96, 1.3)), 0.6, 0.26, (0.92, 1.0, 0.70))
moss = p.mix(p.sum("MULTIPLY", 0.7, there), moss, p.tone(photo, 0.95, 1.05))
c = p.mix(p.ramp(p.sum("ADD", p.number("green"), p.sum("MULTIPLY", 0.8, p.sum("SUBTRACT", p.noise(12, 7, 0.68, 42), 0.5))), 0.36, 0.60), c, moss)
white = p.snowed(p.number("lie"), 0.60, 1.15)
old = p.mix(p.ramp(p.noise(70, 6, 0.6, 32), 0.35, 0.65), (0.60, 0.64, 0.69), (0.78, 0.80, 0.82))
p.finish(p.mix(white, c, old), p.blend(white, p.height, p.sum("MULTIPLY", 1.1, p.noise((9, 9, 60), 5, 0.58, 33))))
# lava lies in flows, one upon another, dipping away from the top; upright joints cut them into ribs
flows = h.split((62, 13.0, (0, -0.12, 1), 71), (23, 5.0, (0, -0.12, 1), 72), (8, 1.8, (0, -0.12, 1), 73), (90, 12.0, (1, 0.25, 0.05), 74), (31, 4.5, (1, -0.2, 0.05), 75), (11, 1.6, (1, 0.1, 0), 76), sway=12)
rock = ((6, "marble_cliff_05", 470), (3.5, "marble_cliff_01", 150))
sides = dict(rock=rock, blocks=((110, 5.0), (44, 4.5), (18, 2.6), (8, 1.3)), calm=flows, quiet=lambda x, y, z, flat: (1 - 0.85 * smooth(0.3, 1.8, snow(x, y, z, flat))) * (1 - 0.88 * smooth(0.06, 0.20, seen(x, y)[..., 3])), green=green, raw=0.08, face=-0.05, fill=0.01, more=lambda x, y, z, flat: [("lie", snow(x, y, z, flat))])
h.mountains(land, "forest", 240, 4200, HALF, p, eye=EYE, rows=2100, cols=2000, **sides)
h.mountains(land, "volcano", 4170, 10500, HALF, p, eye=EYE, rows=3000, cols=2400, **sides)

# ---- the slope we stand on: heath, grass and flowers
h.ground(land, "slope", 270, HALF, "aerial_grass_rock", 15, (0.7, 0.26), (0.85, 1.0, 0.72), 0.4)
blades = h.grasses()
h.recolour(blades, 1.05, 1.4, (0.88, 1.0, 0.56))
flowers = h.whole("periwinkle_plant")
h.recolour(flowers, 1.25, 1.5)
heath = h.whole("wild_rooibos_bush")
h.varied(heath, ((1.4, 1.5, (0.95, 0.20, 0.30)), (1.3, 1.1, (0.80, 0.13, 0.22)), (1.3, 1.5, (1.0, 0.36, 0.14)), (1.1, 1.0, (0.60, 0.70, 0.36))))
tufts = lambda x, y, z: np.clip(0.62 + 0.3 * patches(x, y, 8, 7), 0.05, 1)  # noqa: E731
bright = lambda x, y, z: smooth(0.5, 1.5, patches(x, y, 34, 8) + 0.4 * patches(x, y, 8, 18)) * 0.95  # noqa: E731
h.grow(land, "grass", blades, [1] * len(blades), 3, 60, 0.18, 0.7, 1.7, HALF, EYE, tufts, 0.4, 0.03, 0.1)
h.grow(land, "grass far", blades, [1] * len(blades), 60, 265, 0.5, 1.1, 2.4, HALF, EYE, tufts, 0.5, 0.03, 0.1)
straw = [o for o in h.whole("grass_medium_01") if "tall" in o.name] + [o for o in h.whole("grass_medium_02") if o.name.split(".")[0][-1] in "de"]
h.recolour(straw, 0.6, 1.8, (1.0, 0.92, 0.62))
h.grow(land, "tussocks", straw, [1, 1, 1, 2, 2], 5, 240, 0.58, 1.3, 3.0, HALF, EYE, lambda x, y, z: np.clip(0.32 + 0.38 * patches(x, y, 9, 14) + 0.2 * patches(x, y, 34, 15), 0, 0.95), 0.9, 0.05, 0.2)
h.grow(land, "flowers", flowers, [1] * len(flowers), 3, 60, 0.36, 0.8, 1.5, HALF, EYE, bright, 0.4, 0.02, 0.1)
h.grow(land, "flowers far", flowers, [1] * len(flowers), 60, 240, 0.8, 1.3, 2.4, HALF, EYE, bright, 0.4, 0.02, 0.1)
h.grow(land, "heath", heath, [1] * len(heath), 3, 240, 0.72, 0.6, 1.6, HALF, EYE, lambda x, y, z: smooth(0.2, 0.9, patches(x, y, 38, 9) + 0.4 * patches(x, y, 9, 19)) * 0.92, 0.5, 0.06, 0.1)
stones = h.boulders(0.25, 0.42, (1.0, 0.93, 0.88))
h.grow(land, "stones", stones, [1] * len(stones), 5, 200, 4.0, 0.2, 1.4, HALF, EYE, lambda x, y, z: smooth(0.5, 2.0, patches(x, y, 24, 10)) * 0.6, 1, 0.1, 0.3)
for k, (x, y, size, turn) in enumerate(((-4.2, 8.5, 1.5, 0.4), (-6.4, 12.5, 2.6, 2.2), (5.6, 10.0, 1.9, 5.0), (4.0, 7.6, 0.6, 3.1), (9.5, 19, 2.9, 0.9))):
    h.put(stones[k % len(stones)], x, y, land.at(x, y) - size * 0.16, size, turn, (0.05, 0.08))

if h.ONLY != "land":
    small = [o for o in h.whole("fir_sapling_medium") if o.name.split(".")[0][:-5].endswith(("m_a", "m_b", "m_c"))]
    sides = lambda x, y, z: 0.6 * smooth(0.30, 0.55, np.abs(x) / y) * smooth(-0.6, 0.8, patches(x, y, 30, 11))  # noqa: E731
    h.grow(land, "young firs", small, [1] * len(small), 48, 150, 4.5, 0.4, 1.1, HALF, EYE, sides, 8, 0.15)

    def age(x, y):
        """Old stands and young ones, a giant above the rest here and there, dwarfs towards the tree line."""
        n = h.rng.random(np.shape(x))
        old = np.clip(0.95 + 0.34 * patches(x, y, 190, 61) + 0.20 * patches(x, y, 45, 62), 0.35, 1.7)
        return old * np.where(n > 0.95, 1.5, np.where(n < 0.12, 0.5, 1.0)) * (0.45 + 0.55 * tree_line(x, y, land.at(x, y)))

    greens = ((0.75, 0.62, (0.80, 0.98, 0.78)), (0.62, 0.48, (0.84, 1.0, 0.88)), (0.85, 0.80, (0.94, 1.0, 0.66)), (0.70, 0.70, (0.98, 0.96, 0.70)))
    # the slope we stand on is open; the forest begins below it, and stands close: crown against crown, dark between
    clear = lambda x, y, z: np.maximum(smooth(330, 480, y), smooth(-35, -70, z)) + 0.5 * smooth(0.40, 0.55, x / y)  # noqa: E731

    def wood(x, y, z):
        s = land.steep(x, y, 9)
        c = seen(x, y)  # trees are dark and green from the air, meadows bright and green, slides and ash neither
        trees = smooth(0.04, 0.14, c[..., 3]) * (1 - smooth(0.055, 0.105, c[..., :3].mean(-1)))
        keep = 1.10 * trees + 0.03 - 0.8 * np.maximum(s - 0.9, 0)
        return np.clip(np.minimum(clear(x, y, z), 1) * tree_line(x, y, z) ** 0.6 * keep, 0, 0.98)

    kinds, share = h.varied(h.wild(h.thin(h.conifers(1), 0.6), 2), greens), [4] * 6 + [1] * 6
    h.slim(h.grow(land, "firs", kinds, share, 130, 700, 5.2, 0.45, 1.6, HALF, EYE, wood), 0.6, 1.1, age)
    kinds, share = h.varied(h.wild(h.thin(h.conifers(2), 0.3), 4, 1), greens), [16, 16, 16, 16, 1] * 3 + [4, 4, 4, 4, 1] * 3
    h.slim(h.grow(land, "far firs", kinds, share, 700, 3200, 5.4, 0.5, 1.6, HALF, EYE, wood), 0.6, 1.15, age)
    h.slim(h.grow(land, "farthest firs", kinds, share, 3200, 8000, 8.0, 0.7, 1.7, HALF, EYE, wood), 0.7, 1.2, age)

if h.light == "night":
    kit.sky("kloppenheim_02_puresky", 82, 28, 1.9, (0.80, 0.90, 1), 0.16)
else:
    kit.sky("wasteland_clouds_puresky", 128, 9, 7.0, (1, 0.57, 0.43), 0.55)
h.shoot(EYE, PITCH, HALF, clear=True)
