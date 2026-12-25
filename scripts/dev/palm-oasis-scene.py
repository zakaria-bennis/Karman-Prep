"""A palm oasis: a long pool in the trough between two great dunes, date palms and rushes round it, late in the day. The
dunes are measured (Great Sand Dunes, Colorado, one metre survey; the trough is there, its water is not) and their crests
mended (deserts-crests.py); palms and rushes are grown (deserts-palm.py), the ripples too (deserts-ripples.py).
public/places/palm-oasis/CREDITS.md names what it is made of.

    python scripts/dev/deserts-kit.py land dunes dunes-near
    python scripts/dev/deserts-kit.py scans 4K Ground093A Ground097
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
ok = (h > 0.25) & (h < 3.6) & (r.uniform(size=count) < np.clip(0.55 + 0.45 * crowd, 0.03, 1) * np.exp(-h / 1.8))
kept = []
for q in np.stack([px, py], -1)[ok]:  # they stand in groups, but not in one another
    if abs(q[0] + 1.5) < 5 + 0.10 * q[1] and q[1] < 70:
        continue  # the way to the water stays open
    if all(np.hypot(*(q - o)) > 2.3 for o in kept):
        kept.append(q)
kept = np.array(kept)[:330]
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
colour = p.mix(0.80, p.scan("Ground097", "diff", 1.55, 1.1, long=1.5), (0.55, 0.358, 0.187))
colour = p.mix(1.0, colour, (0.80, 0.71, 0.70), "MULTIPLY")
colour = p.mix(0.5, colour, p.ramp(share(*kinds, which), (0.12, (0.74, 0.70, 0.67)), (0.55, (1.06, 1.05, 1.04))), "MULTIPLY")
grain = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value, grain.inputs["Roughness"].default_value = 90.0, 3.0, 0.8
colour = p.mix(0.8, colour, p.ramp(grain.outputs[0], (0.36, (0.72, 0.69, 0.67)), (0.50, (1.0, 1.0, 1.0)), (0.64, (1.18, 1.17, 1.15))), "MULTIPLY")
drift = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])  # coarse red grains here, fine pale ones there
drift.inputs["Scale"].default_value, drift.inputs["Detail"].default_value, drift.inputs["Roughness"].default_value = 0.055, 6.0, 0.62
colour = p.mix(1.0, colour, p.ramp(drift.outputs[0], (0.36, (0.80, 0.70, 0.62)), (0.50, (1.0, 1.0, 1.0)), (0.64, (1.10, 1.16, 1.24))), "MULTIPLY")
turf = p.mix(p.ramp(grain.outputs[0], (0.4, 0.0), (0.6, 1.0)), (0.075, 0.105, 0.030), (0.20, 0.20, 0.075))
colour = p.mix(p.sum("MULTIPLY", p.number("green"), 0.72), colour, turf)
colour = p.mix(p.number("wet"), colour, p.mix(1.0, colour, (0.42, 0.40, 0.40), "MULTIPLY"))
colour = p.mix(p.sum("MULTIPLY", p.number("crust"), p.ramp(grain.outputs[0], (0.42, 0.0), (0.56, 0.7))), colour, (0.66, 0.60, 0.53))
p.put(colour, p.body.inputs["Base Color"])
p.put(p.ramp(p.number("wet"), (0.3, 0.92), (1.0, 0.55)), p.body.inputs["Roughness"])
p.body.inputs["Specular IOR Level"].default_value = 0.2
far = p.bump(p.sum("MULTIPLY", p.ripples("plain", WIND + 0.05, (5.0, 9.0, 0), 3.4), 0.06), 1.0, p.number("afar"), p.bump(p.scan("Ground093A", "disp", 23, 1.1), 0.012))
p.put(p.bump(waves, 1.0, p.number("ripple"), far), p.body.inputs["Normal"])
sand.data.materials.append(p.m)

# ---- the water: clear over the sand at its edge, green and then dark where it is deep
wy, across = np.meshgrid(np.geomspace(3, 420, int(700 * fine)), np.linspace(-1, 1, int(500 * fine)), indexing="ij")
wx = across * (wy * 0.54 + 4)
pool = desert.sheet("water", wx, wy, np.full(wx.shape, LEVEL), [("deep", np.clip((LEVEL - lie(wx, wy)) / 2.2, 0, 1))])
w = desert.Paint("water")
deep = w.ramp(w.number("deep"), (0.0, (0.42, 0.33, 0.20)), (0.10, (0.20, 0.25, 0.17)), (0.35, (0.035, 0.115, 0.105)), (1.0, (0.012, 0.045, 0.048)))
w.put(deep, w.body.inputs["Base Color"])
w.body.inputs["Roughness"].default_value, w.body.inputs["IOR"].default_value = 0.02, 1.33
small, wide_ = (w.node("TexNoise", w.node("NewGeometry").outputs["Position"]) for _ in range(2))
small.inputs["Scale"].default_value, small.inputs["Detail"].default_value = 3.2, 4.0
wide_.inputs["Scale"].default_value, wide_.inputs["Detail"].default_value = 0.09, 2.0
w.put(w.bump(small.outputs[0], 0.0025, w.ramp(wide_.outputs[0], (0.42, 0.04), (0.60, 0.55))), w.body.inputs["Normal"])
pool.data.materials.append(w.m)

# ---- what drinks from it
grow = importlib.import_module("deserts-palm")
old = [grow.palm(k + 1, *q) for k, q in enumerate((  # trunk, length of a leaf, leaves, dead ones, how crooked
    (8.5, 4.4, 92, 0, 1.0), (11.0, 4.0, 60, 16, 1.4), (6.0, 4.5, 84, 26, 0.6), (13.0, 3.7, 52, 6, 1.0), (9.5, 4.2, 96, 34, 0.7),
    (7.2, 4.1, 48, 10, 2.6), (15.0, 3.6, 66, 22, 0.8), (4.2, 4.3, 70, 30, 1.0), (10.0, 4.6, 78, 4, 1.8), (12.0, 3.9, 40, 12, 0.5)))]
young = [grow.palm(k + 11, tall, long, n) for k, (tall, long, n) in enumerate(((0.5, 2.6, 30), (1.6, 3.2, 40), (0.3, 1.8, 24)))]
kit.scatter("palms", old, np.c_[kept, lie(*kept.T) - 0.05], r.uniform(0.62, 1.15, len(kept)), [1.1, 1, 1.2, 0.6, 1.1, 0.8, 0.4, 1.2, 1, 0.6], 0.06)
by = np.repeat(kept, 2, 0) + r.normal(0, 1.7, (2 * len(kept), 2))
ok = (lie(*by.T) - LEVEL > 0.15) & (r.uniform(size=len(by)) < 0.6)
kit.scatter("fallen leaves", grow.litter(6), np.c_[by, lie(*by.T)][ok], r.uniform(0.6, 1.1, ok.sum()), [1] * 6, 0.1)
i = np.repeat(np.arange(len(kept)), r.integers(0, 4, len(kept)))
by = kept[i] + r.normal(0, 1.5, (len(i), 2))
ok = lie(*by.T) - LEVEL > 0.2
kit.scatter("young palms", young, np.c_[by, lie(*by.T) - 0.05][ok], r.uniform(0.6, 1.1, ok.sum()), [1, 0.8, 1], 0.08)
print(len(kept), "palms", flush=True)
count = 200000
py = np.sqrt(r.uniform(4**2, 330**2, count))
px = r.uniform(-1, 1, count) * (py * 0.54 + 4)
h = lie(px, py) - LEVEL
crowd = uneven(quick, 0.7, px, py)
edge = 0.10 + 0.55 * np.clip(uneven(quick, 2.1, px, py) * 0.6 + 0.4, 0, 1)  # here a belt, there a few stalks standing in the water
ok = (np.abs(h + 0.05) < edge) & (r.uniform(size=count) < np.clip(0.10 + 0.95 * crowd - 0.5 * np.abs(h) / edge, 0.004, 1)) & ~((np.abs(px + 1.0) < 3.2) & (py < 40)) & (py > 12)
kit.scatter("reeds", grow.reeds(14), np.stack([px, py, lie(px, py)], -1)[ok], (0.35 + 0.95 * r.uniform(size=ok.sum())) * np.clip(0.75 + 0.35 * uneven(quick, 1.5, px[ok], py[ok]), 0.4, 1.3), [1] * 14, 0.10)
grass = [o for k in (1, 2) for o in desert.models(f"grass_medium_0{k}") if 0.17 < o["tall"] < 0.6]
ok = (np.abs(h - 0.5) < 0.45 + 0.5 * np.clip(crowd, 0, 1)) & (r.uniform(size=count) < np.clip(0.12 + 0.7 * crowd, 0.02, 1) ** 1.4)
kit.scatter("grass", grass, np.stack([px, py, lie(px, py) - 0.02], -1)[ok], 0.35 + 1.3 * r.uniform(size=ok.sum()) ** 1.6, [1] * len(grass), 0.12)
brush = importlib.import_module("deserts-brush")
ok = (h > 1.2) & (h < 9) & (r.uniform(size=count) < 0.012 * np.exp(-h / 4))
kit.scatter("brush", brush.grow("skeleton", 5, seed=5) + brush.grow("ricegrass", 5, seed=4), np.stack([px, py, lie(px, py) - 0.03], -1)[ok], 0.6 + 1.2 * r.uniform(size=ok.sum()), [1] * 10, 0.1)

if light == "night":
    desert.sky("rosendal_park_sunset_puresky", -49, 5, 0.05, (1, 0.62, 0.55), 0.36, soft=0.6)  # the last glow over the lower dune
    # and somebody has hung a few oil lamps among the palms
    tarred = bpy.data.materials.new("tarred wood")
    tarred.use_nodes = True
    next(n for n in tarred.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (0.012, 0.010, 0.008, 1)
    for k, (lx, ly) in enumerate(((-12.5, 33), (-10.0, 52), (9.5, 78), (18.0, 60), (-15.5, 74), (4.0, 118), (24.0, 104))):
        ground_ = float(lie(np.array([lx]), np.array([ly]))[0])
        lamp = bpy.data.lights.new(f"oil lamp {k}", "POINT")
        lamp.energy, lamp.color, lamp.shadow_soft_size = 330 + 80 * (k % 3), (1.0, 0.50, 0.16), 0.05
        o = bpy.data.objects.new(f"oil lamp {k}", lamp)
        o.location = (lx, ly, max(ground_, LEVEL) + 1.35 + 0.3 * (k % 2))
        bpy.context.scene.collection.objects.link(o)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.045, location=o.location, segments=16, ring_count=8)
        flame = bpy.data.materials.new(f"flame {k}")
        flame.use_nodes = True
        body = next(n for n in flame.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        body.inputs["Emission Color"].default_value, body.inputs["Emission Strength"].default_value = (1.0, 0.50, 0.15, 1), 22.0
        ball = bpy.context.object
        ball.data.materials.append(flame)
        ball.visible_shadow = False
        # it hangs from a crooked stick, under a small tin roof
        for tall_, thick_, dx in ((1.75, 0.020, 0.42), (0.02, 0.10, 0.0)):
            up = o.location.z + 0.12 if tall_ < 0.1 else o.location.z - 0.55
            bpy.ops.mesh.primitive_cylinder_add(radius=thick_, depth=tall_, location=(lx + dx, ly + dx, up), vertices=10)
            bpy.context.object.data.materials.append(tarred)
else:
    desert.sky("table_mountain_2_puresky", -64, 24, 9.0, (1, 0.80, 0.56), 0.95, soft=0.0093, tint=(0.75, 0.96, 1.22))
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
