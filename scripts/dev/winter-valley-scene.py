"""The winter valley: high over Yosemite Valley after a night of snow (measured land): El Capitan on the left,
Cathedral Rocks on the right, a white forest far below. Scanned firs, pines, rock and snow;
public/places/winter-valley/CREDITS.md names them all.

    python scripts/dev/winter-land.py yosemite 37.7156 -119.6770 14,9000 12,40000 trees,11,7500,2.5 11:CA_YosemiteNP_2019_D19,1,8000,2
    python scripts/dev/places/assets.py 1k fir_tree_01 pine_tree_01 fir_sapling_medium
    python scripts/dev/places/assets.py 2k boulder_01 namaqualand_boulder_0{2,3} snow_field_aerial
    python scripts/dev/places/assets.py 4k marble_cliff_01 marble_cliff_02 marble_cliff_05 snow_02 qwantani_moonrise_puresky; ... 8k rustig_koppie_puresky
    for l in day night; do python scripts/dev/winter-valley-scene.py $l /tmp/wv/$l.exr 1920 1200 64; done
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
EYE, PITCH, HALF = 46.0, -1.5, 29.0
fine = 1.0 if width > 1200 else 0.5
land = w.Land("yosemite", 70, -300, -200)
land.level = land(0.0, 0.0)


def wall(p, stone):
    """What one knows these walls by: black water streaks hundreds of metres long, cracks that run with them, pale scars where
    slabs have come off, and great dark stains of diorite in the granite."""
    part = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"])
    along = p.sum("ADD", p.sum("MULTIPLY", part.outputs[0], 0.8), p.sum("MULTIPLY", part.outputs[1], 0.6))
    at = lambda wide, tall, turn=0.0: p.node("ShaderNodeCombineXYZ", p.sum("ADD", p.sum("DIVIDE", along, wide), p.sum("DIVIDE", part.outputs[2], turn) if turn else 0.0), p.sum("DIVIDE", part.outputs[2], tall), 0.0).outputs[0]  # noqa: E731
    noise = lambda where, detail, rough: p.node("ShaderNodeTexNoise", where, None, 1.0, detail, rough).outputs[0]  # noqa: E731
    broad, slim = noise(at(30, 620), 5.0, 0.6), noise(at(7.5, 210, 400), 5.0, 0.65)
    scars, stain = noise(at(95, 130), 7.0, 0.6), noise(at(300, 260, 900), 7.0, 0.62)
    split = p.node("ShaderNodeTexVoronoi", p.node("ShaderNodeVectorMath", at(46, 260, 800), p.node("ShaderNodeTexNoise", at(40, 60), None, 1.0, 4.0, 0.6).outputs[1], operation="ADD").outputs[0], None, 1.0, feature="DISTANCE_TO_EDGE").outputs[0]
    stone = p.mix(p.ramp(scars, (0.52, 0.0), (0.62, 0.55)), stone, (0.50, 0.475, 0.44))
    stone = p.mix(p.ramp(stain, (0.575, 0.0), (0.625, 0.72)), stone, (0.105, 0.103, 0.105))
    stone = p.mix(p.sum("MAXIMUM", p.ramp(broad, (0.55, 0.0), (0.68, 0.70)), p.ramp(slim, (0.60, 0.0), (0.72, 0.50))), stone, (0.075, 0.075, 0.080))
    # and a net of finer ones, sharp: what makes granite look hard from three kilometres away
    net = p.node("ShaderNodeTexVoronoi", p.node("ShaderNodeVectorMath", at(15, 58, -420), p.node("ShaderNodeTexNoise", at(17, 22), None, 1.0, 5.0, 0.65).outputs[1], operation="ADD").outputs[0], None, 1.0, feature="DISTANCE_TO_EDGE").outputs[0]
    lit = noise(at(5, 9), 8.0, 0.75)
    stone = p.mix(p.ramp(lit, (0.40, 0.35), (0.60, 0.0)), stone, (0.10, 0.098, 0.095))
    stone = p.mix(p.ramp(net, (0.0, 0.75), (0.05, 0.0)), stone, (0.060, 0.059, 0.060))
    return p.mix(p.ramp(split, (0.0, 0.92), (0.030, 0.0)), stone, (0.030, 0.030, 0.033))


rock = w.bare_rock("granite", 82, (0.95, 0.97, 1.0), 0.95, 0.45, 0.16, grain=1.9, forms=wall)  # grey granite: only the sun is gold
hold = (0.56, 0.70, 0.82)
swell = w.relief("snow_field_aerial")
smooth = w.gaussian_filter(swell, 7, mode="wrap")


def drifted(x, y, z):
    """The knoll under our feet: new snow over boulders and brush, humped, hollowed and creased by what lies below."""
    close = np.clip((190 - y) / 110, 0, 1)
    return z + close * (1.1 * np.clip(w.lay(smooth, x, y, 31, 0.3) * 2.2, -0.5, 1.2) + 0.55 * np.abs(w.lay(smooth, x + 7, y + 3, 11, 1.0)) * 2 + 0.16 * w.lay(swell, x, y, 4.1))


w.true_mountains("valley", land, 25, 7600, HALF, 0.0016 / fine, int(1900 * fine), 0.0, drifted, hold=hold, relief_=1.15, gullies=1.0, edge=5.0, walls=int(13 * fine), clings=0.07, calm=0.7).data.materials.append(rock.m)
distant = w.bare_rock("distant", 240, (0.95, 0.97, 1.0), 0.84, 0.35, 0.16)
w.true_mountains("behind", land, 7600, 38000, HALF, 0.0022, 1700, 0.1, relief_=2, gullies=1.0, edge=2.2).data.materials.append(distant.m)

# ---- the woods: every tree near where one stands, by an aerial photograph in infrared; between them, open snow
stands = t.photographed("yosemite", land)
gaps = w.soft((512, 512), (13, 5, 2), 21)


def wood(x, y, z):
    """As the photograph shows them; and in it the openings where snow and wind have thrown a dozen trees."""
    open_ = w.map_coordinates(gaps, [(y / 9 + 40) % 512, (x / 9 + 90) % 512], order=1, mode="grid-wrap")
    return np.where(t.slope(land, x, y, 6) > 58, 0.0, np.clip((stands(x, y) * np.clip(1.2 + 0.7 * open_, 0.05, 1.15) - 0.10) * 3.6, 0.03 + 0.10 * np.clip(open_, 0, 1), 0.98))  # a closed roof, or a meadow: hardly anything between


# the trees one can tell apart are grown bough by bough
# no two alike: some shook their snow off, some bow under it, slim ones, broad ones, one without its top, all of other seeds
LOADS = ((0.15, 1.0), (0.95, 0.62), (0.45, 1.3), (1.15, 0.9), (0.30, 0.7), (0.70, 1.15), (0.08, 0.55), (0.85, 1.45), (0.55, 0.8), (0.25, 1.2))


def mixed(shoots, seed, much=1.0, broad=1.0):
    return [t.grown_fir(seed + 13 * k, 14, load * much, full * broad, shoots, lost=0.72 if k == 5 else 1.0) for k, (load, full) in enumerate(LOADS)]


def browned(shoots, seed):
    """Killed by drought and beetles, their needles still on: whole stands of them are rust and grey in this valley."""
    return [t.grown_fir(seed + 7 * k, 14, 0.1, full, shoots, green=c) for k, (full, c) in enumerate(((1.1, (0.085, 0.048, 0.028)), (0.8, (0.060, 0.046, 0.036))))]


GROWN = [mixed(k, 400 + 200 * n) for n, k in enumerate((1.0, 0.5) if width > 1200 else (0.6, 0.4))]
PINES, KINDS = t.wild(t.firs(1, 1.2, ("pine",)), 1), {}  # the finest scans have two to six million faces: never those


def grow(name, level, load, *a):
    """Firs in their skirts and pines of every age, and here and there a dead one."""
    if level < 2:
        trees = [*GROWN[level], *PINES, *t.snags(1)]
        return t.grow(name, trees, [1.4] * 10 + [0.0] * len(PINES) + [0.5] * 2, land, EYE, *a, wood, HALF)
    if level not in KINDS:  # from afar a forest is a closed dark cover, its snow in the light on the crowns only
        KINDS[level] = mixed(0.50 if fine == 1 else 0.3, 900, 0.10, 1.5) + browned(0.45 if fine == 1 else 0.3, 77) + t.wild(t.firs(2, -0.05, ("pine",)), 3) + t.snags(2)
    trees = KINDS[level]
    n = len(trees) - 2
    t.grow(name, trees, [1.3] * 10 + [0.75, 0.6] + [0.30] * (n - 12) + [0.03 * n] * 2, land, EYE, *a, wood, HALF)


grow("near", 0, 1.2, 62, 130, 6.4, 0.7, 2.5)
HIGH = 90  # above this it is the rim: wind-cut, slow trees, close together, none much over twelve metres
forest = wood
# From here on one sees a wood, not trees: stands of an age, each with its own edge. Old ones forty metres tall in groves, a grown
# wood between them, thickets of young ones where the two meet, places where all have died, gaps that hold snow. Dark firs on the
# valley floor, lighter pines on the dry slope; and where the sun has not been, whole crowns still lie under snow.
shoots = 0.5 if fine == 1 else 0.3
FIR, WHITE_ = mixed(shoots, 900, 0.0, 1.5), mixed(shoots, 1300, 0.75, 1.5)[:7]
PINE, DEAD = t.wild(t.firs(2, -0.3, ("pine",)), 3), t.snags(2) + browned(shoots * 0.9, 77)
fields = [w.soft((512, 512), sizes, seed) for sizes, seed in (((11, 4), 31), ((9, 5, 2), 32), ((7, 3), 33), ((5, 2), 34))]
field = lambda k, x, y, wide: w.map_coordinates(fields[k], [(y / wide + 77 * k) % 512, (x / wide + 31 * k) % 512], order=1, mode="grid-wrap")  # noqa: E731


def stands_of(name, trees, weights, start, end, apart, low, high, where):
    t.grow(name, trees, weights, land, EYE, start, end, apart, low, high, lambda x, y, z: forest(x, y, z) * (z < HIGH) * where(x, y, z) * (field(3, x, y, 7.0) > -0.95), HALF)


old = lambda x, y: np.clip((field(0, x, y, 11.0) - 0.30) / 0.10, 0, 1)  # noqa: E731
rim_ = lambda x, y: np.exp(-(((field(0, x, y, 11.0) - 0.20) / 0.16) ** 2))  # noqa: E731
died = lambda x, y: np.clip((field(2, x, y, 9.0) - 1.05) / 0.2, 0, 1)  # noqa: E731
floor_ = lambda x, y: np.clip((22 - t.slope(land, x, y, 40)) / 8, 0, 1)  # noqa: E731
shade = lambda x, y: np.clip((x / y - 0.05) / 0.10, 0, 1) * np.clip(0.34 + 0.40 * field(1, x, y, 13.0), 0, 0.8)  # noqa: E731
FIRS, PINES_ = [1.0] * len(FIR), [1.0] * len(PINE)
for part, start, end, k in (("middle", 130, 900, 1.0), ("far", 900, 3000, 1.15), ("farther", 3000, 7000, 1.6)):
    for kind, trees, weights, share in (
        ("fir", FIR, FIRS, lambda x, y: np.maximum(0.30 + 0.70 * floor_(x, y), np.clip((490 - y) / 160, 0, 1)) * (1 - shade(x, y))),
        ("pine", PINE, PINES_, lambda x, y: (0.72 * (1 - floor_(x, y)) + 0.10) * np.clip((y - 330) / 160, 0, 1)),
        ("white", WHITE_, [1.0] * len(WHITE_), shade),
    ):
        stands_of(f"{part} old {kind}", trees, weights, start, end, 7.0 * k, 2.0, 3.3, lambda x, y, z, share=share: old(x, y) * share(x, y) * (1 - died(x, y)))
        stands_of(f"{part} grown {kind}", trees, weights, start, end, 4.9 * k, 0.9, 1.9, lambda x, y, z, share=share: (1 - old(x, y)) * share(x, y) * (1 - died(x, y)))
        stands_of(f"{part} young {kind}", trees, weights, start, end, 3.6 * k, 0.4, 0.9, lambda x, y, z, share=share: 0.55 * rim_(x, y) * share(x, y))
    stands_of(f"{part} dead", DEAD, [1.0, 1.0, 0.7, 0.7], start, end, 6.0 * k, 0.9, 2.3, lambda x, y, z: 0.015 + 0.75 * died(x, y))
wood = lambda x, y, z: np.clip(forest(x, y, z) * 1.2 - 0.12, 0, 0.8) * (z >= HIGH)  # noqa: E731
grow("rim", 2, 1.0, 420, 7000, 4.6, 0.2, 0.7)
wood = forest

# ---- the thrown ones: grey trunks lying in the openings, half snowed in
r = np.random.default_rng(3)
fallen = t.snags(1, 1.0)
for _ in range(90):
    y = 120 * 9 ** r.uniform()
    x = r.uniform(-0.5, 0.5) * y
    if 0.02 < float(wood(np.array([x]), np.array([y]), 0)[0]) < 0.6:
        w.stand(fallen[int(r.integers(0, len(fallen)))], x, y, float(land(np.array([x]), np.array([y]))[0]) + 0.3, r.uniform(0.6, 1.3), r.uniform(0, 6.3), (r.uniform(1.35, 1.6), 0.0))

# ---- round us on the knoll: brush and boulders that still look out
brush = [t.bare_tree(k, tall, n, 0.75, 0.7, hang) for k, tall, n, hang in ((61, 1.8, 9, 0.0), (62, 1.1, 13, 0.1), (63, 2.6, 6, 0.1))]
r = np.random.default_rng(8)
y = 24 * 6 ** r.uniform(size=260)
x = r.uniform(-0.62, 0.62, 260) * y
kit.scatter("brush", brush, np.stack([x, y, land(x, y) - 0.1], -1), r.uniform(0.5, 1.4, 260), [1] * 3, 0.1)
stones = [o for a in ("boulder_01", "namaqualand_boulder_02", "namaqualand_boulder_03") for o in w.stones(a, 0.85)]
y = 24 * 7 ** r.uniform(size=170)
x = r.uniform(-0.62, 0.62, 170) * y
size = np.clip(0.4 * (1 + r.pareto(1.6, 170)), 0, 3.4)
kit.scatter("boulders", stones, np.stack([x, y, land(x, y) - 0.25 * size], -1), size, [1] * len(stones), 0.3)

if light == "night":
    # drawn under the moon; the page lays the evening over it (evening.ts)
    kit.sky("qwantani_moonrise_puresky", -78, 22, 3.0, (1, 0.97, 0.92), 0.34)
    kit.bpy.data.objects["sun"].data.angle = 0.42  # the sun is down: the whole bright side of the sky throws soft shadows
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
    w.air(42000, (0.017, 0.038, 0.068))
else:
    kit.sky("rustig_koppie_puresky", -84, 14, 9.0, (1, 0.85, 0.68), 1.45)
    w.one_sun(1.5)
    w.deepen_sky(0.60)  # the page's camera adds the colour
    w.air(75000, (0.33, 0.41, 0.53), (0.72, 0.64, 0.55), -62)
kit.bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
