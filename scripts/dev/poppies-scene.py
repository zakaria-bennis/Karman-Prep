"""Orange poppies over whole hills: the Antelope Valley in California in a wet spring, late in the day, and after sunset. The land is
measured (US Geological Survey, one metre survey), its colours seen by a satellite in the great bloom; the poppies and lupines are grown (deserts-poppy.py), the grass and the
soil are scans (Poly Haven, CC0). public/places/poppies/CREDITS.md names what it is made of.

    python scripts/dev/deserts-kit.py land poppies
    python scripts/dev/places/assets.py 2k grass_medium_01 grass_medium_02 grass_bermuda_01
    python scripts/dev/places/assets.py 4k dry_ground_rocks sandy_gravel_02 aerial_grass_rock
    for l in day night; do python scripts/dev/poppies-scene.py $l /tmp/poppies/poppies-$l.exr 2560 1600 192; done
    python scripts/dev/poppies-plate.py /tmp/poppies/poppies-day.exr /tmp/poppies/poppies-night.exr
"""
import importlib
import os
import sys

import numpy as np
from scipy.sparse import csc_matrix, diags
from scipy.sparse.linalg import spsolve

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "3.6:1.5:25").split(":"))
kit.start()
SPOT = (373000, 3841500, 200)
# The California Aqueduct winds along these hills, dead level: seen from here its banks are lines drawn with a ruler, and its
# cuts dark patches with corners. The view is of the hills as they were before it: its bed is filled in from both sides.
CANAL = [
    (369806, 3841434), (369806, 3841354), (369966, 3841174), (370066, 3841034), (370206, 3840874), (370306, 3840694),
    (370426, 3840626), (370586, 3840702), (370766, 3840634), (371006, 3840586), (371246, 3840614), (371406, 3840602),
    (371466, 3840494), (371506, 3840314), (371586, 3840246), (371766, 3840274), (371966, 3840154), (372166, 3840006),
    (372326, 3840034), (372526, 3839914), (372686, 3839734), (372746, 3839634), (372926, 3839534), (373146, 3839374),
    (373166, 3839034), (372966, 3838834), (372686, 3838734), (372486, 3838594), (372426, 3838314), (372346, 3838154),
    (372206, 3837954),
]


def by_canal(reach=62):
    """How much of the survey round Antelope Valley is the canal's, 0 to 1, on the survey's own grid."""
    import cv2

    z, west, north, step = whole(PLACE)
    line = np.array([((e - west) / step - 0.5, (north - n) / step - 0.5) for e, n in CANAL], "f4").round().astype("i4")
    out = np.zeros(z.shape, "u1")
    cv2.polylines(out, [line], False, 1, thickness=int(2 * reach / step))
    return desert.gaussian_filter(out.astype("f4"), 3)


def filled(name):
    """The survey without the canal: what lies on both sides runs on through it, with slow folds of its own."""
    z, west, north, step = whole(name)
    if name != PLACE:
        return z, west, north, step
    hole = np.isnan(z)
    z = np.where(hole, np.nanmin(z), z)
    gone = np.pad((by_canal() > 0.3)[1:-1, 1:-1], 1)
    at = -np.ones(z.shape, "i8")
    at[gone] = np.arange(gone.sum())
    rows, cols = np.nonzero(gone)
    left, right, known = [], [], np.zeros(len(rows))
    for down, over in ((0, 1), (0, -1), (1, 0), (-1, 0)):  # every point the mean of its four neighbours: no step at the edge
        beside = at[rows + down, cols + over]
        inside = beside >= 0
        left.append(np.flatnonzero(inside)), right.append(beside[inside])
        known += np.where(inside, 0, z[rows + down, cols + over])
    left, right = np.concatenate(left), np.concatenate(right)
    n = len(rows)
    fill = z.astype("f8")
    fill[gone] = spsolve(diags([4.0], [0], (n, n), "csc") - csc_matrix((np.ones(len(left)), (left, right)), (n, n)), known)
    folds = desert.soft((1024, 1024), 7, 21, 2.2)[np.arange(z.shape[0])[:, None] % 1024, np.arange(z.shape[1])[None] % 1024]
    out = fill + folds * np.clip(desert.gaussian_filter(gone.astype("f4"), 5) * 2 - 1, 0, 1)
    return np.where(hole, np.nan, out).astype("f4"), west, north, step


