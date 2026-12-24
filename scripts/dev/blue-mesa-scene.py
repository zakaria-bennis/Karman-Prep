"""The blue mesa: clay hills in bands of blue, violet, white and rose, in Arizona's Petrified Forest, as measured (US
Geological Survey, 1 m) and coloured as photographed from the air, from a mound beside the wash that winds to the highest of them.

    python scripts/dev/blue-mesa-scene.py day /tmp/day.exr 1920 1200 160
"""
import math
import os
import sys

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canyons_kit as canyon  # noqa: E402
import canyons_photo as photo  # noqa: E402
import canyons_rock as cut  # noqa: E402
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
VIEW = os.environ.get("VIEW", "612770 3866740 65 8 -2 33").split()  # east, north, bearing, metres above the ground, pitch, half
E, N, BEARING, UP, PITCH, HALF = map(float, VIEW)
SURVEYS, TILES = ["AZ_NorthEast_D23"], ["n35w110"]


def sheet(name, box, step, far):
    z = canyon.survey(f"bluemesa-{name}", box, step, 26912, SURVEYS, TILES)
    if step == 1:  # the survey's own blur taken back: rills as sharp as they are
        z = z + 1.1 * np.clip(z - gaussian_filter(z, 1.6), -1.2, 1.2) + 0.5 * np.clip(z - gaussian_filter(z, 5), -1.5, 1.5)
    return z, box, step, far


ground = canyon.Ground(E, N, BEARING, [
    sheet("near", (611770, 3865680, 614970, 3868880), 1, 1500),
    sheet("far", (594000, 3856000, 622000, 3882000), 10, 11000),
    sheet("wide", (560000, 3830000, 640000, 3920000), 40, 1e9),
])


class Rills:
    """Rain has cut every slope of this clay into fine runnels, finer than the survey sees. They run straight down it:
    noise drawn out along the fall of the land, at a quarter of a metre."""

    def __init__(self, box, cell=0.3):
        self.box, self.cell = box, cell
        shape = round((box[3] - box[1]) / cell), round((box[2] - box[0]) / cell)
        z = np.load(os.path.join(os.path.realpath(os.environ["PLACE_ASSETS"]), "land/bluemesa-near.npy"))
        r, c = np.mgrid[0 : shape[0], 0 : shape[1]].astype("f4")
        at = [(3868880 - box[3] + (r + 0.5) * cell) - 0.5, (box[0] - 611770 + (c + 0.5) * cell) - 0.5]
        z = gaussian_filter(map_coordinates(gaussian_filter(z, 1.3), at, order=3, mode="nearest").astype("f4"), 2.2)  # or the survey's metres show as steps
        gy, gx = np.gradient(z, cell)
        steep = np.hypot(gx, gy)
        dy, dx = gy / np.maximum(steep, 0.02), gx / np.maximum(steep, 0.02)
        rand = np.random.default_rng(3)
        self.height = np.zeros(shape, "f4")
        for size, high in ((0.9, 0.07), (2.6, 0.20), (6.5, 0.38)):
            seeds = gaussian_filter(rand.normal(size=shape).astype("f4"), size / cell / 2.4)
            seeds /= seeds.std()
            total, y, x = seeds.copy(), r.copy(), c.copy()
            for _ in range(12):  # downhill, a step at a time
                j, i = np.clip(y.astype(int), 0, shape[0] - 1), np.clip(x.astype(int), 0, shape[1] - 1)
                y, x = y - dy[j, i] * size * 0.55 / cell, x - dx[j, i] * size * 0.55 / cell
                total += map_coordinates(seeds, [y, x], order=1, mode="nearest")
            total /= total.std()
            self.height += high * (0.55 - np.abs(np.clip(total, -2, 2)) * 0.75)  # sharp ribs, rounded runnels
        # where runnels run together the noise piles up: never deeper than a hand or two
        self.height = 0.62 * np.clip(self.height, -0.30, 0.42) * np.clip((steep - 0.12) / 0.35, 0, 1)
        self.height = gaussian_filter(self.height, 0.8)

    def __call__(self, x, y):
        g = ground
        e = g.e + y * math.sin(g.b) + x * math.cos(g.b)
        n = g.n + y * math.cos(g.b) - x * math.sin(g.b)
        where = [(self.box[3] - n) / self.cell - 0.5, (e - self.box[0]) / self.cell - 0.5]
        return map_coordinates(self.height, where, order=1, mode="constant", cval=0)


