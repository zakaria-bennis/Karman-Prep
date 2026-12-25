"""The blossom volcano: an April morning on the north shore of Lake Kawaguchi, white Mount Fuji over the still water and in it
(measured land), under a cherry tree in flower. The tree is grown petal by petal; public/places/blossom-volcano/CREDITS.md
names the scans.

    python scripts/dev/winter-land.py fuji 35.5165 138.7520 14,9000 13,24000 11,60000
    python scripts/dev/places/assets.py 1k pine_tree_01 fir_tree_01; python scripts/dev/places/assets.py 2k grass_medium_0{1,2} snow_field_aerial
    python scripts/dev/places/assets.py 4k marble_cliff_05 marble_cliff_02 snow_02 autumn_field_puresky qwantani_moonrise_puresky
    python scripts/dev/winter-kit.py ambient 4K Rock026 Rock048; python scripts/dev/winter-kit.py ambient 2K Snow008A
    for l in day night; do python scripts/dev/blossom-volcano-scene.py $l /tmp/bv/$l.exr 1920 1200 64; done
"""
import importlib
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
kit.start()
w, t, b = (importlib.import_module(f"winter-{k}") for k in ("kit", "trees", "blossom"))
bpy = kit.bpy
EYE, PITCH, HALF = 1.75, 6.5, 35.0
fine = 1.0 if width > 1200 else 0.5
land = w.Land("fuji", 187.0, -40, 640, level=833.0)

# ---- the mountain: old snow down to some 2000 metres, tongues of it farther in the gullies, cinders and woods below
shore = w.under_water(3.0, 14)
Y, across = np.meshgrid(np.arange(9000, 30000, 60.0), np.linspace(-0.5, 0.5, 400), indexing="ij")
H = land(across * Y, Y)
k = np.unravel_index(H.argmax(), H.shape)
top = float((across * Y)[k]), float(Y[k])  # the summit
ribs = [w.gaussian_filter(np.random.default_rng(40 + n).normal(size=(n * 3, 48)), (1.2, 5), mode="wrap") for n in (70, 170, 420)]
ribs = [a / a.std() for a in ribs]


rough = w.gaussian_filter(w.relief("snow_field_aerial"), 3, mode="wrap")


def ribbed(x, y):
    """Its gullies all run down from the top, side by side, and no two are alike: from about -1 to 1, low in a gully."""
    turn = np.arctan2(x - top[0], y - top[1]) / math.tau + 0.5
    away = np.hypot(x - top[0], y - top[1])
    turn = turn + 0.0050 * w.lay(rough, x, y, 5200) + 0.0022 * w.lay(rough, x + 900, y, 1500)  # they wander, join and part
    each = [w.map_coordinates(a, [turn * a.shape[0], away / 520 % 48], order=1, mode="grid-wrap") for a in ribs]
    return (0.62 * each[0] + 0.34 * each[1] + 0.16 * each[2] + 0.9 * w.lay(rough, x, y, 2600, 0.7)) * np.clip(away / 1100, 0, 1)


def tongues(x, y):
    """How much farther down the snow reaches here than there: long tongues and short ones, of every width."""
    turn = np.arctan2(x - top[0], y - top[1]) / math.tau + 0.5
    away = np.hypot(x - top[0], y - top[1])
    turn = turn + 0.010 * w.lay(rough, x, y, 5200)
    wide = w.map_coordinates(ribs[0], [turn * 0.42 * ribs[0].shape[0], away / 2600 % 48], order=1, mode="grid-wrap")
    slim = w.map_coordinates(ribs[1], [turn * 0.8 * ribs[1].shape[0], away / 1500 % 48], order=1, mode="grid-wrap")
    return 0.62 * wide + 0.34 * slim * np.clip(0.6 + 0.6 * wide, 0, 1.4) + 1.1 * w.lay(rough, x, y, 3100, 0.7)


