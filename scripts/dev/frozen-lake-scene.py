"""The frozen lake: standing on clear, cracked ice between drifts of blown snow, at Saint Mary Lake in Glacier
National Park (measured land). Scanned ice, snow, rock, boulders and firs; public/places/frozen-lake/CREDITS.md
names them all.

    python scripts/dev/winter-land.py stmary 48.690 -113.520 14,9000 13,16000 11,60000 trees,12,7500,2.5
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium
    python scripts/dev/places/assets.py 2k boulder_01 namaqualand_boulder_0{2,3,4} snow_field_aerial
    python scripts/dev/places/assets.py 4k marble_cliff_05 marble_cliff_02 snow_02 qwantani_moonrise_puresky; ... 8k kloppenheim_06_puresky
    python scripts/dev/winter-kit.py ambient 4K Ice004 Ice003 Rock026 Rock048; python scripts/dev/winter-kit.py ambient 2K Snow008A
    for l in day night; do python scripts/dev/frozen-lake-scene.py $l /tmp/fl/$l.exr 1920 1200 64; done
"""
import importlib
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
kit.start()
w, t = importlib.import_module("winter-kit"), importlib.import_module("winter-trees")
EYE, PITCH, HALF = 1.75, 4.8, 33.0
fine = 1.0 if width > 1200 else 0.5
land = w.Land("stmary", 245, -1000, -500, level=1368.3)

# ---- the mountains and their woods
shore = w.under_water(2.5, 9)
rock = w.bare_rock("range", 80, (0.90, 0.95, 1.0), 0.40, 0.60, 0.26, grain=1.0)
w.true_mountains("range", land, 500, 12000, HALF, 0.0012 / fine, int(2200 * fine), 1.9, shore, bank=6, relief_=1.1, gullies=1.0, edge=1.9, clings=0.10).data.materials.append(rock.m)
distant = w.bare_rock("distant", 260, (0.90, 0.95, 1.0), 0.40, 0.6, 0.26, grain=1.0)
w.true_mountains("behind", land, 12000, 42000, HALF, 0.003, 1400, 0.1, relief_=1.8, gullies=1.0, edge=1.9).data.materials.append(distant.m)
stands = t.photographed("stmary", land)  # where trees stand, by an aerial photograph


def wood(x, y, z):
    """And on the steep dark bands low on the slopes, where the photograph has only shade: trees hold on there too."""
    steep = np.interp(t.slope(land, x, y, 12), (28, 38, 58, 68), (0.0, 0.9, 0.8, 0.1)) * np.interp(z, (10, 40, 330, 460), (0, 1, 1, 0))
    return np.where(z < 2.0, 0, np.maximum(stands(x, y), steep))


KINDS = {}


def grow(name, level, load, *a):
    """Firs in their skirts and pines of every age, and here and there a dead one."""
    if level not in KINDS:
        KINDS[level] = t.grown_firs(0.4 if level == 1 else 0.25, 0.45) + t.wild(t.firs(level, load, ("pine",)), 1) + t.snags(level)
    trees = KINDS[level]
    n = len(trees) - 2
    t.grow(name, trees, [1.0] * 4 + [0.25] + [1.0] * (n - 5) + [0.02 * n] * 2, land, EYE, *a, wood, HALF, top=620)  # above that no tree lives here


grow("shore", 1, 1.0, 500, 1100, 7.0, 0.5, 2.2)
grow("woods", 2, 1.0, 1100, 3200, 7.6, 0.6, 2.3)
grow("slopes", 2, 1.0, 3200, 7500, 9.0, 0.8, 2.5)

# boulders held in the ice are placed by hand: how far right, how far ahead, how large, how turned
BOULDERS = (
    (-19.0, 34.0, 2.2, 1.0), (22.0, 41.0, 2.6, 3.3), (-24.0, 39.0, 1.2, 2.0),
)  # fmt: skip

# ---- the ice, and the snow the wind has left on it
drifts, ripple, ridge = w.relief("snow_field_aerial"), w.relief("Snow008A"), w.relief("snow_02", coarse=200)
packed = w.gaussian_filter(drifts, 7, mode="wrap")  # what the wind has smoothed


