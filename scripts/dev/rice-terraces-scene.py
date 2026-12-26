"""Rice terraces in the weeks when every paddy stands under water: a hillside of level pools between walls of red earth, seen
from across a hollow, with the wooded ridges of Yuanyang (Yunnan, China) behind it. The hillside is our own, after
photographs of the terraces there and in northern Vietnam (meadows-paddies.py); the far ridges are the true ones.

    python scripts/dev/places/assets.py 1k tree_small_02 jacaranda_tree pine_tree_01 pine_sapling_medium fir_sapling fir_sapling_medium \\
        island_tree_01 island_tree_02 island_tree_03 searsia_lucida \\
        shrub_02 fern_02 grass_medium_01 grass_medium_02
    python scripts/dev/places/assets.py 2k red_laterite_soil_stones leafy_grass
    python scripts/dev/places/assets.py 16k farm_field_puresky citrus_orchard_road_puresky      (and 8k, for places/sky.py)
    python scripts/dev/rice-terraces-scene.py day /tmp/day.exr 2560 1600 192      (then night)
"""
import importlib
import os
import sys

import bpy  # before bmesh, which lives in it
import bmesh
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
dug = importlib.import_module("meadows-paddies")
kit, rng, over = m.kit, m.rng, m.over
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = dug.EYE, dug.PITCH, dug.HALF
kit.start()
blot, small, tiny, free = dug.blot, dug.small, dug.tiny, dug.free
paddies = dug.Paddies()
true = m.Truth(*dug.THERE, [], 40000, soft=0.7)


def hills(x, y):
    """The true ridges, from half a kilometre on; the valley before them lies out of sight behind the crest."""
    far = np.hypot(x, y)
    return true(x, y) * dug.TALL + dug.LIFT - 260 * np.clip((900 - far) / 500, 0, 1)


def ground(x, y):
    x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
    own = paddies(x, y)
    return np.where(y < 300, own, np.maximum(own, hills(x, y)))


def lawn(x, y):
    """How a far slope is covered: woods 1, clearings 0."""
    return np.clip(0.80 + 0.34 * over(blot, x, y, 4100) + 0.26 * over(small, x, y, 900), 0, 1)


def lush(x, y):
    """How overgrown a stretch of wall is, 0 scraped bare to 1 shaggy: each family keeps its own its own way, and never all along."""
    kept = paddies.field("own", x, y, 0) * 7.7 % 1
    v = 0.50 + 0.32 * over(small, x + 70, y * 1.4, 330) + 0.20 * over(small, x + 5, y, 110) + 0.55 * (kept - 0.5)
    return np.clip(v, 0, 1) * (1 - 0.9 * dug.slid(x, y))