def cut(x, y, z):
    """The gullies in the ground; and the rim of the crater, which is no ruler: a high point to the left, a dip, some teeth."""
    turn = np.arctan2(x - top[0], y - top[1])
    away = np.hypot(x - top[0], y - top[1])
    z = z + 15 * ribbed(x, y) * np.clip((z - 500) / 700, 0, 1)
    rim = np.exp(-(((away - 120) / 420) ** 2))
    side = (x - top[0]) / 330
    teeth = 27 * np.exp(-(((side + 0.75) / 0.42) ** 2)) - 34 * np.exp(-(((side - 0.10) / 0.36) ** 2)) + 24 * np.exp(-(((side - 0.85) / 0.22) ** 2))
    return z + rim * (teeth + 9 * np.sin(turn * 9 + 1) + 16 * w.lay(rough, x, y, 420))


def line(x, y, z):
    """Late April: closed over the whole upper cone, and only its lower edge frays; a few crooked ribs of rock come through."""
    lie = np.clip((z - 1520 - 300 * tongues(x, y)) / 80, -14, 6.0) + 1.2
    rock = np.clip((ribbed(x * 1.0, y) - 1.45 + 1.6 * w.lay(rough, x, y, 1700)) / 0.35, 0, 1) * np.clip((2650 - z) / 500, 0, 1)
    return lie - 7.0 * rock


def volcano(name, wide):
    p = w.bare_rock(name, wide, (0.92, 0.84, 0.86), 0.17, 0.25, 0.30, grain=0.6)
    was = p.body.inputs["Base Color"].links[0].from_socket
    height_ = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
    edge = p.sum("ADD", height_, p.sum("MULTIPLY", p.scan("snow_field_aerial", "height", 1900, 0.4), 420.0))
    leaves = p.mix(p.scan("snow_field_aerial", "height", 310, 1.4), (0.022, 0.036, 0.022), (0.075, 0.075, 0.040))
    p.set(Base_Color=p.mix(p.ramp(p.sum("DIVIDE", edge, 3000.0), (0.40, 0.0), (0.47, 1.0)), leaves, was))
    return p.m


w.true_mountains("foot", land, 620, 9000, HALF, 0.0012 / fine, int(1900 * fine), line, shore, relief_=0.5, gullies=1.0, edge=3.4).data.materials.append(volcano("foot", 90))
w.true_mountains("volcano", land, 9000, 30000, HALF, 0.0010 / fine, int(2300 * fine), line, cut, relief_=0.28, gullies=0.6, edge=2.6).data.materials.append(volcano("volcano", 230))

# ---- the far shore: dark conifers, and here and there a cherry there too
patchy = w.soft((512, 512), (16, 6, 2), 4)


def wood(x, y, z):
    clump = w.map_coordinates(patchy, [y / 14 % 512, x / 14 % 512], order=1, mode="grid-wrap")
    return np.where(z > 1.5, np.clip(0.55 + 0.75 * clump, 0.0, 1), 0)  # with gaps: fields and gardens lie between them


far = t.grown_firs(0.22, 0.0) + t.wild(t.firs(2, 0.0, ("pine",)), 2)
t.grow("shore", far, [1.0] * 6 + [1.6] * (len(far) - 6), land, EYE, 1000, 2600, 8.5, 0.25, 1.7, wood, HALF)
t.grow("woods", far, [1.0] * 6 + [1.6] * (len(far) - 6), land, EYE, 2600, 8000, 13.0, 0.4, 1.9, wood, HALF)

# ---- the lake
w.still_water(EYE, 9000, (0.002, 0.010, 0.014), 0.75)
bed = w.sheet("bed", *np.meshgrid([-9000.0, 9000.0], [1.0, 9000.0]), np.full((2, 2), -3.0))
p = w.Paint("bed")
p.set(Base_Color=(0.012, 0.022, 0.020, 1), Roughness=1.0)
bed.data.materials.append(p.m)

