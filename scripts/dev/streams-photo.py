"""White water out of real photographs, laid over our own rock from the camera's side (the founder, 2026-12-23).

Only how much the water hides is taken from the photograph, never its colour or its light: that comes from our own
sun and moon, by way of the scene's white pass. The photographs are Pexels' (free to use and to change); they stay out
of the repository, in PLACE_ASSETS/water/<number>.jpg (or .mp4: a film, played by streams-film.py), and their makers are named in each place's CREDITS.md. <number>-pool and
-jungle: that film's water, falling as far as our own fall is high (streams-tallfall.py).
"""
import os

import cv2
import numpy as np
from scipy.interpolate import RBFInterpolator

FPS = 25  # pictures a second in what the site plays, whatever the film has
SHUTTER = 0.08  # seconds our own shutter stays open over a film
WATER = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "water")

# photo or film (and where in it to start, in seconds), darkest and whitest (light, 0 to 1), how much of it to lay, its edge (dots of the photo), what to cut out, and pairs of points: there, here (2560 wide)
PIECES = {
    "forest-stream": [
        # the last fall, its foot and the pool it stirs, filmed
        dict(film=6754982, start=1.0, dark=0.07, light=0.52, much=0.97, edge=16, falls=True,
             ring=[(618, 535), (700, 500), (745, 540), (790, 480), (812, 540), (826, 700), (740, 745), (625, 750), (640, 640)],
             pairs=[((610, 520), (1530, 985)), ((705, 505), (1640, 975)), ((805, 500), (1752, 984)), ((645, 640), (1545, 1085)), ((735, 640), (1660, 1088)), ((818, 620), (1776, 1080)), ((640, 745), (1535, 1172)), ((730, 735), (1665, 1176)), ((824, 695), (1806, 1168))]),
        dict(film=6754982, start=1.0, dark=0.10, light=0.72, much=0.97, edge=45,
             ring=[(555, 790), (600, 740), (700, 705), (820, 692), (1000, 695), (1120, 720), (1290, 740), (1290, 860), (1180, 920), (900, 935), (640, 910), (540, 850)],
             pairs=[((640, 740), (1480, 1160)), ((800, 700), (1640, 1150)), ((950, 700), (1770, 1150)), ((1120, 730), (1900, 1168)), ((560, 800), (1410, 1184)), ((800, 760), (1650, 1186)), ((1000, 790), (1810, 1196)), ((1280, 800), (2010, 1200)), ((600, 890), (1420, 1232)), ((900, 920), (1720, 1262)), ((1250, 880), (2000, 1246))]),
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
        dict(photo=35298287, dark=0.12, light=1.05, much=0.9, edge=45,
             ring=[(1780, 1340), (1880, 1310), (2080, 1310), (2130, 1420), (2110, 1590), (2600, 1640), (2800, 1720), (2300, 1880), (1700, 1850), (1300, 1720), (1450, 1620), (1760, 1590), (1830, 1450)],
             pairs=[((1780, 1350), (1500, 765)), ((2120, 1330), (1610, 770)), ((1750, 1600), (1490, 838)), ((2130, 1600), (1625, 838)), ((1300, 1700), (1380, 862)), ((2600, 1700), (1740, 862)), ((1950, 1900), (1560, 890))]),
        dict(photo=35298287, dark=0.10, light=0.8, much=0.8, edge=25,
             ring=[(2560, 1370), (2760, 1350), (2720, 1480), (2740, 1620), (2540, 1630), (2590, 1500)],
             pairs=[((2600, 1370), (1370, 765)), ((2740, 1360), (1460, 760)), ((2570, 1610), (1365, 842)), ((2740, 1610), (1470, 842))]),
    ],
    "waterfall-pool": [
        # the shape of the fall from a photograph, the water that runs through it from a film
        dict(film="10008516-pool", start=0.2, dark=0.14, light=0.72, much=1.0, edge=20, falls=True, smear=26, shape=dict(photo=9945618, dark=0.06, light=0.50, much=0.98, edge=60,
             ring=[(1180, 560), (1420, 600), (1700, 860), (2130, 1000), (2260, 1200), (2420, 1700), (2560, 2150), (2660, 2470), (2300, 2500), (2000, 2470), (1700, 2490), (1600, 2470), (1660, 2200), (1560, 1500), (1430, 1050), (1290, 750)],
             pairs=[((1230, 580), (1405, 150)), ((1420, 620), (1490, 150)), ((1430, 1050), (1368, 440)), ((2130, 1010), (1560, 455)), ((1570, 1600), (1398, 850)), ((2390, 1600), (1640, 850)), ((1660, 2250), (1392, 1225)), ((2590, 2250), (1690, 1225)), ((1640, 2480), (1378, 1326)), ((2670, 2480), (1716, 1326))]),
             ring=[(0, 0), (420, 0), (420, 1300), (0, 1300)],
             pairs=[((0, 0), (1330, 136)), ((210, 0), (1450, 136)), ((420, 0), (1570, 136)), ((0, 433), (1345, 508)), ((210, 433), (1505, 508)), ((420, 433), (1665, 508)), ((0, 867), (1350, 896)), ((210, 867), (1525, 896)), ((420, 867), (1700, 896)), ((0, 1300), (1332, 1300)), ((210, 1300), (1524, 1300)), ((420, 1300), (1715, 1300))]),
        dict(photo=4072418, dark=0.10, light=0.75, much=0.62, edge=110, falls=True,
             ring=[(2160, 0), (2620, 0), (2680, 500), (2720, 800), (2800, 1000), (2860, 1400), (2900, 2010), (1900, 2010), (1930, 1500), (2050, 1100), (2080, 700)],
             pairs=[((2170, 0), (1395, 170)), ((2620, 0), (1500, 165)), ((2080, 700), (1380, 440)), ((2700, 760), (1555, 475)), ((1950, 1450), (1415, 960)), ((2890, 1450), (1650, 960)), ((1850, 1980), (1380, 1328)), ((2950, 1980), (1705, 1328)), ((2400, 1990), (1545, 1335))]),
        dict(film=12374022, start=1.0, dark=0.12, light=0.80, much=0.95, edge=60,
             ring=[(2, 400), (120, 390), (300, 330), (420, 380), (800, 390), (900, 330), (1078, 400), (1078, 590), (800, 620), (400, 620), (2, 590)],
             pairs=[((0, 475), (1215, 1318)), ((400, 465), (1430, 1314)), ((800, 470), (1650, 1314)), ((1078, 465), (1870, 1320)), ((0, 600), (1160, 1362)), ((400, 620), (1420, 1384)), ((800, 620), (1670, 1384)), ((1078, 600), (1930, 1364)), ((0, 380), (1250, 1262)), ((400, 370), (1440, 1254)), ((800, 370), (1650, 1254)), ((1078, 380), (1840, 1262))]),
        dict(photo="12374022-still", dark=0.03, light=0.40, much=0.45, edge=120,
             ring=[(2, 560), (400, 590), (760, 590), (770, 690), (1078, 740), (1078, 1050), (500, 1080), (2, 1040)],
             pairs=[((0, 580), (1080, 1362)), ((500, 600), (1500, 1382)), ((1078, 600), (2020, 1364)), ((0, 1040), (980, 1480)), ((500, 1060), (1510, 1512)), ((1078, 1040), (2100, 1482))]),
    ],
    "jungle-fall": [
        dict(film="10008516-jungle", start=0.2, dark=0.012, light=0.60, much=1.0, edge=4, falls=True, quick=True,
             ring=[(0, 0), (640, 0), (640, 1400), (0, 1400)],
             pairs=[((0, 0), (916, -31)), ((320, 0), (1085, -31)), ((640, 0), (1254, -31)), ((0, 467), (916, 372)), ((320, 467), (1085, 372)), ((640, 467), (1254, 372)), ((0, 933), (916, 801)), ((320, 933), (1085, 801)), ((640, 933), (1254, 801)), ((0, 1400), (916, 1256)), ((320, 1400), (1085, 1256)), ((640, 1400), (1254, 1256))]),
        # where it strikes: the heap of foam under the filmed fall itself, then what spreads from it
        dict(film=10008516, start=2.0, dark=0.42, light=1.02, much=0.88, edge=210, fray=0.30,
             ring=[(30, 1600), (160, 1400), (330, 1270), (500, 1215), (700, 1215), (850, 1290), (980, 1430), (1075, 1590), (1075, 1740), (820, 1800), (300, 1810), (20, 1740)],
             pairs=[((30, 1600), (800, 1262)), ((330, 1270), (950, 1206)), ((600, 1200), (1085, 1186)), ((850, 1290), (1215, 1206)), ((1070, 1600), (1380, 1262)), ((300, 1800), (900, 1322)), ((820, 1800), (1270, 1322)), ((550, 1500), (1085, 1262)), ((550, 1800), (1085, 1330))]),
        dict(film=12374022, start=3.0, dark=0.13, light=0.70, much=0.9, edge=60, fray=0.05,
             ring=[(2, 440), (150, 435), (420, 425), (800, 425), (1000, 435), (1078, 440), (1078, 590), (800, 620), (400, 620), (2, 590)],
             pairs=[((0, 475), (640, 1262)), ((400, 465), (930, 1250)), ((800, 470), (1240, 1250)), ((1078, 465), (1540, 1264)), ((0, 600), (560, 1330)), ((400, 620), (920, 1362)), ((800, 620), (1260, 1362)), ((1078, 600), (1620, 1332))]),
    ],
    "boulder-creek": [
        # the cascade above, filmed from the front (steadied: scripts keep only the water's own movement)
        dict(film="5301229-steady", start=1.0, ruler=1920, dark=0.09, light=0.55, much=0.97, edge=70,
             ring=[(768, 72), (996, 102), (1152, 204), (1308, 270), (1464, 312), (1428, 504), (1332, 648), (1332, 1020), (300, 1020), (240, 912), (420, 672), (624, 516), (828, 396), (984, 276), (840, 144)],
             pairs=[((792, 84), (845, 568)), ((1032, 108), (975, 570)), ((1008, 252), (790, 622)), ((1296, 264), (1000, 625)), ((840, 420), (775, 680)), ((1416, 396), (1050, 690)), ((540, 624), (840, 740)), ((1332, 624), (1035, 742)), ((360, 900), (860, 800)), ((1296, 936), (1060, 800))]),
        # the fall into the near pool, and its foam: the forest stream's film, wider
        dict(film=6754982, start=3.0, ruler=1920, dark=0.07, light=0.52, much=0.97, edge=16, falls=True,
             ring=[(618, 535), (700, 500), (745, 540), (790, 480), (812, 540), (826, 700), (740, 745), (625, 750), (640, 640)],
             pairs=[((610, 520), (922, 866)), ((705, 505), (1020, 862)), ((805, 500), (1118, 866)), ((645, 640), (922, 935)), ((735, 640), (1020, 938)), ((818, 620), (1118, 932)), ((640, 745), (922, 1000)), ((730, 735), (1022, 1004)), ((824, 695), (1120, 998))]),
        dict(film=6754982, start=3.0, ruler=1920, dark=0.10, light=0.72, much=0.97, edge=45,
             ring=[(555, 790), (600, 740), (700, 705), (820, 692), (1000, 695), (1120, 720), (1290, 740), (1290, 860), (1180, 920), (900, 935), (640, 910), (540, 850)],
             pairs=[((640, 740), (900, 990)), ((800, 700), (1030, 984)), ((950, 700), (1125, 984)), ((1120, 730), (1190, 996)), ((560, 800), (885, 1014)), ((800, 760), (1040, 1018)), ((1000, 790), (1160, 1024)), ((1280, 800), (1320, 1034)), ((600, 890), (900, 1052)), ((900, 920), (1080, 1072)), ((1250, 880), (1300, 1066))]),
    ],
}  # fmt: skip


