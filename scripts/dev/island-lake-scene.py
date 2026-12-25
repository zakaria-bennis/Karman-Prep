"""The island lake: the Narrows of Lake George, New York, in the first week of October, from a low island bluff: at sunrise,
and under the moon. The land is a laser scan (US Geological Survey, 1 m, public domain); the woods are planted on it, in their
October colours. Trees: Poly Haven, CC0. public/places/island-lake/CREDITS.md

    for l in day night; do python scripts/dev/island-lake-scene.py $l /tmp/island/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py island-lake /tmp/island eye=10 pitch=1 half=31 day=1.8 night=2.0 swell=0.06 sky=12141494:0:0.95:0.75:0.66 stars=43.57:27:22:0.045:66
"""
import importlib
import os
import sys

import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_autumn as autumn  # noqa: E402
import lakes_sky  # noqa: E402
import lakes_survey as survey  # noqa: E402
import lakes_water as water  # noqa: E402

kit, rng = lakes.kit, lakes.rng
light, picture, fine = lakes.begin()
EYE, PITCH, HALF, LEVEL = 10.0, 1.0, 31.0, 96.94
DAY = 1.8, "12141494:0:0.95:0.75:0.66"  # as for lakes-plate.py: the water shows it
TILES = [f"x{x}y{y}" for x in (60, 61, 62) for y in (482, 483, 484)]
SCAN = "/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/NY_NH_Gaps_D24/TIFF/USGS_1M_18_{}_NY_NH_Gaps_D24.tif"
view = survey.View(43.5706, -73.6061, 27, "EPSG:26918")
FAR, MID = (-7000, 7000, 0, 11000), (-1500, 1500, 0, 2600)


def scan(box, metres, name):
    z = view.cut([SCAN.format(t) for t in TILES], *box, metres, name=name) - LEVEL
    return np.where(np.isnan(z) | (z < 0.35), -4.0, z)


wide, close = scan(FAR, 4, "george_far"), scan(MID, 1, "george_mid")
land = survey.Relief((close, MID[0], MID[2], 1), (wide, FAR[0], FAR[2], 4))


def floor(name, z, box, metres):
    """What shows between the crowns: fallen leaves in the shade of the trees, and bare rock where it is steep."""
    rows, cols = z.shape
    y, x = np.meshgrid(box[2] + (np.arange(rows) + 0.5) * metres, box[0] + (np.arange(cols) + 0.5) * metres, indexing="ij")
    gy, gx = np.gradient(z, metres)
    bare = survey.smooth(0.95, 1.5, np.hypot(gx, gy))[..., None]
    litter = autumn.stands(x.ravel(), y.ravel()).reshape(rows, cols, 3) * 0.30 + np.array((0.020, 0.014, 0.008))
    return survey.saved(name, litter * (1 - bare) + np.array((0.15, 0.145, 0.14)) * bare), *box


pictures = floor("george_mid", close, MID, 1), floor("george_far", wide, FAR, 4)
del wide, close
LAKE = (0.003, 0.012, 0.016) if light == "night" else (0.003, 0.020, 0.034)
survey.carpet(lakes, land, pictures, 14, 10900, 0.66, int(2400 * fine), int(2400 * fine), joints=((40, 3.0), (15, 1.4)), from_=2500, sharp=1500.0, grain=0.4, drowned=LAKE)
heath = lakes.soft((256, 256), (8, 3), 77)
for name, start, end, apart in (("islands", 70, 1500, 5.0), ("shores", 1500, 3600, 5.4), ("hills", 3600, 9500, 8.0)):
    x, y, h = autumn.planted(land, start, end, 0.62, apart, len(name))
    tall = np.clip(14 * np.exp(rng.normal(0, 0.34, len(x))), 5, 30) * np.clip(1.08 - h / 1500, 0.6, 1) * (apart / 6.2) ** 0.5
    ok = survey.seen(land, EYE, x, y, h + tall, 0.64, spare=3)
    x, y, h, tall = x[ok], y[ok], h[ok], tall[ok]
    # the pines keep to the thin soil of the shores and islands, and to stands of their own on the slopes
    r, c = (y / 45 % 256).astype(int), (x / 45 % 256).astype(int)
    pine = rng.uniform(size=len(x)) < np.clip(0.27 + 0.30 * np.exp(-h / 9) + 0.22 * heath[r, c], 0.04, 0.72)
    b = ~pine
    autumn.broad(name, (x[b], y[b], h[b], tall[b]), autumn.stands(x[b], y[b]))
    white = tall[pine] * rng.uniform(0.9, 1.75, pine.sum())
    kinds = survey.MIXED[4:]
    trees = [survey.grown(lakes, a, thing, high, (0.80, 0.62, (0.86, 1.0, 0.82))) for a, thing, high, _ in sorted(kinds, key=lambda m: m[1])]
    at = kit.scatter(name + " pines", trees, np.stack([x[pine], y[pine], h[pine] - 0.3], -1), white, [1, 2, 2], 0.03)
    at.data.attributes.new("tint", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.repeat(rng.uniform(0.75, 1.25, pine.sum()), 4).astype("f4"))

# young trees and bushes close the woods at the water's edge
x, y, h = autumn.planted(land, 70, 2600, 0.62, 2.6, 41)
ok = (h < 9) & survey.seen(land, EYE, x, y, h + 4, 0.64, spare=2)
x, y, h = x[ok], y[ok], h[ok]
autumn.broad("edge", (x, y, h, rng.uniform(1.6, 5.5, len(x))), autumn.stands(x, y, 12))

# a maple on the bluff leans into the picture
autumn.broad("maple", [np.array([v]) for v in (8.9, 11.5, EYE - 4.0, 7.6)], np.array([[0.46, 0.055, 0.016]]), level=0, sway=0.12, only="island_tree_01")

lakes.deep(lakes.plain("floor", (0.1, 0.1, 0.09), look=dict(left=((0.0, 0.0), (1.0, 0.0)), own=((0.0, LAKE), (1.0, LAKE)))), 24000)
water.still(EYE, HALF, 20, wind=0.0010, shortest=0.12, longest=5.0, breath=30.0, calm=0.30)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", -66, 34, 2.6, (0.90, 0.95, 1.0), 0.25)
    survey.night_air(66)
else:
    kit.sky("qwantani_morning_puresky", -72, 13, 7.0, (1, 0.84, 0.68), 0.75)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
