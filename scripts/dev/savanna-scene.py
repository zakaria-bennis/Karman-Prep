"""The savanna: umbrella thorns in dry grass before Kilimanjaro, from the Amboseli plain, late in the day. The mountain's
shape and colours are the true ones; the trees are grown in code (meadows-acacia.py).

    python scripts/dev/places/assets.py 1k <the plants and trees named in public/places/savanna/CREDITS.md>
    python scripts/dev/places/assets.py 2k marble_cliff_05 withered_grass dry_ground_rocks qwantani_moonrise_puresky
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


def ground(x, y):
    """The true plain, with the small rise and fall a survey is too coarse for."""
    r = np.hypot(x, y)
    return land(x, y) * np.clip((r - 300) / 2500, 0, 1) + np.exp(-r / 1500) * (m.over(lump, x, y, 40) * 0.07 + m.over(swell, x, y, 420) * 0.3) - BASE


BASE = 0.0
BASE = float(ground(np.array([0.0]), np.array([0.0]))[0])
ahead, across = np.meshgrid(np.concatenate([np.geomspace(0.8, 9000, 400), np.linspace(9050, 46500, 1500)]), np.linspace(-1, 1, 1600), indexing="ij")
side = across * (ahead * 0.52 + 2)
z = ground(side, ahead)
sea = land.sea + z / 1.12  # its true height above the sea
fall = m.hollow(land, side, ahead, 160) / 40


def bare_earth(x, y):
    """Above 0.5: trodden red earth. Below: grass."""
    return 0.40 + 0.34 * m.over(small, x, y, 33) + 0.30 * m.over(blot, x, y, 110)


turf = m.sheet("land", side, ahead, z, [("sea", sea / 6000), ("fall", np.clip(0.5 + fall * 0.5, 0, 1)), ("far", np.clip(ahead / 900, 0, 1)), ("earth", np.clip(bare_earth(side, ahead), 0, 1)), ("blot", np.clip(0.5 + 0.28 * m.over(blot, side, ahead, 9000) + 0.16 * m.over(small, side, ahead, 2100), 0, 1))])
p = m.Paint("land")
soil = p.tone(p.mix(0.5, p.scan("dry_ground_rocks", "diff", 3.1), p.scan("dry_ground_rocks", "diff", 11, 0.8)), 0.488, 1.15, 0.95)
soil = p.mix(0.45, soil, (0.235, 0.118, 0.062, 1))
straw = p.mix(0.5, p.scan("withered_grass", "diff", 5), p.scan("withered_grass", "diff", 19, 0.8))
near = p.mix(p.ramp(p.number("earth"), (0.42, 0.85), (0.58, 0.05)), soil, straw)
true = p.tone(p.seen(land), 0.5, 1.05, 0.9)
bright = p.node("ShaderNodeRGBToBW", true).outputs[0]
true = p.mix(p.ramp(bright, (0.20, 0.0), (0.27, 1.0)), true, (0.045, 0.050, 0.028, 1))  # that day's few clouds, taken out
plain = p.mix(0.5, true, p.ramp(p.number("blot"), (0.25, (0.150, 0.098, 0.050)), (0.5, (0.190, 0.138, 0.066)), (0.75, (0.110, 0.095, 0.042))))
plain = p.mix(p.ramp(p.number("sea"), (0.215, 0.0), (0.25, 1.0)), plain, true)
c = p.mix(p.ramp(p.number("far"), (0.02, 0.0), (0.6, 1.0)), near, plain)
crack, coarse = p.relief("marble_cliff_05", 420, 0.4), p.relief("marble_cliff_05", 1500, 1.1)
grain = p.sum("SUBTRACT", p.sum("ADD", crack, coarse), 1.0)
# new snow on the crater: it lies in the gullies lower down than on the ribs, and wind takes it off the crests
snow = p.sum("ADD", p.number("sea"), p.sum("ADD", p.sum("MULTIPLY", p.sum("SUBTRACT", p.number("fall"), 0.5), 0.11), p.sum("MULTIPLY", grain, 0.05)))
c = p.mix(p.ramp(snow, (0.835, 0.0), (0.875, 1.0)), c, (0.80, 0.83, 0.88, 1))
p.put(c, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.95, 0.1
bump = p.node("ShaderNodeBump", p.ramp(p.number("sea"), (0.5, 0.0), (0.7, 0.8)))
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


m.carpet("grass", [(1.4, 9, 0.5, 5, grass(0, 1, 1)), (9, 50, 1.3, 5, grass(1, 0.8, 1)), (50, 200, 3.2, 3, grass(2, 0.4, 1.2)), (200, 1300, 9, 3, grass(2, 0.10, 1.9))], ground, EYE, HALF, grassy)
herb = [
    (m.plants("shrub_03", "_[abcd]_LOD1"), m.leaves("shrub_03", dry=0.9, straw=(0.24, 0.17, 0.10), hue=0.48, sat=0.6), 1.5, 0.8, 2.0, 0.9),
    (m.plants("shrub_01", "_[abcd]_LOD1"), m.leaves("shrub_01", dry=0.2, straw=(0.30, 0.25, 0.15), hue=0.49, sat=0.5, value=1.25), 0.5, 0.5, 1.2, 0.95),
    (m.plants("weed_plant_02", "_LOD1"), m.leaves("weed_plant_02", dry=0.3, straw=(0.33, 0.27, 0.15), hue=0.48, sat=0.6, value=1.1), 1.2, 1.1, 2.6, 0.95),
]
m.carpet("herbs", [(1.8, 60, 2.6, 4, lambda: herb)], ground, EYE, HALF, lambda x, y: m.over(small, x + 50, y, 47) + rng.normal(0, 0.5, len(x)) > 0.1)

# ---- umbrella thorns, their young, the dead ones, and the thicket between
old = [acacia(m, k, leaf=5.5) for k in (1, 2, 4, 5, 6, 8)]
young = [acacia(m, k, leaf=5.0, small=True, hue=0.505) for k in (11, 12, 13)]
gone = [acacia(m, k, dead=True, tall=5.0, wide=3.6) for k in (21, 22)]


def stand(o, x, y, size, turn):
    o = o.copy()
    o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array([x]), np.array([y]))[0]) - 0.08), (size,) * 3, (0.02, -0.03, turn)
    bpy.context.scene.collection.objects.link(o)


stand(old[4], 20.5, 47.0, 1.18, 0.6)
stand(old[1], -31.0, 66.0, 1.10, 2.0)
stand(old[2], 45.0, 118.0, 1.0, 4.0)
stand(young[0], -12.5, 52.0, 0.85, 1.0)
stand(gone[0], -20.0, 88.0, 0.95, 2.6)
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
scatter("umbrella thorns", old, 105, 5200, 27, lambda x, y: 0.05 + 0.20 * thicket(x, y) + np.clip((y - 700) / 9000, 0, 0.16), 0.7, 1.15)
scatter("young thorns", young, 60, 4000, 15, lambda x, y: 0.10 + 0.32 * thicket(x, y), 0.6, 1.5)
scatter("dead trees", gone, 90, 2600, 34, lambda x, y: 0.035 + 0.05 * thicket(x, y), 0.6, 1.2, lean=0.12)
scatter("bushes", bush, 42, 3600, 13, lambda x, y: 0.10 + 0.42 * thicket(x, y), 0.45, 1.25)
scatter("gray bushes", gray, 24, 2600, 8, lambda x, y: 0.03 + 0.16 * thicket(x + 90, y), 0.6, 1.3)

if light == "night":
    m.photographed("qwantani_moonrise_puresky", -112, 34, 3.0, (0.98, 0.99, 1.0), 0.16, stars=False, angle=0.5)
else:
    m.photographed("evening_road_01_puresky", -104, 14, 6.6, (1, 0.80, 0.56), 0.62, clouds=64)
m.shoot(out, width, height, samples, EYE, PITCH, HALF, light == "night")