# ---- the hillside
ahead, across = np.meshgrid(np.geomspace(68, 262, 3300), np.linspace(-1, 1, 1900), indexing="ij")
side = across * (ahead * 0.52)
z = paddies(side, ahead)
f = {k: paddies.field(k, side, ahead) for k in ("foot", "rise", "rim", "wild")}
own = paddies.field("own", side, ahead, 0)
clod = np.clip(over(tiny, side, ahead, 34) * 0.55 + over(tiny, side + 3, ahead, 13) * 0.45 + 0.35 * over(small, side, ahead, 120), -0.4, 1.8)
crop = (own < 0.06) & (f["foot"] > 0)  # young rice, thick and bright, waiting to be set
mud = (own > 0.965) & (f["foot"] > 0.15)  # a paddy or two is drained for the plough: clods, and the last water between them
bank = np.clip(-f["foot"], 0, 1) * (1 - f["wild"])
z = z + np.where(mud, 0.085 * clod, 0) + bank * (0.06 * over(small, side, ahead, 36) + 0.05 * over(tiny, side, ahead, 26) + 0.05 * over(tiny, side, ahead, 11) + 0.035 * over(tiny, side + 5, ahead, 4.5))
wet = np.where(mud, 0.10 - clod * 0.20, f["foot"])
land = m.sheet("land", side, ahead, z, [("foot", wet), ("rise", f["rise"]), ("rim", f["rim"]), ("own", own), ("crop", crop), ("lush", lush(side, ahead)), ("slid", dug.slid(side, ahead)), ("wild", f["wild"]), ("blot", np.clip(0.5 + 0.25 * over(small, side, ahead, 160) + 0.13 * over(tiny, side, ahead, 31), 0, 1)), ("breath", np.clip(0.5 + 0.30 * over(blot, side, ahead * 2.4, 1500) + 0.14 * over(small, side, ahead * 2.4, 420), 0, 1))])
p = m.Paint("land")
ragged = p.sum("MULTIPLY", p.sum("SUBTRACT", p.relief("red_laterite_soil_stones", 1.7, 0.4), 0.5), 0.30)
shore = p.sum("ADD", p.number("foot"), ragged)
water = p.ramp(p.sum("ADD", shore, 0.5), (0.49, 0.0), (0.51, 1.0))
damp = p.ramp(p.sum("ADD", shore, 0.7), (0.38, 0.0), (0.70, 1.0))  # the wet foot of every wall
earth = p.mix(0.5, p.scan("red_laterite_soil_stones", "diff", 3.1), p.scan("red_laterite_soil_stones", "diff", 1.1, 1.1))
earth = p.mix(p.ramp(p.number("blot"), (0.30, 0.0), (0.75, 1.0)), p.tone(earth, 0.538, 0.46, 0.80), p.tone(earth, 0.530, 0.70, 0.92))  # brown earth here, red earth there, never a line between
earth = p.mix(p.sum("MULTIPLY", p.ramp(p.number("rim"), (0.25, 0.0), (0.9, 0.60)), p.sum("SUBTRACT", 1.0, p.number("lush"))), earth, p.tone(earth, 0.507, 0.66, 1.60))  # the trodden top dries pale
earth = p.mix(p.sum("MULTIPLY", p.number("slid"), 0.8), earth, p.tone(earth, 0.500, 1.15, 0.95))  # fresh earth where a wall came down
earth = p.mix(p.ramp(p.number("own"), (0.964, 0.0), (0.966, 0.92)), earth, (0.105, 0.074, 0.048, 1))  # ploughed mud is wet right through
earth = p.mix(damp, earth, p.tone(earth, 0.5, 1.10, 0.45))
turf = p.mix(0.5, p.scan("leafy_grass", "diff", 1.9), p.scan("leafy_grass", "diff", 5.3, 0.8))
turf = p.mix(p.ramp(p.relief("leafy_grass", 7.7, 1.9), (0.42, 0.0), (0.70, 0.55)), p.tone(turf, 0.600, 0.85, 0.42), p.tone(turf, 0.545, 0.60, 0.50))  # some of it is last year's straw
# grass comes in stretches and tufts: shaggy to the foot of the wall here, only a few tufts there, and scraped earth between
grows = p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", p.relief("leafy_grass", 2.9, 0.7), 0.5), 0.55), p.sum("ADD", p.number("lush"), p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", p.number("blot"), 0.5), 0.55), p.sum("ADD", p.sum("MULTIPLY", p.number("wild"), 0.7), p.sum("MULTIPLY", p.number("rise"), 0.10)))))
soil = p.mix(p.sum("MULTIPLY", p.ramp(grows, (0.50, 0.0), (0.80, 0.95)), p.sum("SUBTRACT", 1.0, p.sum("MULTIPLY", damp, 0.80))), earth, turf)
deep = p.mix(p.number("own"), (0.058, 0.043, 0.029, 1), (0.098, 0.080, 0.057, 1))  # the mud on the bottom, through a hand of water
deep = p.mix(p.ramp(p.sum("FRACT", p.sum("MULTIPLY", p.number("own"), 17.3)), (0.80, 0.0), (0.82, 0.30)), deep, (0.070, 0.082, 0.030, 1))  # and some are green with weed
deep = p.mix(1.0, deep, p.ramp(p.relief("red_laterite_soil_stones", 4.3, 0.2), (0.3, 0.78), (0.7, 1.22)), "MULTIPLY")
green = p.sum("MULTIPLY", water, p.number("crop"))
p.put(p.mix(p.sum("MULTIPLY", green, 0.30), p.mix(water, soil, deep), (0.080, 0.125, 0.020, 1)), p.body.inputs["Base Color"])
breath = p.ramp(p.number("breath"), (0.46, 0.022), (0.70, 0.105))  # calm lanes beside breaths of wind
dull = p.sum("SUBTRACT", 0.93, p.sum("MULTIPLY", damp, 0.32))
p.put(p.sum("ADD", p.sum("ADD", p.sum("MULTIPLY", dull, p.sum("SUBTRACT", 1.0, water)), p.sum("MULTIPLY", breath, water)), p.sum("MULTIPLY", green, 0.25)), p.body.inputs["Roughness"])
p.put(p.sum("ADD", 0.18, p.sum("MULTIPLY", water, 0.32)), p.body.inputs["Specular IOR Level"])
p.body.inputs["IOR"].default_value = 2.4  # a film of dust and algae on still water throws back more sky than clean water does
rough = p.node("ShaderNodeBump", 0.9)
rough.inputs["Distance"].default_value = 0.13
p.put(p.sum("ADD", p.relief("red_laterite_soil_stones", 1.7, 0.4), p.sum("MULTIPLY", p.relief("leafy_grass", 1.9), 0.6)), rough.inputs["Height"])
level = p.node("ShaderNodeMix", water, data_type="VECTOR")
ends = [s for s in level.inputs if s.type == "VECTOR" and s.enabled]
p.put(rough.outputs[0], ends[0])
ends[1].default_value = (0, 0, 1)
p.put(next(s for s in level.outputs if s.type == "VECTOR" and s.enabled), p.body.inputs["Normal"])
land.data.materials.append(p.m)

