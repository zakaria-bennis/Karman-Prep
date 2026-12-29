"""A palm oasis: a long pool in the trough between two great dunes, date palms and rushes round it, late in the day. The
dunes are measured (Great Sand Dunes, Colorado, one metre survey; the trough is there, its water is not) and their crests
mended (deserts-crests.py); palms and rushes are grown (deserts-palm.py), the ripples too (deserts-ripples.py).
public/places/palm-oasis/CREDITS.md names what it is made of.

    python scripts/dev/deserts-kit.py land dunes dunes-near
    python scripts/dev/places/assets.py 2k dense_sand shrub_02 searsia_lucida wild_rooibos_bush grass_medium_01 grass_medium_02 rock_face_03
    python scripts/dev/places/assets.py 16k table_mountain_2_puresky rosendal_park_sunset_puresky
    for l in day night; do python scripts/dev/palm-oasis-scene.py $l /tmp/oasis/palm-oasis-$l.exr 2560 1600 192; done
"""
import importlib
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "2.6:3:26").split(":"))
kit.start()
r = np.random.default_rng(33)
SPOT = tuple(map(float, os.environ.get("SPOT", "450447:4180866:4").split(":")))
land = desert.Land("dunes", *SPOT, 1.35, combed=0.07)
WIND, LEVEL = 0.35, float(os.environ.get("LEVEL", -1.2))  # the pool's top, below where one stands

fine = 1.3 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.r_[np.geomspace(3, 9, 80)[:-1], np.arange(9, 60, 0.05 / fine), np.geomspace(60, 3000, int(1100 * fine))]
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.54 + 4)
crests = importlib.import_module("deserts-crests").Crests(land, left=-260, right=260, far=640, edge=0.95)
measured = lambda x, y: land.at(x, y) + crests.lift(x, y)
slow, quick = desert.soft((512, 512), 14, 3), desert.soft((512, 512), 6, 8)
uneven = lambda f, m, x, y: desert.map_coordinates(f, [np.asarray(y) / m % 512, np.asarray(x) / m % 512], order=1, mode="grid-wrap")


def lie(x, y):
    """The sand, which runs out flat and damp where it comes to the water."""
    z = measured(x, y) + 0.10 * uneven(slow, 0.55, x, y) * np.clip((90 - np.asarray(y)) / 50, 0, 1)
    over = z - LEVEL
    return np.where(over > 0, LEVEL + over * (0.30 + 0.70 * np.clip(over / 2.6, 0, 1)), z)


# ---- where the palms stand: in groups, each on the sand its roots have caught
count = 24000
py = np.sqrt(r.uniform(14**2, 330**2, count))
px = r.uniform(-1, 1, count) * (py * 0.54 + 4)
h = lie(px, py) - LEVEL
crowd = uneven(quick, 1.3, px, py)
ok = (h > 0.25) & (h < 3.6) & (r.uniform(size=count) < np.clip(0.26 + 0.75 * crowd, 0.006, 1) * np.exp(-h / 1.8))
kept = []
for q, near_ in zip(np.stack([px, py], -1)[ok], r.choice([1.3, 2.4, 5.0, 9.0], ok.sum(), p=[0.36, 0.34, 0.20, 0.10])):  # crowds here, a lonely one there
    if abs(q[0] + 1.5) < 5 + 0.10 * q[1] and q[1] < 70:
        continue  # the way to the water stays open
    if all(np.hypot(*(q - o)) > near_ for o in kept):
        kept.append(q)
kept = np.array(kept)[:210]
mounds = np.zeros_like(x)
for (tx, ty), how in zip(kept, r.uniform(0.10, 0.55, len(kept))):
    if ty < 160:
        i, j = np.searchsorted(rows, [ty - 5, ty + 5])
        mounds[i:j] += how * np.exp(-(((x[i:j] - tx) ** 2 + (y[i:j] - ty) ** 2) / 1.5**2))
