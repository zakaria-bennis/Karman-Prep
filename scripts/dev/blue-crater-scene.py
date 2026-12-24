"""The blue crater: the acid lake in the crater of Ijen on Java, from the ash of its southern rim, in the afternoon and in a rose
dusk. Its shape is measured and its colours are the real ones, seen from space (contains modified Copernicus Sentinel data 2019 to
2025; Copernicus DEM GLO-30, DLR e.V. and Airbus Defence and Space GmbH, provided under Copernicus by the European Union and ESA);
the finer gullies are cut by calculated rain. public/places/blue-crater/CREDITS.md

    for l in day night; do python scripts/dev/blue-crater-scene.py $l /tmp/crater/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py blue-crater /tmp/crater eye=179.2 pitch=-8.5 dip=1.6 half=33 day=1.0 night=1.0 swell=0.02 sky=479511:0:1:0.75 dusk=1 nightsky=8257805:0:0.5:0.8
"""
import importlib
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, median_filter

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_sky  # noqa: E402
import lakes_volcano as volcano  # noqa: E402
import lakes_water as water  # noqa: E402

kit = lakes.kit
light, picture, fine = lakes.begin()
PITCH, HALF, LEVEL = -8.5, 33.0, 2146.0
DAY, DUSK = (1.0, "479511:0:1:0.75"), (1.0, "8257805:0:0.5:0.8")  # as for lakes-plate.py: the water shows them
SPOT, BEARING = (-8.06419, 114.24380), 352
DAYS = [f"49/M/HM/{y}/{m}/{s}_49MHM_{y}{m:02d}{d}_0_L2A" for y, m, d, s in ((2022, 5, 30, "S2A"), (2023, 5, 15, "S2A"), (2025, 7, 18, "S2B"), (2025, 6, 18, "S2B"), (2024, 5, 29, "S2A"), (2019, 7, 30, "S2B"), (2024, 8, 12, "S2B"))]
lakes_sky.DIP = 1.6
DEM = [f"Copernicus_DSM_COG_10_S0{a}_00_E{o}_00_DEM" for a in (9, 8) for o in (114, 113)]
rng = np.random.default_rng(8)

STEP = 1.0  # metres a dot of the crater itself
NEAR, FAR = (-1000, 1000, -60, 1740), (-7000, 7000, -60, 9000)
z, seen = volcano.seen_from_above(*SPOT, BEARING, NEAR, STEP, DAYS, DEM)
wide, wide_seen = volcano.seen_from_above(*SPOT, BEARING, FAR, 20, DAYS[:3], DEM)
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


