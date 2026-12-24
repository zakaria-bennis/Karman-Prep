"""The ice cave: under a glacier, where summer's water has melted the ice into shining cups, with the low sun coming in at
the far end. The ice is made in code; public/places/ice-cave/CREDITS.md names the scanned stones and the skies.

    pip install scikit-image
    python scripts/dev/places/assets.py 2k boulder_01 namaqualand_boulder_0{2,3,4} snow_field_aerial
    python scripts/dev/places/assets.py 4k snow_02 syferfontein_0d_clear_puresky belfast_sunset_puresky
    for l in day night; do python scripts/dev/ice-cave-scene.py $l /tmp/ic/$l.exr 1920 1200 64; done
"""
import importlib
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import lakes_ice  # noqa: E402
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
kit.start()
w = importlib.import_module("winter-kit")
bpy = kit.bpy
EYE, PITCH, HALF = 1.75, 8.0, 37.0
fine = 1.0 if width > 1200 else 0.5
r = np.random.default_rng(6)
END = 25.0  # metres to the mouth

middle = lambda y: 1.7 * np.sin(y / 10.5 + 0.2) - 0.35 + 0.02 * y  # noqa: E731
wide = lambda y: (5.3 - 0.030 * y + 0.55 * np.sin(y / 5.3 + 1.0)) * (1 + 1.6 * np.exp((y - END) / 1.6))  # noqa: E731
tall = lambda y: (4.5 - 0.020 * y + 0.45 * np.sin(y / 4.1)) * (1 + 1.6 * np.exp((y - END) / 1.6))  # noqa: E731

# ---- the ice: a tunnel, and in its skin cup beside cup, each with a sharp rim, drawn out along the way the air flows
step = 0.052 / fine**0.9
axes = [np.arange(-9.5, 9.5, step), np.arange(-7.0, END + 1.2, step), np.arange(-1.6, 7.6, step)]
x, y, z = (a.astype("f4") for a in np.meshgrid(*axes, indexing="ij", sparse=True))
shape = tuple(len(a) for a in axes)
slow = [lakes_ice.noise(r, shape, s / step) for s in (4.5, 4.5, 1.7)]
u, v = x + 0.55 * slow[0], z + 0.45 * slow[1]
back = np.clip((y + 6.5) / 4.0, 0.05, 1)  # closed behind us
e = np.sqrt(((u - middle(y)) / (wide(y) * back)) ** 2 + ((v + 0.5) / (tall(y) * back)) ** 2 + 1e-6)
air = (1 - e) * 3.6
del e, u, v
p = np.stack(np.broadcast_arrays(x, y * 0.42, z), -1).astype("f4") + 0.16 * slow[2][..., None]
large, small = lakes_ice.cups(r, p, 0.82), lakes_ice.cups(r, p, 0.36)
del p
some = np.clip(0.55 + 0.6 * slow[1], 0.15, 1)
air += 0.40 * (0.42 - large) + 0.150 * some * (0.45 - small)
from skimage.measure import marching_cubes  # noqa: E402

co, f, _, _ = marching_cubes(air, 0.0, spacing=(step,) * 3)
at = (co / step).T
on = lambda field: map_coordinates(np.broadcast_to(field, shape), at, order=1, mode="nearest").astype("f4")  # noqa: E731
cup = on(large)
co = co + [a[0] for a in axes]
# how much daylight comes through: most where the roof is thin and in the middle of a cup
roof = np.clip((co[:, 2] - 0.2) / 3.4, 0, 1)
through = (0.30 + 0.75 * roof) * np.clip(0.85 + 0.55 * on(slow[0]), 0.12, 2.0) * (1.42 - 0.98 * np.clip(cup, 0, 1) ** 1.3) * (1.10 - 0.30 * np.clip(on(small), 0, 1) ** 1.5) * (0.45 + 0.75 * np.clip(co[:, 1] / END, 0, 1))
layers = co[:, 2] + 0.16 * co[:, 0] - 0.07 * co[:, 1] + 0.35 * on(slow[2]) + 0.4 * on(slow[1])
del large, small, air, slow
m = bpy.data.meshes.new("ice")
m.vertices.add(len(co))
m.vertices.foreach_set("co", co.astype("f4").ravel())
m.loops.add(f.size)
m.loops.foreach_set("vertex_index", f.astype("i4").ravel())
m.polygons.add(len(f))
m.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype="i4"))
m.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
for key, values in (("through", through), ("layers", layers), ("cup", cup)):
    m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", values.astype("f4"))