# ---- the ridges: their own ground, seen in the clearings between the woods
a, b = np.meshgrid(np.r_[np.geomspace(262, 900, 200), np.geomspace(904, 39000, 1300)], np.linspace(-1, 1, 800), indexing="ij")
b = b * (a * 0.52)
back = m.sheet("hills", b, a, ground(b, a) - 0.5, [("woods", lawn(b, a))])
p = m.Paint("hills")
crowns = p.sum("ADD", p.sum("MULTIPLY", p.relief("leafy_grass", 70), 0.6), p.sum("MULTIPLY", p.relief("leafy_grass", 190, 0.8), 0.4))
wood = p.mix(p.ramp(crowns, (0.40, 0.0), (0.62, 1.0)), (0.010, 0.017, 0.007, 1), (0.040, 0.054, 0.019, 1))
field = p.mix(p.relief("leafy_grass", 140, 0.4), (0.040, 0.062, 0.020, 1), (0.078, 0.086, 0.034, 1))
p.put(p.mix(p.ramp(p.sum("ADD", p.number("woods"), p.sum("MULTIPLY", p.sum("SUBTRACT", crowns, 0.5), 0.9)), (0.24, 0.0), (0.34, 1.0)), field, wood), p.body.inputs["Base Color"])
p.put(0.95, p.body.inputs["Roughness"])
bump = p.node("ShaderNodeBump", 1.0)
bump.inputs["Distance"].default_value = 7.0
p.put(crowns, bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
back.data.materials.append(p.m)

# ---- grass on the walls, hanging over their edges; the trodden middle of the path stays bare
green = dict(hue=0.585, sat=0.88, value=1.15, patches=False, straw=(0.30, 0.22, 0.10))
blade, tuft = m.leaves("grass_medium_01", dry=0.10, through=0.45, **green), m.leaves("grass_medium_02", dry=0.25, through=0.45, **green)
young = m.leaves("grass_medium_01", hue=0.510, sat=0.98, value=2.1, through=0.6, dry=0.0, vary=0.6, patches=False)
fine = m.plants("grass_medium_01", r"01_(mid|tall)_._LOD2")
low = m.plants("grass_medium_01", r"01_(large|mid|tall)_._LOD1")
thin = m.plants("grass_medium_01", r"01_(large|mid|tall)_._LOD2")
bent = m.plants("grass_medium_02", r"02_[bcd]$")
for near, far, apart, wide, kind in ((76, 135, 0.17, 0.17, low), (135, 250, 0.24, 0.25, thin)):
    x, y = m.places(near, far, apart, HALF, 2)
    foot, rise, rim, bush = (paddies.field(k, x, y) for k in ("foot", "rise", "rim", "wild"))
    thick = np.clip((lush(x, y) - 0.30) / 0.42 + 0.30 * over(tiny, x, y, 31), 0.02, 1)
    ok = (foot < -0.06) & (rng.uniform(size=len(x)) < np.maximum(thick * np.where(rise > 0.72, 1.0, np.where(rise > 0.02, 0.10 + 0.80 * thick, 0.80)), bush * 0.9))
    x, y, bush, thick = x[ok], y[ok], bush[ok], thick[ok]
    ok = m.seen(x, y, ground, EYE, 0.4, 0.3)
    x, y, bush, thick = x[ok], y[ok], bush[ok], thick[ok]
    print("walls", near, len(x), flush=True)
    kinds = [(kind, blade, 240, 0.30, 0.95, 0.4), (bent, tuft, 60, 0.25, 0.85, 0.4)]
    m.spread(f"walls {near}", [m.patch("walls", kinds, wide, 0.34, k) for k in range(8)], x, y, ground, rng.lognormal(np.log(0.72), 0.50, len(x)) * (0.50 + 1.05 * thick) * np.clip(1 + 0.45 * over(small, x, y, 300), 0.4, 2.2) * (1 + 0.5 * bush), None, 0.02, 0.45, 0.14, 0.12)

# ---- young rice, set by hand: the rows start from the lower wall and bend as it bends, waver, miss a plant, and end where
# the planters went home. Every field has its own age: just set, or weeks old and nearly closed
own_at = lambda x, y: paddies.field("own", x, y, 0)
age_at = lambda o: o * 97.3 % 1
planted, waits = lambda o: (o > 0.24) & (o < 0.60), lambda o: o < 0.06


def rows(which, apart, along, waver):
    """Points along lines that keep their distance from the wall below them."""
    a, b = np.arange(-140, 140, along, "f4"), np.arange(76, 262, 0.05, "f4")
    got = []
    for turned in (False, True):  # where the wall runs across our view, and where it runs away from us
        u, v = (b[::4], np.arange(-140, 140, 0.05, "f4")) if turned else (a, b)
        for part in np.array_split(u, 12):
            p, q = np.meshgrid(part, v)
            x, y = (q, p) if turned else (p, q)
            row = paddies.field("row", x, y) + waver * (over(small, x, y, 75) + 0.6 * over(small, x + 40, y, 22))
            step = np.diff(np.floor(row / apart), axis=0) != 0
            lies = np.abs(paddies.field("row", x[:-1], y[:-1] + 0.4) - paddies.field("row", x[:-1], y[:-1] - 0.4)) >= np.abs(paddies.field("row", x[:-1] + 0.4, y[:-1]) - paddies.field("row", x[:-1] - 0.4, y[:-1]))
            ok = step & (lies != turned) & (np.abs(x[:-1]) < y[:-1] * 0.53) & which(own_at(x[:-1], y[:-1]))
            got.append(np.stack([x[:-1][ok], y[:-1][ok]]))
    x, y = np.concatenate(got, 1)
    x, y = x + rng.normal(0, 0.045, len(x)), y + rng.normal(0, 0.040, len(y))
    ok = paddies.field("foot", x, y) > 0.10 + 0.12 * np.clip(over(tiny, x, y, 40), 0, 2)
    x, y = x[ok], y[ok]
    ok = m.seen(x, y, ground, EYE, 0.3, 0.2)
    return x[ok], y[ok]


x, y = rows(planted, 0.31, 0.21, 0.10)
age, o = age_at(own_at(x, y)), own_at(x, y)
gaps = 0.90 + 0.10 * age + 0.16 * over(tiny, x, y, 60) + 0.22 * np.minimum(over(small, x, y, 170) + 0.9, 0)
done = (o * 211 % 1 > 0.35) | (x * np.where(o * 41 % 1 > 0.5, 1, -1) + 5 * over(small, x, y, 260) < 14 * np.sin(o * 900) + 6)  # a third of them are half set
ok = done & (rng.uniform(size=len(x)) < gaps)
x, y, age = x[ok], y[ok], age[ok]
print("rice", len(x), flush=True)
older = m.leaves("grass_medium_01", hue=0.535, sat=0.92, value=1.55, through=0.5, dry=0.03, vary=0.8, patches=False)
rice = [m.patch("rice", [(fine, young, 900, 0.40, 0.70)], 0.05, 0.16, 40 + k) for k in range(6)]
grown = [m.patch("grown rice", [(fine, older, 900, 0.45, 0.85)], 0.075, 0.20, 60 + k) for k in range(6)]
size = (0.62 + 0.85 * age) * rng.lognormal(0, 0.22, len(x)) * (1 + 0.13 * over(small, x, y, 90))
for name, kinds, ok in (("rice", rice, age < 0.55), ("grown", grown, age >= 0.55)):
    m.spread(name, kinds, x[ok], y[ok], ground, size[ok], None, 0.02, 0.0, 0.12)
# where it was sown: a solid bright carpet in low beds along the wall, never the whole paddy
x, y = m.places(76, 262, 0.125, HALF, 2)
ok = waits(own_at(x, y)) & (paddies.field("foot", x, y) > 0.12)
x, y = x[ok], y[ok]
row = paddies.field("row", x, y) + 0.10 * over(small, x, y, 60)
ok = (row % 1.75 < 1.52 + 0.10 * over(tiny, x, y, 30)) & (over(blot, x + 40, y, 420) + 0.25 * over(small, x, y, 70) > -0.35) & (rng.uniform(size=len(x)) < 0.95 + 0.3 * np.minimum(over(small, x, y, 48) + 1.0, 0))
x, y = x[ok], y[ok]
ok = m.seen(x, y, ground, EYE, 0.3, 0.2)
x, y = x[ok], y[ok]
print("beds", len(x), flush=True)
beds = [m.patch("beds", [(fine, young, 900, 0.45, 0.80)], 0.08, 0.14, 50 + k) for k in range(6)]
m.spread("beds", beds, x, y, ground, rng.uniform(0.65, 1.2, len(x)) * np.clip(1 + 0.22 * over(small, x, y, 70) + 0.15 * over(blot, x, y, 200), 0.5, 1.6), None, 0.02, 0.0, 0.10)

# ---- bushes in the gully and over the crest, a few trees along it, and the woods of the ridges


def unit(things):
    """Every tree one metre tall, so that sizes below are metres."""
    for o in things:
        co = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        co = co * np.array(o.scale) / (co[:, 2].max() * o.scale[2])
        o.data.vertices.foreach_set("co", co.astype("f4").ravel())
        o.data.update()
        o.scale, o.rotation_euler, o.parent = (1, 1, 1), (0, 0, 0), None
    return things


def off_its_stand(o):
    """The island trees stand on a base plate: it goes, with the lowest hand of the trunk."""
    me = o.data
    co = np.empty(len(me.vertices) * 3, "f4")
    me.vertices.foreach_get("co", co)
    z = co[2::3]
    low = z < z.min() + 0.10 * np.ptp(z)
    b = bmesh.new()
    b.from_mesh(me)
    b.verts.ensure_lookup_table()
    bmesh.ops.delete(b, geom=[b.verts[i] for i in np.flatnonzero(low)], context="VERTS")
    b.to_mesh(me)
    b.free()
    me.vertices.foreach_get("co", co := np.empty(len(me.vertices) * 3, "f4"))
    co[2::3] -= co[2::3].min()
    me.vertices.foreach_set("co", co)
    return o


def grown_otherwise(o, slim, leaning, one_side):
    """The same tree after another life: slimmer or broader, bent, and pulled to the light on one side."""
    o = o.copy()
    o.data = o.data.copy()
    co = np.empty(len(o.data.vertices) * 3, "f4")
    o.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    x, y, z = co.T.copy()
    co[:, 0] = x * slim * (1 + one_side * np.tanh(x * 6)) + leaning * z * z
    co[:, 1] = y * slim * (1 - 0.5 * one_side * np.tanh(y * 6)) + 0.5 * leaning * np.sin(z * 4)
    o.data.vertices.foreach_set("co", co.ravel())
    o.data.update()
    return o


broad = [unit(kit.grab(a, [f"{a}_LOD1"]))[0] for a in ("tree_small_02", "jacaranda_tree")]
pines = unit(kit.grab("pine_tree_01", [f"pine_tree_01_{k}_LOD2" for k in "abc"]) + kit.grab("pine_sapling_medium", [f"pine_sapling_medium_{k}_LOD2" for k in "abc"]))
tall = unit(kit.grab("pine_tree_01", [f"pine_tree_01_{k}_LOD1" for k in "abc"]) + kit.grab("pine_sapling_medium", [f"pine_sapling_medium_{k}_LOD1" for k in "abc"]))
bushes = unit(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcd"]) + kit.grab("shrub_02", [f"shrub_02_{k}_LOD1" for k in "acd"]))
ferns = unit(kit.grab("fern_02", ["fern_02_b", "fern_02_c"]))
firs = unit(kit.grab("fir_sapling", ["fir_sapling_a", "fir_sapling_b"]))
islands = [unit([off_its_stand(o)])[0] for a in ("island_tree_01", "island_tree_02", "island_tree_03") for o in kit.grab(a, [f"{a}_LOD1"])]
spires = unit(kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD0" for k in "abc"]))
m.freshen(islands, 0.520, 0.95, 1.05)
m.freshen(spires, 0.530, 0.95, 1.25)
m.freshen(broad, 0.515, 1.0, 1.15)
m.freshen(bushes + ferns, 0.530, 1.05, 1.25)
m.freshen(firs + pines + tall, 0.575, 0.95, 1.10)
x, y = m.places(76, 300, 1.1, HALF, 10)
gully, away = dug.seam(x, y), y - dug.crest(x)
ok = (gully > 0.35) & (away < 0) & (rng.uniform(size=len(x)) < 0.75)
m.spread("gully", bushes, x[ok], y[ok], ground, rng.lognormal(np.log(1.3), 0.45, ok.sum()), None, 0.15, 0.0, 0.12)
ok = (gully > 0.8) & (away < -8) & (rng.uniform(size=len(x)) < 0.05)
m.spread("gully trees", broad + pines[3:], x[ok], y[ok], ground, rng.uniform(3, 6.5, ok.sum()), None, 0.3, 0.0, 0.10)
# along the crest: a dense grove, a gap, two that lean together, one alone. Each group has its own kind, height and crowding
leafy = broad + islands + [grown_otherwise(o, *how) for o, how in zip(broad + islands, ((1.3, 0.06, 0.25), (0.75, -0.10, 0.1), (0.8, 0.10, 0.2), (1.25, -0.08, 0.3), (1.35, 0.05, 0.15)))]
slender = spires + tall[:3] + [grown_otherwise(o, *how) for o, how in zip(spires + tall[:2], ((0.75, 0.05, 0.1), (1.2, -0.04, 0.2), (0.7, 0.07, 0.1), (0.8, -0.06, 0.2), (1.2, 0.05, 0.25)))]
r = np.random.default_rng(41)
found = {"leafy": [], "slender": []}
at = -135.0
while at < 135:
    many = int(r.choice([1, 2, 3, 6, 11, 18], p=[0.26, 0.20, 0.18, 0.16, 0.12, 0.08]))
    kind, other = ("slender", "leafy") if r.uniform() < 0.58 else ("leafy", "slender")
    high = r.uniform(10, 19) if kind == "slender" else r.uniform(5, 9.5)
    deep = r.uniform(3, 9) if kind == "slender" else r.uniform(4, 22)
    for _ in range(many):
        a, b = at + r.normal(0, 0.9 * many**0.62), deep + abs(r.normal(0, 1.4 * many**0.6))
        found[kind if r.uniform() < 0.8 else other].append((a, b, np.clip(high * r.lognormal(0, 0.30), 2.5, 21)))
    at += 1.2 * many**0.62 + r.exponential(6.5)
for name, kinds in (("leafy", leafy), ("slender", slender)):
    x, y, h = np.array(found[name]).T
    y = y + dug.crest(x)
    print(name, len(x), flush=True)
    m.spread("crest " + name, kinds, x, y, ground, h, None, 0.25, 0.0, 0.05)
x, y = m.places(76, 300, 1.1, HALF, 10)
away = y - dug.crest(x)
grove = np.clip((over(blot, x + 90, 0 * x + 700, 620) + 0.5 * over(small, x, y, 500) - 0.10) / 0.6, 0, 1)
ok = (away > 3) & (away < 45) & (rng.uniform(size=len(x)) < 0.03 + 0.25 * grove)
m.spread("crest bushes", bushes, x[ok], y[ok], ground, rng.lognormal(np.log(1.4), 0.4, ok.sum()), None, 0.15, 0.0, 0.1)
# and on the walls between the pools, where nobody mows: a bush, a fern, a small tree
rise = paddies.field("rise", x, y)
ok = (rise > 0.3) & (away < 0) & (rng.uniform(size=len(x)) < 0.75 * np.clip((lush(x, y) - 0.55) / 0.4, 0.01, 1))
m.spread("wall bushes", bushes + ferns, x[ok], y[ok], ground, rng.lognormal(np.log(0.70), 0.55, ok.sum()), [1] * len(bushes) + [4] * len(ferns), 0.1, 0.0, 0.1)
ok = (rise > 0.3) & (away < -5) & (rng.uniform(size=len(x)) < 0.006)
m.spread("lone trees", leafy + pines[3:], x[ok], y[ok], ground, rng.uniform(2.5, 6, ok.sum()), None, 0.2, 0.0, 0.1)
trees = broad + islands + bushes + pines + firs
shares = [6, 6, 3, 3, 3] + [2] * len(bushes) + [1.2] * len(pines) + [0.5] * len(firs)
x, y = np.concatenate([np.stack([rng.uniform(-0.55, 0.55, n) * (d := np.sqrt(rng.uniform(lo**2, hi**2, n))), d]) for lo, hi, n in ((420, 1300, 60000), (1300, 2800, 150000), (2800, 5200, 170000))], 1)
ok = rng.uniform(size=len(x)) < np.clip((lawn(x, y) - 0.22) / 0.12, 0.015, 1)
x, y = x[ok], y[ok]
ok = m.seen(x, y, ground, EYE, 12, 3)
x, y = x[ok], y[ok]
print("woods", len(x), flush=True)
m.spread("woods", trees, x, y, ground, np.clip(rng.lognormal(np.log(11), 0.38, len(x)), 4, 24), shares, 0.5, 0.0, 0.06)

if light == "night":  # the last coral light on high clouds, and all of it again in the water
    m.photographed("citrus_orchard_road_puresky", -28, 9, 0.42, (1.0, 0.62, 0.45), 0.78, face=0.503, shown=1.0, angle=30)
else:  # sun between white clouds; it comes from the left
    m.photographed("farm_field_puresky", 88, 29, 5.2, (1, 0.92, 0.79), 0.75, face=0.875, shown=0.85, angle=0.8)
paddies.f.clear()
m.shoot(out, width, height, samples, EYE, PITCH, HALF)
