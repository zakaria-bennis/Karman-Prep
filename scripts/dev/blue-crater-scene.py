"""The blue crater: the acid lake in the crater of Ijen on Java, seen west from the footpath on its eastern rim: over the low gap in the
far wall stands the volcano Raung, and in January the sun sets there. Mid morning, and the glow after sunset,
which gets its sky and its warm light when it is packed (blue-crater-plate.py). The shape is measured
and the colours are the real ones, seen from space (contains modified Copernicus Sentinel data 2019 to 2025; Copernicus DEM GLO-30,
DLR e.V. and Airbus Defence and Space GmbH, provided under Copernicus by the European Union and ESA); the finer gullies are cut by
calculated rain. public/places/blue-crater/CREDITS.md

    python scripts/dev/places/assets.py 4k aerial_rocks_02 aerial_rocks_04 marble_cliff_04 marble_cliff_05 gray_rocks rocky_trail
    python scripts/dev/places/assets.py 2k namaqualand_boulder_02 namaqualand_boulder_04 coast_rocks_05 boulder_01
    python scripts/dev/places/assets.py 16k kloppenheim_05_puresky industrial_sunset_puresky
    for l in day night; do python scripts/dev/blue-crater-scene.py $l /tmp/crater/$l.exr 2560 1600 192; done
"""
import hashlib
import importlib
import inspect
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, median_filter

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_volcano as volcano  # noqa: E402
import lakes_water as water  # noqa: E402

kit = lakes.kit
light, picture, fine = lakes.begin()
meadow = importlib.import_module("meadows-kit")
PITCH, HALF, LEVEL = -8.5, 33.0, 2146.0
SPOT, BEARING = (-8.05917, 114.24785), 276
DAYS = [f"49/M/HM/{y}/{m}/{s}_49MHM_{y}{m:02d}{d}_0_L2A" for y, m, d, s in ((2022, 5, 30, "S2A"), (2023, 5, 15, "S2A"), (2025, 7, 18, "S2B"), (2025, 6, 18, "S2B"), (2024, 5, 29, "S2A"), (2019, 7, 30, "S2B"), (2024, 8, 12, "S2B"))]
DEM = [f"Copernicus_DSM_COG_10_S0{a}_00_E{o}_00_DEM" for a in (9, 8) for o in (114, 113)]
rng = np.random.default_rng(8)

STEP, COARSE = 1.0, 30.0  # metres a dot of the crater itself, and of the land behind it
NEAR, FAR = (-1000, 1000, -60, 1740), (-20000, 20000, -60, 30000)
z, seen = volcano.seen_from_above(*SPOT, BEARING, NEAR, STEP, DAYS, DEM)
wide, wide_seen = volcano.seen_from_above(*SPOT, BEARING, FAR, COARSE, DAYS, DEM)
wide_seen = np.where((wide_seen.min(-1) > 0.13)[..., None], np.array([0.036, 0.056, 0.030]), wide_seen)
wide_seen = np.where(np.isnan(wide_seen), np.array([0.036, 0.056, 0.030]), wide_seen)  # clouds of that day; woods lie under them
# beyond the slopes the green lowland, and behind its coast the sea of Java
WIDEST = (-60000, 60000, -60, 78000)
low, _ = volcano.seen_from_above(*SPOT, BEARING, WIDEST, 100, [], DEM)


def noise(shape, *octaves, seed=1):
    r, n = np.random.default_rng(seed), 0
    for size, share in octaves:
        q = gaussian_filter(r.normal(size=[int(v / max(size / 3, 1)) + 9 for v in shape]).astype("f4"), 3 if size >= 3 else size)
        q = map_coordinates(q / q.std(), np.meshgrid(*[np.arange(v) / max(size / 3, 1) + 4 for v in shape], indexing="ij"), order=1) if size > 3 else q[: shape[0], : shape[1]] / q.std()
        n = n + share * q
    return n


MILK = np.median(seen[600:800, 900:1100], (0, 1)) * np.array([1.95, 1.42, 1.50])  # from above one sees it through the glare of the air
print("milk", MILK.round(3), flush=True)


