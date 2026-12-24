"""The glacier lagoon: Hooker Lake under Aoraki / Mount Cook, New Zealand, from its own southern shore, with ice adrift. The
land is a 1 m laser scan under photographs from the air (Land Information New Zealand, CC BY 4.0); the shore is scanned
gravel and stones (Poly Haven, CC0); the ice is photographed ice over our own shapes (lakes_floes.py),
its crumbs carved in lakes_ice.py. public/places/glacier-lagoon/CREDITS.md

    for l in day night; do python scripts/dev/glacier-lagoon-scene.py $l /tmp/lagoon/$l.exr 2560 1600 192; done
    python scripts/dev/lakes-plate.py glacier-lagoon /tmp/lagoon eye=2.3 pitch=6 half=33 day=2.4 night=0.95 sky=767991:0:1.05:0.5 nightsky=2406397:0:1:1.1:0.42
"""
import importlib
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import map_coordinates, zoom

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
lakes = importlib.import_module("lakes-kit")
import lakes_floes as floes  # noqa: E402
import lakes_ice  # noqa: E402
import lakes_survey as survey  # noqa: E402

kit, rng, Paint = lakes.kit, lakes.rng, lakes.Paint
light, picture, fine = lakes.begin()
EYE, PITCH, HALF, LEVEL = 2.3, 6.0, 33.0, 866.45

# ---- the land, as measured, in the colours it has from the air
HEIGHTS, PHOTOS, SHEETS = "nz-elevation.s3-ap-southeast-2", "nz-imagery.s3-ap-southeast-2", ("BX15", "BX16", "BY15")
view = survey.View(-43.6893, 170.1025, 14, "EPSG:2193")
scans = [f"/vsicurl/https://{HEIGHTS}.amazonaws.com/new-zealand/new-zealand/dem_1m/2193/{q}.tiff" for q in SHEETS]
FAR, NEAR = (-9000, 9000, -50, 13950), (-1700, 1700, -50, 3250)


def painted(name, metres, box, z, cell):
    file = f"{survey.ASSETS}/survey_{name}.png"
    if not os.path.exists(file):
        flown = ["canterbury/canterbury_2015-2016_0.3m", "west-coast/west-coast_2016-2017_0.3m", "new-zealand/new-zealand_2023-2024_10m"]
        files = [f for d in flown for q in SHEETS for f in survey.listed(PHOTOS, f"{d}/rgb/2193/{q}")]
        photo = view.cut(files, *box, metres, 3, name="lag_far" if box is FAR else "lag_near")
        colour, white = survey.true_colours(photo, zoom(z, cell / metres, order=1)[: photo.shape[0], : photo.shape[1]], metres, 1250 - LEVEL, quiet=1.4)
        # scrub and tussock come out of the film nearly black: they are tawny and olive
        grey = colour.mean(-1)
        scrub = survey.smooth(0.95, 1.05, colour[..., 1] / (colour[..., 0] + 0.002)) * survey.smooth(0.075, 0.035, grey) * (1 - white)
        tawny = np.array([0.098, 0.090, 0.046], "f4") * np.clip(grey / 0.032, 0.45, 1.7)[..., None]
        survey.saved(name, colour + (tawny - colour) * 0.6 * scrub[..., None])
    return (file, *box)


wide, close = (view.cut(scans, *box, m, name=n) - LEVEL for box, m, n in ((FAR, 5, "lag_far"), (NEAR, 1.5, "lag_near")))
pictures = painted("lagoon_near", 0.5, NEAR, close, 1.5), painted("lagoon_far", 2.5, FAR, wide, 5)


def sunk(z):
    return np.where(np.abs(z) < 0.35, -3.0, z)


