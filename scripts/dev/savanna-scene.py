"""The savanna: umbrella thorns in dry grass before Kilimanjaro, from the Amboseli plain, late in the day. The mountain's
shape and colours are the true ones; the trees are grown in code (meadows-acacia.py).

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/savanna/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 withered_grass dry_ground_rocks red_laterite_soil_stones rock_moss_set_01 rock_moss_set_02 qwantani_moonrise_puresky
    python scripts/dev/places/assets.py 16k evening_road_01_puresky
    python scripts/dev/savanna-scene.py day /tmp/day.exr 2560 1600 128      (then night)
"""
import importlib
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
m = importlib.import_module("meadows-kit")
acacia = importlib.import_module("meadows-acacia").acacia
kit, rng = m.kit, m.rng
light, out, width, height, samples = m.arguments()
EYE, PITCH, HALF = 1.75, 5.6, 25.0
kit.start()
DAY = [f"37/M/{k}/2018/9/S2B_37M{k}_20180916_0_L2A" for k in ("CS", "CT")]
land = m.Truth(-2.72, 37.27, 168.0, DAY, 48000, tall=1.12, grain=20).unlit(75.0, 62.0)
lump, swell, blot, small = m.soft(12, 3), m.soft(28, 4), m.soft(9, 6), m.soft(5, 7)


def bare_earth(x, y):
    """Above 0.5: trodden red earth. Below: grass."""
    return 0.40 + 0.26 * m.over(small, x, y, 33) + 0.30 * m.over(blot, x, y, 110) + 0.13 * m.over(small, x, y, 7) + 0.07 * m.over(small, x + 9, y, 1.9)


def ground(x, y):
    """The true plain, with the small rise and fall a survey is too coarse for."""
    r = np.hypot(x, y)
    return land(x, y) * np.clip((r - 300) / 2500, 0, 1) + np.exp(-r / 1500) * (m.over(lump, x, y, 40) * 0.035 + m.over(swell, x, y, 420) * 0.3) - np.where(r < 400, 0.10 * np.clip((bare_earth(x, y) - 0.42) / 0.2, 0, 1), 0) - BASE


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 160, 620), np.geomspace(161, 9000, 260), np.linspace(9050, 46500, 1500)]), np.linspace(-1, 1, 1600), indexing="ij")
side = across * (ahead * 0.52 + 2)
z = ground(side, ahead)
sea = land.sea + z / 1.12  # its true height above the sea
fall = m.hollow(land, side, ahead, 160) / 40