def linear(v):
    return np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4).astype("f4")


def pictures(p, seconds=0.0):
    """The photograph, or the pictures of the film from its `start` for so long, each as light."""
    if "photo" in p:
        yield cv2.imread(f"{WATER}/{p['photo']}.jpg")[..., ::-1]
        return
    film = cv2.VideoCapture(f"{WATER}/{p['film']}.mp4")
    rate, at = film.get(cv2.CAP_PROP_FPS), -1
    film.set(cv2.CAP_PROP_POS_FRAMES, first := round(p["start"] * rate))
    for k in range(max(1, round(seconds * FPS))):
        while at < int(k * rate / FPS):
            ok, picture = film.read()
            at += 1
            if not ok:
                raise SystemExit(f"film {p['film']} is too short after picture {first + at}")
        yield picture[..., ::-1]


class Laid:
    """One piece of real water, bent once onto our own rock: `at` gives what it hides and its tone, for any of its pictures."""

    def __init__(self, p, w, h):
        first = next(pictures(p))
        ring = np.array(p["ring"], "f4")
        (x0, y0), (x1, y1) = np.maximum(ring.min(0).astype(int) - 60, 0), ring.max(0).astype(int) + 60
        self.p, self.cut = p, (slice(y0, y1), slice(x0, x1))
        part = linear(first[self.cut].astype("f4") / 255)
        # moss, wood and wet stone have a colour; white water has none, so its weakest channel tells it apart
        weak = part.min(-1)
        cast = np.median(part[weak > np.percentile(weak, 92)], 0)
        self.cast = (cast / cast.mean()).astype("f4")
        inside = np.zeros(weak.shape, "u1")
        cv2.fillPoly(inside, [np.round(ring - [x0, y0]).astype("i4")], 1)
        near = np.clip(cv2.distanceTransform(np.pad(inside, 1), cv2.DIST_L2, 5)[1:-1, 1:-1] / p["edge"], 0, 1)
        self.fray = p.get("fray", 0) * (1 - near)  # toward its edge only the thickest foam holds together
        self.near = near * near * (3 - 2 * near) * p["much"]
        there, here = (np.array([q[i] for q in p["pairs"]], "f8") for i in (0, 1))
        here = here * w / p.get("ruler", 2560)
        scale = w / 2560
        back = RBFInterpolator(here, there - [x0, y0], kernel="thin_plate_spline", smoothing=2.0)
        lo, hi = np.maximum(here.min(0) - 60 * scale, 0).astype(int), np.minimum(here.max(0) + 60 * scale, [w, h]).astype(int)
        gx, gy = np.arange(lo[0], hi[0] + 8, 8), np.arange(lo[1], hi[1] + 8, 8)
        grid = back(np.stack(np.meshgrid(gx, gy), -1).reshape(-1, 2)).reshape(len(gy), len(gx), 2).astype("f4")
        yy, xx = np.mgrid[0 : hi[1] - lo[1], 0 : hi[0] - lo[0]].astype("f4") / 8
        self.way = cv2.remap(grid, xx, yy, cv2.INTER_LINEAR)
        self.soft = 0.4 * max(float(np.linalg.norm(there[0] - there[-1]) / np.linalg.norm(here[0] - here[-1])), 1)
        self.box = (slice(lo[1], hi[1]), slice(lo[0], hi[0]))
        self.shape = None
        if "shape" in p:
            shape, whole = Laid(p["shape"], w, h), np.zeros((2, h, w), "f4")
            whole[:, shape.box[0], shape.box[1]] = shape.at(next(pictures(p["shape"])))
            whole = whole[:, self.box[0], self.box[1]]
            if smear := p.get("smear", 0) * scale:  # what falls is drawn out for as long as the shutter is open
                long = np.stack([cv2.GaussianBlur(f, (0, 0), sigmaX=1.2 * scale, sigmaY=smear) for f in whole])
                whole = 0.25 * whole + 0.75 * long
            self.shape = whole

    def at(self, picture):
        p = self.p
        level = (linear(picture[self.cut].astype("f4") / 255) / self.cast).min(-1)
        a = np.clip((level - p["dark"] - self.fray) / (p["light"] - p["dark"]), 0, 1) ** 0.85 * self.near
        a, t = (cv2.GaussianBlur(f, (0, 0), self.soft) for f in (a, np.clip(level / p["light"], 0, 1.15)))
        a, t = (cv2.remap(f, self.way[..., 0], self.way[..., 1], cv2.INTER_LINEAR, borderValue=0) for f in (a, t))
        if self.shape is not None:  # it runs inside another's shape: thicker and thinner, never beyond it
            a, t = self.shape[0] * np.clip(0.30 + 0.95 * a, 0, 1), 0.55 * self.shape[1] + 0.45 * t
        return a, np.maximum(t, 0.62)  # thick white water is never dark in itself; thin water lets the rock show instead