PLACE, whole = "poppies", desert.survey
desert.survey = filled


class Hills(desert.Land):
    """The survey, and on it the small unevenness of a field that no survey keeps."""

    def __init__(self, *spot):
        self.swell = desert.soft((512, 512), 9, 4)
        super().__init__(*spot)

    def at(self, x, y):
        near = np.clip((400 - np.hypot(x, y)) / 300, 0, 1)
        low = desert.map_coordinates(self.swell, [np.asarray(y) / 0.7 % 512, np.asarray(x) / 0.7 % 512], order=3, mode="grid-wrap")
        run = np.clip((np.hypot(x, y) - 500) / 500, 0, 1)
        a, b = (desert.map_coordinates(self.swell, [np.asarray(y) / m % 512, np.asarray(x) / m % 512], order=1, mode="grid-wrap") for m in (9.0, 3.4))
        c = desert.map_coordinates(self.swell, [np.asarray(y) / 2.6 % 512, np.asarray(x) / 2.6 % 512], order=3, mode="grid-wrap")  # hollows and low swells
        return super().at(x, y) + (0.06 * low + 0.34 * c) * near - run * (3.0 * np.exp(-((a / 0.22) ** 2)) + 1.1 * np.exp(-((b / 0.3) ** 2)))  # rills the survey is too coarse for