# ---- the bank at our feet: short spring grass, a worn edge, petals on it and on the water
swell = w.relief("snow_field_aerial")


def bank(x, y):
    edge = 8.7 + 1.5 * w.lay(swell, x + 3, 0.0 * x + 7, 17) + 0.5 * w.lay(swell, x + 9, 0.0 * x + 2, 3.7) + 0.10 * np.abs(x)
    rise = np.interp(edge - y, [-1.2, 0.0, 0.25, 1.6, 5.0], [-1.1, -0.06, 0.12, 0.27, 0.36])
    # and it slopes away under the lake, smooth down there: no edge, and nothing of the shore's own bays
    rise = np.minimum(rise, np.interp(9.0 + 0.10 * np.sqrt(x * x + 9) - y, [-9.0, -5.0, -1.8, -0.8], [-2.99, -2.3, -1.12, 1.0]))
    lumps_ = 0.05 * w.lay(swell, x, y, 6.1) + 0.02 * w.lay(swell, x, y, 1.3)
    return rise + lumps_ * np.clip((rise + 2.6) / 1.5, 0, 1)


y, across = np.meshgrid(np.geomspace(0.5, 24, int(520 * fine)), np.linspace(-1, 1, int(700 * fine)), indexing="ij")
x = across * (y * 0.80 + 1.2)
earth = w.sheet("bank", x, y, bank(x, y))
p = w.Paint("bank")
deep = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2]
deep = p.ramp(p.sum("ADD", 1.0, p.sum("DIVIDE", deep, 3.0)), (0.12, 1.0), (0.80, 0.0))  # down there it is as dark as the lake's own bed
p.set(Base_Color=p.mix(deep, p.mix(p.scan("snow_field_aerial", "height", 0.9), (0.050, 0.040, 0.026), (0.085, 0.085, 0.040)), (0.012, 0.022, 0.020)), Roughness=0.95)
p.set(Normal=p.bump(p.scan("snow_02", "height", 0.6), 0.02, 1.0))
earth.data.materials.append(p.m)
r = np.random.default_rng(12)


def strew(name, things, many, low, high, lean, on, near=2.5, far_=13.0, weights=None, lift=0.0, grows=False, drifts=False):
    y = near * (far_ / near) ** r.uniform(size=many)
    x = r.uniform(-1, 1, many) * (y * 0.76 + 0.5)
    h = bank(x, y)
    keep = (h > on[0]) & (h < on[1])
    if grows:
        keep &= r.uniform(size=many) < tufted(x, y) * 1.3
    if drifts:  # thick here and hardly any there, with no edge between
        keep &= r.uniform(size=many) < np.clip(0.30 + 0.55 * w.map_coordinates(lumps, [(y / 0.05 + 40) % 512, x / 0.05 % 512], order=1, mode="grid-wrap"), 0.05, 1) ** 1.2 * (
            0.05 + np.exp(-(((x + 4.3) / 3.4) ** 2) - ((y - 6.0) / 4.5) ** 2) + np.exp(-(((x - 5.6) / 3.2) ** 2) - ((y - 6.8) / 4.5) ** 2))  # most of it under the trees that shed it
    x, y, h = x[keep], y[keep], np.maximum(h[keep], 0.0)
    size = r.uniform(low, high, len(x)) * (np.clip(0.45 + 0.7 * tufted(x, y), 0.35, 1.5) if grows else 1)
    kit.scatter(name, things, np.stack([x, y, h + (0.002 if on[1] < 0.02 else lift * r.random(len(x)))], -1), size, weights or [1] * len(things), lean)


lumps = w.soft((512, 512), (14, 5, 2), 9)