rills = Rills((612650, 3866600, 613300, 3867200))


def carved(x, y):
    return ground(x, y) + rills(x, y)


EYE = float(ground(np.zeros(1), np.zeros(1))[0]) + UP
print("eye", round(EYE, 2), flush=True)
flown = photo.Photo((612000, 3866000, 614000, 3868000), 1.0, ground, dark=0.045, even=30)
GAIN = np.array([0.98, 0.94, 0.98]) * 0.33

# the footpath among the hills is painted out of the photograph: there the bands show instead
TRAIL = np.array([(985, 740), (940, 790), (860, 785), (878, 850), (855, 950), (880, 995), (930, 985), (940, 930), (970, 905), (960, 860), (940, 830), (940, 790)]) * 2000 / 1500
path = np.ones(flown.lit.shape, "u1")
cv2.polylines(path, [TRAIL.round().astype(np.int32)], False, 0, 15)
flown.lit = flown.lit * gaussian_filter(path.astype("f4"), 2)

# which colour lies at which height: read off the photograph, for the bands run level through all these hills
px, py = flown.places()
high = ground(px, py)
sure = (flown.lit > 0.97) & (np.hypot(*np.gradient(high)) > 0.22)
STEP, LOW = 0.6, float(np.percentile(high[sure], 1))
rows = np.arange(LOW, float(np.percentile(high[sure], 99.5)), STEP)
which = np.digitize(high[sure], rows)
lit_ = flown.skin[sure]
BANDS = np.array([np.median(lit_[which == k], 0) if (which == k).sum() > 60 else np.full(3, np.nan) for k in range(1, len(rows) + 1)])
good = ~np.isnan(BANDS[:, 0])
BANDS = np.stack([np.interp(rows, rows[good], BANDS[good, k]) for k in range(3)], -1)
print("bands", len(rows), "of", int(sure.sum()), "places", flush=True)
del px, py, high, sure, which, lit_
kit.start()


def colour(x, y, z, n, steep, bed, field):
    lift = z + 0.5 * field(x, y, 60) + 0.25 * field(x, y, 9)
    band = np.stack([np.interp(lift, rows, BANDS[:, k]) for k in range(3)], -1)
    lit = flown.at(flown.lit, x, y)[..., None]
    seen = lit * flown.at(flown.skin, x, y) + (1 - lit) * band
    # the photograph is soft over a metre or two: the bands keep it crisp on every slope
    slope = np.clip((0.95 - n[..., 2]) / 0.12, 0, 1)[..., None]
    c = seen * (1 - 0.5 * slope) + band * 0.5 * slope
    beyond = np.clip((np.hypot(x, y) - 1250) / 300, 0, 1)[..., None]
    c = c * (1 - beyond) + beyond * np.array([0.27, 0.215, 0.165]) * np.exp(0.12 * field(x, y, 300) + 0.10 * field(x, y, 90))[..., None]
    return np.clip(c * GAIN * np.exp(0.07 * field(x, y, 4) + 0.06 * field(x, y, 1.5))[..., None], 0.01, 0.75)


SCANS = [canyon.relief(k, 1024) for k in ("sandy_gravel_02", "aerial_ground_rock")]
clay = cut.stone("clay", (("sandy_gravel_02", 3.1), ("aerial_ground_rock", 11), ("aerial_ground_rock", 40)), (("sandy_gravel_02", 2.4), ("aerial_ground_rock", 14), ("aerial_ground_rock", 60)),
                 layers=0.10, stain=0.0, calm=0.6, rich=0.35, stony=0.022, bump=1.3)