def pieces(name, kind):
    return [p for p in PIECES.get(name, []) if kind in p]


def cover(name, w, h, kind="photo"):
    """How much of each dot the white water hides, how bright it is in itself (1: its brightest), and what of it falls free."""
    hidden, tone, falls = np.zeros((h, w), "f4"), np.ones((h, w), "f4"), np.zeros((h, w), "f4")
    for p in pieces(name, kind):
        laid = Laid(p, w, h)
        a, t = np.mean([laid.at(picture) for picture in pictures(p, 1 / FPS if p.get("quick") else SHUTTER)], 0)
        s = laid.box
        tone[s] = np.where(a > hidden[s], t, tone[s])
        hidden[s] = np.maximum(hidden[s], a)
        if p.get("falls"):
            falls[s] = np.maximum(falls[s], a)
    return hidden, tone, falls


def reach(name, w, h):
    """Where a film may ever show, soft at its edge."""
    out = np.zeros((h, w), "f4")
    for p in pieces(name, "film"):
        laid = Laid(p, w, h)
        seen = np.clip(laid.shape[0] * 3, 0, 1) if laid.shape is not None else cv2.remap(np.clip(laid.near * 3, 0, 1), laid.way[..., 0], laid.way[..., 1], cv2.INTER_LINEAR, borderValue=0)
        out[laid.box] = np.maximum(out[laid.box], seen)
    return out