turf = m.sheet("land", side, ahead, z, [("sea", sea / 6000), ("fall", np.clip(0.5 + fall * 0.5, 0, 1)), ("far", np.clip(ahead / 900, 0, 1)), ("earth", np.clip(bare_earth(side, ahead), 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 9000) + 0.16 * m.over(small, side, ahead, 2100), 0, 1))])
p = m.Paint("land")
soil = p.mix(p.relief("dry_ground_rocks", 6.1, 1.0), p.tone(p.scan("red_laterite_soil_stones", "diff", 2.0), 0.5, 0.80, 0.92), p.tone(p.scan("red_laterite_soil_stones", "diff", 3.3, 0.8), 0.505, 0.62, 1.12))
soil = p.mix(1.0, soil, p.ramp(p.relief("dry_ground_rocks", 23, 0.4), (0.3, 0.72), (0.7, 1.2)), "MULTIPLY")
straw = p.mix(0.5, p.scan("withered_grass", "diff", 5), p.scan("withered_grass", "diff", 19, 0.8))
ragged = p.sum("ADD", p.number("earth"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.relief("red_laterite_soil_stones", 2.9, 0.3), 0.5), 0.5))
near = p.mix(p.ramp(ragged, (0.36, 0.80), (0.60, 0.0)), soil, straw)
true = p.tone(p.seen(land), 0.5, 1.05, 0.9)
bright = p.node("ShaderNodeRGBToBW", true).outputs[0]
true = p.mix(p.ramp(bright, (0.20, 0.0), (0.27, 1.0)), true, (0.045, 0.050, 0.028, 1))  # that day's few clouds, taken out
plain = p.mix(0.5, true, p.ramp(p.number("blot"), (0.25, (0.150, 0.098, 0.050)), (0.5, (0.190, 0.138, 0.066)), (0.75, (0.110, 0.095, 0.042))))
plain = p.mix(p.ramp(p.number("sea"), (0.215, 0.0), (0.25, 1.0)), plain, p.mix(p.ramp(p.number("sea"), (0.25, 0.6), (0.33, 0.0)), true, (0.082, 0.082, 0.044, 1)))  # thorn bush to the mountain's foot
c = p.mix(p.ramp(p.number("far"), (0.02, 0.0), (0.6, 1.0)), near, plain)
crack, coarse = p.relief("marble_cliff_05", 420, 0.4), p.relief("marble_cliff_05", 1500, 1.1)
grain = p.sum("SUBTRACT", p.sum("ADD", crack, coarse), 1.0)
# new snow on the crater: it lies in the gullies lower down than on the ribs, and wind takes it off the crests
snow = p.sum("ADD", p.number("sea"), p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", p.number("fall"), 0.5), 0.11), p.sum("MULTIPLY", grain, 0.05)))
c = p.mix(p.ramp(snow, (0.835, 0.0), (0.875, 1.0)), c, (0.80, 0.83, 0.88, 1))
p.put(c, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
grit = p.node("ShaderNodeBump", p.ramp(p.number("far"), (0.0, 0.9), (0.15, 0.0)))
grit.inputs["Distance"].default_value = 0.035
p.put(p.relief("red_laterite_soil_stones", 2.0), grit.inputs["Height"])
bump = p.node("ShaderNodeBump", p.ramp(p.number("sea"), (0.5, 0.0), (0.7, 0.8)))
p.put(grit.outputs[0], bump.inputs["Normal"])
bump.inputs["Distance"].default_value = 22
p.put(p.sum("ADD", crack, coarse), bump.inputs["Height"])
p.put(bump.outputs[0], p.body.inputs["Normal"])
turf.data.materials.append(p.m)

# ---- dry grass in tussocks, red earth between, gray herbs
PALE = ((0.55, 0.42, 0.25), 0.7, 0.45)
gold = dict(hue=0.495, sat=0.62, value=1.0, through=0.45, straw=(0.40, 0.275, 0.125))
mats = {}
for cut in (True, "flat"):
    mats[cut] = [
        m.leaves("grass_medium_01", dry=0.88, tips=PALE, cut=cut, **gold),
        m.leaves("grass_medium_02", dry=0.85, tips=PALE, cut=cut, **gold),
        m.leaves("grass_medium_01", dry=0.30, hue=0.500, sat=0.62, value=1.25, straw=(0.33, 0.26, 0.13), cut=cut),
    ]


def grass(lod, thin, big):
    g = m.plants
    blade, tuft, fresh = mats[True if lod < 2 else "flat"]
    return lambda: [
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), fresh, 20 * thin, 0.8 * big, 1.8 * big, 0.95),
        (g("grass_medium_01", rf"01_(large|mid)_._LOD{lod}"), blade, 34 * thin, 0.9 * big, 1.9 * big, 0.7),
        (g("grass_medium_01", rf"01_tall_._LOD{lod}"), blade, 44 * thin, 0.8 * big, 1.9 * big, 0.8),
        (g("grass_medium_02", r"02_[bcde]$"), tuft, 26 * thin, 0.8 * big, 1.9 * big, 0.8),
    ]


def grassy(x, y):
    return rng.uniform(size=len(x)) < np.clip((0.60 - bare_earth(x, y)) / 0.16, 0.05, 1)


def grazed(x, y):
    return m.over(blot, x + 77, y, 75) * 0.7 + m.over(small, x, y, 24) * 0.45 > 0.25


def short(lod, thin, big):
    return grass(lod, thin * 1.1, big * 0.42)