z = lie(x, y) + crests.keen(x, y) + mounds * np.clip((lie(x, y) - LEVEL) / 0.4, 0, 1)
over = z - LEVEL
# somebody has walked down from the dune to drink, and gone back up
def walked(path, stride=0.72):
    path = np.array(path, float)
    long = np.r_[0, np.cumsum(np.hypot(*np.diff(path, axis=0).T))]
    at = np.arange(0, long[-1], stride)
    fx, fy = (np.interp(at, long, path[:, k]) for k in range(2))
    gx, gy = np.gradient(fx), np.gradient(fy)
    g = np.hypot(gx, gy)
    side = np.where(np.arange(len(at)) % 2, 0.13, -0.13) + r.normal(0, 0.03, len(at))
    for px_, py_, a_, b_ in zip(fx + side * gy / g, fy - side * gx / g, gx / g, gy / g):
        i, j = np.searchsorted(rows, [py_ - 0.6, py_ + 0.6])
        u, v = (x[i:j] - px_) * a_ + (y[i:j] - py_) * b_, (x[i:j] - px_) * b_ - (y[i:j] - py_) * a_
        d = np.hypot(u / 0.17, v / 0.085)
        z[i:j] += r.uniform(0.6, 1.1) * (-0.045 * np.exp(-(d**3)) + 0.016 * np.exp(-(((d - 1.6) / 0.45) ** 2)))


if light:
    walked([(-3.2, 13), (-6, 17), (-8, 22), (-13, 27), (-19, 34), (-24, 44), (-27, 58), (-26, 72)])
    walked([(-3.8, 13.5), (-7.5, 16.5), (-10, 21), (-16, 25), (-21, 33), (-27, 42), (-31, 57)], 0.78)
e = 1.0
sx, sy = (measured(x + e, y) - measured(x - e, y)) / 2, (measured(x, y + e) - measured(x, y - e)) / 2
steep = np.degrees(np.arctan(np.hypot(sx, sy)))
dry = np.clip((over - 0.35) / 0.9, 0, 1)
ripple = np.clip((34 - steep) / 5, 0, 1) * dry * np.clip(0.8 + 0.3 * uneven(slow, 0.45, x, y), 0.4, 1.1)
grown = importlib.import_module("deserts-ripples").height
close = np.searchsorted(rows, 60)
kind = np.clip(0.5 + 0.7 * uneven(slow, 0.45, x[:close], y[:close]), 0, 1)
solid = np.clip((60 - y[:close]) / 12, 0, 1)
z[:close] += ripple[:close] * solid * ((1 - kind) * 0.010 * grown("fine", x[:close], y[:close], WIND) + kind * 0.016 * grown("plain", x[:close], y[:close], WIND, (3.0, 7.0)))
flat = ripple.copy()
flat[:close] *= 1 - 0.8 * solid
wet = np.clip(1.15 - over / 0.34 + 0.35 * uneven(quick, 0.12, x, y) + 0.3 * uneven(quick, 0.9, x, y), 0, 1)
crust = np.clip(1 - np.abs(over - 0.42 - 0.10 * uneven(quick, 0.6, x, y)) / 0.10, 0, 1) * np.clip(0.4 + 0.9 * uneven(quick, 0.25, x, y), 0, 1)  # where the water stood in winter it left its salt
green = np.clip(0.75 - np.abs(over - 0.75) / 0.6 + 0.75 * uneven(quick, 0.35, x, y), 0, 1) * np.clip(over * 3 - 0.6, 0, 1)
sand = desert.sheet("sand", x, y, z, [("ripple", flat), ("which", np.clip(0.5 + 0.7 * uneven(slow, 0.45, x, y), 0, 1)), ("wet", wet), ("green", green), ("crust", crust), ("afar", np.clip((np.hypot(x, y) - 50) / 90, 0, 1) * np.clip((900 - np.hypot(x, y)) / 600, 0, 1) * ripple)])
p = desert.Paint("sand")
which = p.ramp(p.number("which"), (0.30, 0.0), (0.70, 1.0))
share = lambda a, b, f: p.sum("ADD", p.sum("MULTIPLY", a, p.sum("SUBTRACT", 1.0, f)), p.sum("MULTIPLY", b, f))
kinds = p.ripples("fine", WIND), p.ripples("plain", WIND, (3.0, 7.0, 0))
waves = share(p.sum("MULTIPLY", kinds[0], 0.0085), p.sum("MULTIPLY", kinds[1], 0.0125), which)
colour = p.mix(0.80, p.scan("dense_sand", "diff", 1.9, 1.1, long=1.4), (0.55, 0.358, 0.187))
colour = p.mix(1.0, colour, (0.80, 0.71, 0.70), "MULTIPLY")
colour = p.mix(0.5, colour, p.ramp(share(*kinds, which), (0.12, (0.74, 0.70, 0.67)), (0.55, (1.06, 1.05, 1.04))), "MULTIPLY")
grain = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value, grain.inputs["Roughness"].default_value = 90.0, 3.0, 0.8
colour = p.mix(0.8, colour, p.ramp(grain.outputs[0], (0.36, (0.72, 0.69, 0.67)), (0.50, (1.0, 1.0, 1.0)), (0.64, (1.18, 1.17, 1.15))), "MULTIPLY")
drift = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])  # coarse red grains here, fine pale ones there
drift.inputs["Scale"].default_value, drift.inputs["Detail"].default_value, drift.inputs["Roughness"].default_value = 0.055, 6.0, 0.62
colour = p.mix(1.0, colour, p.ramp(drift.outputs[0], (0.36, (0.80, 0.70, 0.62)), (0.50, (1.0, 1.0, 1.0)), (0.64, (1.10, 1.16, 1.24))), "MULTIPLY")
turf = p.mix(p.ramp(grain.outputs[0], (0.4, 0.0), (0.6, 1.0)), (0.075, 0.105, 0.030), (0.20, 0.20, 0.075))
colour = p.mix(p.sum("MULTIPLY", p.number("green"), 0.22), colour, turf)
colour = p.mix(p.number("wet"), colour, p.mix(1.0, colour, (0.42, 0.40, 0.40), "MULTIPLY"))
colour = p.mix(p.sum("MULTIPLY", p.number("crust"), p.ramp(grain.outputs[0], (0.42, 0.0), (0.56, 0.7))), colour, (0.66, 0.60, 0.53))
p.put(colour, p.body.inputs["Base Color"])
p.put(p.ramp(p.number("wet"), (0.3, 0.92), (1.0, 0.55)), p.body.inputs["Roughness"])
p.body.inputs["Specular IOR Level"].default_value = 0.2
far = p.bump(p.sum("MULTIPLY", p.ripples("plain", WIND + 0.05, (5.0, 9.0, 0), 3.4), 0.06), 1.0, p.number("afar"), p.bump(p.scan("dense_sand", "disp", 7.0, 1.1), 0.012))
p.put(p.bump(waves, 1.0, p.number("ripple"), far), p.body.inputs["Normal"])
sand.data.materials.append(p.m)

