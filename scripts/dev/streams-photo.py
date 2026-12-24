"""White water out of real photographs, laid over our own rock from the camera's side (the founder, 2026-12-23).

Only how much the water hides is taken from the photograph, never its colour or its light: that comes from our own
sun and moon, by way of the scene's white pass. The photographs are Pexels' (free to use and to change); they stay out
of the repository, in PLACE_ASSETS/water/<number>.jpg, and their makers are named in each place's CREDITS.md.
"""
import os

import cv2
import numpy as np
from scipy.interpolate import RBFInterpolator

WATER = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "water")

# photo, darkest and whitest (light, 0 to 1), how much of it to lay, its edge (dots of the photo), what to cut out, and pairs of points: there, here (2560 wide)
PIECES = {
    "forest-stream": [
        # the last fall: its curtain, its foot, and the pool it stirs
        dict(photo=24305095, dark=0.035, light=0.13, much=0.97, edge=60,
             ring=[(2420, 4060), (2500, 4090), (2760, 4090), (2840, 4060), (2900, 4300), (2940, 4600), (2940, 4990), (2210, 4990), (2220, 4600), (2330, 4350)],
             pairs=[((2430, 4070), (1530, 985)), ((2620, 4070), (1640, 975)), ((2830, 4070), (1745, 985)), ((2300, 4450), (1540, 1080)), ((2920, 4450), (1785, 1075)), ((2600, 4450), (1650, 1085)), ((2230, 4950), (1540, 1172)), ((2600, 4950), (1670, 1180)), ((2930, 4950), (1810, 1170))]),
        dict(photo=8900372, dark=0.10, light=0.58, much=0.98, edge=110,
             ring=[(2080, 3340), (2300, 3400), (2550, 3440), (2720, 3330), (2900, 3280), (3050, 3500), (3250, 3750), (3450, 4050), (3300, 4350), (2700, 4500), (2150, 4350), (1950, 4050), (2100, 3700)],
             pairs=[((2080, 3380), (1500, 1138)), ((2500, 3440), (1660, 1142)), ((2900, 3300), (1815, 1128)), ((2000, 4000), (1440, 1200)), ((2600, 3800), (1680, 1188)), ((3300, 3850), (1900, 1186)), ((2150, 4350), (1470, 1226)), ((2700, 4500), (1690, 1240)), ((3400, 4250), (1920, 1220))]),
        dict(photo=35298287, dark=0.12, light=0.95, much=0.55, edge=90,
             ring=[(1200, 1690), (1500, 1610), (2100, 1590), (2700, 1600), (3000, 1660), (3180, 1740), (3000, 1880), (2500, 1950), (2000, 1930), (1500, 1820)],
             pairs=[((1200, 1700), (1330, 1212)), ((1700, 1600), (1500, 1176)), ((2400, 1600), (1690, 1186)), ((3000, 1640), (1890, 1180)), ((3180, 1740), (1990, 1215)), ((2450, 1780), (1695, 1235)), ((1600, 1850), (1420, 1275)), ((2450, 1950), (1700, 1315)), ((3000, 1900), (1930, 1285))]),
        # the strand past the dark boulder
        dict(photo=8900372, dark=0.06, light=0.34, much=0.9, edge=70,
             ring=[(1640, 2420), (1900, 2380), (2150, 2420), (2330, 2700), (2300, 3000), (2250, 3350), (2140, 3380), (2060, 3150), (1880, 2800), (1700, 2560)],
             pairs=[((1700, 2430), (1625, 872)), ((2100, 2400), (1700, 868)), ((1900, 2800), (1665, 925)), ((2300, 2800), (1735, 920)), ((2100, 3300), (1640, 985)), ((2280, 3300), (1700, 992))]),
        dict(photo=35298287, dark=0.08, light=0.62, much=0.95, edge=25,
             ring=[(2430, 1400), (2560, 1380), (2620, 1350), (2760, 1340), (2720, 1480), (2740, 1620), (2430, 1640)],
             pairs=[((2430, 1400), (1195, 658)), ((2760, 1360), (1440, 652)), ((2430, 1620), (1195, 712)), ((2740, 1620), (1445, 714)), ((2580, 1500), (1310, 684))]),
        dict(photo=20535449, dark=0.02, light=0.36, much=0.95, edge=40,
             ring=[(1050, 1380), (1450, 1370), (1500, 1560), (1750, 1640), (1800, 1740), (1300, 1770), (980, 1720), (960, 1620), (1150, 1600)],
             pairs=[((1150, 1400), (1200, 545)), ((1450, 1400), (1320, 540)), ((1000, 1700), (1160, 640)), ((1700, 1700), (1400, 640)), ((1350, 1780), (1280, 655))]),
        dict(photo=35298287, dark=0.08, light=0.75, much=0.95, edge=35,
             ring=[(1780, 1340), (1880, 1310), (2080, 1310), (2130, 1420), (2110, 1590), (2600, 1640), (2800, 1720), (2300, 1880), (1700, 1850), (1300, 1720), (1450, 1620), (1760, 1590), (1830, 1450)],
             pairs=[((1780, 1350), (1500, 765)), ((2120, 1330), (1610, 770)), ((1750, 1600), (1490, 838)), ((2130, 1600), (1625, 838)), ((1300, 1700), (1380, 862)), ((2600, 1700), (1740, 862)), ((1950, 1900), (1560, 890))]),
        dict(photo=35298287, dark=0.10, light=0.8, much=0.8, edge=25,
             ring=[(2560, 1370), (2760, 1350), (2720, 1480), (2740, 1620), (2540, 1630), (2590, 1500)],
             pairs=[((2600, 1370), (1370, 765)), ((2740, 1360), (1460, 760)), ((2570, 1610), (1365, 842)), ((2740, 1610), (1470, 842))]),
    ],
    "waterfall-pool": [
        dict(photo=4072418, dark=0.10, light=0.52, much=0.96, edge=70, falls=True,
             ring=[(2120, 0), (2640, 0), (2700, 500), (2760, 800), (2860, 1000), (2900, 1400), (2960, 2010), (1850, 2010), (1880, 1500), (2010, 1100), (2060, 700)],
             pairs=[((2170, 0), (1365, 150)), ((2620, 0), (1520, 140)), ((2080, 700), (1375, 440)), ((2700, 760), (1565, 475)), ((1950, 1450), (1425, 960)), ((2890, 1450), (1665, 960)), ((1850, 1980), (1395, 1325)), ((2950, 1980), (1690, 1325)), ((2400, 1990), (1545, 1332))]),
        dict(photo=3836292, dark=0.12, light=0.85, much=0.95, edge=14,
             ring=[(2520, 1335), (2640, 1300), (2760, 1290), (3000, 1290), (3090, 1320), (3150, 1345), (2900, 1356), (2620, 1360)],
             pairs=[((2520, 1335), (1290, 1338)), ((2650, 1290), (1390, 1310)), ((3000, 1290), (1700, 1310)), ((3150, 1345), (1830, 1342)), ((2620, 1360), (1370, 1358)), ((2900, 1360), (1640, 1360))]),
    ],
    "boulder-creek": [
        dict(photo=19918236, ruler=1920, dark=0.07, light=0.50, much=0.95, edge=110,
             ring=[(60, 960), (450, 1080), (800, 1300), (1100, 1540), (1750, 1600), (2150, 1700), (2150, 2500), (2300, 2800), (2200, 3050), (1700, 3300), (1150, 3300), (930, 3050), (880, 2750), (1050, 2480), (900, 2200), (520, 1880), (180, 1760), (60, 1500)],
             pairs=[((60, 1000), (838, 562)), ((1000, 1450), (900, 602)), ((2150, 1560), (985, 590)), ((200, 1750), (780, 640)), ((1200, 1750), (890, 655)), ((2150, 1900), (1030, 660)), ((1000, 2450), (835, 705)), ((2100, 2500), (1040, 720)), ((900, 3100), (838, 788)), ((1550, 3250), (940, 796)), ((2250, 2900), (1045, 785))]),
        dict(photo=22279703, ruler=1920, dark=0.12, light=0.80, much=0.97, edge=35,
             ring=[(1420, 720), (1600, 690), (1650, 790), (1790, 790), (1740, 1080), (1870, 1230), (1700, 1300), (1400, 1350), (1100, 1320), (1000, 1200), (1010, 1090), (1290, 1050), (1390, 900)],
             pairs=[((1430, 720), (922, 832)), ((1600, 700), (1020, 826)), ((1780, 800), (1110, 832)), ((1310, 1040), (918, 955)), ((1530, 1060), (1015, 965)), ((1750, 1060), (1114, 955)), ((1000, 1150), (870, 1000)), ((1450, 1330), (1010, 1032)), ((1860, 1240), (1180, 1005))]),
        dict(photo=18703061, ruler=1920, dark=0.09, light=0.6, much=0.9, edge=60,
             ring=[(1650, 4000), (2150, 4010), (2000, 4080), (1500, 4180), (1100, 4260), (820, 4290), (900, 4210), (1300, 4110)],
             pairs=[((2100, 4010), (1120, 990)), ((1650, 4010), (1000, 985)), ((1350, 4190), (1150, 1042)), ((850, 4290), (1290, 1080)), ((1000, 4180), (1190, 1080))]),
    ],
}  # fmt: skip