m.update(calc_edges=True)
ice = bpy.data.objects.new("ice", m)
bpy.context.scene.collection.objects.link(ice)
print("ice", len(co), "points", flush=True)
q = w.Paint("ice")
where = q.node("ShaderNodeNewGeometry").outputs["Position"]
geo = q.node("ShaderNodeNewGeometry")
noise = lambda at, scale, detail=5.0, rough=0.6: q.node("ShaderNodeTexNoise", at, None, scale, detail, rough).outputs[0]  # noqa: E731
vec = lambda a, b, how="ADD": q.node("ShaderNodeVectorMath", a, b, operation=how).outputs[0]  # noqa: E731
# its wet skin is all small cups with sharp rims, drawn out along the tunnel, and each of them throws a glint
drawn = q.node("ShaderNodeMapping", vec(where, vec(q.node("ShaderNodeTexNoise", where, None, 2.1, 5.0, 0.62).outputs[1], (0.50, 0.50, 0.50), "MULTIPLY")), None, None, (1.0, 0.5, 1.0)).outputs[0]
dint = q.node("ShaderNodeTexVoronoi", drawn, None, 4.2).outputs[0]
dint = q.sum("ADD", q.sum("MULTIPLY", dint, dint), q.sum("MULTIPLY", q.node("ShaderNodeTexVoronoi", drawn, None, 10.5).outputs[0], 0.10))
calm = q.ramp(noise(where, 0.42, 3.0), (0.40, 0.18), (0.60, 1.0))  # still and glassy here, all ripples there
skin = q.bump(q.sum("MULTIPLY", calm, q.sum("ADD", dint, q.sum("MULTIPLY", noise(where, 6.0, 2.0, 0.4), 0.16))), 0.080, 1.0)
q.set(Normal=skin, Coat_Weight=1.0, Coat_Roughness=0.015, Coat_IOR=1.36)
q.put(skin, q.body.inputs["Coat Normal"])
# and through that skin one sees into the ice, bent by every cup: what lies a hand deep, an arm deep, and a man's height deep
way = q.node("ShaderNodeVectorMath", vec(geo.outputs["Incoming"], (-1, -1, -1), "MULTIPLY"), skin, operation="REFRACT")
way.inputs["Scale"].default_value = 0.763


def inside(deep):
    return vec(where, vec(way.outputs[0], (deep,) * 3, "MULTIPLY"))


a, b, c = inside(0.10), inside(0.42), inside(1.30)


def fissure(at, scale, thin, much):
    """Planes along which it once broke and healed: seen edge on they are lines, and every one fades out somewhere."""
    bend = vec(q.node("ShaderNodeTexNoise", at, None, 0.6, 2.0, 0.5).outputs[1], (0.9, 0.9, 0.9), "MULTIPLY")
    edge = q.node("ShaderNodeTexVoronoi", vec(at, bend), None, scale, feature="DISTANCE_TO_EDGE").outputs[0]
    return q.sum("MULTIPLY", q.sum("MULTIPLY", q.ramp(edge, (0.0, 1.0), (thin, 0.0)), q.ramp(noise(at, 0.8), (0.46, 0.0), (0.64, 1.0))), much)


def dirt(at, scale, much):
    """Sand and ash, blown onto the snow each summer and frozen in: in layers, in clouds of specks."""
    apart = q.node("ShaderNodeSeparateXYZ", at)
    level = q.sum("ADD", q.sum("ADD", apart.outputs[2], q.sum("MULTIPLY", apart.outputs[0], 0.22)), q.sum("MULTIPLY", noise(at, 0.55, 3.0), 1.1))
    year = q.ramp(noise(q.node("ShaderNodeCombineXYZ", 0.0, 0.0, level).outputs[0], 2.6, 5.0, 0.75), (0.48, 0.0), (0.58, 1.0))
    speck = q.ramp(noise(at, scale, 3.0, 0.65), (0.47, 0.0), (0.60, 1.0))
    return q.sum("MULTIPLY", q.sum("MULTIPLY", year, q.sum("ADD", 0.25, speck)), much)