def crater(z, seen):
    """The crater at a metre a dot: (heights over the lake, light thrown back, steepness, how far out in the lake)."""
    ya, xa = np.mgrid[0 : z.shape[0], 0 : z.shape[1]] * STEP
    xa, ya = xa + NEAR[0], ya + NEAR[2]
    # the lake is what the measurement found level; its true outline is where the colour changes from turquoise to ash
    blue = (seen[..., 2] - seen[..., 0]) / (seen[..., 2] + seen[..., 0] + 0.02)
    lake = ((gaussian_filter(blue, 3) > 0.16) & (z < LEVEL + 14) & (seen.sum(-1) > 0.3)) | (gaussian_filter(z, 4) < LEVEL + 0.8) & (np.hypot(xa, ya - 700) < 640)
    lake = gaussian_filter(lake.astype("f4"), 6) + 0.05 * noise(z.shape, (48, 1.0), (18, 0.7), (7, 0.5), (3, 0.25), seed=4) > 0.5
    off, inside = distance_transform_edt(~lake) * STEP, distance_transform_edt(lake) * STEP
    bed = -np.minimum(inside * 0.35, 3)  # the shore runs on under the water
    LOW = LEVEL + 0.02 + np.minimum(off * 0.12, 3)
    ease = np.clip(off / (75 + 22 * noise(z.shape, (70, 1.0), (24, 0.5), seed=6)), 0, 1)
    z = np.where(lake, LEVEL + bed, np.maximum(LEVEL + (z - LEVEL) * (0.10 + 0.90 * ease * ease * (3 - 2 * ease)) * np.clip(off / 6, 0, 1), LOW))
    # a dot of the lake's colour that spills over its shore is no colour of the land
    spill = distance_transform_edt(off < 16, return_distances=False, return_indices=True)
    seen = np.where(((off < 16) & ~lake)[..., None], seen[spill[0], spill[1]], seen)
    # lava lies in beds, some hard and some soft: rain leaves the hard ones standing as bands and ledges
    steep = np.hypot(*np.gradient(gaussian_filter(z, 8), STEP))
    z = z + noise(z.shape, (80, 1.0), (36, 0.8), (16, 0.35), (7, 0.12), seed=2) * np.clip(steep, 0.12, 0.9) * 2.4 * ~lake * np.clip(np.hypot(xa, ya) / 90 - 0.3, 0, 1)
    # the first runnels, straight down into the lake, more of them the higher one looks; the rain then finds its way in them
    round_ = np.arctan2(xa, ya - 640) * 430 + 14 * noise(z.shape, (110, 1.0), (40, 0.6), seed=41)
    reach_ = off * np.clip(steep * 1.6 - 0.35, 0, 1)
    for wide, deep, seed in ((61, 8.0, 42), (27, 3.4, 43), (11, 1.3, 44)):
        line = round_ / wide + 0.75 * noise(z.shape, (wide * 2.2, 1.0), (wide * 0.8, 0.6), seed=seed)
        some = np.clip(0.55 + 0.65 * noise(z.shape, (170, 1.0), (60, 0.6), seed=seed + 10), 0.05, 1.4)  # here a wall is cut to pieces, there it is whole
        each = np.random.default_rng(seed).uniform(0.25, 1.25, 4096)[np.floor(line).astype(int) % 4096]  # no two of them alike
        z = z - deep * some * each * (1 - np.abs(line % 1 * 2 - 1)) ** 1.5 * np.clip(reach_ / (wide * 1.2), 0, 1) * np.clip(np.hypot(xa, ya) / 90 - 1, 0, 1)
    beds = z + 5 * noise(z.shape, (300, 1.0), (100, 0.3), seed=5)
    bands = np.interp(beds / 9.0 % 23, np.arange(24), np.append(b := np.random.default_rng(3).uniform(0, 1, 23) ** 1.6, b[0]))
    here = np.clip(1.5 - np.hypot(xa, ya) / 80, 0, 0.98)  # where one stands the ash lies trodden and firm
    hard = np.clip(bands * np.clip((steep - 0.45) * 2.2, 0, 1), 0, 0.93)
    hard = np.maximum(gaussian_filter(hard, 4), here)
    rim = np.minimum(np.minimum(xa - NEAR[0], NEAR[1] - xa), np.minimum(ya - NEAR[2], NEAR[3] - ya))
    hard = np.maximum(hard, np.clip(1.6 - rim / 50, 0, 1))  # at the map's edge the rain would run off and dig without end
    before = z.copy()
    z, flow = volcano.rained(z, STEP, np.where(lake, 0.99, hard), 2_500_000, life=160, brush=3, carry=8.0, drop=0.12)
    z = before + 12 * np.tanh((z - before) / 12) * np.clip((np.hypot(xa, ya) - 70) / 130, 0, 1)  # the measured shape stays
    # what stands alone on the slope crumbles
    z = gaussian_filter(median_filter(z, 5), 0.9)
    z = np.where(lake, LEVEL + bed, np.clip(z, LOW, np.maximum(before + 0.6 + off * 0.12, LOW))) - LEVEL
    # the last metres run out flat into the water
    bank = off + 2.5 * noise(z.shape, (30, 1.0), (9, 0.6), seed=17)
    z = np.where(lake, z, np.minimum(gaussian_filter(np.where(lake, 0, z), 1.2), 0.03 + 0.30 * off + 0.05 * np.clip(bank, 0, 40) ** 1.6 + 4 * np.maximum(off - 14, 0)))
    run = np.clip(np.log1p(gaussian_filter(flow, 0.8)) / np.log(1500), 0, 1)
    gy, gx = np.gradient(z, STEP)
    steep = np.hypot(gx, gy)
    hollow = np.clip((gaussian_filter(z, 9) - z) / 3.0, -1, 1)

    # colours: the light of that day is taken out again, since our own sun will shine on it
    g2, g1 = np.gradient(gaussian_filter(z, 10), STEP)
    turn = np.radians(BEARING)
    sun = np.radians(50) - turn, np.radians(52)
    lit = (np.sin(sun[1]) - np.cos(sun[1]) * (np.sin(sun[0]) * g1 + np.cos(sun[0]) * g2)) / np.sqrt(1 + g1**2 + g2**2)
    c = np.nan_to_num(seen) / np.clip(0.30 + 0.70 * lit / np.sin(sun[1]), 0.45, 1.35)[..., None]
    # what lay in shade that day looks blue from above: it gets the ash's own gray again
    gray = c @ np.array([0.2126, 0.7152, 0.0722])
    shady = np.clip((c[..., 2] / (c[..., 0] + 0.01) - 0.72) / 0.25, 0, 1)[..., None]
    grown = (np.clip((c[..., 1] / (c[..., 0] + 0.01) - 1.0) / 0.12, 0, 1) * np.clip((c[..., 1] / (c[..., 2] + 0.005) - 1.15) / 0.2, 0, 1))[..., None]  # but where plants are, green stays
    c = c + (gray[..., None] * np.array([1.07, 1.0, 0.91]) - c) * 0.45 * (1 - grown)
    c = c + (np.maximum(gray, 0.13)[..., None] * np.array([1.10, 1.0, 0.88]) * 1.12 - c) * shady
    # finer than space can see: pale ash in the runnels, dark lava where it is steep and hard, stains in bands along the beds
    ash = noise(z.shape, (28, 0.6), (10, 0.5), (4, 0.4), seed=9)
    tone = np.interp(beds / 5.0 % 31, np.arange(32), np.append(b := np.random.default_rng(7).normal(0, 1, 31), b[0]))
    c *= (1 + 0.20 * np.clip(tone, -1.2, 2) * np.clip(0.45 + 0.6 * noise(z.shape, (90, 1.0), (28, 0.7), seed=23), 0, 1.4) * np.clip(steep * 1.8 - 0.5, 0, 1) + 0.16 * ash - 0.20 * np.clip(hard * steep, 0, 0.8) + 0.24 * run * np.clip(steep * 2, 0, 1) - 0.22 * np.clip(hollow, 0, 1) + 0.12 * np.clip(-hollow, 0, 1))[..., None]
    rust = np.clip(noise(z.shape, (180, 1.0), (44, 0.5), seed=12) - 0.5, 0, 1)[..., None] * np.clip(steep * 1.6 - 0.3, 0, 1)[..., None]
    c = c * (1 + rust * (np.array([0.18, 0.0, -0.14]) * 0.8))
    # sulphur: where the gas comes out on the southern shore, and thin along the water's edge there
    VENT = -224.0, 504.0
    near_vent = np.exp(-(((xa - VENT[0]) / 85) ** 2 + ((ya - VENT[1]) / 70) ** 2))
    seams = noise(z.shape, (60, 0.6), (21, 0.8), (7, 0.7), (2.5, 0.5), seed=14)
    yellow = np.clip(near_vent * 1.1 + 0.42 * seams - 0.75, 0, 1) * np.clip(near_vent * 5, 0, 1) * ~lake
    c = c + (np.array([0.56, 0.50, 0.25]) * (0.8 + 0.25 * np.clip(noise(z.shape, (5, 1.0), (2, 0.6), seed=15), -1.5, 1.5))[..., None] - c) * np.clip(yellow * 1.2, 0, 0.62)[..., None]
    # hollows of every size hold shade and damp, ribs are bleached
    for wide, deep, much in ((2.5, 0.35, 0.10), (7, 1.0, 0.14), (22, 3.0, 0.12)):
        c = c * (1 - much * np.clip((gaussian_filter(z, wide) - z) / deep, -1.2, 1.8))[..., None]
    middle = np.array([0.255, 0.235, 0.205])
    c = c + ((c @ np.array([0.2126, 0.7152, 0.0722]))[..., None] * np.array([1.05, 1.0, 0.93]) - c) * 0.38  # weathered to gray
    c = 1.06 * middle * (np.maximum(c, 0.004) / middle) ** 1.05
    c = 0.62 * c / (0.62 + 0.45 * c)  # nothing there is whiter than dry ash
    # the lake falls and rises, and leaves a pale crust along its edge
    crust = np.exp(-(((off - 3.2 - 1.2 * noise(z.shape, (26, 1.0), (8, 0.6), seed=27)) / 1.7) ** 2)) * np.clip(0.7 + 0.5 * noise(z.shape, (40, 1.0), (6, 0.5), seed=28), 0, 1) * ~lake
    c = c + (np.array([0.40, 0.39, 0.33]) - c) * (0.60 * crust)[..., None]
    c = np.clip(c, 0.012, 0.6)
    return z.astype("f4"), c.astype("f4"), steep.astype("f4"), inside.astype("f4")


