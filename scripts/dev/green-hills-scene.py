"""The green hills: oak ravines in the hills above the Santa Clara Valley, California, on a March afternoon (true land and
colours; the oaks stand where a satellite saw them green in September, when all the grass is dead).

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/green-hills/CREDITS.md>
    python scripts/dev/places/assets.py 2k leafy_grass aerial_grass_rock aerial_rocks_01 rock_moss_set_01 rock_moss_set_02 qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 16k sunflowers_puresky
    python scripts/dev/green-hills-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 1.7, -1.5, 25.0
kit.start()
SPOT = (37.3868, -121.75848, 32.0)
land = m.Truth(*SPOT, ["10/S/FG/2024/3/S2B_10SFG_20240319_0_L2A"], 9000, tall=1.08)
land.sharpen(["CA_SantaClaraCounty_2020_A20", "CA_AlamedaCounty_2021_B21"], 10, (-4000, 4000, -300, 8000), 2.0).facing().unlit(153.2, 49.2)
land.aerial((-4000, 4000, 60, 7900), 1.5, 30)
autumn = m.Truth(*SPOT, ["10/S/FG/2026/9/S2C_10SFG_20260930_0_L2A"], 9000)
lump, blot, small, tiny = m.soft(12, 3), m.soft(9, 6), m.soft(5, 7), m.soft(3, 8)


def ground(x, y):
    """The true hills; and what is too small for a survey: hummocks, slips and dry gullies."""
    r = np.hypot(x, y)
    # our own shoulder falls away a little faster than the true one, to open the view into the ravine
    z = land(x, y) - 17 * np.clip((r - 14) / 170, 0, 1) * np.exp(-((r / 520) ** 2))
    far = np.clip((r - 60) / 300, 0, 1)
    return z + m.over(lump, x, y, 40) * 0.09 + far * (m.over(small, x, y, 330) * 0.5 + m.over(blot, x, y, 900) * 0.7) - BASE


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 400, 260), np.linspace(403, 7900, 1900), np.geomspace(7915, 8800, 20)]), np.linspace(-1, 1, 1700), indexing="ij")
side = across * (ahead * 0.56 + 3)
z = ground(side, ahead)
leaf = autumn.leafy(side, ahead)
def wooded(x, y):
    """Oaks keep to the gullies, and a few stand alone: these hills are grazed, and we leave out the scrub that has crept over some."""
    return np.clip(0.035 + 1.2 * np.clip(m.hollow(land, x, y, 45) / 6 - 0.12, 0, 1), 0, 1)


def fields(x, y):
    """How surely poppies, and wild mustard, stand here: drifts near by, whole folds of the hills farther off, on open ground."""
    open_ = np.clip(1.3 - 2.6 * wooded(x, y), 0, 1)
    lean = np.clip((30 - m.slope(land, x, y, 20)) / 10, 0, 1)
    near = np.clip(1.3 - y / 260, 0, 1)
    a = near * (m.over(small, x, y * 0.8, 46) * 0.8 + 0.12) + (1 - near) * (m.over(blot, x + 300, y, 1500) * 0.9 + m.over(small, x, y, 420) * 0.35 - 0.62)
    b = near * (m.over(small, x + 90, y * 0.8, 61) * 0.8 - 0.1) + (1 - near) * (m.over(blot, x - 1400, y + 700, 1700) * 0.9 + m.over(small, x + 50, y, 380) * 0.35 - 0.55)
    return np.clip(a, 0, 1) * open_ * lean, np.clip(b, 0, 1) * open_ * lean


poppies, mustard = fields(side, ahead)
turf = m.sheet("land", side, ahead, z, [("poppies", poppies), ("mustard", mustard), ("wood", np.clip((leaf - 0.36) / 0.2, 0, 1) * wooded(side, ahead)), ("steep", np.clip((m.slope(ground, side, ahead, 12) - 24) / 14, 0, 1)), ("far", np.clip(ahead / 700, 0, 1)), ("blot", np.clip(0.5 + 0.22 * m.over(blot, side, ahead, 1700) + 0.18 * m.over(small, side, ahead, 420) + 0.10 * m.over(tiny, side, ahead, 260), 0, 1))])
p = m.Paint("land")
# the true tones, a fine spring's green: new grass, last year's straw showing through on dry crests, bare slips
true = p.seen(land)
grass = p.ramp(p.number("blot"), (0.22, (0.050, 0.104, 0.018)), (0.5, (0.070, 0.132, 0.022)), (0.7, (0.092, 0.146, 0.030)), (0.9, (0.124, 0.152, 0.048)))
grass = p.mix(0.15, grass, p.tone(true, 0.522, 1.2, 1.25))
near = p.mix(0.5, p.scan("leafy_grass", "diff", 7), p.scan("leafy_grass", "diff", 29, 0.8))
grass = p.mix(p.ramp(p.number("far"), (0.0, 0.5), (0.5, 0.97)), near, grass)
# far slopes: turf with stones, cattle steps and bare spots as it was scanned from the air, not one lawn stretched
_, turf_there, turfy = p.turfed("aerial_grass_rock", 15, 0.6, 0.53, 1.15, 0.85)
_, slope_there, _ = p.turfed("aerial_rocks_01", 80, 1.9, 0.54, 1.25, 0.72)
far_turf = p.mix(p.ramp(p.number("blot"), (0.40, 0.0), (0.62, 1.0)), turf_there, slope_there)
grass = p.mix(p.sum("MULTIPLY", p.ramp(p.number("far"), (0.25, 0.0), (0.8, 1.0)), 0.18), grass, far_turf)
for metres, turn, low, high in ((9, 1.3, 0.74, 1.16),):
    grass = p.mix(1.0, grass, p.ramp(p.relief("leafy_grass", metres, turn), (0.3, low), (0.7, high)), "MULTIPLY")
grass = p.mix(p.ramp(p.number("far"), (0.05, 0.0), (0.4, 0.9)), grass, p.mix(1.0, grass, p.mix(p.sum("ADD", 0.62, p.sum("MULTIPLY", p.number("steep"), 0.38)), p.grain(land), (1, 1, 1, 1)), "MULTIPLY"))  # cattle paths, slips, seeps and lone trees, from the air
earth = p.mix(p.relief("leafy_grass", 11, 0.4), (0.120, 0.092, 0.060, 1), (0.205, 0.165, 0.112, 1))
# in a good spring whole folds of these hills turn orange with poppies and yellow with wild mustard
speck = p.sum("ADD", p.sum("MULTIPLY", p.relief("leafy_grass", 13, 0.9), 0.55), p.sum("MULTIPLY", p.relief("leafy_grass", 47, 2.2), 0.45))
for key, colour in (("poppies", (0.54, 0.205, 0.016)), ("mustard", (0.47, 0.375, 0.030))):
    where = p.ramp(p.sum("ADD", p.number(key), p.sum("MULTIPLY", p.sum("SUBTRACT", speck, 0.5), 1.1)), (0.40, 0.0), (1.10, 0.52))
    grass = p.mix(where, grass, p.mix(1.0, (*colour, 1), p.ramp(speck, (0.3, 0.62), (0.7, 1.15)), "MULTIPLY"))
slip = p.ramp(p.sum("ADD", p.number("steep"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.relief("marble_cliff_05", 48, 0.7), 0.5), 1.3)), (0.90, 0.0), (1.35, 0.70))
c = p.mix(slip, grass, earth)
c = p.mix(p.ramp(p.number("wood"), (0.55, 0.0), (1.0, 0.7)), c, (0.040, 0.054, 0.018, 1))
p.put(c, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", 0.6)
bump.inputs["Distance"].default_value = 0.8
p.put(p.sum("ADD", p.relief("leafy_grass", 9), p.sum("MULTIPLY", p.relief("aerial_grass_rock", 15, 0.6), 1.4)), bump.inputs["Height"])
faces, _ = p.facing(land)  # cattle steps, slips and gullies, as the laser saw them
p.put(faces, bump.inputs["Normal"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- grass at the eye's feet and across the valley
green = dict(hue=0.525, sat=0.95, value=1.75, through=0.5)
STRAW = dict(straw=(0.34, 0.27, 0.13))
blade, tuft, wide_blade = m.leaves("grass_medium_01", dry=0.01, **STRAW, **green), m.leaves("grass_medium_02", dry=0.05, **STRAW, **green), m.leaves("grass_bermuda_01", hue=0.505, sat=0.9, value=1.5)
far_blade, far_tuft = m.leaves("grass_medium_01", dry=0.03, cut="flat", **STRAW, **{**green, "value": 6.5, "hue": 0.53}), m.leaves("grass_medium_02", dry=0.08, cut="flat", **STRAW, **{**green, "value": 1.7, "hue": 0.53, "sat": 1.2})


def grass_of(lod, thin, big):
    g = m.plants
    a, b = (far_blade, far_tuft) if lod == 2 else (blade, tuft)
    kinds = [
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), a, 40 * thin, 1.0 * big, 2.0 * big),
        (g("grass_medium_01", rf"01_tall_._LOD{lod}"), a, 60 * thin, 0.9 * big, 2.1 * big, 0.5),
        (g("grass_medium_02", r"02_[cde]$"), b, 13 * thin, 0.8 * big, 1.6 * big, 0.8),
    ]
    return lambda: kinds + ([(g("grass_bermuda_01", r"01_medium"), wide_blade, 60 * thin, 1.5 * big, 3.2 * big)] if lod < 2 else [])


m.carpet("grass", [(1.2, 9, 0.6, 4, grass_of(0, 1, 1)), (9, 45, 1.7, 4, grass_of(1, 0.8, 1)), (45, 170, 4, 3, grass_of(2, 0.45, 1.15)), (170, 380, 6, 3, grass_of(2, 0.09, 1.35))], ground, EYE, HALF, vary=0.45)
herb = dict(value=1.2, through=0.35, patches=False)
BLOOM = [m.plants("flower_ursinia", "_[abcd]_LOD1"), m.leaves("flower_ursinia", hue=0.492, vary=0.4, patches=False, value=1.25, through=0.35)]
RAPE = [m.plants("flower_stinkkruid", "_[abcd]_LOD1"), m.leaves("flower_stinkkruid", vary=0.4, patches=False, value=1.35, through=0.35)]
for name, (kinds, mat), key in (("poppies", BLOOM, 0), ("mustard", RAPE, 1)):
    m.carpet(name, [(1.6, 10, 0.6, 3, lambda: [(kinds, mat, 17, 1.1, 2.2, 0.8)]), (10, 60, 1.7, 3, lambda: [(kinds, mat, 11, 1.2, 2.3, 0.8)]), (60, 500, 4.5, 3, lambda: [(kinds, mat, 4, 1.4, 2.8, 0.8)])], ground, EYE, HALF, lambda x, y: rng.uniform(size=len(x)) < fields(x, y)[key] * 1.1, vary=0.5)


def drift(colour, seed):
    """A few strides of hillside in flower, seen from far off: some thousands of small bright heads, thinner toward the edge."""
    r = np.random.default_rng(seed)
    n, wide = 3200, 7.0
    out, turn = wide * r.uniform(0, 1, n) ** 1.15, r.uniform(0, 2 * np.pi, n)
    middle = np.stack([out * np.cos(turn), out * np.sin(turn), r.uniform(0.16, 0.42, n)], -1)
    size, a = r.uniform(0.018, 0.045, n)[:, None]  # a head is four to nine centimetres, near or far, r.uniform(0, np.pi, n)
    flat, up = np.stack([np.cos(a), np.sin(a), r.normal(0, 0.3, n)], -1) * size, np.stack([-np.sin(a) * 0.7, np.cos(a) * 0.7, np.full(n, 0.7)], -1) * size * 0.8
    mesh = bpy.data.meshes.new("drift")
    m.fill(mesh, np.stack([middle - flat - up, middle + flat - up, middle + flat + up, middle - flat + up], 1).reshape(-1, 3), np.arange(n * 4), np.arange(0, n * 4, 4))
    mesh.attributes.new("own", "FLOAT", "POINT").data.foreach_set("value", np.repeat(r.uniform(0, 1, n), 4).astype("f4"))
    mesh.update(calc_edges=True)
    mesh.materials.append(colour)
    return bpy.data.objects.new("drift", mesh)


for name, key, tones in (("poppies", 0, ((0.50, 0.150, 0.010), (0.74, 0.300, 0.020))), ("mustard", 1, ((0.46, 0.350, 0.024), (0.66, 0.540, 0.050)))):
    q = m.Paint(f"far {name}")
    q.put(q.mix(q.number("own"), (*tones[0], 1), (*tones[1], 1)), q.body.inputs["Base Color"])
    q.body.inputs["Roughness"].default_value = 0.9
    x, y = m.places(330, 4200, 5.2, HALF, 20)
    ragged = 0.75 + 0.5 * m.over(tiny, x, y * 0.6, 300) + 0.35 * m.over(small, x + 80, y, 130)  # no drift has an outline
    ok = rng.uniform(size=len(x)) < np.clip((np.clip(fields(x, y)[key] - 0.07, 0, 1) * 1.05 + 0.14 * fields(x, y)[1 - key]) * ragged * np.clip(0.85 - m.hollow(land, x, y, 40) / 5, 0.25, 1.5), 0, 0.92) + 0.006 * (fields(x, y)[key] > 0)
    x, y = x[ok], y[ok]
    ok = m.seen(x, y, ground, EYE, 0.6, 0.6)
    print("drifts of", name, ok.sum(), flush=True)
    m.spread(f"far {name}", [drift(q.m, k) for k in range(5)], x[ok], y[ok], ground, rng.uniform(0.7, 1.25, ok.sum()), None, 0.0, 1.0, 0.0, 2.0)
odd = [
    (m.plants("flower_ursinia", "_[abc]_LOD1"), m.leaves("flower_ursinia", hue=0.505, vary=0.5, **herb), 1.6, 1.2, 1.9, 0.9),
    (m.plants("flower_stinkkruid", "_[abcd]_LOD1"), m.leaves("flower_stinkkruid", vary=0.5, **herb), 1.6, 1.0, 1.6, 0.9),
    (m.plants("dandelion_01", "_[abcde]_LOD1"), m.leaves("dandelion_01", hue=0.49, **herb), 2.2, 1.0, 1.9, 0.8),
    (m.plants("weed_plant_02", "_LOD1"), m.leaves("weed_plant_02", hue=0.49, **herb), 2.6, 1.5, 3.2, 0.8),
    (m.plants("shrub_03", "_[abcd]_LOD1"), m.leaves("shrub_03", dry=0.9, straw=(0.22, 0.15, 0.08), hue=0.49), 0.7, 0.9, 1.9, 0.9),
]
m.carpet("odd plants", [(1.5, 34, 2.4, 4, lambda: odd)], ground, EYE, HALF, lambda x, y: m.over(tiny, x, y, 90) + rng.normal(0, 0.6, len(x)) > 0.1)

# ---- oaks: crowns that touch in the ravines, a few alone on the grass
oaks = kit.grab("island_tree_01", ["island_tree_01_LOD1"]) + kit.grab("island_tree_02", ["island_tree_02_LOD1"]) + kit.grab("tree_small_02", ["tree_small_02_LOD1"])
m.freshen(oaks, 0.497, 0.78, 1.15)
x, y = m.places(130, 7600, 6.6, HALF, 30)
red, green_, blue = np.moveaxis(land.from_air(x, y), -1, 0)  # an oak is dark on summer's dead grass
lum = red * 0.3 + green_ * 0.6 + blue * 0.1
want = wooded(x, y) * np.where(red < 0, np.clip((autumn.leafy(x, y) - 0.36) / 0.16, 0, 1), np.clip((0.43 - lum) / 0.12, 0, 1) * (green_ > red * 0.93)) * 0.92
ok = rng.uniform(size=len(x)) < want
x, y = x[ok], y[ok]
ok = m.seen(x, y, ground, EYE, 13, 2) & (rng.uniform(size=len(x)) < np.clip(1.3 - y / 9000, 0, 1))
x, y = x[ok][:60000], y[ok][:60000]
tall = np.clip(rng.lognormal(np.log(8.0), 0.30, len(x)), 3.5, 15)
for k in range(2):  # each crown twice, turned: a living oak has more leaves than its scan
    m.spread(f"oaks {k}", oaks, x + k * 0.5, y, ground, tall / 4.6 * (1 - 0.12 * k), [5, 4, 1.2], 0.4, 0.0, 0.07)
under = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abc"]) + kit.grab("searsia_burchellii", ["searsia_burchellii_medium_LOD2"])
m.freshen(under, 0.50, 0.8, 1.2)
pick = rng.uniform(size=len(x)) < 0.6
m.spread("under the oaks", under, x[pick] + rng.normal(0, 4, pick.sum()), y[pick] + rng.normal(0, 4, pick.sum()), ground, rng.uniform(0.7, 1.7, pick.sum()), None, 0.2, 0.0, 0.1)
# scrub holds the steep ground, where neither cattle nor flowers go
x, y = m.places(330, 4200, 6.0, HALF, 20)
ok = rng.uniform(size=len(x)) < np.clip((m.slope(land, x, y, 12) - 27) / 16, 0, 1) * np.clip(0.30 + 0.35 * m.over(tiny, x, y, 340), 0.03, 0.8)
x, y = x[ok], y[ok]
ok = m.seen(x, y, ground, EYE, 1.5, 1)
print("scrub", ok.sum(), flush=True)
m.spread("scrub", under, x[ok], y[ok], ground, rng.uniform(0.6, 1.7, ok.sum()), None, 0.2, 0.0, 0.1)
# one old oak near by, to the right
old = oaks[0].copy()
old.location, old.scale, old.rotation_euler = (19.5, 52.0, float(ground(np.array([19.5]), np.array([52.0]))[0]) - 0.3), (2.3,) * 3, (0, 0, 2.2)
bpy.context.scene.collection.objects.link(old)
rocks = m.stones("rock_moss_set_01") + m.stones("rock_moss_set_02")
x, y = m.places(9, 700, 16, HALF, 5)
ok = rng.uniform(size=len(x)) < np.clip(0.015 + 0.04 * m.over(small, x, y, 260), 0.002, 0.15)
m.spread("rocks", rocks, x[ok], y[ok], ground, 0.4 + 1.6 * rng.uniform(size=ok.sum()) ** 2, None, 0.14, 0.6, 0.1)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", 106, 25, 4.6, (0.94, 0.97, 1.0), 0.09, stars=False, angle=0.5)
else:
    m.photographed("sunflowers_puresky", 112, 19, 10.0, (1, 0.84, 0.60), 0.58, face=0.90, shown=1.45)
m.shoot(out, width, height, samples, EYE, PITCH, HALF, light == "night")
