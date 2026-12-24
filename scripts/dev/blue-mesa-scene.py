"""The blue mesa: clay hills in bands of blue, violet, white and rose, in Arizona's Petrified Forest, as measured (US
Geological Survey, 1 m) and coloured as photographed from the air, from a mound beside the wash that winds to the highest of them.

    python scripts/dev/blue-mesa-scene.py day /tmp/day.exr 1920 1200 160
"""
import os
import sys

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter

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
EYE = float(ground(np.zeros(1), np.zeros(1))[0]) + UP
print("eye", round(EYE, 2), flush=True)
flown = photo.Photo((612000, 3866000, 614000, 3868000), 1.0, ground, dark=0.045, even=30)
GAIN = np.array([0.98, 0.94, 0.98]) * 0.52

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
    c = seen * (1 - 0.35 * slope) + band * 0.35 * slope
    beyond = np.clip((np.hypot(x, y) - 1250) / 300, 0, 1)[..., None]
    c = c * (1 - beyond) + beyond * np.array([0.27, 0.215, 0.165]) * np.exp(0.12 * field(x, y, 300) + 0.10 * field(x, y, 90))[..., None]
    return np.clip(c * GAIN * np.exp(0.07 * field(x, y, 4) + 0.06 * field(x, y, 1.5))[..., None], 0.01, 0.75)


SCANS = [canyon.relief(k, 1024) for k in ("sandy_gravel_02", "aerial_ground_rock")]
clay = cut.stone("clay", (("sandy_gravel_02", 3.1), ("aerial_ground_rock", 11), ("aerial_ground_rock", 40)), (("sandy_gravel_02", 2.4), ("aerial_ground_rock", 14), ("aerial_ground_rock", 60)),
                 layers=0.10, stain=0.0, calm=0.45, rich=0.12, stony=0.012, bump=0.8)
beds = cut.Beds(5, 1500, 1900, thick=(1.0, 2.5, 6.0))
shown = cut.land(ground, beds, EYE, HALF, 3.0, 45000, (2800 / fine, 2500 / fine), clay, colour, SCANS, -1.2,
                 sizes=(4, 12, 60), scale=60, out=0.0, block=0.0, crack=0.0, rough=0.14, even=120)
cut.shadow(ground, shown, 2500, 9000, 1500, lower=1.0)

# dry grass and low scrub, on the level only: nothing grows on the clay
patch = cut.Field(12)
grass = cut.vary(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "large_a")]), (1.25, 0.95, 0.55), 0.4, (0.95, 0.78, 0.45), 0.8)
scrub = cut.vary(kit.grab("shrub_02", [f"shrub_02_{k}_LOD1" for k in "abcd"]), (0.75, 0.72, 0.60), 0.5, share=0.5)
level_ = lambda z, level: np.clip((level - 0.965) / 0.02, 0, 1)
canyon.scrub("grass", grass, ground, HALF + 6, 2.5, 60, 0.45, 0.9, 2.4, kit.rng, lambda x, y, z, level: level_(z, level) * np.clip(0.25 + 0.6 * patch(x, y, 7), 0, 0.8))
canyon.scrub("scrub", scrub, ground, HALF + 3, 8, 1100, 3.2, 0.25, 0.9, kit.rng, lambda x, y, z, level: level_(z, level) * np.clip(0.15 + 0.4 * patch(x, y, 40), 0.01, 0.6))

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", -80, 9, 3.6, (1, 0.42, 0.20), 0.20)
    canyon.tinted_sky((0.84, 0.90, 1.12))
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -98, 24, 7.0, (1, 0.87, 0.70), 0.95)
cut.only(os.environ.get("CROP"))
kit.render(out, width, height, samples, EYE, PITCH, HALF)