m.carpet("grass", [(1.4, 9, 0.5, 5, grass(0, 1, 1)), (9, 50, 1.3, 5, grass(1, 0.8, 1)), (50, 200, 2.6, 5, grass(2, 0.4, 1.2)), (200, 1300, 7, 4, grass(2, 0.10, 1.8))], ground, EYE, HALF, lambda x, y: grassy(x, y) & ~grazed(x, y), vary=0.5)
m.carpet("short grass", [(1.4, 9, 0.5, 4, short(0, 1, 1)), (9, 50, 1.3, 4, short(1, 0.8, 1.1)), (50, 200, 2.6, 4, short(2, 0.45, 1.4)), (200, 700, 7, 3, short(2, 0.12, 2.2))], ground, EYE, HALF, lambda x, y: grassy(x, y) & grazed(x, y), vary=0.5)
# stands of taller, redder grass where water stays longer
RED = m.leaves("grass_medium_01", dry=0.9, hue=0.485, sat=0.7, value=0.95, through=0.45, straw=(0.34, 0.195, 0.095), tips=((0.46, 0.30, 0.17), 0.7, 0.5))
stand_of = lambda x, y: m.over(blot, x + 210, y * 0.7, 160) * 0.7 + m.over(small, x, y + 30, 38) * 0.5 > 0.75  # noqa: E731
tall = lambda lod, thin: lambda: [(m.plants("grass_medium_01", rf"01_tall_._LOD{lod}"), RED, 46 * thin, 1.7, 3.3, 0.8), (m.plants("grass_medium_02", r"02_[de]$"), RED, 12 * thin, 1.5, 2.8, 0.8)]  # noqa: E731
m.carpet("tall grass", [(3, 12, 0.7, 3, tall(1, 0.8)), (12, 60, 1.6, 4, tall(1, 0.5)), (60, 420, 3.2, 4, tall(2, 0.25))], ground, EYE, HALF, stand_of, vary=0.4)

# what lies on bare earth: seedlings, chaff, stones and dead twigs, down to the size of a finger
m.carpet("litter", [(1.3, 12, 0.6, 5, lambda: [(m.plants("grass_medium_01", r"01_(large|mid)_._LOD1"), mats[True][0], 46, 0.10, 0.75, 0.9), (m.plants("grass_medium_02", r"02_[bcde]$"), mats[True][1], 22, 0.12, 0.7, 0.9)]), (12, 60, 1.6, 4, lambda: [(m.plants("grass_medium_01", r"01_(large|mid)_._LOD2"), mats["flat"][0], 26, 0.15, 0.9, 0.9)])], ground, EYE, HALF)
pebbles = m.stones("rock_moss_set_01") + m.stones("rock_moss_set_02")
x, y = m.places(1.5, 45, 0.32, HALF, 1)
ok = (bare_earth(x, y) > 0.44) & (rng.uniform(size=len(x)) < 0.30)
m.spread("pebbles", pebbles, x[ok], y[ok], ground, 0.012 + 0.10 * rng.uniform(size=ok.sum()) ** 5, None, 0.2, 0.8, 0.4)
twigs = kit.grab("dry_branches_medium_01", m.names("dry_branches_medium_01", "LOD0|^(?!.*LOD)"))
x, y = m.places(2, 60, 1.5, HALF, 1)
ok = rng.uniform(size=len(x)) < 0.10
m.spread("twigs", twigs, x[ok], y[ok], ground, rng.uniform(0.5, 1.5, ok.sum()), None, 0.05, 1.0, 0.1)
herb = [
    (m.plants("shrub_03", "_[abcd]_LOD1"), m.leaves("shrub_03", dry=0.9, straw=(0.24, 0.17, 0.10), hue=0.48, sat=0.6), 1.5, 0.8, 2.0, 0.9),
    (m.plants("shrub_01", "_[abcd]_LOD1"), m.leaves("shrub_01", dry=0.2, straw=(0.30, 0.25, 0.15), hue=0.49, sat=0.5, value=1.25), 0.5, 0.5, 1.2, 0.95),
    (m.plants("weed_plant_02", "_LOD1"), m.leaves("weed_plant_02", dry=0.3, straw=(0.33, 0.27, 0.15), hue=0.48, sat=0.6, value=1.1), 1.2, 1.1, 2.6, 0.95),
]
m.carpet("herbs", [(1.8, 60, 2.6, 4, lambda: herb)], ground, EYE, HALF, lambda x, y: m.over(small, x + 50, y, 47) + rng.normal(0, 0.5, len(x)) > 0.1)