def deep(x, y):
    """How thick the snow lies on the ice, in metres; under zero the ice is bare."""
    d = 0.42 * w.lay(packed, x + 45.3, y + 36.0, 64, 4.72) + 0.02 * w.lay(drifts, x, y, 41, 2.0, 2.0) + 0.12 * w.lay(packed, x + 54.3, y + 36.0, 17, 4.92)
    d = d + 0.034 * w.lay(ripple, x, y, 19.0, 0.12, 2.6) + 0.004 * w.lay(ripple, x + 3, y, 4.6, 0.3, 2.0) + 0.005 * w.lay(ridge, x, y, 2.0)
    # its edge is drawn out along the wind in thin tongues, and tracks of blown grains cross the bare ice
    d = d + 0.030 * w.lay(ripple, x + 6, y + 2, 7.0, 0.12, 7.0) + 0.016 * w.lay(drifts, x + 1, y + 8, 5.2, 0.16, 5.0)
    for bx, by, size, _ in BOULDERS:  # the wind packs it round every boulder and draws it out behind
        away, side = (x - bx) / size, (y - by) / size
        d = d + 0.16 * size * np.exp(-(np.where(away > 0, away / 2.6, away / 0.9) ** 2) - (side / 0.75) ** 2)
    d = d * np.clip(1.6 - y / 1500, 0.1, 1)
    return d + 0.012 + 0.05 * np.clip(y / 400, 0, 1)


y = np.concatenate([1 / np.linspace(1 / 4.4, 1 / 900, int(1500 * fine)), np.geomspace(960, 6000, 40)])
y, across = np.meshgrid(y, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.75 + 1.5)
d = deep(x, y)
floor = w.sheet("ice", x, y, np.maximum(d, 0) ** 1.15 * 0.9, [("deep", d)])
p = w.Paint("ice")
snow = p.ramp(p.sum("ADD", p.number("deep"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("snow_02", "height", 0.9), 0.5), 0.03)), (-0.006, 0.0), (0.040, 1.0))
# three scans of cracked ice at different sizes and turns, so that no plate is met twice
wide = p.scan("Ice003", "colour", 17.0, 1.3, False)
which = p.ramp(p.scan("snow_field_aerial", "height", 23.0, 2.0, False), (0.40, 0.0), (0.52, 1.0))
near = p.mix(which, p.scan("Ice004", "colour", 4.3, 0.5, False), p.scan("Ice004", "colour", 6.1, 2.2, False, 0.37))
flaws = p.ramp(p.scan("snow_field_aerial", "height", 41.0, 0.6, False), (0.32, 0.35), (0.62, 1.0))
cracks = p.ramp(p.node("ShaderNodeRGBToBW", near).outputs[0], (0.34, 0.0), (0.80, 1.0))
cracks = p.sum("MULTIPLY", cracks, flaws)
large = p.ramp(p.node("ShaderNodeRGBToBW", wide).outputs[0], (0.13, 0.0), (0.40, 1.0))
clear = p.mix(cracks, (0.002, 0.016, 0.026), (0.27, 0.47, 0.54))
clear = p.mix(p.sum("MULTIPLY", large, 0.8), clear, (0.46, 0.62, 0.68))
white = p.mix(0.8, p.tone(p.scan("snow_02", "colour", 2.0), 0.2, 1.7), w.WHITE)
p.set(Base_Color=p.mix(snow, clear, white), Specular_IOR_Level=0.35, IOR=1.31)
worn = p.sum("ADD", 0.025, p.sum("MULTIPLY", p.scan("Ice004", "rough", 4.3, 0.5, False), 0.13))
p.set(Roughness=p.sum("ADD", p.sum("MULTIPLY", snow, 0.6), p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, snow), worn)))
p.set(Subsurface_Weight=p.sum("MULTIPLY", snow, 0.3), Subsurface_Scale=0.05)
p.body.inputs["Subsurface Radius"].default_value = (0.35, 0.65, 1.0)
grain = p.bump(p.scan("snow_02", "height", 2.0), 0.02, p.sum("MULTIPLY", snow, 0.7))
p.set(Normal=p.bump(p.scan("Ice004", "height", 4.3, 0.5, False), 0.004, p.sum("MULTIPLY", p.sum("SUBTRACT", 1.0, snow), 0.35), grain))
floor.data.materials.append(p.m)

# ---- boulders held in the ice, under caps of snow
big = [o for a in ("boulder_01", *(f"namaqualand_boulder_0{k}" for k in (2, 3, 4))) for o in w.stones(a, 0.35)]
for k, (x, y, size, turn) in enumerate(BOULDERS):
    o = w.stand(big[k % len(big)], x, y, -0.33 * size, size, turn, (0.05, 0.08))
    w.snow_cap(o, 0.10 + 0.05 * size)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", -70, 22, 4.2, (1, 0.97, 0.92), 0.2)
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
    w.air(48000, (0.017, 0.038, 0.068))
else:
    kit.sky("kloppenheim_06_puresky", -80, 11, 6.6, (1, 0.71, 0.42), 0.36)
    w.one_sun(2.2)
    w.air(60000, (0.27, 0.41, 0.64), (0.78, 0.62, 0.48), -62)
kit.bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