KEPT = f"{kit.ASSETS}/crater_{hashlib.md5((inspect.getsource(crater) + repr((SPOT, BEARING, NEAR, STEP, DAYS))).encode()).hexdigest()[:10]}.npz"
if not os.path.exists(KEPT):
    np.savez(KEPT, *crater(z, seen))
z, c, steep, out = np.load(KEPT).values()


def at(field, x, y, box, step, order=1):
    return map_coordinates(field, [(y - box[2]) / step - 0.5, (x - box[0]) / step - 0.5], order=order, mode="nearest")


class Ground:
    z = None

    @staticmethod
    def at(_, x, y, order=1):
        inner = at(z, x, y, NEAR, STEP, order)
        edge = np.clip(np.minimum(NEAR[1] - np.abs(x), NEAR[3] - y) / 160, 0, 1)
        far_edge = np.clip(np.minimum(FAR[1] - np.abs(x), FAR[3] - y) / 900, 0, 1)
        outer = at(wide, x, y, FAR, COARSE) * far_edge + at(low, x, y, WIDEST, 100) * (1 - far_edge)
        # the earth curves away
        return inner * edge + (outer - LEVEL) * (1 - edge) - (np.hypot(x, y) / 1000) ** 2 * 0.067


here = float(Ground.at(None, np.array([0.0]), np.array([0.0]))[0])
EYE = here + 2.6
print("eye", round(EYE, 2), [round(float(Ground.at(None, np.array([0.0]), np.array([q]))[0]), 1) for q in (5.0, 10, 20, 40, 80, 150, 250, 350)], flush=True)

