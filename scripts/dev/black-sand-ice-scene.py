"""Ice on black sand: blocks of old glacier ice the sea has left on a black beach, with the first sun shining through them.
Ice, sand and sea are made in code (winter-berg.py); public/places/black-sand-ice/CREDITS.md names the scans and the skies.

    pip install scikit-image
    python scripts/dev/places/assets.py 2k snow_field_aerial boulder_01 namaqualand_boulder_0{2,3,4}
    python scripts/dev/places/assets.py 8k belfast_sunset_puresky; python scripts/dev/places/assets.py 4k snow_02 qwantani_dusk_2_puresky
    for l in day night; do python scripts/dev/black-sand-ice-scene.py $l /tmp/bs/$l.exr 1920 1200 64; done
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
w, b = importlib.import_module("winter-kit"), importlib.import_module("winter-berg")
bpy = kit.bpy
EYE, PITCH, HALF = 0.95, 1.5, 31.0
fine = 1.0 if width > 1200 else 0.5
link = bpy.context.scene.collection.objects.link
r = np.random.default_rng(9)
swell = w.relief("snow_field_aerial")
smooth = w.gaussian_filter(swell, 9, mode="wrap")


# ---- the beach: black sand, combed by the last wave, falling very slowly to the sea; water stands in its hollows
def beach(x, y):
    fall = 0.34 - 0.020 * y + 0.035 * np.sin(x / 7.0 + 0.6)
    ribs = 0.010 * w.lay(smooth, x, y, 5.0, 0.2, 3.0) + 0.045 * w.lay(smooth, x + 4, y + 9, 23, 0.1, 2.0)
    return np.maximum(fall, -1.2) + ribs + 0.0060 * w.lay(swell, x, y, 1.9)


y, across = np.meshgrid(np.geomspace(0.5, 70, int(1100 * fine)), np.linspace(-1, 1, int(1300 * fine)), indexing="ij")
x = across * (y * 0.72 + 1.2)
# x, y, size, turn, kind: set by hand near by, then strewn
near = [(1.75, 4.6, 1.15, 0.4, 0), (-2.3, 6.2, 0.85, 2.0, 1), (-0.55, 9.5, 0.62, 1.1, 2), (3.9, 9.0, 0.95, 4.0, 3), (-5.6, 11.5, 1.35, 0.9, 4), (0.95, 3.0, 0.20, 0.3, 5), (-1.15, 3.6, 0.27, 2.6, 6), (2.7, 6.9, 0.33, 5.0, 7)]
for k in range(420):  # most of it lies in drifts along the line the last tide reached
    a = np.clip(r.normal(13.5, 3.5), 5, 24) if k % 3 else 3.2 * 10.0 ** r.uniform()
    side = r.normal(r.choice((-0.42, 0.10, 0.50)), 0.13) if k % 2 else r.uniform(-0.7, 0.7)
    near.append((side * a, a, np.clip(0.035 + 0.075 * r.pareto(1.25), 0, 0.95 if a > 8 else 0.22), r.uniform(0, 6.3), int(r.integers(0, 10))))


def dug(x, y):
    """The beach with what the backwash has dug: a moat round each block, and a low ridge outside it."""
    z = beach(x, y)
    for a, c, size, *_ in near:
        d = np.hypot(x - a, (y - c) * 0.8) / (size * 0.62)
        z = z - 0.055 * size * np.exp(-(((d - 0.95) / 0.45) ** 2)) + 0.022 * size * np.exp(-(((d - 1.9) / 0.6) ** 2))
    return z


z = dug(x, y)
sand = w.sheet("sand", x, y, z, [("low", z)])
p = w.Paint("sand")
where = p.node("ShaderNodeNewGeometry").outputs["Position"]
grit = p.node("ShaderNodeTexNoise", where, None, 210.0, 3.0, 0.75).outputs[0]
patch = p.scan("snow_field_aerial", "height", 6.0, 0.4)
wet = p.ramp(p.sum("ADD", p.number("low"), p.sum("MULTIPLY", p.sum("SUBTRACT", patch, 0.5), 0.18)), (0.05, 1.0), (0.25, 0.0))
p.set(Base_Color=p.mix(p.ramp(grit, (0.35, 0.0), (0.72, 1.0)), (0.0044, 0.0044, 0.0046), (0.019, 0.019, 0.020)))
p.set(Roughness=p.sum("SUBTRACT", 0.88, p.sum("MULTIPLY", wet, 0.70)), Specular_IOR_Level=p.sum("ADD", 0.12, p.sum("MULTIPLY", wet, 0.38)))
p.set(Coat_Weight=wet, Coat_Roughness=0.045, Coat_IOR=1.33)
p.set(Normal=p.bump(grit, 0.0030, 1.0, p.bump(p.scan("snow_field_aerial", "height", 1.1, 0.6), 0.018, 1.0)))
# dry, it is dull at every angle: a low sun must not gild it
dull = p.node("ShaderNodeBsdfDiffuse", p.mix(p.ramp(grit, (0.35, 0.0), (0.72, 1.0)), (0.012, 0.0118, 0.0116), (0.150, 0.143, 0.134)), 1.0)
both = p.node("ShaderNodeMixShader", p.ramp(p.sum("ADD", wet, p.sum("MULTIPLY", patch, 0.30)), (0.12, 0.0), (0.72, 1.0)), dull.outputs[0], p.body.outputs[0])
p.put(both.outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
sand.data.materials.append(p.m)
stones = [o for a in ("boulder_01", "namaqualand_boulder_02", "namaqualand_boulder_03", "namaqualand_boulder_04") for o in w.stones(a, 0.0)]
for o in stones:
    for m in o.data.materials:
        if m and not m.get("dark"):
            m["dark"] = True
            k = w.Paint("", m)
            if k.body.inputs["Base Color"].links:
                k.set(Base_Color=k.mix(1.0, k.tone(k.body.inputs["Base Color"].links[0].from_socket, 0.2, 0.35), (0.6, 0.62, 0.66), "MULTIPLY"), Roughness=0.3)
a = 1.4 * 30 ** r.uniform(size=4200)
c = r.uniform(-1, 1, 4200) * (a * 0.7 + 0.6)
some = w.lay(smooth, c + 7, a + 3, 8.0, 0.3, 2.5) > 0.06
size = np.clip(0.008 + 0.007 * r.pareto(1.7, 4200), 0, 0.075)
kit.scatter("pebbles", stones, np.stack([c, a, dug(c, a) - 0.3 * size], -1)[some], size[some], [1] * len(stones), 0.8)


# ---- the ice: clear, old, washed round; flaws and lost air inside it, a white rind where it has begun to melt
def clear_ice():
    p = w.Paint("clear")
    at = p.node("ShaderNodeTexCoord").outputs["Object"]
    cloud = p.node("ShaderNodeTexNoise", at, None, 2.6, 7.0, 0.65).outputs[0]
    fine_ = p.node("ShaderNodeTexNoise", at, None, 21.0, 6.0, 0.7).outputs[0]
    cell = p.node("ShaderNodeTexVoronoi", p.node("ShaderNodeVectorMath", at, p.node("ShaderNodeTexNoise", at, None, 2.0, 4.0, 0.6).outputs[1], operation="ADD").outputs[0], None, 3.1, feature="DISTANCE_TO_EDGE").outputs[0]
    flaw = p.sum("MULTIPLY", p.ramp(cell, (0.0, 1.0), (0.022, 0.0)), p.ramp(cloud, (0.46, 0.0), (0.60, 1.0)))
    bubbles = p.ramp(fine_, (0.56, 0.0), (0.74, 0.12))  # lost air, everywhere, in small clouds: it is what makes ice glow
    milk = p.sum("MAXIMUM", p.sum("MAXIMUM", p.ramp(cloud, (0.58, 0.0), (0.80, 0.55)), bubbles), p.sum("MULTIPLY", flaw, 0.85))
    p.set(Base_Color=p.mix(milk, (0.90, 0.965, 0.98), (0.86, 0.885, 0.895)), IOR=1.31)
    p.set(Transmission_Weight=p.sum("SUBTRACT", 0.97, p.sum("MULTIPLY", milk, 0.80)))
    p.set(Roughness=p.sum("ADD", 0.035, p.sum("MULTIPLY", milk, 0.40)))
    p.set(Subsurface_Weight=p.sum("MULTIPLY", milk, 0.35), Subsurface_Scale=0.22)
    p.body.inputs["Subsurface Radius"].default_value = (0.75, 0.92, 1.0)
    dint = p.node("ShaderNodeTexVoronoi", at, None, 8.5, feature="SMOOTH_F1").outputs[0]  # melted into small cups all over
    skin = p.bump(p.sum("ADD", p.sum("MULTIPLY", dint, 0.9), p.sum("MULTIPLY", fine_, 0.10)), 0.022, 1.0)
    p.set(Normal=skin)
    # the low sun and the bright line of the horizon, as every small cup bends them toward us: the light in clear ice
    geo = p.node("ShaderNodeNewGeometry")
    way = p.node("ShaderNodeVectorMath", p.node("ShaderNodeVectorMath", geo.outputs["Incoming"], (-1, -1, -1), operation="MULTIPLY").outputs[0], skin, operation="REFRACT")
    way.inputs["Scale"].default_value = 0.70
    left, high = np.radians(9), np.radians(3.6 if light == "day" else 14)
    toward = p.node("ShaderNodeVectorMath", way.outputs[0], (float(-np.sin(left) * np.cos(high)), float(np.cos(left) * np.cos(high)), float(np.sin(high))), operation="DOT_PRODUCT").outputs[1]
    level = p.node("ShaderNodeMath", p.node("ShaderNodeSeparateXYZ", way.outputs[0]).outputs[2], operation="ABSOLUTE").outputs[0]
    shine = p.sum("ADD", p.sum("MULTIPLY", p.ramp(toward, (0.86, 0.0), (0.995, 1.0)), 1.8), p.sum("MULTIPLY", p.ramp(level, (0.0, 1.0), (0.34, 0.0)), 0.05))
    shine = p.sum("MULTIPLY", shine, p.ramp(cloud, (0.36, 0.95), (0.62, 0.10)))
    p.set(Emission_Color=(1.0, 0.94, 0.86, 1) if light == "day" else (1.0, 0.66, 0.70, 1), Emission_Strength=p.sum("MULTIPLY", shine, 0.75 if light == "day" else 0.05))
    # its lost air passes the sun on from one bubble to the next: against the light the whole block glows
    end = next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL")
    glowing = p.node("ShaderNodeBsdfTranslucent", p.mix(cloud, (0.80, 0.90, 0.95), (0.97, 0.95, 0.91)))
    p.put(p.node("ShaderNodeMixShader", p.ramp(cloud, (0.56, 0.0), (0.82, 0.22)), p.body.outputs[0], glowing.outputs[0]).outputs[0], end.inputs[0])
    inside = p.node("ShaderNodeVolumeAbsorption", (0.72, 0.92, 0.97, 1), 0.8)  # the longer the way, the bluer
    p.put(inside.outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[1])
    return p.m


glass = clear_ice()
kinds = []
for k in range(10):
    a, t = r.uniform(9, 15), r.uniform(7, 15)
    peak = r.uniform(-0.5, 0.5)
    tall = ((-a, 1.0), (-a * 0.8, t * r.uniform(0.35, 0.95)), (a * peak, t), (a * 0.8, t * r.uniform(0.3, 0.9)), (a, 1.0))
    broad = a * r.uniform(0.7, 1.6)
    hole = ((r.uniform(-0.25, 0.25) * a, a * 0.24, t * 0.45, r.normal(0, 0.2)),) if k in (3, 4) else ()
    kinds.append(b.berg(f"block{k}", 70 + k, glass, 0.30 / fine**0.6, tall, ((-a, broad * r.uniform(0.35, 0.8)), (a * r.uniform(-0.4, 0.4), broad), (a, broad * r.uniform(0.3, 0.8))), holes=hole, under=1.5, rough=1.7, old=((1.1, 0.1 * r.normal(), 0.1 * r.normal()),), shrink=24.0))
near = np.array(near)
a = 1.5 * 14 ** r.uniform(size=9000)  # crumbs of it, from a nut to a fist, wherever a wave let go of them
c = r.uniform(-1, 1, 9000) * (a * 0.7 + 0.6)
some = w.lay(smooth, c + 3, a * 1.6 + 8, 6.5, 0.2, 2.0) + 0.10 * r.normal(size=9000) > 0.10
size = np.clip(0.007 + 0.009 * r.pareto(1.3, 9000), 0, 0.12)
chips = []  # splinters, plates and lumps: broken small, not rolled
for k in range(12):
    a_, t_ = r.uniform(8, 17), (r.uniform(1.5, 4), r.uniform(4, 9), r.uniform(8, 15))[k % 3]
    lie = r.uniform(-0.7, 0.7)
    tall = ((-a_, 0.5), (-a_ * 0.8, t_ * r.uniform(0.2, 1.0)), (a_ * lie, t_), (a_ * 0.75, t_ * r.uniform(0.1, 0.9)), (a_, 0.5))
    broad = a_ * r.uniform(0.35, 1.3)
    chips.append(b.berg(f"chip{k}", 170 + k, glass, 0.42 / fine**0.6, tall, ((-a_, broad * r.uniform(0.2, 0.9)), (a_ * r.uniform(-0.5, 0.5), broad), (a_, broad * r.uniform(0.1, 0.7))), under=1.5, rough=2.6, old=((-1.0, 0.0, 0.0),), shrink=22.0))
kit.scatter("crumbs", chips, np.stack([c, a, dug(c, a) - r.uniform(0.05, 0.42, 9000) * size], -1)[some], size[some], [1] * 12, 1.2)
for k in range(10):
    mine = near[near[:, 4] == k]
    for a, c, size, turn, _ in mine:
        o = kinds[k].copy()
        link(o)
        o.location, o.rotation_euler, o.scale = (a, c, float(dug(np.array([a]), np.array([c]))[0]) - r.uniform(0.05, 0.22) * size), (r.normal(0, 0.22), r.normal(0, 0.22), turn), (size,) * 3

# ---- the sea, just beyond: low, slow, drawing back, with a lace of foam where it ends
w.still_water(EYE, 9000, (0.0, 0.010, 0.014), 9.0)
# two low waves running in, white where they fall over; and the lace the last one left behind
y, x = np.meshgrid(np.linspace(15, 47, int(1100 * fine)), np.linspace(-38, 38, int(1500 * fine)), indexing="ij")
wander = 2.2 * w.lay(smooth, x, y * 0 + 5, 60, 0.0, 2.0) + 0.35 * w.lay(smooth, x + 9, y * 0 + 31, 9, 0.0, 2.0)
z, white = np.full_like(y, -0.02), np.zeros_like(y)
for at, tall, wide in ((25.0, 0.13, 0.50),):
    along = np.clip(0.75 + 2.6 * w.lay(smooth, x + at, y * 0 + at, 34, 0.0, 2.0), 0.0, 1.25)  # it does not break everywhere at once
    d = (y - at - 1.6 * wander) / wide
    front = np.where(d < 0, np.exp(-((d / 0.55) ** 2)), np.exp(-((d / 1.6) ** 2)))
    lumps = 0.6 + 0.8 * w.lay(swell, x, y, 2.6, 0.4)
    z = np.maximum(z, tall * along * front * (0.85 + 0.25 * lumps) - 0.02)
    white = np.maximum(white, along * np.where(d < 0, np.exp(-((d / 2.6) ** 2)), np.exp(-((d / 0.55) ** 2))))
depth = -beach(x, y)
edge = np.exp(-(((depth - 0.015) / 0.030) ** 2))
z = np.where((edge > 0.02) & (z < 0.004), np.maximum(z, 0.004), z)
foam = w.sheet("foam", x, y, z, [("white", np.maximum(white, 0.75 * edge)), ("wave", np.clip(z / 0.02, 0, 1))])
q = w.Paint("foam")
where = q.node("ShaderNodeNewGeometry").outputs["Position"]
cells = q.node("ShaderNodeTexVoronoi", q.node("ShaderNodeVectorMath", where, q.node("ShaderNodeTexNoise", where, None, 1.6, 5.0, 0.6).outputs[1], operation="ADD").outputs[0], None, 3.4, feature="DISTANCE_TO_EDGE").outputs[0]
lace = q.sum("SUBTRACT", q.sum("ADD", q.sum("MULTIPLY", q.number("white"), 1.25), q.sum("MULTIPLY", q.node("ShaderNodeTexNoise", where, None, 3.2, 8.0, 0.7).outputs[0], 0.7)), q.sum("MULTIPLY", cells, 1.6))
froth = q.ramp(lace, (0.56, 0.0), (0.86, 0.97))
q.set(Base_Color=q.mix(froth, (0.008, 0.022, 0.026), (0.74, 0.76, 0.78)), Roughness=q.sum("ADD", 0.06, q.sum("MULTIPLY", froth, 0.6)), IOR=1.33)
q.set(Subsurface_Weight=q.sum("MULTIPLY", froth, 0.9), Subsurface_Scale=0.3)  # the sun behind it shines through
q.set(Alpha=q.sum("MAXIMUM", froth, q.ramp(q.number("wave"), (0.55, 0.0), (1.0, 1.0))), Normal=q.bump(lace, 0.03, 0.6))
q.body.inputs["Subsurface Radius"].default_value = (0.9, 0.95, 1.0)
foam.data.materials.append(q.m)
bed = w.sheet("bed", *np.meshgrid([-9000.0, 9000.0], [60.0, 9000.0]), np.full((2, 2), -4.0))
q = w.Paint("bed")
q.set(Base_Color=(0.004, 0.008, 0.010, 1), Roughness=1.0)
bed.data.materials.append(q.m)

if light == "night":
    # rose dawn, an hour before the sun: the clear pieces hold what little light there is
    kit.sky("qwantani_dusk_2_puresky", 9, 2, 0.02, (1, 0.62, 0.60), 0.080)
    w.one_sun(1.5)
    w.deepen_sky(1.25, 1.0, (1.08, 0.86, 1.04))
    w.air(20000, (0.060, 0.042, 0.058), (0.130, 0.066, 0.070), 9, mirrored=True)
else:
    kit.sky("belfast_sunset_puresky", 9, 3.6, 4.0, (1, 0.88, 0.74), 0.13)
    w.one_sun(16.0)
    for lamp in [o for o in bpy.data.objects if o.type == "LIGHT"]:
        lamp.visible_glossy = False  # the sky's own glow lies on the water, broad and soft, no white bar
    w.deepen_sky(0.32)  # the page's camera adds the colour
    w.air(20000, (0.40, 0.37, 0.42), (0.72, 0.50, 0.40), 9, mirrored=True)
scene = bpy.context.scene
scene.cycles.sample_clamp_indirect, scene.cycles.max_bounces, scene.cycles.transmission_bounces = 5, 14, 12
w.focus(5.2, 0.011)
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