def linear(v):
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4).astype("f4")


def cover(name, w, h):
    """How much of each dot the white water hides, how bright it is in itself (1: its brightest), and what of it falls free."""
    hidden, tone, falls = np.zeros((h, w), "f4"), np.ones((h, w), "f4"), np.zeros((h, w), "f4")
    scale = w / 2560
    for p in PIECES.get(name, []):
        photo = cv2.imread(f"{WATER}/{p['photo']}.jpg")[..., ::-1]
        ring = np.array(p["ring"], "f4")
        x0, y0 = np.maximum(ring.min(0).astype(int) - 60, 0)
        x1, y1 = ring.max(0).astype(int) + 60
        part = linear(photo[y0:y1, x0:x1].astype("f4") / 255)
        # moss, wood and wet stone have a colour; white water has none, so its weakest channel tells it apart
        cast = np.median(part[part.min(-1) > np.percentile(part.min(-1), 92)], 0)
        level = (part / (cast / cast.mean())).min(-1)
        a = np.clip((level - p["dark"]) / (p["light"] - p["dark"]), 0, 1)
        inside = np.zeros(level.shape, "u1")
        cv2.fillPoly(inside, [np.round(ring - [x0, y0]).astype("i4")], 1)
        near = np.clip(cv2.distanceTransform(np.pad(inside, 1), cv2.DIST_L2, 5)[1:-1, 1:-1] / p["edge"], 0, 1)
        a = a**0.85 * near * near * (3 - 2 * near) * p["much"]
        there, here = (np.array([q[i] for q in p["pairs"]], "f8") for i in (0, 1))
        here = here * w / p.get("ruler", 2560)
        back = RBFInterpolator(here, there - [x0, y0], kernel="thin_plate_spline", smoothing=2.0)
        lo, hi = np.maximum(here.min(0) - 60 * scale, 0).astype(int), np.minimum(here.max(0) + 60 * scale, [w, h]).astype(int)
        gx, gy = np.arange(lo[0], hi[0] + 8, 8), np.arange(lo[1], hi[1] + 8, 8)
        grid = back(np.stack(np.meshgrid(gx, gy), -1).reshape(-1, 2)).reshape(len(gy), len(gx), 2).astype("f4")
        yy, xx = np.mgrid[0 : hi[1] - lo[1], 0 : hi[0] - lo[0]].astype("f4") / 8
        at = cv2.remap(grid, xx, yy, cv2.INTER_LINEAR)
        shrink = max(float(np.linalg.norm(there[0] - there[-1]) / np.linalg.norm(here[0] - here[-1])), 1)
        a, level = (cv2.GaussianBlur(f, (0, 0), 0.4 * shrink) for f in (a, level))
        a, t = (cv2.remap(f, at[..., 0], at[..., 1], cv2.INTER_LINEAR, borderValue=0) for f in (a, np.clip(level / p["light"], 0, 1.15)))
        s = (slice(lo[1], hi[1]), slice(lo[0], hi[0]))
        tone[s] = np.where(a > hidden[s], t, tone[s])
        hidden[s] = np.maximum(hidden[s], a)
        if p.get("falls"):
            falls[s] = np.maximum(falls[s], a)
    return hidden, tone, falls