# ---- the water: clear over the sand at its edge, green and then dark where it is deep
wy, across = np.meshgrid(np.geomspace(3, 420, int(700 * fine)), np.linspace(-1, 1, int(500 * fine)), indexing="ij")
wx = across * (wy * 0.54 + 4)
pool = desert.sheet("water", wx, wy, np.full(wx.shape, LEVEL), [("deep", np.clip((LEVEL - lie(wx, wy)) / 2.2, 0, 1))])
w = desert.Paint("water")
deep = w.ramp(w.number("deep"), (0.0, (0.42, 0.33, 0.20)), (0.10, (0.20, 0.21, 0.14)), (0.35, (0.050, 0.080, 0.062)), (1.0, (0.016, 0.034, 0.033)))
w.put(deep, w.body.inputs["Base Color"])
w.body.inputs["Roughness"].default_value, w.body.inputs["IOR"].default_value = 0.035, 1.33
# no ripple is drawn: what is drawn stands still for ever. The page's shader makes them all (src/lib/places/palm-oasis/scene.ts)
w.m.pass_index = 2
pool.data.materials.append(w.m)

# ---- what drinks from it
grow = importlib.import_module("deserts-palm")
palms = grow.grove()
sorts = [k for k in palms if not k.startswith("young")]
often = {k: 1.6 if k in grow.KIN else 0.6 if k in ("thin", "torn", "giant") else 1.0 for k in sorts}
given, used = [], dict.fromkeys(sorts, 0.0)
for i in (order := np.argsort(np.hypot(*kept.T))):  # none stands near another of its sort, and all sorts come round
    close_ = {given[j][1] for j in range(len(given)) if np.hypot(*(kept[given[j][0]] - kept[i])) < 9 + 0.16 * kept[i][1]}
    free = [k for k in sorts if k not in close_] or sorts
    pick = min(free, key=lambda k: used[k] / often[k] + r.uniform(0, 0.8))
    used[pick] += 1
    given.append((i, pick))