def tufted(x, y):
    """Where the grass grows well; between, it is trodden and thin."""
    at = lambda k, o: w.map_coordinates(lumps, [(y / k + o) % 512, (x / k + 2 * o) % 512], order=1, mode="grid-wrap")  # noqa: E731
    return np.clip(0.72 + 0.40 * at(0.035, 7) + 0.35 * at(0.011, 90), 0.0, 1.5) * np.clip((bank(x, y) - 0.04) / 0.16, 0, 1)


grass = kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("mid_a", "mid_b", "large_a", "large_b")])
strew("grass", grass, int(60000 * (1 if fine == 1 else 0.6)), 0.35, 0.95, 0.25, (0.05, 9), grows=True)
seeds = kit.grab("grass_bermuda_01", [f"grass_bermuda_01_seedling_{k}" for k in "abcd"])
strew("stalks", seeds, 2600, 0.8, 1.9, 0.25, (0.08, 9), grows=True)
stones = [o for a in ("boulder_01", "namaqualand_boulder_02", "namaqualand_boulder_03", "namaqualand_boulder_04") for o in w.stones(a, 0.0)]
for o in stones:  # old lava, gray
    for m in o.data.materials:
        if m and not m.get("gray"):
            m["gray"] = True
            k = w.Paint("", m)
            if k.body.inputs["Base Color"].links:
                k.set(Base_Color=k.mix(1.0, k.tone(k.body.inputs["Base Color"].links[0].from_socket, 0.18, 0.62), (0.86, 0.88, 0.92), "MULTIPLY"))
strew("pebbles", stones, 60000, 0.02, 0.085, 1.0, (-0.45, 0.13))
strew("stones", stones, 1500, 0.06, 0.42, 0.6, (-0.40, 0.10), drifts=True)
# last year's reeds and rank grass, bleached and bent, along the water and in odd tufts on the bank
dry = kit.grab("grass_medium_02", [f"grass_medium_02_{k}" for k in "bcde"]) + kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c")])
for o in dry:
    o.data = o.data.copy()
    for k, m in enumerate(o.data.materials):
        m = m.copy()
        o.data.materials[k] = m
        w.whiten(w.Paint("", m), 0.66, (0.36, 0.28, 0.155), dark=1.1)
strew("reeds", dry, 5200, 0.9, 2.3, 0.5, (-0.16, 0.13), 6.0, 14.0, [2, 3, 2, 3, 2, 2, 2], drifts=True)
strew("rank", dry[4:], 2600, 0.8, 1.5, 0.6, (0.13, 9), 2.8, 12.0, drifts=True)
petals = b.fallen()
strew("fallen", petals, 130000, 0.7, 1.4, 0.8, (0.05, 9), lift=0.035, drifts=True)
strew("afloat", petals, 60000, 0.9, 1.4, 0.03, (-0.9, 0.0), 6.0, 22.0, drifts=True)

# ---- the cherry trees: one we stand under, its boughs across the top of the view, and one farther along the shore
bunches = b.clusters()
b.cherry("near", bunches, 31, 9.0, (-4.3, 6.4, 0.15), 0.6, spread=1.25, droop=0.5)
b.cherry("over", bunches, 36, 9.5, (5.6, 7.2, 0.15), 3.6, spread=1.3, droop=0.55)
b.cherry("along", bunches, 34, 6.6, (14.5, 17.5, 0.0), 2.0, every=0.036, spread=1.15, droop=0.3)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", 62, 30, 4.2, (1, 0.97, 0.92), 0.2)
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
    w.air(52000, (0.017, 0.038, 0.068), mirrored=True)
else:
    kit.sky("autumn_field_puresky", 62, 24, 5.0, (1, 0.90, 0.78), 0.7)
    w.one_sun(2.0)
    w.deepen_sky(0.62)  # the page's camera adds the colour
    w.air(52000, (0.36, 0.45, 0.60), (0.62, 0.60, 0.58), 60, mirrored=True)
bpy.context.scene.cycles.sample_clamp_indirect = 6
w.focus(30.0, 0.0065)
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