land = Hills("poppies", *SPOT)
fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(8, 500, int(1200 * fine)), np.geomspace(502, 12000, int(1400 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.52 + 2)
z = land.at(x, y) - (y / 1000) ** 2 * 0.067
slow = desert.soft((1024, 1024), 11, 3)


def flow(seed, metres, stretch=1.0, turn=0.0):
    """Slow unevenness over the land, about -1 to 1, in patches about `metres` across."""
    c, s = np.cos(turn), np.sin(turn)
    return lambda x, y: desert.map_coordinates(slow, [((y * c + x * s) / metres * 22 + seed * 137) % 1024, ((x * c - y * s) / metres / stretch * 22 + seed * 71) % 1024], order=1, mode="grid-wrap")


wide, middle, small, tiny = flow(1, 420, 2.2, 0.3), flow(2, 60, 2.0, -0.2), flow(3, 9, 1.6, 0.4), flow(4, 1.4)


def blooms(x, y):
    """How thick each stands, 0 to 1: poppies in sheets that break up at their edges, lupines in drifts of their own,
    yellow goldfields between them."""
    afar = np.clip((np.hypot(x, y) - 40) / 200, 0, 1)
    v = 0.66 - 0.12 * afar + 0.62 * afar * wide(x, y) + 0.48 * middle(x, y) + 0.46 * (1 - 0.4 * afar) * small(x, y) + 0.22 * (1 - afar) * tiny(x, y)
    poppy = np.clip(v / 0.8, 0, 1)
    # lupines stand in loose drifts that run away from the one who looks, wide here and thin there, torn, with poppies in them:
    # seen from this low, one that lay across the plain would be a stripe drawn with a ruler
    bent = x + 9 * middle(x, y) + 4 * small(x, y), y + 14 * flow(9, 80)(x, y)
    blue = flow(5, 40, 3.2, 1.05)(*bent) + 0.80 * flow(10, 15, 2.0, 0.8)(*bent) + 0.55 * small(x, y) + 0.45 * tiny(x, y)
    blue = np.clip((blue - 0.86) / 0.9, 0, 1) * 0.85
    gold = np.clip((flow(6, 90, 2.6, -0.4)(x, y) + 0.3 * small(x, y) - 0.75) / 0.5, 0, 1) * (1 - blue)
    return poppy * (1 - 0.85 * blue) * (1 - 0.6 * gold), blue, gold


steep = land.slope(x, y, 10)
e, n = land.spot(x, y)
turned = (land.at(x + 8, y) - land.at(x - 8, y)) / 16  # one side of a hill has more of them than the other
poppy, blue, gold = blooms(x, y)
gold = gold * (1 - 0.75 * np.clip((y - 250) / 200, 0, 1))  # or it shines as a stripe at the foot of the hills
hill = np.clip((y - 520 - 90 * wide(x, y)) / 420, 0, 1)
poppy = np.clip(poppy * (1 - hill) + hill * poppy * np.clip(0.85 + 2.4 * turned, 0.12, 1.2), 0, 1)
afar = np.clip((np.hypot(x, y) - 25) / 120, 0, 1)
colours = np.array([(0.66, 0.175, 0.014), (0.135, 0.125, 0.27), (0.56, 0.41, 0.055)])
torn = flow(7, 26, 1.8, 0.6)(x, y) * 0.5 + flow(8, 9)(x, y) * 0.4  # on the hills too no colour ends in a clean line
poppy = np.clip(poppy + hill * 0.45 * torn, 0, 1) * (1 - 0.25 * hill)
blue, gold = np.clip(blue + hill * (0.6 * torn - 0.45), 0, 1), np.clip(gold + hill * (0.6 * torn - 0.30), 0, 1)
kinds = np.stack([poppy, blue * (1 - 0.7 * hill), gold], -1)
fleck = 0.5 + 0.30 * np.stack([flow(k, 13 if k < 14 else 13, 1.0, k)(x, y) + 0.8 * flow(k, 5.5, 1.0, 2 * k)(x, y) for k in (11, 12, 13)], -1)
sharp = np.clip(kinds + 0.9 * (fleck - 0.55), 0, 1) ** 2.5 * 1.4  # on the hills every patch is of one flower, with a torn edge
kinds = kinds * (1 - hill[..., None]) + sharp * np.array((1.15, 0.45, 1.0)) * hill[..., None]
carpet = np.clip(kinds.sum(-1), 0, 1)
tint = (kinds @ colours) / (kinds.sum(-1, keepdims=True) + 1e-4)
# the hills as they were on 14 April 2019, in the great bloom: the satellite's colours its
# green folds and bare crests; where it was brightest there our flowers stand thickest
true_ = importlib.import_module("deserts-truth").Seen("poppies").colour(land, x, y)
water = desert.map_coordinates(by_canal(80), [(3850000 - n) / 4 - 0.5, (e - 366000) / 4 - 0.5], order=1, mode="nearest")[..., None]
true_ = true_ + water * (np.stack([desert.gaussian_filter(true_[..., k] * (1 - water[..., 0]), (40, 80)) / (desert.gaussian_filter(1 - water[..., 0], (40, 80)) + 1e-3) for k in range(3)], -1) - true_)
grey = true_ @ np.array((0.3, 0.6, 0.1))
around_ = desert.gaussian_filter(grey, (14, 30))
true_ = true_ * (np.clip(grey, 0.72 * around_, 1.18 * around_) / np.maximum(grey, 1e-3))[..., None]  # the canal's concrete is left out, and dark plots with corners
grey = true_ @ np.array((0.3, 0.6, 0.1))
vivid = np.clip((true_[..., 0] - true_[..., 2]) / (true_[..., 0] + true_[..., 2] + 0.02), 0, 1)
part = hill > 0.5
low_, high_ = np.percentile(vivid[part], (25, 92))
vivid = np.clip((vivid - low_) / (high_ - low_), 0, 1.2)
bush = np.clip(grey / (np.percentile(grey[part], 45)), 0.15, 1.9)
tint = tint * (1 - 0.38 * np.clip((y - 350) / 200, 0, 1))[..., None]  # plants stand in each other's shade, too far off to draw them
carpet = carpet * (1 - hill) + hill * np.clip(carpet * (0.50 + 0.80 * vivid) * np.clip(1.6 * bush - 0.75, 0, 1), 0, 0.9)
tint = tint * (1 + hill[..., None] * (np.clip(bush, 0.5, 1.4)[..., None] - 1) * 0.6)
grassy = true_ * np.array((1.05, 0.98, 0.64)) * 1.05
ground = desert.sheet("ground", x, y, z, [("true", np.clip(grassy, 0, 1)), ("carpet", carpet * (0.15 + 0.85 * afar)), ("tint", tint), ("lush", np.clip(0.55 + 0.35 * middle(x, y) + 0.3 * small(x, y), 0, 1)), ("far", afar), ("hill", hill)])
p = desert.Paint("ground")
soil = p.mix(0.5, p.shade(p.scan("dry_ground_rocks", "diff", 2.0), 0.495, 0.85, 0.78), p.shade(p.scan("sandy_gravel_02", "diff", 1.5, 0.8), 0.5, 0.85, 0.75))
speck = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value, speck.inputs["Roughness"].default_value = 0.9, 9.0, 0.82
blades = p.ramp(p.shade(p.scan("aerial_grass_rock", "diff", 13, 0.4), 0.5, 0.0, 1.0), (0.05, 0.5), (0.40, 1.4))
turf = p.mix(1.0, p.mix(p.ramp(speck.outputs[0], (0.38, 0.0), (0.62, 1.0)), (0.075, 0.120, 0.028), (0.19, 0.205, 0.060)), blades, "MULTIPLY")
base = p.mix(p.sum("MULTIPLY", p.number("lush"), p.ramp(p.number("far"), (0.0, 0.7), (1.0, 1.0))), soil, turf)
tufts = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])  # on the hills whole patches stand thick or thin
tufts.inputs["Scale"].default_value, tufts.inputs["Detail"].default_value, tufts.inputs["Roughness"].default_value = 0.07, 10.0, 0.85
thick = p.mix(p.number("hill"), p.ramp(speck.outputs[0], (0.40, 0.10), (0.56, 0.90)), p.ramp(tufts.outputs[0], (0.40, 0.05), (0.60, 1.0)))
base = p.mix(1.0, base, p.mix(p.number("hill"), (1.0, 1.0, 1.0), p.ramp(tufts.outputs[0], (0.34, 0.50), (0.62, 1.35))), "MULTIPLY")
base = p.mix(p.number("hill"), base, p.mix(1.0, p.colour("true"), p.mix(1.0, p.ramp(tufts.outputs[0], (0.34, 0.62), (0.62, 1.28)), p.ramp(speck.outputs[0], (0.38, 0.55), (0.60, 1.35)), "MULTIPLY"), "MULTIPLY"))
some = p.sum("MULTIPLY", p.number("carpet"), thick)
p.put(p.mix(some, base, p.colour("tint")), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
p.body.inputs["Specular IOR Level"].default_value = 0.2
p.put(p.bump(speck.outputs[0], 0.25, p.number("far"), p.bump(p.scan("dry_ground_rocks", "disp", 2.0), 0.04)), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

flower = importlib.import_module("deserts-poppy")
poppies, lupines = flower.poppies(22, 1, light == "night"), flower.lupines(9, 1)
SPREAD = 0.52
grass0 = grass = [o for k in (1, 2) for o in desert.models(f"grass_medium_0{k}") if 0.17 < o["tall"] < 0.6]
where = lambda k, least=0.0: lambda x, y: np.maximum(blooms(x, y)[k], least)
desert.strew("poppies", poppies, land, 2600, 8, 55, SPREAD, 0.6, 1.35, 1.0, 0.01, where=where(0, 0.03), seed=1, lean=0.12)
desert.strew("poppies further", poppies, land, 1100, 55, 140, SPREAD, 0.8, 1.6, 1.0, 0.01, where=where(0), seed=2, lean=0.12)
desert.strew("poppies far", poppies, land, 190, 140, 400, SPREAD, 1.2, 2.3, 1.0, 0.01, where=where(0), seed=3, lean=0.12)
desert.strew("poppies at the foot of the hills", poppies, land, 60, 400, 800, SPREAD, 1.8, 3.4, 1.0, 0.01, where=lambda x, y: np.clip(blooms(x, y)[0] * (0.55 + 0.6 * middle(x, y)), 0, 1), seed=14, lean=0.12)
desert.strew("grass at the foot of the hills", grass0, land, 40, 200, 760, SPREAD, 1.2, 3.0, where=lambda x, y: np.clip(0.4 + 0.5 * middle(x, y), 0.05, 1), seed=15)
desert.strew("lupines", lupines, land, 900, 8, 90, SPREAD, 0.7, 1.25, 1.0, 0.01, where=where(1, 0.008), seed=4, lean=0.1)
desert.strew("lupines far", lupines, land, 220, 90, 420, SPREAD, 1.1, 1.9, 1.0, 0.01, where=where(1), seed=5, lean=0.1)
lush = lambda x, y: np.clip(0.45 + 0.35 * middle(x, y) + 0.4 * small(x, y), 0.05, 1)
desert.strew("grass", grass, land, 2600, 8, 60, SPREAD, 0.30, 1.0, where=lush, seed=6)
desert.strew("grass far", grass, land, 420, 60, 240, SPREAD, 0.6, 1.4, where=lush, seed=7)
brush = importlib.import_module("deserts-brush")
desert.strew("dry stalks", brush.grow("ricegrass", 6, seed=8), land, 300, 8, 90, SPREAD, 0.15, 0.75, where=lush, seed=8)
desert.strew("shrubs", brush.grow("skeleton", 5, seed=5) + brush.grow("sage", 4, seed=6), land, 0.14, 60, 1500, SPREAD, 0.35, 0.9, where=lush, seed=9)


def hollow(x, y):
    """Bushes stand where the water runs together."""
    d = 14.0
    bowl = land.at(x + d, y) + land.at(x - d, y) + land.at(x, y + d) + land.at(x, y - d) - 4 * land.at(x, y)
    return np.clip(bowl / 6.0 - 0.10, 0, 1) + 0.05 * np.clip(0.5 + wide(x, y), 0, 1.5)


desert.strew("bushes on the hills", brush.grow("juniper", 5, seed=9) + brush.grow("sage", 3, seed=6), land, 1.3, 900, 5200, SPREAD, 0.25, 1.35, 3.0, where=hollow, seed=10)
stones = [desert.clod(k, p.m) for k in range(5)]
desert.strew("stones", stones, land, 1200, 8, 45, SPREAD, 0.006, 0.07, 6.0, 0.25, where=lambda x, y: np.clip(0.4 + 0.5 * small(x, y), 0, 1), seed=11)
desert.strew("fallen petals", flower.fallen(5), land, 700, 8, 30, SPREAD, 0.7, 1.3, where=where(0, 0.05), seed=12)
desert.strew("small weeds", brush.grow("sage", 5, seed=16), land, 1500, 8, 50, SPREAD, 0.04, 0.16, where=lambda x, y: np.clip(0.4 + 0.5 * tiny(x, y), 0.05, 1), seed=13)

if light == "night":
    desert.sky("qwantani_dusk_2_puresky", -66, 6, 0.5, (0.95, 0.62, 0.85), 1.0, soft=0.5, tint=(0.95, 0.88, 1.12))  # violet dusk: the sun is long down
else:
    desert.sky("wasteland_clouds_puresky", -74, 19, 10.5, (1, 0.84, 0.64), 0.58, soft=0.0093, tint=(0.80, 0.97, 1.22))
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
