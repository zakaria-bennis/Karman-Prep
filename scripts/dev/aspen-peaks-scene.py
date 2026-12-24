"""Aspen peaks: Mount Sneffels in Colorado at the end of September, its gray teeth over hills of golden aspen and dark
spruce, first snow on its ledges (US Geological Survey, 1 m laser survey and aerial photographs, public domain). Every
wood stands where the photograph from the air has one: aspen where it is light green, spruce where it is dark. Crowns,
grass and stones are scans (Poly Haven, CC0).

    python scripts/dev/heights-land.py sneffels 38.0037 -107.7923 14 12
    python scripts/dev/heights-land.py sneffels 38.0037 -107.7923 fine CO_SanLuisJuanMiguel_2020_D20/13 -4300 2200 -1800 7700
    python scripts/dev/heights-land.py sneffels 38.0037 -107.7923 photo 2 -4300 2200 -1800 7700
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 shrub_02 grass_medium_01 grass_medium_02 wild_rooibos_bush
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    python scripts/dev/places/assets.py 4k marble_cliff_05 aerial_rocks_02 aerial_grass_rock kloofendal_48d_partly_cloudy_puresky kloppenheim_02_puresky
    for l in day night; do python scripts/dev/aspen-peaks-scene.py $l /tmp/$l.exr 2560 1600 80; done
"""
import importlib
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
h = importlib.import_module("heights-kit")
kit, smooth, patches = h.kit, h.smooth, h.patches
EYE, PITCH, HALF = float(os.environ.get("EYE", 14)), 4.2, 14.5
kit.start()
land = h.Land("sneffels", float(os.environ.get("EAST", -2600)), float(os.environ.get("NORTH", 7600)), float(os.environ.get("FACE", 162.5)))
land.finer("sneffels")
seen = land.aerial("sneffels")


def snow(x, y, z, flat):
    """The first snow: only high up, on true ledges and in gullies."""
    up = land.above(z) + 60 * patches(x, y, 500, 1)
    lie = np.interp(flat, [0.40, 0.55, 0.72, 0.90], [-1.8, -0.6, 0.5, 0.9]) + np.clip(land.hollow(x, y, 9) / 2.2, -1.4, 1.6) + np.clip(land.hollow(x, y, 32) / 9, -1.2, 1.4)
    return lie + 0.3 * patches(x, y, 120, 2) + np.interp(up, [3350, 3650, 3950, 4300], [-4.5, -1.5, 0.0, 0.5])


def green(x, y, z, flat):
    return smooth(0.55, 0.80, flat) * smooth(0.03, 0.15, seen(x, y)[..., 3])


p = h.true_rock("tuff", (0.110, 0.102, 0.096), (0.225, 0.208, 0.190), (0.235, 0.160, 0.110), (0.29, 0.268, 0.240), stains=0.5, scale=0.6)
photo, there = p.above(land)
scree = p.mix(1.0, p.mix(there, (0.17, 0.155, 0.14), p.tone(photo, 0.95, 1.0)), p.ramp(p.noise(2.4, 8, 0.72, 41), 0.28, 0.70, 0.60, 1.25), "MULTIPLY")
c = p.mix(p.ramp(p.number("steep"), 0.36, 0.20), p.colour, scree)
# the meadows have ripened: straw and rust, with a little green left in the wet
turf = p.tone(p.mix(0.5, p.scan("aerial_grass_rock", "diff", 26, 0.3), p.scan("aerial_grass_rock", "diff", 92, 1.3)), 0.9, 0.42, (1.0, 0.82, 0.42))
turf = p.mix(p.ramp(p.noise(46, 6, 0.65, 42), 0.42, 0.64, 0.0, 0.7), turf, p.tone(turf, 1.0, 0.8, (1.0, 0.62, 0.40)))
c = p.mix(p.ramp(p.sum("ADD", p.number("green"), p.sum("MULTIPLY", 0.8, p.sum("SUBTRACT", p.noise(9, 7, 0.68, 43), 0.5))), 0.36, 0.60), c, turf)
white = p.snowed(p.number("lie"), 0.60, 1.2)
p.finish(p.mix(white, c, (0.78, 0.80, 0.83)), p.blend(white, p.height, p.sum("MULTIPLY", 0.8, p.noise(5, 5, 0.55, 33))))
# the survey has the great forms; what it rounds off is added: upright joints and the flows it is built of
teeth = h.split((40, 4.0, (1, 0.25, 0.08), 91), (15, 1.9, (1, -0.2, 0.05), 92), (6, 0.8, (1, 0.1, 0), 93), (34, 2.6, (0.12, 0, 1), 94), (12, 1.1, (0.12, 0, 1), 95), sway=10)
sides = dict(rock=((1.4, "marble_cliff_05", 520), (1.6, "aerial_rocks_02", 86)), blocks=((40, 1.4), (15, 1.4), (7, 0.9)), calm=teeth, green=green, raw=0.12, face=-0.05, fill=0.01,
             quiet=lambda x, y, z, flat: 1 - 0.9 * green(x, y, z, flat), more=lambda x, y, z, flat: [("lie", snow(x, y, z, flat))])  # fmt: skip
h.mountains(land, "hills", 170, 5200, HALF, p, eye=EYE, rows=2100, cols=1900, **sides)
h.mountains(land, "peak", 5180, 9600, HALF, p, eye=EYE, rows=3000, cols=2300, **sides)
h.mountains(land, "behind", 9560, 30000, HALF, p, eye=EYE, rows=1000, cols=1500, **sides)