for k in sorts:
    at = kept[[i for i, sort in given if sort == k]]
    if len(at):
        kit.scatter(f"palms {k}", [palms[k]], np.c_[at, lie(*at.T) - 0.05], r.uniform(0.72, 1.12, len(at)), [1], 0.05)
young = [palms[k] for k in palms if k.startswith("young")]
by = np.repeat(kept, 5, 0) + r.normal(0, 2.1, (5 * len(kept), 2))
ok = (lie(*by.T) - LEVEL > 0.15) & (r.uniform(size=len(by)) < 0.6)
kit.scatter("fallen leaves", grow.litter(6), np.c_[by, lie(*by.T)][ok], r.uniform(0.6, 1.1, ok.sum()), [1] * 6, 0.1)
i = np.repeat(np.arange(len(kept)), r.integers(0, 4, len(kept)))
by = kept[i] + r.normal(0, 1.5, (len(i), 2))
ok = lie(*by.T) - LEVEL > 0.2
kit.scatter("young palms", young, np.c_[by, lie(*by.T) - 0.05][ok], r.uniform(0.5, 1.1, ok.sum()), [1] * len(young), 0.08)
print(len(kept), "palms", {k: int(v) for k, v in used.items()}, flush=True)
i = np.repeat(np.arange(len(kept)), r.integers(0, 4, len(kept)))  # and bushes in their shade
by = kept[i] + r.normal(0, 2.6, (len(i), 2))
ok = (lie(*by.T) - LEVEL > 0.22) & ~((np.abs(by[:, 0] + 1.5) < 5 + 0.10 * by[:, 1]) & (by[:, 1] < 70))
bushes = [o for a in ("shrub_02", "searsia_lucida", "wild_rooibos_bush") for o in desert.models(a) if 0.35 < o["tall"] < 3]
kit.scatter("bushes", bushes, np.c_[by, lie(*by.T) - 0.06][ok], r.uniform(0.45, 1.25, ok.sum()), [1] * len(bushes), 0.1)
count = 200000
py = np.sqrt(r.uniform(4**2, 330**2, count))
px = r.uniform(-1, 1, count) * (py * 0.54 + 4)
h = lie(px, py) - LEVEL
crowd = uneven(quick, 0.7, px, py)
edge = 0.10 + 0.55 * np.clip(uneven(quick, 2.1, px, py) * 0.6 + 0.4, 0, 1)  # here a belt, there a few stalks standing in the water
thick_ = np.clip(0.05 + 0.75 * crowd + 0.45 * uneven(quick, 0.23, px, py), 0, 1) ** 1.6  # full in places, thinning out, then single stalks
ok = (np.abs(h + 0.05) < edge) & (r.uniform(size=count) < np.clip(0.9 * thick_ - 0.4 * np.abs(h) / edge, 0.006, 1)) & ~((np.abs(px + 1.0) < 3.2 + 2.5 * uneven(quick, 0.9, px, py)) & (py < 40)) & (py > 12)
kit.scatter("reeds", grow.reeds(14), np.stack([px, py, lie(px, py)], -1)[ok], (0.25 + 0.75 * r.uniform(size=ok.sum()) ** 1.3) * (0.45 + 0.85 * thick_[ok]) * np.clip(0.85 + 0.35 * uneven(quick, 1.5, px[ok], py[ok]), 0.4, 1.3), [1] * 14, 0.14)
grass = [o for k in (1, 2) for o in desert.models(f"grass_medium_0{k}") if 0.17 < o["tall"] < 0.6]
ok = (np.abs(h - 0.5) < 0.45 + 0.5 * np.clip(crowd, 0, 1)) & (r.uniform(size=count) < np.clip(0.20 + 0.7 * crowd, 0.03, 1) ** 1.3)
kit.scatter("grass", grass, np.stack([px, py, lie(px, py) - 0.02], -1)[ok], 0.35 + 1.3 * r.uniform(size=ok.sum()) ** 1.6, [1] * len(grass), 0.12)
brush = importlib.import_module("deserts-brush")
ok = (h > 1.2) & (h < 9) & (r.uniform(size=count) < 0.012 * np.exp(-h / 4))
kit.scatter("brush", brush.grow("skeleton", 5, seed=5) + brush.grow("ricegrass", 5, seed=4), np.stack([px, py, lie(px, py) - 0.03], -1)[ok], 0.6 + 1.2 * r.uniform(size=ok.sum()), [1] * 10, 0.1)