ya, xa = np.mgrid[0 : z.shape[0], 0 : z.shape[1]] * STEP
xa, ya = xa + NEAR[0], ya + NEAR[2]
# the lake is what the measurement found level; its true outline is where the colour changes from turquoise to ash
blue = (seen[..., 2] - seen[..., 0]) / (seen[..., 2] + seen[..., 0] + 0.02)
lake = ((gaussian_filter(blue, 3) > 0.16) & (z < LEVEL + 14) & (seen.sum(-1) > 0.3)) | (gaussian_filter(z, 4) < LEVEL + 0.8) & (np.hypot(xa, ya - 700) < 640)
lake = gaussian_filter(lake.astype("f4"), 6) + 0.05 * noise(z.shape, (48, 1.0), (18, 0.7), seed=4) > 0.5
off = distance_transform_edt(~lake) * STEP
LOW = LEVEL + 0.3 + np.minimum(off * 0.10, 3)
ease = np.clip(off / (75 + 22 * noise(z.shape, (70, 1.0), (24, 0.5), seed=6)), 0, 1)
z = np.where(lake, LEVEL - 3, np.maximum(LEVEL + (z - LEVEL) * (0.10 + 0.90 * ease * ease * (3 - 2 * ease)) * np.clip(off / 6, 0, 1), LOW))
# a dot of the lake's colour that spills over its shore is no colour of the land
MILK = np.median(seen[lake], 0) * np.array([1.55, 1.45, 1.52])  # from above one sees it through the glare of the air
spill = distance_transform_edt(off < 16, return_distances=False, return_indices=True)
seen = np.where(((off < 16) & ~lake)[..., None], seen[spill[0], spill[1]], seen)
# lava lies in beds, some hard and some soft: rain leaves the hard ones standing as bands and ledges
steep = np.hypot(*np.gradient(gaussian_filter(z, 8), STEP))
z = z + noise(z.shape, (80, 1.0), (36, 0.8), (16, 0.35), (7, 0.12), seed=2) * np.clip(steep, 0.12, 0.9) * 2.4 * ~lake * np.clip(np.hypot(xa, ya) / 90 - 0.3, 0, 1)
bed = z + 5 * noise(z.shape, (300, 1.0), (100, 0.3), seed=5)
bands = np.interp(bed / 9.0 % 23, np.arange(24), np.append(b := np.random.default_rng(3).uniform(0, 1, 23) ** 1.6, b[0]))
here = np.clip(1.5 - np.hypot(xa, ya) / 80, 0, 0.98)  # where one stands the ash lies trodden and firm
hard = np.clip(bands * np.clip((steep - 0.45) * 2.2, 0, 1), 0, 0.93)
hard = np.maximum(gaussian_filter(hard, 4), here)
before = z.copy()
z, flow = volcano.rained(z, STEP, np.where(lake, 0.99, hard), 7_000_000, life=160, brush=3, carry=8.0, drop=0.12)
z = before + (z - before) * np.clip((np.hypot(xa, ya) - 70) / 130, 0, 1)
# what stands alone on the slope crumbles
z = gaussian_filter(median_filter(z, 5), 0.9)
z = np.where(lake, LEVEL - 3, np.clip(z, LOW, np.maximum(before + 0.6 + off * 0.12, LOW))) - LEVEL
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
tone = np.interp(bed / 5.0 % 31, np.arange(32), np.append(b := np.random.default_rng(7).normal(0, 1, 31), b[0]))
c *= (1 + 0.27 * np.clip(tone, -1.2, 2) * np.clip(steep * 1.8 - 0.5, 0, 1) + 0.16 * ash - 0.20 * np.clip(hard * steep, 0, 0.8) + 0.24 * run * np.clip(steep * 2, 0, 1) - 0.22 * np.clip(hollow, 0, 1) + 0.12 * np.clip(-hollow, 0, 1))[..., None]
rust = np.clip(noise(z.shape, (180, 1.0), (44, 0.5), seed=12) - 0.5, 0, 1)[..., None] * np.clip(steep * 1.6 - 0.3, 0, 1)[..., None]
c = c * (1 + rust * (np.array([0.18, 0.0, -0.14]) * 0.8))
# sulphur: where the gas comes out on the south-eastern shore, and thin along the water's edge there
VENT = 78.0, 330.0
near_vent = np.exp(-(((xa - VENT[0]) / 95) ** 2 + ((ya - VENT[1]) / 60) ** 2))
yellow = np.clip(near_vent * (1.6 + 0.6 * noise(z.shape, (44, 0.7), (14, 0.6), (5, 0.4), seed=14)) - 0.40, 0, 1) * ~lake
c = c + (np.array([0.62, 0.50, 0.09]) - c) * (0.8 * yellow)[..., None]
c = 0.62 * c / (0.62 + 0.45 * c)  # nothing there is whiter than dry ash
c = np.clip(c, 0.012, 0.6)


def at(field, x, y, box, step, order=1):
    return map_coordinates(field, [(y - box[2]) / step - 0.5, (x - box[0]) / step - 0.5], order=order, mode="nearest")