beds = cut.Beds(5, 1500, 1900, thick=(1.0, 2.5, 6.0))
shown = cut.land(carved, beds, EYE, HALF, 3.0, 45000, (2800 / fine, 2500 / fine), clay, colour, SCANS, -1.2,
                 sizes=(4, 12, 60), scale=60, out=0.0, block=0.0, crack=0.0, rough=0.24, even=120)
cut.shadow(ground, shown, 2500, 9000, 1500, lower=1.0)

# what the hills have let go: dark pebbles in the washes, and broken trunks turned to stone
stones = canyon.scan("namaqualand_stones_01", [f"namaqualand_stones_01_{k}_LOD3" for k in "abcde"], (1.0, 0.86, 0.78), 0.3, 0.6)
lumps = canyon.scan("namaqualand_rocks_01", [f"namaqualand_rocks_01_{k}_LOD3" for k in "abcd"], (1.10, 0.80, 0.66), 0.2, 0.75)
wood = cut.vary(kit.grab("dead_tree_trunk_02", ["dead_tree_trunk_02_LOD1"]) + kit.grab("dead_tree_trunk", ["dead_tree_trunk"]), (0.36, 0.30, 0.29), 0.35, share=0)
strewn = cut.Field(31)
canyon.scrub("pebbles", stones, carved, HALF + 4, 3, 170, 0.45, 1.2, 4.5, kit.rng, lambda x, y, z, level: np.clip((level - 0.93) / 0.05, 0, 1) * np.clip(0.2 + 0.7 * strewn(x, y, 14), 0, 1))
canyon.scrub("lumps", lumps, carved, HALF + 3, 6, 420, 1.8, 0.7, 3.4, kit.rng, lambda x, y, z, level: np.clip(level - 0.6, 0, 0.4) * np.clip(0.05 + 0.6 * strewn(y, x, 40), 0, 0.7))
canyon.scrub("stone wood", wood, carved, HALF, 12, 260, 7.0, 0.35, 1.0, kit.rng, lambda x, y, z, level: 0.35 * np.clip(strewn(x + 90, y, 60), 0, 1))

# dry grass and low scrub, on the level only: nothing grows on the clay
patch = cut.Field(12)
grass = cut.vary(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "large_a")]), (0.80, 0.70, 0.55), 0.4, (0.62, 0.55, 0.42), 1.0)
scrub = cut.vary(kit.grab("shrub_02", [f"shrub_02_{k}_LOD1" for k in "abcd"]), (0.75, 0.72, 0.60), 0.5, share=0.5)
level_ = lambda z, level: np.clip((level - 0.965) / 0.02, 0, 1)
canyon.scrub("grass", grass, carved, HALF + 6, 34, 160, 0.42, 1.2, 2.6, kit.rng, lambda x, y, z, level: level_(z, level) * np.clip(0.25 + 0.6 * patch(x, y, 7), 0, 0.8))
canyon.scrub("scrub", scrub, carved, HALF + 3, 40, 1100, 2.8, 0.35, 1.2, kit.rng, lambda x, y, z, level: level_(z, level) * np.clip(0.15 + 0.4 * patch(x, y, 40), 0.01, 0.6))

if light == "night":
    # the sun just down on the right: a gold band, green over it, and the clay in its soft light
    kit.sky("qwantani_sunset_puresky", 46, 4, 1.1, (1, 0.62, 0.30), 0.42)
    canyon.tinted_sky((0.96, 1.05, 0.88))
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -98, 24, 7.0, (1, 0.87, 0.70), 0.95)
cut.only(os.environ.get("CROP"))
kit.render(out, width, height, samples, EYE, PITCH, HALF)
