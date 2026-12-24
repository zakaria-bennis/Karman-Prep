"""The birch wood in hoarfrost: white trunks on a still, cold morning, every twig grown thick with frost, and the low sun
coming in from the side. Trees, bark, frost and snow are made in code; public/places/birch-frost/CREDITS.md names the
scans and the skies.

    python scripts/dev/places/assets.py 2k snow_field_aerial snow_03 grass_medium_01
    python scripts/dev/places/assets.py 4k snow_02 qwantani_dawn_puresky qwantani_dusk_2_puresky
    for l in day night; do python scripts/dev/birch-frost-scene.py $l /tmp/bf/$l.exr 1920 1200 64; done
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
w, t = importlib.import_module("winter-kit"), importlib.import_module("winter-trees")
bpy = kit.bpy
EYE, PITCH, HALF = 1.55, 5.5, 31.0
fine = 1.0 if width > 1200 else 0.5
r = np.random.default_rng(12)
swell = w.relief("snow_field_aerial")
smooth = w.gaussian_filter(swell, 9, mode="wrap")


# ---- the ground: a wood's floor under snow, humped over roots and old stumps, and the way people walk, half snowed in
def path(y):
    return 0.35 + 1.5 * np.sin(y / 9.0 + 0.5) + 0.020 * y + 0.011 * np.clip(np.asarray(y) - 24, 0, 60) ** 2  # and it bends away between the trees


def ground(x, y):
    z = 0.50 * w.lay(smooth, x, y, 46, 0.4, 1.0) + 0.16 * w.lay(smooth, x + 5, y + 2, 11, 1.1) + 0.045 * w.lay(swell, x, y, 3.7, 0.2) + 0.010 * y + 5.5 * np.clip((np.asarray(y) - 70) / 170, 0, 1) ** 2
    d = (x - path(y)) / 0.62
    return z - 0.13 * np.exp(-(d**4)) + 0.035 * np.exp(-(((np.abs(d) - 1.35) / 0.4) ** 2))


zero = float(ground(np.array([0.0]), np.array([0.0]))[0])


def on(x, y):
    return ground(np.asarray(x, "f8"), np.asarray(y, "f8")) - zero


# ---- where the trees stand: as they seeded themselves, two and three from one root, never on the path
spots = [(-1.75, 4.3), (-3.6, 6.6), (3.15, 5.4), (4.7, 8.2), (-2.3, 9.4), (2.4, 11.5), (-5.9, 9.8), (7.4, 11.0)]
for _ in range(26000):
    y = 7.5 + 250 * r.uniform() ** 0.62
    x = r.uniform(-1, 1) * (y * 0.72 + 4)
    if abs(x - path(y)) < 1.4 + 0.05 * y or r.uniform() < 0.45 * math.exp(-(((y - 30) / 11) ** 2) - ((x - 2) / 12) ** 2):
        continue
    near = np.hypot(*(np.array(spots) - (x, y)).T).min()
    if near < (0.45 if r.uniform() < 0.05 else 2.1 + 0.9 * math.sin(x / 7) * math.sin(y / 9)):
        continue
    spots.append((x, y))
    if len(spots) > 900:
        break
spots = np.array(spots)
humps = spots[spots[:, 1] < 30]


def floor(x, y):
    z = on(x, y)
    for a, b in humps:  # the snow is hollow close round a trunk, and heaped a little further out
        d = np.hypot(x - a, y - b)
        z = z + 0.13 * np.exp(-((d / 0.42) ** 2)) * (0.6 + 0.6 * np.sin(7 * a + np.arctan2(y - b, x - a)))
    return z


y, across = np.meshgrid(np.geomspace(0.6, 260, int(1200 * fine)), np.linspace(-1, 1, int(1200 * fine)), indexing="ij")
x = across * (y * 0.74 + 1.2)
snow = w.sheet("floor", x, y, floor(x, y))
p = w.Paint("floor")
w.snow_paint(p)
where = p.node("ShaderNodeNewGeometry").outputs["Position"]
crumb = p.node("ShaderNodeTexNoise", where, None, 34.0, 7.0, 0.68).outputs[0]
p.set(Normal=p.bump(crumb, 0.0045, 0.7, p.bump(p.scan("snow_03", "height", 0.9, 0.7), 0.016, 0.9)))
snow.data.materials.append(p.m)


# ---- birch bark: chalk white, drawn round with fine dark lines, split into black diamonds at the foot, frosted on one side
def bark(old=False):
    """`old`: a pine's or an aspen's, grey brown and furrowed, for the few that are no birches."""
    p = w.Paint("birch")
    own = p.node("ShaderNodeObjectInfo").outputs["Random"]  # no two alike: another stretch of bark, more or less scarred
    around, thick = p.sum("ADD", p.number("around"), p.sum("MULTIPLY", own, 40.0)), p.number("wide")
    foot = p.number("up")
    up = p.sum("ADD", foot, p.sum("MULTIPLY", own, 170.0))
    at = p.node("ShaderNodeCombineXYZ", p.sum("MULTIPLY", p.node("ShaderNodeMath", around, operation="SINE").outputs[0], thick), p.sum("MULTIPLY", p.node("ShaderNodeMath", around, operation="COSINE").outputs[0], thick), up).outputs[0]
    wide = lambda a, b, scale, detail, rough=0.6: p.node("ShaderNodeTexNoise", p.node("ShaderNodeMapping", at, None, None, (a, a, b)).outputs[0], None, scale, detail, rough).outputs[0]  # noqa: E731
    lines = p.ramp(wide(5.0, 95.0, 1.0, 3.0), (0.55, 0.0), (0.62, 1.0))  # the pores, long and thin, lying across
    band = p.ramp(wide(1.0, 3.0, 1.0, 5.0), (0.47, 0.0), (0.60, 1.0))  # many of them here, hardly one there
    lines = p.sum("MULTIPLY", lines, p.sum("ADD", 0.25, p.sum("MULTIPLY", band, p.sum("ADD", 0.15, own))))
    torn = wide(3.2, 1.5, 1.3, 9.0, 0.72)  # black where the bark has split
    split = p.ramp(p.sum("ADD", torn, p.sum("ADD", p.ramp(foot, (0.0, 0.26), (1.0, 0.0)), p.sum("MULTIPLY", p.sum("SUBTRACT", own, 0.5), 0.12))), (0.56, 0.0), (0.61, 1.0))
    peel = wide(2.2, 16.0, 1.0, 6.0)
    c = p.mix(p.ramp(peel, (0.35, 0.0), (0.70, 1.0)), (0.66, 0.645, 0.62), (0.42, 0.37, 0.33))
    c = p.mix(p.sum("MULTIPLY", lines, 0.55), c, (0.055, 0.042, 0.036))
    c = p.mix(p.sum("MULTIPLY", split, 0.95), c, p.mix(torn, (0.012, 0.011, 0.011), (0.060, 0.054, 0.050)))
    c = p.tone(c, 1.0, p.sum("ADD", 0.72, p.sum("MULTIPLY", p.sum("FRACT", p.sum("MULTIPLY", own, 9.7)), 0.38)))
    if old:
        plates = wide(9.0, 2.6, 1.0, 8.0, 0.7)
        c = p.mix(p.ramp(plates, (0.36, 0.0), (0.66, 1.0)), (0.030, 0.024, 0.021), (0.135, 0.124, 0.115))
        lines, split = 0.0, p.ramp(plates, (0.30, 0.9), (0.55, 0.0))
    side = p.node("ShaderNodeMath", p.sum("SUBTRACT", p.number("around"), 2.4), operation="COSINE").outputs[0]
    rime = p.ramp(p.sum("ADD", p.sum("MULTIPLY", side, 0.34), wide(9.0, 7.0, 3.0, 8.0, 0.75)), (0.66, 0.0), (0.86, 0.9))
    p.set(Base_Color=p.mix(rime, c, (0.84, 0.87, 0.91)), Roughness=0.72, Specular_IOR_Level=0.3)
    deep = p.sum("SUBTRACT", p.sum("ADD", p.sum("MULTIPLY", peel, 0.35), p.sum("MULTIPLY", rime, 0.6)), p.sum("ADD", p.sum("MULTIPLY", lines, 0.25), p.sum("MULTIPLY", split, 0.9)))
    p.set(Normal=p.bump(deep, 0.011, 1.0))
    return p.m


BARK, OTHER = bark(), bark(True)


def trunk(tree, skin):
    """A real body round the trunk of a grown tree: never quite straight or round, wider where it stands."""
    data = tree.data
    n = data.curves[0].points_length
    co = np.array([data.points[k].position for k in range(n)], "f4")
    rad = np.array([data.points[k].radius for k in range(n)], "f4")
    step = np.linspace(0, n - 1, 900)
    line = np.stack([w.gaussian_filter(np.interp(step, np.arange(n), co[:, k]), 16, mode="nearest") for k in range(3)], -1)
    wide = np.interp(step, np.arange(n), rad) * 1.22
    up = line[:, 2] - line[0, 2] - 0.2
    turn = np.linspace(0, math.tau, 56)
    knots = w.soft((256, 64), (7, 2.5), int(len(data.points) % 97))
    lump = 1 + 0.095 * knots[(up[:, None] * 13 % 256).astype(int), (turn / math.tau * 63).astype(int) % 63][:, :]
    lump = w.gaussian_filter(lump, (3, 1), mode=("nearest", "wrap"))
    foot = 1 + (0.55 + 0.35 * np.sin(turn * 4 + 1)) * np.exp(-np.clip(up, 0, None) / 0.16)[:, None]
    ring = wide[:, None] * lump * foot
    ring[:, -1] = ring[:, 0]
    o = w.sheet("trunk", line[:, :1] + ring * np.cos(turn), line[:, 1:2] + ring * np.sin(turn), np.repeat(line[:, 2:3], 56, 1),
                [("around", np.broadcast_to(turn, ring.shape)), ("up", np.repeat(up[:, None], 56, 1)), ("wide", np.repeat(wide[:, None], 56, 1))])  # fmt: skip
    o.data.materials.append(skin)
    bpy.context.scene.collection.objects.unlink(o)
    return o


kinds = []
for k in range(9):
    tall = r.uniform(13, 18)
    tree = t.bare_tree(60 + k, tall, 1, 1.0, r.uniform(0.55, 0.8), r.uniform(0.55, 0.95), (0.12, 0.10, 0.09) if k in (7, 8) else (0.40, 0.375, 0.355), stout=r.uniform(0.27, 0.46), foot=r.uniform(0.26, 0.42), limb=0.5)
    kinds.append((tree, trunk(tree, OTHER if k in (7, 8) else BARK)))
for k, (x, y) in enumerate(spots):
    size, turn, lean = r.uniform(0.62, 1.12), r.uniform(0, 6.3), r.normal(0, 0.022, 2)
    for o in kinds[k % 9 if k < 9 else int(r.integers(0, 9))]:
        w.stand(o, x, y, float(on(x, y)) - 0.05, size, turn, lean)

# ---- what grows under them: young birches and bushes, all twig, and dry grass that still looks out of the snow
under = [t.bare_tree(k, tall, n, 1.0, 0.6, hang) for k, tall, n, hang in ((81, 2.6, 5, 0.2), (82, 1.5, 9, 0.0), (83, 3.6, 2, 0.35), (84, 1.0, 12, 0.1), (85, 2.0, 4, 0.1))]
a = 9.0 * 12 ** r.uniform(size=170)
c = r.uniform(-1, 1, 170) * (a * 0.66 + 1)
free = (np.abs(c - path(a)) > 1.6 + 0.06 * a) & (w.lay(smooth, c + 3, a, 17, 0.6) + 0.12 * r.normal(size=170) > 0.03)
kit.scatter("under", under, np.stack([c, a, on(c, a) - 0.05], -1)[free], r.uniform(0.3, 0.8, free.sum()), [1] * 5, 0.06)
# a few young firs under their snow, and stems the frost has brought down
young = [t.grown_fir(311 + 7 * k, 14, load, full, 0.5 if fine < 1 else 0.8) for k, (load, full) in enumerate(((1.0, 1.4), (0.7, 1.7), (1.2, 1.2)))]
a = 13 * 15 ** r.uniform(size=150)
c = r.uniform(-1, 1, 150) * (a * 0.66 + 1)
free = np.abs(c - path(a)) > 2.2 + 0.05 * a
kit.scatter("young", young, np.stack([c, a, on(c, a) - 0.1], -1)[free], r.uniform(0.08, 0.42, free.sum()), [1] * 3, 0.04)
for x, y, k, turn, up in ((4.2, 13.5, 2, 1.2, 1.50), (-9.5, 19.0, 5, -0.7, 1.46), (-5.0, 27.0, 0, 2.3, 0.95), (11.0, 24.0, 8, 0.3, 1.20)):
    for o in kinds[k]:
        w.stand(o, x, y, float(on(x, y)) + 0.05, 0.62, turn, (up, 0.0))
blades = kit.grab("grass_medium_01", [f"grass_medium_01_{n}_LOD1" for n in ("tall_a", "tall_b", "tall_c")])
for o in blades:
    o.data.attributes.new("snow", "FLOAT", "POINT").data.foreach_set("value", np.full(len(o.data.vertices), 0.54, "f4"))
    for m in o.data.materials:
        if m and not m.get("white"):
            m["white"] = True
            w.whiten(w.Paint("", m), None, (0.50, 0.44, 0.34), dark=0.6)
a = 2.6 * 12 ** r.uniform(size=2600)
c = r.uniform(-1, 1, 2600) * (a * 0.66 + 0.6)
free = (np.abs(c - path(a)) > 0.7) & (w.lay(smooth, c, a + 8, 6.0, 0.6) + 0.10 * r.normal(size=2600) > 0.16)
kit.scatter("blades", blades, np.stack([c, a, on(c, a) - 0.02], -1)[free], r.uniform(0.4, 1.9, free.sum()), [1] * 3, 0.35)

if light == "night":
    # lilac dusk: the sun has been gone for half an hour, and the frost takes the colour of the sky
    kit.sky("qwantani_dusk_2_puresky", 78, 5, 0.05, (1, 0.72, 0.70), 0.085)
    w.one_sun(1.5)
    w.deepen_sky(1.15, 1.0, (1.02, 0.90, 1.16))
    w.air(1500, (0.052, 0.046, 0.074), (0.110, 0.066, 0.078), 78)
else:
    kit.sky("qwantani_dawn_puresky", 78, 13, 5.0, (1, 0.88, 0.76), 0.42)
    w.one_sun(7.0)
    w.deepen_sky(0.6)  # the page's camera adds the colour
    w.air(1500, (0.62, 0.64, 0.70), (0.80, 0.70, 0.64), 78)
bpy.context.scene.cycles.sample_clamp_indirect = 6
w.focus(7.0, 0.003)
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