# ---- umbrella thorns, their young, the dead ones, and the thicket between
old = [acacia(m, k, leaf=float(v), hue=float(h), tall=float(a), wide=float(b)) for k, v, h, a, b in zip(range(1, 15), rng.uniform(2.6, 6.5, 14), rng.uniform(0.485, 0.507, 14), rng.uniform(5.0, 10.5, 14), rng.uniform(3.8, 8.6, 14))]
young = [acacia(m, k, leaf=float(v), small=True, hue=float(h)) for k, v, h in zip(range(31, 37), rng.uniform(2.5, 6, 6), rng.uniform(0.49, 0.512, 6))]
gone = [acacia(m, k, dead=True, tall=a, wide=b) for k, a, b in ((21, 5.0, 3.6), (22, 6.8, 3.0), (23, 3.6, 3.4), (24, 8.0, 5.0))]


def stand(o, x, y, size, turn):
    o = o.copy()
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array([x]), np.array([y]))[0]) - 0.08), (size,) * 3, (0.02, -0.03, turn)
    bpy.context.scene.collection.objects.link(o)


stand(old[4], 21.5, 49.0, 1.12, 0.6)
stand(old[1], -38.0, 84.0, 1.05, 2.0)
stand(old[9], -31.0, 97.0, 0.9, 5.1)
stand(old[6], 13.0, 176.0, 1.1, 4.0)
stand(young[0], 27.0, 58.0, 0.8, 1.0)
stand(gone[1], -9.0, 118.0, 0.9, 2.6)
bush = kit.grab("searsia_burchellii", [f"searsia_burchellii_{k}_LOD1" for k in ("large", "medium", "small")])
m.freshen(bush, 0.495, 0.70, 1.25)
gray = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcdefg"])
m.freshen(gray, 0.48, 0.5, 1.25)


def scatter(name, objects, near, far, apart, want, low, high, weights=None, lean=0.04):
    x, y = m.places(near, far, apart, HALF, 40)
    ok = rng.uniform(size=len(x)) < np.clip(want(x, y), 0.001, 0.6)
    x, y = x[ok], y[ok]
    m.spread(name, objects, x, y, ground, np.clip(rng.lognormal(0, 0.28, len(x)), 0.5, 1.7) * (low + high) / 2, weights, 0.12, 0.0, lean)


thicket = lambda x, y: m.over(blot, x + 300, y, 700) * 0.5 + m.over(small, x, y, 260) * 0.35  # noqa: E731
clumped = lambda x, y: np.clip(m.over(small, x + 170, y + 60, 340) * 0.6 + m.over(blot, x, y, 900) * 0.45, -0.5, 1.6)  # noqa: E731  trees keep company, with wide gaps between
scatter("umbrella thorns", old, 170, 5200, 21, lambda x, y: -0.06 + 0.42 * clumped(x, y) + np.clip((y - 900) / 9000, 0, 0.16), 0.6, 1.25)
scatter("young thorns", young, 70, 4000, 11, lambda x, y: 0.02 + 0.34 * clumped(x, y), 0.4, 1.7)
scatter("dead trees", gone, 90, 2600, 34, lambda x, y: 0.035 + 0.05 * thicket(x, y), 0.6, 1.2, lean=0.12)
scatter("bushes", bush, 42, 3600, 13, lambda x, y: 0.10 + 0.42 * thicket(x, y), 0.45, 1.25)
low = kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD0" for k in "abcdefg"]) + kit.grab("shrub_04", m.names("shrub_04", "LOD0|^(?!.*LOD)"))
m.freshen(low, 0.478, 0.45, 1.3)
scatter("low shrubs", low, 7, 90, 3.4, lambda x, y: 0.05 + 0.22 * m.over(small, x + 40, y, 60), 0.35, 1.2)
scatter("gray bushes", gray, 24, 2600, 8, lambda x, y: 0.03 + 0.16 * thicket(x + 90, y), 0.6, 1.3)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", -106, 24, 4.4, (0.94, 0.97, 1.0), 0.10, stars=False, angle=0.5)
else:
    m.photographed("evening_road_01_puresky", -104, 15, 10.4, (1, 0.82, 0.60), 0.36, clouds=64, shown=1.6)
m.shoot(out, width, height, samples, EYE, PITCH, HALF, light == "night")