if light == "night":
    desert.sky("rosendal_park_sunset_puresky", -49, 5, 0.05, (1, 0.62, 0.55), 0.36, soft=0.6)  # the last glow over the lower dune
    # and somebody has set out a few lanterns along the shore: a flame behind warm glass, a small roof, a crooked post
    def stuff(name, base, glow=None):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        body = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        body.inputs["Base Color"].default_value = (*base, 1)
        if glow:
            body.inputs["Emission Color"].default_value, body.inputs["Emission Strength"].default_value = (1.0, 0.44, 0.11, 1), glow
        return m

    tarred, glass, flame = stuff("tarred wood", (0.012, 0.010, 0.008)), stuff("lamp glass", (0.5, 0.3, 0.1), 1.7), stuff("flame", (1, 0.8, 0.4), 30.0)
    add = bpy.ops.mesh
    for k, aside in enumerate((-0.40, -0.285, -0.13, 0.035, 0.20, 0.36)):  # looking that way, the first dry sand beyond the water
        away = np.arange(16, 170, 0.1)
        high = lie(away * aside, away) - LEVEL
        ly = away[np.argmax((high > 0.28) & (np.maximum.accumulate(high < 0)))]
        near_, foot = ly * aside, float(lie(np.array([ly * aside]), np.array([ly]))[0])
        top = foot + 1.25 + 0.25 * (k % 2)
        lamp = bpy.data.lights.new(f"lantern {k}", "POINT")
        lamp.energy, lamp.color, lamp.shadow_soft_size = 260 + 60 * (k % 3), (1.0, 0.50, 0.16), 0.07
        o = bpy.data.objects.new(f"lantern {k}", lamp)
        o.location = (near_, ly, top)
        bpy.context.scene.collection.objects.link(o)
        parts = []
        for make, how, material in (
            (add.primitive_cube_add, dict(size=1, scale=(0.15, 0.15, 0.22), location=(near_, ly, top)), glass),
            (add.primitive_uv_sphere_add, dict(radius=1, scale=(0.030, 0.081, 0.055), location=(near_, ly, top - 0.02)), flame),
            (add.primitive_cone_add, dict(radius1=0.15, radius2=0.02, depth=0.12, location=(near_, ly, top + 0.17), vertices=8), tarred),
            (add.primitive_cube_add, dict(size=1, scale=(0.18, 0.18, 0.025), location=(near_, ly, top - 0.12)), tarred),
            (add.primitive_cylinder_add, dict(radius=0.026, depth=top - foot + 0.2, location=(near_, ly, (top + foot) / 2 - 0.22), vertices=8, rotation=(0.02 * (k % 3 - 1), 0.03 * (k % 2), 0)), tarred),
        ):
            make(**how)
            parts.append(bpy.context.object)
            parts[-1].data.materials.append(material)
        parts[0].visible_shadow = parts[1].visible_shadow = False
        print("lantern", k, round(near_, 1), ly, "stands", round(foot - LEVEL, 2), "above the water", flush=True)
else:
    desert.sky("table_mountain_2_puresky", -64, 24, 9.0, (1, 0.80, 0.56), 0.95, soft=0.0093, tint=(0.75, 0.96, 1.22))
for m in bpy.data.materials:  # an exact map for the page: 1 what wind moves, 2 water
    if m.name.split(".")[0] not in ("sand", "water", "palm bark", "tarred wood", "lamp glass", "flame"):
        m.pass_index = 1
bpy.context.scene.view_layers[0].use_pass_material_index = True
desert.forget(globals())
if os.environ.get("PLACE_PATCH"):  # only a corner: left, top, right, bottom, as shares of the picture
    left, high_, right_, low_ = map(float, os.environ["PLACE_PATCH"].split(":"))
    shot = bpy.context.scene.render
    shot.use_border, shot.border_min_x, shot.border_max_x, shot.border_min_y, shot.border_max_y = True, left, right_, 1 - low_, 1 - high_
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