# ---- the slope at our feet: ripe grass and scrub oak turned red
h.ground(land, "slope", 200, HALF, "aerial_grass_rock", 13, (0.9, 0.36), (1.0, 0.82, 0.42), 0.4)
blades = h.grasses()
h.recolour(blades, 0.95, 1.7, (1.0, 0.84, 0.42))
tufts = lambda x, y, z: np.clip(0.75 + 0.25 * patches(x, y, 7, 7), 0.1, 1)  # noqa: E731
h.grow(land, "grass", blades, [1] * len(blades), 14, 90, 0.17, 0.8, 1.9, HALF, EYE, tufts, 0.4, 0.03, 0.14)
h.grow(land, "grass far", blades, [1] * len(blades), 90, 420, 0.42, 1.3, 2.6, HALF, EYE, tufts, 0.6, 0.04, 0.12)

if h.ONLY != "land":
    oak = h.varied(h.whole("wild_rooibos_bush"), ((1.4, 1.5, (1.0, 0.24, 0.12)), (1.3, 1.3, (0.95, 0.38, 0.14)), (1.2, 1.1, (0.75, 0.55, 0.22))))
    drifts = lambda x, y, z: smooth(0.1, 0.9, patches(x, y, 30, 12) + 0.4 * patches(x, y, 8, 13)) * 0.9  # noqa: E731
    h.grow(land, "scrub oak", oak, [1] * len(oak), 16, 420, 1.2, 0.9, 2.8, HALF, EYE, drifts, 0.8, 0.06, 0.12)

    def wood(x, y):
        """How surely trees stand here, and which: 1 is all aspen, 0 all spruce."""
        k = seen(x, y)
        lum = k[..., :3].mean(-1)
        trees = smooth(0.02, 0.10, k[..., 5]) * np.maximum(smooth(0.16, 0.30, k[..., 4]), 1 - smooth(0.035, 0.060, lum))
        light = smooth(0.17, 0.28, k[..., 5] + 0.035 * patches(x, y, 160, 20) + 0.015 * patches(x, y, 45, 21))
        high = land.above(land.at(x, y)) + 60 * patches(x, y, 260, 5)
        return trees * (1 - smooth(3480, 3620, high)), light * (1 - smooth(3150, 3350, high))

    def aspen(x, y, z):
        trees, light = wood(x, y)
        return np.clip(1.1 * trees * light, 0, 0.97)

    def spruce(x, y, z):
        trees, light = wood(x, y)
        return np.clip(1.05 * trees * (1 - light) + 0.03 * trees, 0, 0.95)

    def age(x, y):
        """A stand is one plant and one age: whole stands are tall or low; a giant spruce here and there."""
        n = h.rng.random(np.shape(x))
        return np.clip(1.0 + 0.24 * patches(x, y, 150, 6) + 0.14 * patches(x, y, 40, 7), 0.5, 1.5) * np.where(n > 0.93, 1.35, np.where(n < 0.15, 0.7, 1.0))

    slim = h.aspens(((0.72, 0.50, 0.040), (0.68, 0.36, 0.030), (0.74, 0.57, 0.065), (0.70, 0.45, 0.035), (0.58, 0.50, 0.070)))
    late = h.aspens(((0.30, 0.34, 0.050), (0.52, 0.44, 0.055), (0.20, 0.27, 0.045)))

    def green_yet(x, y):
        """A stand turns all at once, and some are weeks behind the others."""
        return smooth(0.55, 0.95, patches(x, y, 230, 31) + 0.25 * patches(x, y, 60, 32))
    greens = ((0.75, 0.55, (0.80, 0.98, 0.80)), (0.60, 0.42, (0.86, 1.0, 0.92)), (0.80, 0.68, (0.92, 1.0, 0.70)))
    near = h.varied(h.wild(h.conifers(1, ("fir",)), 3, 1, 0.05, 0.16), greens)
    far = h.varied(h.wild(h.thin(h.conifers(2, ("fir",)), 0.4), 4, 1, 0.05, 0.16), greens)
    for name, start, end, apart in (("near", 340, 1500, 4.3), ("mid", 1500, 4000, 5.2), ("far", 4000, 7500, 7.0)):
        big = apart / 4.3
        for kinds, which in ((slim, lambda x, y, z: aspen(x, y, z) * (1 - green_yet(x, y))), (late, lambda x, y, z: aspen(x, y, z) * green_yet(x, y))):
            h.slim(h.grow(land, name + " aspens", kinds, [1] * len(kinds), start, end, apart, 0.85 * big**0.5, 1.5 * big**0.5, HALF, EYE, which, 12, 0.8, 0.05), 0.85 * big**0.5, 1.25 * big**0.5, age)
        kinds, share = (near, [6, 6, 6, 1] * 3) if start < 1000 else (far, [8, 8, 8, 8, 1] * 3)
        h.slim(h.grow(land, name + " spruces", kinds, share, start, end, apart * 1.15, 0.45 * big**0.5, 1.25 * big**0.5, HALF, EYE, spruce, 20, 0.6), 0.85, 1.35, age)

if h.light == "night":
    kit.sky("kloppenheim_02_puresky", 70, 30, 2.0, (0.98, 1.0, 0.98), 0.12)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 78, 24, 6.2, (1, 0.82, 0.60), 0.45)
h.shoot(EYE, PITCH, HALF, clear=True)