white = q.sum("MAXIMUM", q.sum("MAXIMUM", fissure(b, 0.75, 0.022, 0.55), fissure(c, 0.50, 0.050, 0.45)), q.ramp(noise(b, 0.9, 7.0, 0.65), (0.55, 0.0), (0.80, 0.40)))
dark = q.sum("MAXIMUM", dirt(a, 26.0, 0.95), dirt(c, 7.0, 0.90))
low = q.ramp(q.node("ShaderNodeSeparateXYZ", where).outputs[2], (0.05, 1.0), (0.9, 0.0))  # the melt has splashed the foot of the walls
dark = q.sum("MAXIMUM", dark, q.sum("MULTIPLY", low, q.ramp(noise(where, 5.0, 7.0, 0.7), (0.36, 0.0), (0.56, 0.95))))
day = q.sum("ADD", q.sum("MULTIPLY", q.ramp(noise(c, 0.42, 5.0, 0.6), (0.38, 0.0), (0.62, 1.0)), 1.15), q.sum("MULTIPLY", q.ramp(noise(b, 1.9, 5.0, 0.6), (0.40, 0.0), (0.62, 1.0)), 0.60))
# clear ice shows the day behind it bent: every facet looks somewhere else, one into the light, the next into the dark
bent = q.node("ShaderNodeVectorMath", way.outputs[0], (0.35, 0.62, 0.70), operation="DOT_PRODUCT").outputs[1]
bent = q.ramp(q.sum("ADD", q.sum("MULTIPLY", bent, 0.5), 0.5), (0.15, 0.50), (0.90, 1.30))
glow = q.sum("MULTIPLY", q.sum("MULTIPLY", q.node("ShaderNodeMath", q.number("through"), 1.4, operation="POWER").outputs[0], bent), q.sum("ADD", 0.22, day))
glow = q.sum("MULTIPLY", q.sum("MULTIPLY", glow, q.sum("ADD", 1.0, q.sum("MULTIPLY", white, 2.4))), q.sum("SUBTRACT", 1.0, dark))
q.set(Base_Color=q.mix(dark, q.mix(white, (0.020, 0.075, 0.095), (0.30, 0.40, 0.43)), (0.012, 0.013, 0.014)), Roughness=0.10, IOR=1.31, Specular_IOR_Level=0.3)
deep = q.mix(q.ramp(glow, (0.12, 0.0), (1.2, 1.0)), (0.012, 0.125, 0.185), (0.265, 0.520, 0.560))  # the thicker, the bluer
old = noise(c, 0.33, 4.0, 0.55)  # young ice is grey and full of air, old ice deep blue, and where water stood it is green
deep = q.mix(q.ramp(old, (0.36, 0.75), (0.50, 0.0)), deep, q.mix(1.0, deep, (0.62, 0.74, 1.25), "MULTIPLY"))
deep = q.mix(q.ramp(old, (0.54, 0.0), (0.68, 0.80)), deep, q.mix(0.45, q.mix(1.0, deep, (1.5, 1.02, 0.80), "MULTIPLY"), (0.30, 0.40, 0.42)))
q.set(Emission_Color=deep, Emission_Strength=q.sum("MULTIPLY", glow, 2.5 if light == "day" else 0.092))
q.m.cycles.emission_sampling = "NONE"
m.materials.append(q.m)

# ---- the floor: black gravel the melt has washed, ice between the stones, and a thread of still water
swell = w.relief("snow_field_aerial")


def floor(x, y):
    bed = 0.10 * w.lay(swell, x + 3, y + 5, 9.0) + 0.05 * w.lay(swell, x, y, 2.3) + 0.014 * (x - middle(y)) ** 2
    way = middle(y) + 0.9 * np.sin(y / 3.4) + 0.3
    return bed - 0.17 * np.exp(-(((x - way) / (0.75 + 0.25 * np.sin(y / 2.1))) ** 2)) - 0.02


Y, across = np.meshgrid(np.geomspace(0.6, END + 8, int(700 * fine)), np.linspace(-1, 1, int(700 * fine)), indexing="ij")
X = across * (Y * 0.85 + 3.0)
ground = w.sheet("ground", X, Y, floor(X, Y))
g = w.Paint("ground")
grain = g.scan("snow_field_aerial", "height", 0.6)
g.set(Base_Color=g.mix(grain, (0.012, 0.012, 0.013), (0.052, 0.050, 0.048)), Roughness=g.sum("ADD", 0.25, g.sum("MULTIPLY", grain, 0.5)))
g.set(Normal=g.bump(g.scan("snow_02", "height", 0.35), 0.02, 1.0))
ground.data.materials.append(g.m)
stones = [o for a in ("boulder_01", "namaqualand_boulder_02", "namaqualand_boulder_03", "namaqualand_boulder_04") for o in w.stones(a, 0.0)]
for o in stones:  # basalt, wet
    for s in o.data.materials:
        if s and not s.get("dark"):
            s["dark"] = True
            k = w.Paint("", s)
            link = k.body.inputs["Base Color"].links
            if link:
                k.set(Base_Color=k.mix(1.0, k.tone(link[0].from_socket, 0.25, 0.42), (0.55, 0.58, 0.62), "MULTIPLY"))
            k.set(Roughness=0.32)