class Ground:
    z = None

    @staticmethod
    def at(_, x, y, order=1):
        inner = at(z, x, y, NEAR, STEP, order)
        edge = np.clip(np.minimum(NEAR[1] - np.abs(x), NEAR[3] - y) / 160, 0, 1)
        far_edge = np.clip(np.minimum(FAR[1] - np.abs(x), FAR[3] - y) / 900, 0, 1)
        outer = at(wide, x, y, FAR, 20) * far_edge + at(low, x, y, WIDEST, 100) * (1 - far_edge)
        # the earth curves away
        return inner * edge + (outer - LEVEL) * (1 - edge) - (np.hypot(x, y) / 1000) ** 2 * 0.067


here = float(Ground.at(None, np.array([0.0]), np.array([0.0]))[0])
EYE = here + 2.6
print("eye", round(EYE, 2), [round(float(Ground.at(None, np.array([0.0]), np.array([q]))[0]), 1) for q in (5.0, 10, 20, 40, 80, 150, 250, 350)], flush=True)

ahead, side = np.meshgrid(lakes.rows(Ground, 2.2, 165000, 0.70, int(2300 * fine)), np.linspace(-1, 1, int(2300 * fine)), indexing="ij")
side = side * (ahead + 1.5) * 0.70
h = Ground.at(None, side, ahead, 1)
edge = np.clip(np.minimum(NEAR[1] - np.abs(side), NEAR[3] - ahead) / 160, 0, 1)[..., None]
colour = np.stack([at(c[..., k], side, ahead, NEAR, STEP) for k in range(3)], -1) * edge + np.stack([at(np.nan_to_num(wide_seen[..., k], nan=0.05), side, ahead, FAR, 20) for k in range(3)], -1) * (1 - edge)
beyond = np.clip(np.maximum(np.abs(side) - FAR[1], ahead - FAR[3]) / 900 + 1, 0, 1)[..., None]
fields = noise((400, 400), (30, 0.8), (9, 0.6), (3, 0.5), seed=31)
green = np.array([0.050, 0.068, 0.036]) * (1 + 0.35 * at(fields, side, ahead, (-60000, 60000, -60, 78000), 300))[..., None]
sea = at(low, side, ahead, WIDEST, 100)[..., None] < 1.5
colour = colour * (1 - beyond) + np.where(sea, np.array([0.02, 0.045, 0.065]), np.clip(green, 0.01, 0.2)) * beyond
colour = np.where((ahead > 1700)[..., None], np.maximum(colour, [0.030, 0.042, 0.022]), colour)
slope = at(steep, side, ahead, NEAR, STEP) * edge[..., 0]
# split rock on the walls, and at our feet the crust of the ash as it was scanned
wall, high = side + ahead * 0.35, h * 1.25 + ahead * 0.25
rock = np.clip(slope * 1.7 - 0.7, 0, 1) * (h > 1)
h = h + rock * sum(out * lakes.facets(wall, high, size, 60 + k) for k, (size, out) in enumerate(((23, 1.1), (8, 0.45)))) * np.clip(ahead / 200 - 0.6, 0, 1)
foot = np.clip(1.4 - ahead / 90, 0.45, 1) * np.clip(6 - ahead / 60, 0, 1) * np.clip(1.6 - slope, 0, 1)
lumps = sum(k * (q := gaussian_filter(np.random.default_rng(33 + s).normal(size=(512, 512)), s, mode="wrap")) / q.std() for s, k in ((40, 0.5), (15, 0.3), (6, 0.15)))
crust = lakes.lay(lakes.height_picture("aerial_rocks_02"), side, ahead, 9.0) - 0.5
h = h + foot * (0.5 * lakes.lay(lumps, side, ahead, 60) + 0.15 * crust + 0.20 * (lakes.lay(lakes.height_picture("rocky_trail"), side * 0.8 + ahead * 0.6, ahead * 0.8 - side * 0.6, 17.0) - 0.5) + 0.07 * (lakes.lay(lakes.height_picture("gray_rocks"), side, ahead, 3.1) - 0.5))
o = lakes.sheet("land", side, ahead, h, [("red", colour[..., 0]), ("green", colour[..., 1]), ("blue", colour[..., 2]), ("rock", rock)])
p = lakes.Paint("ash")
base = p.node("ShaderNodeCombineColor", *(p.number(k) for k in ("red", "green", "blue"))).outputs[0]
grit, stone = p.scan("aerial_rocks_02", "disp", 9.0), p.scan("marble_cliff_04", "disp", 21.0)
grain = p.mix(p.number("rock"), p.mix(0.5, p.mix(0.5, grit, p.scan("aerial_rocks_04", "disp", 37.0, 0.9)), p.scan("gray_rocks", "disp", 3.1, 0.4)), stone)
c1 = p.mix(1.0, base, p.ramp(grain, (0.28, 0.72), (0.72, 1.24)), "MULTIPLY")
c1 = p.mix(p.number("rock"), c1, p.mix(1.0, c1, p.ramp(p.scan("marble_cliff_05", "disp", 7.5, 0.6), (0.25, 0.70), (0.75, 1.28)), "MULTIPLY"))
level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
wet = p.ramp(p.sum("DIVIDE", p.sum("ADD", level, p.sum("MULTIPLY", grain, 0.9)), 3.0), (0.22, 1.0), (0.62, 0.0))
p.put(p.mix(p.sum("MULTIPLY", wet, 0.55), c1, p.mix(1.0, c1, (0.42, 0.40, 0.36, 1), "MULTIPLY")), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
p.body.inputs["Specular IOR Level"].default_value = 0.10
b = p.node("ShaderNodeBump")
b.inputs["Distance"].default_value, b.inputs["Strength"].default_value = 0.5, 0.6
p.put(grain, b.inputs["Height"])
p.put(b.outputs[0], p.body.inputs["Normal"])
o.data.materials.append(p.m)

# loose stones on the ash, few and small, lying where they rolled to
drop = lakes.rocks("namaqualand_boulder_02", "namaqualand_boulder_04", "coast_rocks_05", "boulder_01")
lakes.tone(drop, 0.30, 1.15, (1.05, 1.0, 0.94))
n = 2600
y = 3 + 150 * rng.uniform(size=n) ** 1.7
x = rng.uniform(-0.75, 0.75, n) * (y + 3)
size = 0.03 + 0.65 * rng.uniform(size=n) ** 9
kit.scatter("stones", drop, np.stack([x, y, Ground.at(None, x, y) - size * 0.22], -1), size, [1] * len(drop), 0.4)

# sulphur and clay float in the lake, so its colour is that of milk and not of depth
milk = lakes.Paint("milk")
yy, xx = np.meshgrid(np.linspace(150, 1300, 300), np.linspace(-700, 700, 300), indexing="ij")
swirl = noise((300, 300), (60, 1.0), (22, 0.6), (9, 0.3), seed=21)
floor = lakes.sheet("milk", xx, yy, np.full(xx.shape, -0.5), [("swirl", swirl * 0.5 + 0.5)])
milk.put(milk.mix(milk.ramp(milk.number("swirl"), (0.0, 0.0), (1.0, 1.0)), (*(MILK * 0.88), 1), (*(MILK * 1.10), 1)), milk.body.inputs["Base Color"])
milk.body.inputs["Roughness"].default_value = 1.0
milk.body.inputs["Specular IOR Level"].default_value = 0.0
floor.data.materials.append(milk.m)
water.still(EYE, HALF, 30, wind=0, far=7.7)
bpy.context.scene.cycles.caustics_reflective = bpy.context.scene.cycles.caustics_refractive = False
if light == "night":
    kit.sky("belfast_sunset_puresky", 72, 14, 0.8, (1.0, 0.86, 0.90), 0.8)
    lakes_sky.mirrored(HALF, PITCH, DUSK[1], DUSK[0], night="dusk")
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 68, 40, 5.0, (1, 0.94, 0.86), 0.62)
    lakes_sky.mirrored(HALF, PITCH, DAY[1], DAY[0])
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