along = np.concatenate([np.geomspace(140, 1500, int(3100 * fine)), np.geomspace(1501, 165000, int(700 * fine))])
ahead, side = np.meshgrid(along, np.linspace(-1, 1, int(2300 * fine)), indexing="ij")
side = side * (ahead + 1.5) * 0.70
h = Ground.at(None, side, ahead, 1)
edge = np.clip(np.minimum(NEAR[1] - np.abs(side), NEAR[3] - ahead) / 160, 0, 1)[..., None]
near = np.clip(np.minimum(NEAR[1] - np.abs(side), 1290 - ahead) / 120, 0, 1)[..., None]  # behind the gap the satellite's own colours
colour = np.stack([at(c[..., k], side, ahead, NEAR, STEP) for k in range(3)], -1) * near + np.stack([at(np.nan_to_num(wide_seen[..., k], nan=0.05), side, ahead, FAR, COARSE) for k in range(3)], -1) * (1 - near)
haze = colour.mean(-1, keepdims=True)
colour = colour + (haze - colour) * 0.30 * (1 - near)  # one sees woods paler from the side than from above
beyond = np.clip(np.maximum(np.abs(side) - FAR[1], ahead - FAR[3]) / 900 + 1, 0, 1)[..., None]
fields = noise((400, 400), (30, 0.8), (9, 0.6), (3, 0.5), seed=31)
green = np.array([0.034, 0.048, 0.030]) * (1 + 0.35 * at(fields, side, ahead, (-60000, 60000, -60, 78000), 300))[..., None]
sea = at(low, side, ahead, WIDEST, 100)[..., None] < 1.5
colour = colour * (1 - beyond) + np.where(sea, np.array([0.02, 0.045, 0.065]), np.clip(green, 0.01, 0.2)) * beyond
colour = np.maximum(colour, np.array([0.030, 0.042, 0.022]) * (1 - near))
slope = at(steep, side, ahead, NEAR, STEP) * edge[..., 0]
# the walls: a scan laid along their face, so that they stand out in blocks and crumbs; here broken, there smooth with ash
rock = np.clip(slope * 1.7 - 0.55, 0, 1) * (h > 1)
broken = np.clip(0.55 + 0.55 * at(fields, side, ahead, (-1000, 1000, 0, 2000), 5.0), 0.08, 1.3) * np.clip((1700 - ahead) / 200, 0, 1)
blocks, cliff, crumb = ((q := p - gaussian_filter(p, 200, mode="wrap")) / q.std() for p in map(lakes.height_picture, ("aerial_rocks_02", "marble_cliff_04", "gray_rocks")))
gy, gx = (at(gaussian_filter(g, 3), side, ahead, NEAR, STEP) * edge[..., 0] for g in np.gradient(z, STEP))
long = np.sqrt(1 + gx * gx + gy * gy)
# laid on from the front, from the side and from above, each as far as the wall faces that way, so that it is never drawn out
faces = np.stack([gy**2, gx**2, np.ones_like(gx)]) ** 1.5
faces /= faces.sum(0)
every = lambda q, metres, k: sum(f * lakes.lay(q, u + k, v, metres) for f, u, v in zip(faces, (side, ahead, side), (h, h, ahead), strict=True))  # noqa: E731
relief = 2.6 * every(cliff, 130, 0) + 1.5 * every(blocks, 47, 9) + 0.55 * every(crumb, 13, 5)
# and it breaks off in ledges, a bed at a time, each bed as wide and as firm as it likes
bed = (h + 3.5 * at(fields, side, ahead, (-1000, 1000, 0, 2000), 5.0) + 0.9 * relief) / 7.5
firm = np.random.default_rng(51).uniform(0, 1, 256)[np.floor(bed).astype(int) % 256]
relief = relief + 1.5 * firm * np.clip((bed % 1 - 0.55) / 0.12, -0.5, 0.5) * np.clip(slope * 2 - 0.7, 0, 1)
# it stands out from the face of the wall, not up from it: straight up, every crumb on a steep wall is drawn out into a streak
push = broken * np.clip(slope * 1.5 - 0.1, 0.10, 1) * np.clip(h / 4, 0, 1) * relief
pit = np.clip(-relief / 3.6, -0.7, 1.4) * broken * np.clip(slope * 1.5, 0.3, 1)
colour = colour * (1 - 0.42 * pit * np.clip((1700 - ahead) / 200, 0, 1))[..., None]
foot = np.clip(1.4 - ahead / 90, 0.45, 1) * np.clip(6 - ahead / 60, 0, 1) * np.clip(1.6 - slope, 0, 1)
lumps = sum(k * (q := gaussian_filter(np.random.default_rng(33 + s).normal(size=(512, 512)), s, mode="wrap")) / q.std() for s, k in ((40, 0.5), (15, 0.3), (6, 0.15)))
crust = lakes.lay(lakes.height_picture("aerial_rocks_02"), side, ahead, 9.0) - 0.5
h = h + foot * (0.5 * lakes.lay(lumps, side, ahead, 60) + 0.15 * crust + 0.20 * (lakes.lay(lakes.height_picture("rocky_trail"), side * 0.8 + ahead * 0.6, ahead * 0.8 - side * 0.6, 17.0) - 0.5) + 0.07 * (lakes.lay(lakes.height_picture("gray_rocks"), side, ahead, 3.1) - 0.5))
o = lakes.sheet("land", side - gx / long * push, ahead - gy / long * push, h + push / long, [("red", colour[..., 0]), ("green", colour[..., 1]), ("blue", colour[..., 2]), ("rock", rock), ("far", np.clip((ahead - 1500) / 1500, 0, 1))])
p = lakes.Paint("ash")
base = p.node("ShaderNodeCombineColor", *(p.number(k) for k in ("red", "green", "blue"))).outputs[0]
grit, stone = p.scan("aerial_rocks_02", "disp", 9.0), p.scan("marble_cliff_04", "disp", 21.0)
crowns = p.ramp(p.node("ShaderNodeTexNoise", p.node("ShaderNodeNewGeometry").outputs["Position"], None, 0.03, 9.0, 0.72).outputs[0], (0.38, 0.0), (0.62, 1.0))  # woods seen from afar
grain = p.mix(p.number("far"), p.mix(p.number("rock"), p.mix(0.5, p.mix(0.5, grit, p.scan("aerial_rocks_04", "disp", 37.0, 0.9)), p.scan("gray_rocks", "disp", 3.1, 0.4)), stone), crowns)
c1 = p.mix(1.0, base, p.ramp(grain, (0.38, 0.60), (0.62, 1.32)), "MULTIPLY")
stony = p.node("ShaderNodeHueSaturation", None, 0.0, 1.0, 1.0, p.mix(0.5, p.scan("aerial_rocks_02", "diff", 27, 0.8), p.scan("aerial_rocks_04", "diff", 64, 2.0))).outputs[0]
c1 = p.mix(p.sum("SUBTRACT", 1.0, p.number("far")), c1, p.mix(1.0, c1, p.ramp(stony, (0.12, 0.60), (0.42, 1.36)), "MULTIPLY"))
c1 = p.mix(p.number("rock"), c1, p.mix(1.0, c1, p.ramp(p.scan("marble_cliff_05", "disp", 7.5, 0.6), (0.36, 0.62), (0.64, 1.30)), "MULTIPLY"))
level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
wet = p.ramp(p.sum("DIVIDE", p.sum("ADD", level, p.sum("MULTIPLY", grain, 0.9)), 3.0), (0.22, 1.0), (0.62, 0.0))
p.put(p.mix(p.sum("MULTIPLY", wet, 0.55), c1, p.mix(1.0, c1, (0.74, 0.71, 0.65, 1), "MULTIPLY")), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
p.body.inputs["Specular IOR Level"].default_value = 0.10
b = p.node("ShaderNodeBump")
b.inputs["Distance"].default_value, b.inputs["Strength"].default_value = 1.1, 0.8
p.put(grain, b.inputs["Height"])
p.put(b.outputs[0], p.body.inputs["Normal"])
o.data.materials.append(p.m)

# blocks that fell from the walls: many small ones, few large, most of them where a slope runs out
drop = lakes.rocks("namaqualand_boulder_02", "namaqualand_boulder_04", "coast_rocks_05", "boulder_01")
lakes.tone(drop, 0.12, 2.1, (1.04, 1.0, 0.93))
n = 420000
y, x = rng.uniform(150, 1180, n), rng.uniform(-1, 1, n)
x = x * np.minimum(y * 0.70, 900)
h, lean = Ground.at(None, x, y), at(steep, x, y, NEAR, STEP)
keep = (h > 0.35) & (rng.uniform(size=n) < np.clip(1.25 - h / 90, 0.12, 1) * np.clip(1.5 - lean, 0.05, 1) * np.clip(0.3 + 0.8 * at(fields, x, y, (-1000, 1000, 0, 2000), 5.0), 0.04, 1))
x, y, h = x[keep], y[keep], h[keep]
size = 0.3 + 5.5 * rng.uniform(size=len(x)) ** 14
kit.scatter("stones", drop, np.stack([x, y, h - size * 0.36], -1), size, [1] * len(drop), 0.4)

# sulphur and clay float in the lake, so its colour is that of milk and not of depth
milk = lakes.Paint("milk")
yy, xx = np.meshgrid(np.linspace(60, 1152, 900), np.linspace(-800, 800, 900), indexing="ij")
swirl = noise((900, 900), (180, 1.0), (66, 0.7), (27, 0.4), (9, 0.2), seed=21)
deep = at(out, xx, yy, NEAR, STEP)
shallow = 0.75 * np.exp(-deep / (9 + 5 * np.clip(swirl, -1, 2)))
sulphur = 0.55 * np.exp(-np.hypot((xx + 205) / 60, (yy - 500) / 75) * (1.1 - 0.35 * swirl)).clip(0, 1)
floor = lakes.sheet("milk", xx, yy, np.full(xx.shape, -0.5), [("swirl", swirl * 0.5 + 0.5), ("shallow", shallow), ("sulphur", sulphur)])
cloudy = milk.mix(milk.ramp(milk.number("swirl"), (0.0, 0.0), (1.0, 1.0)), (*(MILK * 0.84), 1), (*(MILK * 1.12), 1))
cloudy = milk.mix(milk.number("shallow"), cloudy, (0.44, 0.60, 0.56, 1))  # paler where the bank is near under it
milk.put(milk.mix(milk.number("sulphur"), cloudy, (0.52, 0.60, 0.36, 1)), milk.body.inputs["Base Color"])
milk.body.inputs["Roughness"].default_value = 1.0
milk.body.inputs["Specular IOR Level"].default_value = 0.0
floor.data.materials.append(milk.m)
water.still(EYE, HALF, 40, wind=0.0030, longest=9.0, breath=140.0, calm=0.25, far=11.0)  # it ends behind the low gap, whose far side falls away below it
bpy.context.scene.cycles.caustics_reflective = bpy.context.scene.cycles.caustics_refractive = False
if light == "night":  # January: the sun has just gone behind Raung
    meadow.photographed("industrial_sunset_puresky", 26, 5, 0.35, (1, 0.55, 0.38), 0.42, face=0.672, angle=12, shown=0.42)
else:  # January, half past nine
    meadow.photographed("kloppenheim_05_puresky", 161, 51, 6.0, (1, 0.94, 0.86), 0.62, face=0.66, shown=1.25)
# shade between pale walls is lit by the walls as much as by the blue sky
world = bpy.context.scene.world
p, back = lakes.Paint("", world), world.node_tree.nodes["Background"]
blue = back.inputs[0].links[0].from_socket
p.put(p.mix(p.node("ShaderNodeLightPath").outputs["Is Diffuse Ray"], blue, p.mix(1.0, blue, (1.12, 1.0, 0.80, 1) if light == "day" else (1.30, 1.0, 0.86, 1), "MULTIPLY")), back.inputs[0])
kit.render(*picture, EYE, PITCH, HALF, clear=False)
lakes.memory()