def strew(name, many, low, high, near=1.2, far=END + 4):
    a = near * (far / near) ** r.uniform(size=many)
    b = middle(a) + r.normal(0, 0.55, many) * np.minimum(wide(a), 5.5)
    size = np.clip(low * (1 + r.pareto(1.8, many)), low, high)
    kit.scatter(name, stones, np.stack([b, a, floor(b, a) - 0.25 * size], -1), size, [1] * len(stones), 0.9)


strew("grit", int(90000 * (1 if fine == 1 else 0.6)), 0.007, 0.03)
strew("gravel", int(26000 * (1 if fine == 1 else 0.6)), 0.018, 0.14)
strew("cobbles", 900, 0.07, 0.75)
pool = w.sheet("pool", *np.meshgrid([-9.0, 9.0], [0.5, END + 6]), np.full((2, 2), -0.115))
k = w.Paint("pool")
k.set(Base_Color=(0.006, 0.010, 0.012, 1), Roughness=0.02, IOR=1.33, Transmission_Weight=0.85)
k.set(Normal=k.bump(k.node("ShaderNodeTexNoise", k.node("ShaderNodeNewGeometry").outputs["Position"], None, 2.2, 3.0).outputs[0], 0.004, 0.5))
pool.data.materials.append(k.m)

# ---- outside: snow in the sun
Y, across = np.meshgrid(np.geomspace(END + 0.5, 900, 160), np.linspace(-1, 1, 160), indexing="ij")
X = across * (Y * 0.9)
rise = 0.25 * (Y - END) ** 0.8 * 0.10 + 1.8 * w.lay(swell, X, Y, 160) * np.clip((Y - END) / 40, 0, 1) + 0.12 - 0.60 * np.exp(-(Y - END - 0.5) / 1.3)  # it begins under the gravel
snow = w.sheet("outside", X, Y, rise)
s = w.snow_paint(w.Paint("outside"))
s.set(Normal=s.bump(s.scan("snow_field_aerial", "height", 7.0, 0.5), 0.25, 1.0))
a = END * 14 ** r.uniform(size=900)
c = r.uniform(-0.8, 0.8, 900) * a
kit.scatter("erratics", stones, np.stack([c, a, 0.025 * (a - END) ** 0.8 + 1.8 * w.lay(swell, c, a, 160) * np.clip((a - END) / 40, 0, 1) - 0.1], -1), np.clip(0.05 * (1 + r.pareto(1.6, 900)), 0, 0.5), [1] * len(stones), 0.6)
snow.data.materials.append(s.m)

if light == "night":
    # the last light stands in the mouth, ember over rose; in here the ice keeps a deep turquoise of its own
    kit.sky("belfast_sunset_puresky", 14, 4, 0.25, (1, 0.62, 0.40), 0.075)
    w.one_sun(2.0)
    w.deepen_sky(1.1, 1.0, (1.06, 0.88, 0.94))
else:
    kit.sky("syferfontein_0d_clear_puresky", 14, 11, 3.0, (1, 0.86, 0.72), 0.20)
    w.one_sun(4.0)
    w.deepen_sky(0.6)
# the cave goes on behind us to another mouth: its soft daylight falls on the ice near by
lamp = bpy.data.lights.new("behind", "AREA")
lamp.energy, lamp.size, lamp.color = (1100.0 if light == "day" else 13.0), 4.2, (0.80, 0.90, 1.0)
o = bpy.data.objects.new("behind", lamp)
o.location, o.rotation_euler = (-0.5, -2.2, 1.7), (np.radians(98), 0, 0)
bpy.context.scene.collection.objects.link(o)
scene = bpy.context.scene
scene.cycles.sample_clamp_indirect, scene.cycles.max_bounces, scene.cycles.glossy_bounces = 5, 10, 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
