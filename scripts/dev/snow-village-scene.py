"""The village in deep snow: a handful of old timber houses in a hollow between woods, their windows lit, smoke going
straight up. Houses, firs, fences and land are made in code; public/places/snow-village/CREDITS.md names the scans and skies.

    python scripts/dev/places/assets.py 1k fir_tree_01; python scripts/dev/places/assets.py 2k snow_field_aerial snow_03
    python scripts/dev/places/assets.py 4k snow_02 kloppenheim_05_puresky qwantani_moonrise_puresky
    for l in day night; do python scripts/dev/snow-village-scene.py $l /tmp/sv/$l.exr 1920 1200 64; done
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
w, t, b = (importlib.import_module(f"winter-{k}") for k in ("kit", "trees", "houses"))
bpy, rng = kit.bpy, kit.rng
EYE, PITCH, HALF = 2.0, -3.0, 25.0
fine = 1.0 if width > 1200 else 0.5
r = np.random.default_rng(31)
swell = w.relief("snow_field_aerial")
smooth = w.gaussian_filter(swell, 9, mode="wrap")
bend = lambda y, at: np.interp(y, *zip(*at))  # noqa: E731


# ---- the land: we stand on a slope; the village lies in the hollow, and the woods begin behind it
def road(y):
    return bend(y, ((0, 3.0), (12, 2.0), (28, -3.0), (50, -4.5), (75, 2.0), (105, 4.0), (150, -9), (220, -34), (320, -60), (900, -60)))


def terrain(x, y):
    y = np.asarray(y, "f8")
    z = bend(y, ((0, 0), (15, -4.2), (32, -8.6), (52, -11.0), (80, -12.2), (120, -11.5), (170, -7.0), (240, 4), (400, 38), (700, 96), (1100, 138), (1900, 150)))
    away = np.clip((y - 130) / 300, 0, 1)
    z = z + away * (26 * w.lay(smooth, x, y, 900, 0.3) + 0.05 * np.abs(x) - 16 * np.exp(-(((x + 90) / 150) ** 2)))
    z = z + 1.5 * w.lay(smooth, x + 40, y, 85, 0.5) + 0.13 * w.lay(smooth, x, y, 19, 1.2) + 0.05 * w.lay(swell, x, y, 5.0) * np.clip(2 - y / 60, 0, 1)
    return z + 0.004 * np.abs(x) ** 1.5 * np.exp(-(((y - 90) / 90) ** 2))


zero = float(terrain(np.array([0.0]), np.array([0.0]))[0])


def land(x, y):
    d = (x - road(y)) / 1.55
    cut = np.where(np.asarray(y) < 330, 1.0, 0.0)
    return terrain(x, y) - zero - 0.42 * cut * np.exp(-(d**4)) + 0.22 * cut * np.exp(-(((np.abs(d) - 1.45) / 0.38) ** 2))


# ---- the houses, set by hand: x, y, turn, kind, size
materials = [b.wood("burnt", (0.030, 0.017, 0.010), (0.125, 0.070, 0.040)), b.plaster(), b.wood("shutters", (0.030, 0.045, 0.030), (0.070, 0.085, 0.060)), b.wood("frames", (0.42, 0.40, 0.36), (0.60, 0.58, 0.54)), b.pane(1.3 if light == "day" else 2.6), b.thick_snow()]
red = [materials[0], materials[1], b.wood("red", (0.110, 0.020, 0.014), (0.200, 0.050, 0.035)), *materials[3:]]
grey = [b.wood("silver", (0.050, 0.042, 0.036), (0.190, 0.165, 0.140)), *materials[1:]]
# no two built alike: another length, another pitch, other shutters or none, some all of wood
SORTS = ((10, 13, 7.6, 9.0, 2.3), (13, 16, 8.0, 9.2, 2.3), (6.5, 9, 5.6, 6.8, 1.1), (8.5, 11, 7.6, 9.0, 2.7), (9, 14, 7.0, 9.5, 2.6), (12, 15, 9.5, 11, 2.7))


def built(k, sort):
    low_, high_, thin, thick, up = SORTS[sort]
    barn = sort == 4
    skins = (materials, red, grey, materials, grey)[int(r.integers(0, 5))] if not barn else grey
    return b.house(f"house{k}", 100 + k, skins, r.uniform(low_, high_), r.uniform(thin, thick), r.uniform(1.3, 1.6) if barn else r.uniform(2.3, 2.9), up * r.uniform(0.85, 1.15), r.uniform(26, 41), stone=not barn and r.uniform() < 0.8, snow=r.uniform(0.32, 0.75), shutters=r.uniform() < 0.5)


houses = [(-14.5, 62, 0.35, 0, 1.0), (10.5, 70, -0.5, 3, 1.0), (-25, 84, 1.25, 2, 1.0), (-7.5, 92, -0.2, 1, 1.0), (22, 91, 0.9, 5, 1.0), (13, 112, 0.15, 0, 1.0), (-22, 112, 0.6, 3, 1.0), (36, 118, -0.35, 4, 1.0), (-42, 104, -0.3, 4, 0.95),
          (-4, 133, 1.4, 2, 1.0), (27, 141, 0.4, 1, 0.95), (-31, 140, 0.0, 0, 1.0), (-50, 134, 1.0, 2, 1.0), (8, 160, -0.6, 3, 1.0), (49, 150, 1.2, 0, 1.0), (-16, 171, 0.3, 5, 0.9), (-60, 172, 0.5, 4, 1.0)]  # fmt: skip
smoke = []
for n, (x, y, turn, k, size) in enumerate(houses):
    o, flue = built(n, k)
    z = float(land(np.array([x]), np.array([y]))[0]) - 0.25
    w.stand(o, x, y, z, size, turn)
    smoke.append((x + size * (flue[0] * math.cos(turn) - flue[1] * math.sin(turn)), y + size * (flue[0] * math.sin(turn) + flue[1] * math.cos(turn)), z + size * flue[2]))
print("SMOKE", " ".join(f"({a:.1f},{c:.1f},{d - EYE:.1f})" for a, c, d in smoke), flush=True)


def village(x, y, more=0.0):
    """How near a house a spot is: 1 inside, 0 well away."""
    much = np.zeros_like(np.asarray(x, "f8"))
    for a, c, _, k, size in houses:
        much = np.maximum(much, np.clip((8.5 + more - np.hypot(x - a, y - c)) / 2.5, 0, 1))
    return much


y, across = np.meshgrid(np.geomspace(0.6, 2600, int(1500 * fine)), np.linspace(-1, 1, int(1300 * fine)), indexing="ij")
x = across * (y * 0.60 + 2.0)
z = land(x, y)
ring = np.zeros_like(x)
for a, c, _, k, size in houses:  # snow slid from the roofs lies along the walls, and it is trodden before the doors
    ring = np.maximum(ring, np.exp(-(((np.hypot(x - a, y - c) - 7.4) / 1.3) ** 2)))
z = z + 0.40 * ring * (0.6 + 0.8 * w.lay(smooth, x, y, 9, 0.0))
floor = w.sheet("floor", x, y, z, [("trodden", np.exp(-(((x - road(y)) / 1.5) ** 4)) * (y < 330))])
p = w.Paint("floor")
w.snow_paint(p)
where = p.node("ShaderNodeNewGeometry").outputs["Position"]
steps = p.node("ShaderNodeTexVoronoi", where, None, 2.6, feature="SMOOTH_F1").outputs[0]
crumb = p.node("ShaderNodeTexNoise", where, None, 26.0, 7.0, 0.68).outputs[0]
p.set(Normal=p.bump(p.sum("MULTIPLY", steps, p.number("trodden")), 0.16, 0.9, p.bump(crumb, 0.012, 0.8, p.bump(p.scan("snow_03", "height", 1.3, 0.7), 0.02, 0.9))))
floor.data.materials.append(p.m)

# ---- the woods: dense behind, a few old firs among the houses, two close to us
near = [t.grown_fir(211 + 7 * i, 14, load, full, 1.0 if fine == 1 else 0.6, lost=0.8 if i == 4 else 1.0) for i, (load, full) in enumerate(((0.9, 1.25), (0.6, 1.5), (1.1, 1.1), (0.5, 1.35), (0.85, 1.6), (0.75, 1.0)))]
far = t.grown_firs(0.22, 0.9)
patchy = w.soft((512, 512), (16, 6, 2), 4)


def wood(x, y, z):
    clump = w.map_coordinates(patchy, [y / 9 % 512, x / 9 % 512], order=1, mode="grid-wrap")
    edge = 205 + 38 * w.map_coordinates(patchy, [x / 3.1 % 512, 0 * x + 9], order=1, mode="grid-wrap")
    clearing = np.exp(-(((x + 75) / 50) ** 2) - ((y - 330) / 110) ** 2)
    return np.clip(np.where((y > edge) | (np.abs(x) > 74 + 0.1 * y), 0.95 + 0.25 * clump - 1.3 * clearing, 0), 0, 0.97) * (1 - village(x, y, 3.0))


t.grow("wood", near, [1] * 6, land, EYE, 95, 330, 4.6, 0.75, 1.7, wood, HALF)
t.grow("beyond", far, [1] * 6, land, EYE, 330, 2300, 6.6, 0.9, 1.8, lambda x, y, z: np.clip(wood(x, y, z) * 1.1, 0, 0.95), HALF)
larch = [t.bare_tree(k, 13, 1, 0.12, 0.55, 0.15, (0.26, 0.155, 0.075), stout=0.6, foot=0.15, limb=0.4) for k in (91, 92)]
a = 105 * 5 ** r.uniform(size=420)  # larches among the firs, bare and golden
c = r.uniform(-0.55, 0.55, 420) * a
free = (r.uniform(size=420) < wood(c, a, 0)) & (w.lay(smooth, c, a, 130, 0.3) > 0.0)
kit.scatter("larch", larch, np.stack([c, a, land(c, a) - 0.3], -1)[free], r.uniform(0.6, 1.3, free.sum()), [1, 1])
for x, y, k, size in ((-15.5, 24.0, 0, 1.15), (-21, 31, 3, 0.95), (17.5, 29.0, 2, 1.30), (22.5, 36, 5, 1.0), (14.0, 40.0, 1, 0.55), (-12.5, 41.0, 5, 0.6), (-31, 60, 2, 1.35), (31, 72, 0, 1.25), (2.5, 82, 5, 0.8), (-15, 101, 2, 1.3), (30, 104, 3, 1.1), (4, 120, 0, 1.3), (-37, 122, 3, 1.4), (19, 128, 2, 1.0)):
    w.stand(near[k], x, y, float(land(np.array([x]), np.array([y]))[0]) - 0.3, size, r.uniform(0, 6.3))
bare = [t.bare_tree(k, tall, 1, 0.8, 0.9, 0.3, stout=0.8) for k, tall in ((5, 9), (8, 11), (14, 7))]
for x, y, k, size in ((-3.2, 66, 0, 1.0), (17.5, 82, 1, 0.9), (-33.5, 92, 2, 1.1), (3.5, 103, 1, 0.9), (-13, 124, 0, 1.0), (37, 102, 2, 1.1), (19, 60, 2, 0.8)):
    w.stand(bare[k], x, y, float(land(np.array([x]), np.array([y]))[0]), size, r.uniform(0, 6.3))


# ---- a rail fence along the road, half buried, every rail with its own snow
h = b.House(77)
y = 15.0
while y < 58:
    x, xx = road(y) - 2.7, road(y + 2.5) - 2.7
    z, zz = (float(land(np.array([q]), np.array([s]))[0]) for q, s in ((x, y), (xx, y + 2.5)))
    tall = r.uniform(0.75, 1.0)
    h.box((x - 0.06, y - 0.06, z - 0.5), (x + 0.06, y + 0.06, z + tall), 0)
    h.box((x - 0.075, y - 0.075, z + tall), (x + 0.075, y + 0.075, z + tall + 0.12), 5)
    for up in (0.32, 0.66):
        if r.uniform() < 0.93:
            for lift, thick, m in ((0.0, 0.05, 0), (0.05, 0.035, 5)):
                c = np.array([[x, y, z + up + lift], [xx, y + 2.5, zz + up + lift + r.normal(0, 0.03)]])
                v = np.concatenate([c + [a, 0, d] for a, d in ((-0.04, -thick), (0.04, -thick), (0.04, thick), (-0.04, thick))])
                h.quads(v, [(0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 7, 6), (6, 7, 1, 0)], m)
    y += 2.5
bpy.context.scene.collection.objects.link(h.object("fence", grey))

# ---- the wire that brings the light: crooked poles along the road, and what hangs between them
tops = []
for y in (24.0, 47.0, 73.0, 99.0, 126.0, 152.0):
    x = road(y) + 3.4
    z = float(land(np.array([x]), np.array([y]))[0])
    pole = b.House(int(y))
    pole.box((-0.11, -0.11, -1), (0.11, 0.11, 7.6), 0)
    pole.box((-0.75, -0.06, 6.9), (0.75, 0.06, 7.02), 0)
    pole.box((-0.75, -0.07, 7.02), (0.75, 0.07, 7.09), 5)
    w.stand(pole.object("pole", grey), x, y, z, 1.0, r.normal(0.1, 0.1), tuple(r.normal(0, 0.03, 2)))
    tops.append(np.array([x, y, z + 7.05]))
wires = []
for p0, p1 in zip(tops, tops[1:]):
    for side in (-0.68, 0.0, 0.68):
        q = np.linspace(0, 1, 24)[:, None]
        wires.append(p0 * (1 - q) + p1 * q + [side, 0, 0] - np.array([0, 0, 1]) * 2.6 * q * (1 - q))
data = bpy.data.hair_curves.new("wires")
data.add_curves([24] * len(wires))
data.attributes["position"].data.foreach_set("vector", np.concatenate(wires).astype("f4").ravel())
data.attributes.new("radius", "FLOAT", "POINT").data.foreach_set("value", np.full(24 * len(wires), 0.012, "f4"))
data.materials.append(grey[0])
bpy.context.scene.collection.objects.link(bpy.data.objects.new("wires", data))

if light == "night":
    kit.sky("qwantani_moonrise_puresky", 42, 30, 3.2, (1, 0.97, 0.92), 0.18)
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
    w.air(9000, (0.017, 0.038, 0.068))
else:
    kit.sky("kloppenheim_05_puresky", 58, 13, 6.5, (1, 0.84, 0.68), 0.75)
    w.one_sun(7.0)
    w.deepen_sky(0.62)  # the page's camera adds the colour
    w.air(7000, (0.44, 0.45, 0.52), (0.62, 0.50, 0.44), 58)
bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