land = survey.Relief((sunk(close), NEAR[0], NEAR[2], 1.5), (sunk(wide), FAR[0], FAR[2], 5))
ahead, side = np.meshgrid(lakes.rows(land, 70, 13800, 0.74, int(2300 * fine)), np.linspace(-1, 1, int(2500 * fine)), indexing="ij")
side = side * ahead * 0.74
z = land.at(None, side, ahead)
gy, gx = land.at(None, side, ahead + 3) - land.at(None, side, ahead - 3), land.at(None, side + 3, ahead) - land.at(None, side - 3, ahead)
steep = survey.smooth(0.7, 1.5, np.hypot(gx, gy) / 6)
# the scan rounds off every edge a metre wide: split the cliffs along their joints again
wall, high = side + ahead * 0.35, z * 1.25 + ahead * 0.25
push = sum(out * lakes.facets(wall, high, size, 60 + k) for k, (size, out) in enumerate(((34, 2.6), (13, 1.3), (5, 0.5)))) * steep * survey.smooth(250, 900, ahead)
long = np.sqrt(1 + (gx * gx + gy * gy) / 36)
range_ = lakes.sheet("range", side - gx / 6 / long * push, ahead - gy / 6 / long * push, z + push / long, [("steep", steep)])
p = Paint("range")
c = survey.colours_on(p, *pictures)
near = p.ramp(p.sum("DIVIDE", p.node("ShaderNodeCameraData").outputs["View Distance"], 4200.0), (0.05, 1.0), (1.0, 0.0))
grain = p.mix(p.ramp(p.number("steep"), (0.2, 0.0), (0.7, 1.0)), p.scan("gray_rocks", "disp", 7.0), p.scan("marble_cliff_04", "disp", 26.0))
rough = p.scan("aerial_rocks_04", "disp", 31.0, 0.7)
c = p.mix(p.sum("MULTIPLY", near, 0.95), c, p.mix(1.0, c, p.ramp(p.sum("MULTIPLY", p.sum("ADD", grain, rough), 0.5), (0.36, 0.35), (0.60, 1.35)), "MULTIPLY"))
p.put(c, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.92
p.body.inputs["Specular IOR Level"].default_value = 0.12
bump = p.node("ShaderNodeBump")
bump.inputs["Distance"].default_value = 1.4
p.put(p.sum("ADD", 0.25, p.sum("MULTIPLY", near, 0.6)), bump.inputs["Strength"])
p.put(p.sum("ADD", grain, rough), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
range_.data.materials.append(p.m)

# ---- the shore: gray gravel the glacier ground, wet at the edge. The water is full of the same flour, pale and blind.
FLOUR = (0.020, 0.032, 0.038) if light == "night" else (0.056, 0.071, 0.067)  # by moonlight the sky in it wins
MILK = dict(left=((0.0, (1.0, 1.0, 1.0)), (0.008, (0.55, 0.59, 0.53)), (0.028, 0.0), (1.0, 0.0)), own=((0.0, 0.0), (0.008, tuple(v * 0.45 for v in FLOUR)), (0.028, FLOUR), (1.0, FLOUR)))
wander = lakes.soft(4096, (130, 45, 15), 2)


def edge(x):
    sides = np.clip((np.abs(x - 1.5) - 5) / 9, 0, 1)
    return 7.6 + 0.8 * np.interp((x + 60) * 30, np.arange(4096), wander) + 7.0 * sides**1.4


def bed(x, y):
    q = y - edge(x)
    return np.where(q < 0, -q * 0.085, np.maximum(-0.09 * q - 0.006 * q * q, -0.7))


pebble = lakes.height_picture("ganges_river_pebbles")
y, across = np.meshgrid(1 / np.linspace(1 / 3.4, 1 / 80, int(1300 * fine)), np.linspace(-1, 1, int(1800 * fine)), indexing="ij")
x = across * (y * 0.8 + 1.5)
patch = np.clip(0.5 + lakes.soft((512, 512), (9,), 3) * 0.8, 0, 1)
which = map_coordinates(patch, [y * 9 % 512, x * 9 % 512], order=1, mode="wrap")
rise = lakes.lay(pebble, x, y, 1.5) * which + lakes.lay(pebble, x * 0.8 + y * 0.6, y * 0.8 - x * 0.6, 2.3) * (1 - which)
gravel = lakes.sheet("gravel", x, y, bed(x, y) + (rise - 0.5) * 0.07 * survey.smooth(-0.30, -0.06, bed(x, y)), [("which", which)])
p = Paint("gravel")
c = p.mix(p.number("which"), p.scan("ganges_river_pebbles", "diff", 2.3, 0.6435, False), p.scan("ganges_river_pebbles", "diff", 1.5, 0, False))
p.put(p.node("ShaderNodeHueSaturation", None, 0.45, 0.50, 1.0, c).outputs[0], p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.8
lakes.wetted(p, look=MILK, colour=1.0, value=0.8)
# under pale water nothing glints
level = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
p.put(p.ramp(p.sum("ADD", level, 0.5), (0.44, 0.0), (0.50, 0.5)), p.body.inputs["Specular IOR Level"])
# and light spreads in it, so what lies in a shadow is only half dark
p.put(p.mix(p.ramp(p.sum("ADD", level, 0.5), (0.30, 1.0), (0.46, 0.0)), (0, 0, 0, 1), (*FLOUR, 1)), p.body.inputs["Emission Color"])
p.body.inputs["Emission Strength"].default_value = 0.35 if light == "night" else 0.85
gravel.data.materials.append(p.m)
lakes.deep(p.m, 14000, -0.74)
small = [o for a in ("rock_07", "rock_09", "namaqualand_boulder_05", "namaqualand_boulder_03") for o in lakes.stones(a, look=MILK, colour=0.35, value=0.42)]
n = 9000
sy = 1 / rng.uniform(1 / 17, 1 / 3.6, n)
sx = rng.uniform(-1, 1, n) * (sy * 0.8 + 1)
keep = sy - edge(sx) < 3.2 * rng.uniform(size=n) ** 2  # farther out the pale water hides them
sx, sy = sx[keep], sy[keep]
size = 0.05 + 0.55 * rng.uniform(size=len(sx)) ** 5
kit.scatter("stones", small, np.stack([sx, sy, bed(sx, sy) - size * 0.15], -1), size, [1] * len(small), 0.35)
big = [o for a in ("boulder_01", "namaqualand_boulder_04", "namaqualand_boulder_02") for o in lakes.stones(a, look=MILK, colour=0.3, value=0.40)]
for k, (px, py, s, turn) in enumerate(((-6.9, 9.6, 1.5, 0.3), (-8.9, 13.5, 2.7, 2.0), (-6.0, 11.4, 0.8, 5.0), (7.9, 10.6, 1.1, 4.0), (10.9, 15.0, 2.2, 5.2), (9.4, 12.4, 0.9, 1.7), (-4.6, 8.0, 0.5, 1.0))):
    lakes.place(big[k % len(big)], px, py, float(bed(np.array(px), np.array(py))) - s * 0.17, s, turn)

# ---- the ice: photographed pieces for all that is big enough to look at, and carved crumbs between them
#         piece     x      y    long flip turn
ADRIFT = (
    ("wreck", -10.6, 31.0, 13.0, 0, 0.0), ("jewel", 9.5, 74.0, 12.5, 1, 0.1), ("glass", 41.0, 92.0, 24.0, 0, 0.0), ("arch", 23.0, 58.0, 9.0, 0, 0.1),
    ("ridge", -62.0, 165.0, 40.0, 0, 0.0), ("castle", 62.0, 200.0, 40.0, 0, 0.0), ("slab", 2.0, 215.0, 30.0, 1, 0.1), ("twin", -110.0, 330.0, 60.0, 1, 0.0),
    ("raft", -14.0, 110.0, 17.0, 0, 0.1), ("fin", 12.0, 34.0, 4.8, 1, 0.0), ("comb", -1.8, 46.0, 3.6, 0, 0.2), ("tent", -17.5, 44.0, 3.4, 1, 0.0),
    ("cake", 5.0, 19.0, 1.9, 0, 0.0), ("fish", 13.6, 25.0, 2.7, 0, 0.1), ("wedge", 1.2, 25.0, 1.3, 1, 0.0), ("knob", 27.0, 47.0, 2.0, 0, 0.0),
    ("fin", 78.0, 300.0, 34.0, 0, 0.2), ("arch", 120.0, 420.0, 60.0, 1, 0.0), ("wreck", -30.0, 460.0, 60.0, 1, 0.1), ("castle", -190.0, 560.0, 90.0, 1, 0.0),
)  # fmt: skip
LOW = dict(wreck=0.13, wedge=0.20, sugar=0.20, salt=0.24, fish=0.30, cake=0.16, tent=0.12, wash=0.12, knob=0.18, chip=0.2, flake=0.2, crust=0.25, comb=0.14, fin=0.10)
pieces = {k: floes.floe(Paint, k, 0.16 if light == "night" else 0.33, sink=LOW.get(k, 0.07)) for k in floes.PIECES}
for name, px, py, long_, flip, turn in ADRIFT:
    floes.afloat(pieces[name], px, py, long_, flip, turn)
# smaller ones, in drifts where the wind has pushed them
drift = lakes.soft((300, 300), (14, 5, 2), 21)


def adrift(n, near, far, most):
    py = near * (far / near) ** rng.uniform(size=n)
    px = rng.uniform(-0.72, 0.72, n) * py
    thick = map_coordinates(drift, [np.log(py) * 62 % 300, px / py * 60 % 300], order=1, mode="wrap")
    keep = (thick > most + 1.3 * rng.uniform(size=n)) & (np.abs(land.at(None, px, np.maximum(py, 60)) + 3) < 0.1)
    return px[keep], py[keep]


px, py = adrift(1500, 26, 1100, 1.0)
small_ones, last = ("chip", "flake", "crust", "knob", "wedge", "loaf", "wash", "comb", "fish", "tent", "salt", "raft", "cake", "fin"), ""
for x, y in zip(px, py):
    name = rng.choice([k for k in small_ones if k != last])
    last = name
    size = (0.25 + 1.5 * rng.uniform() ** 4) * np.clip(y / 40, 0.6, 7)
    floes.afloat(pieces[name], x, y, size * (0.5 if name in ("chip", "flake", "crust") else 1), rng.uniform() < 0.5, rng.normal(0, 0.12))
# and what the wind has brought to our own shore, rocking against the stones
for x in np.concatenate([rng.normal(4.2, 1.5, 46), rng.normal(-3.4, 1.1, 14)]):
    name = rng.choice(["chip", "flake", "crust", "crust", "knob", "salt", "wash", "comb"])
    y = float(edge(x)) + 0.15 + 2.6 * rng.uniform() ** 1.7
    floes.afloat(pieces[name], x, y, 0.10 + 0.36 * rng.uniform() ** 2, rng.uniform() < 0.5, rng.normal(0, 0.15))
crumb = lakes_ice.ice(Paint, 0.3)
bits = []
for k in range(30):
    r = np.random.default_rng(k)
    bits.append(lakes_ice.berg(f"bit{k}", 80 + k, 1.0, r.uniform(0.25, 0.9), r.uniform(0.05, 0.30), 1 + k % 3, crumb, 0.4, r.uniform(0.7, 1.6), r.uniform(0.0, 1.1)))
px, py = adrift(16000, 11, 1500, 0.8)
size = (0.04 + 0.28 * rng.uniform(size=len(px)) ** 4) * np.clip(py / 40, 0.6, 5)
kit.scatter("bits", bits, np.stack([px, py, -size * 0.02], -1), size, [1] * len(bits), 0.05)

# ---- what stands on the slopes: fallen stones, and low scrub where the ground is green
drop = lakes.rocks("namaqualand_boulder_02", "namaqualand_boulder_04", "coast_rocks_05", "boulder_01")
lakes.tone(drop, 0.25, 0.42, (0.97, 0.99, 1.0))
n = 30000
y = 75 * (2200 / 75) ** rng.uniform(size=n)
x = rng.uniform(-0.72, 0.72, n) * y
h = land.at(None, x, y)
keep = (h > 0.6) & (h < 330)
x, y, h = x[keep], y[keep], h[keep]
size = 0.4 + 6 * rng.uniform(size=len(x)) ** 8
kit.scatter("fallen", drop, np.stack([x, y, h - size * 0.25], -1), size, [1] * len(drop), 0.3)

# scrub and tussock, in the colour the ground has there
n = 700000
y = 90 * (1500 / 90) ** rng.uniform(size=n)
x = rng.uniform(-0.72, 0.72, n) * y
h = land.at(None, x, y)
c = survey.colour_at(pictures[0], x, y)
green = survey.smooth(0.93, 1.06, c[:, 1] / (c[:, 0] + 1e-4)) * survey.smooth(0.14, 0.08, c.mean(1))
rise = np.hypot(land.at(None, x + 2, y) - land.at(None, x - 2, y), land.at(None, x, y + 2) - land.at(None, x, y - 2)) / 4
keep = (h > 1.5) & (h < 420) & (rise < 0.95) & (rng.uniform(size=n) < 0.06 + 0.9 * green)
x, y, h, c = x[keep], y[keep], h[keep], c[keep]
scrub = kit.grab("shrub_02", [f"shrub_02_{k}_LOD2" for k in "abcd"])
lakes.tone(scrub, 0.7, 0.80, (0.98, 1.0, 0.70))
survey.own_tint(Paint, scrub)
at = kit.scatter("scrub", scrub, np.stack([x, y, h - 0.15], -1), 0.4 + 1.3 * rng.uniform(size=len(x)) ** 2, [1] * 4, 0.12)
tint = np.clip(c / np.median(c, 0), 0.5, 2.4) * rng.uniform(0.75, 1.25, (len(x), 1))
at.data.attributes.new("tint", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.concatenate([tint, np.ones((len(x), 1))], 1).astype("f4").ravel())

lakes.lake(waves=((0.9, 0.7, 0.0012), (2.4, 0.3, 0.0016), (8.0, -0.4, 0.0016), (37.0, 0.15, 0.0009)), rough=(0.004, 0.030), calm=0.52, gust=4.0, streak=(260, 80), far=14000)
if light == "night":
    kit.sky("qwantani_moonrise_puresky", -58, 32, 2.6, (0.90, 0.95, 1.0), 0.25)
    survey.night_air(58)
else:
    kit.sky("table_mountain_2_puresky", 62, 32, 4.4, (1, 0.94, 0.86), 0.8)
kit.render(*picture, EYE, PITCH, HALF, clear=True)
lakes.memory()
