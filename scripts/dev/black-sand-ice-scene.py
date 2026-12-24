"""Ice on black sand: blocks of old glacier ice the sea has left on a black beach, with the first sun shining through them.
Ice, sand and sea are made in code (winter-berg.py); public/places/black-sand-ice/CREDITS.md names the scans and the skies.

    pip install scikit-image
    python scripts/dev/places/assets.py 2k snow_field_aerial boulder_01 namaqualand_boulder_0{2,3,4}
    python scripts/dev/places/assets.py 8k belfast_sunset_puresky; python scripts/dev/places/assets.py 4k snow_02 qwantani_moonrise_puresky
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
    return np.maximum(fall, -1.2) + ribs + 0.0022 * w.lay(swell, x, y, 1.9)


y, across = np.meshgrid(np.geomspace(0.5, 70, int(1100 * fine)), np.linspace(-1, 1, int(1300 * fine)), indexing="ij")
x = across * (y * 0.72 + 1.2)
# x, y, size, turn, kind: set by hand near by, then strewn
near = [(1.75, 4.6, 1.15, 0.4, 0), (-2.3, 6.2, 0.85, 2.0, 1), (-0.55, 9.5, 0.62, 1.1, 2), (3.9, 9.0, 0.95, 4.0, 3), (-5.6, 11.5, 1.35, 0.9, 4), (0.95, 3.0, 0.20, 0.3, 5), (-1.15, 3.6, 0.27, 2.6, 6), (2.7, 6.9, 0.33, 5.0, 7)]
for k in range(190):
    a = 5.0 * 9.0 ** r.uniform()
    near.append((r.uniform(-1, 1) * a * 0.68, a, np.clip(0.045 + 0.085 * r.pareto(1.25), 0, 1.2), r.uniform(0, 6.3), int(r.integers(0, 10))))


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
grit = p.node("ShaderNodeTexNoise", where, None, 420.0, 2.0, 0.6).outputs[0]
patch = p.scan("snow_field_aerial", "height", 6.0, 0.4)
wet = p.ramp(p.sum("ADD", p.number("low"), p.sum("MULTIPLY", p.sum("SUBTRACT", patch, 0.5), 0.16)), (0.10, 1.0), (0.30, 0.0))
p.set(Base_Color=p.mix(p.ramp(grit, (0.35, 0.0), (0.72, 1.0)), (0.0040, 0.0046, 0.0058), (0.017, 0.020, 0.025)))
p.set(Roughness=p.sum("SUBTRACT", 0.88, p.sum("MULTIPLY", wet, 0.70)), Specular_IOR_Level=p.sum("ADD", 0.12, p.sum("MULTIPLY", wet, 0.38)))
p.set(Coat_Weight=wet, Coat_Roughness=0.045, Coat_IOR=1.33)
p.set(Normal=p.bump(grit, 0.0012, 0.9))
# dry, it is dull at every angle: a low sun must not gild it
dull = p.node("ShaderNodeBsdfDiffuse", p.mix(p.ramp(grit, (0.35, 0.0), (0.72, 1.0)), (0.0070, 0.0078, 0.0092), (0.036, 0.040, 0.047)), 1.0)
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
    milk = p.sum("MAXIMUM", p.ramp(cloud, (0.60, 0.0), (0.80, 0.75)), p.sum("MULTIPLY", flaw, 0.8))
    p.set(Base_Color=p.mix(milk, (0.90, 0.965, 0.98), (0.86, 0.885, 0.895)), IOR=1.31)
    p.set(Transmission_Weight=p.sum("SUBTRACT", 0.97, p.sum("MULTIPLY", milk, 0.80)))
    p.set(Roughness=p.sum("ADD", 0.035, p.sum("MULTIPLY", milk, 0.40)))
    p.set(Subsurface_Weight=p.sum("MULTIPLY", milk, 0.7), Subsurface_Scale=0.10)
    p.body.inputs["Subsurface Radius"].default_value = (0.5, 0.85, 1.0)
    p.set(Normal=p.bump(fine_, 0.004, 0.4))
    inside = p.node("ShaderNodeVolumeAbsorption", (0.52, 0.86, 0.95, 1), 1.1)  # the longer the way, the bluer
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
    kinds.append(b.berg(f"block{k}", 70 + k, glass, 0.30 / fine**0.6, tall, ((-a, broad * r.uniform(0.35, 0.8)), (a * r.uniform(-0.4, 0.4), broad), (a, broad * r.uniform(0.3, 0.8))), holes=hole, under=1.5, old=((1.1, 0.1 * r.normal(), 0.1 * r.normal()),), shrink=24.0))
near = np.array(near)
for k in range(10):
    mine = near[near[:, 4] == k]
    for a, c, size, turn, _ in mine:
        o = kinds[k].copy()
        link(o)
        o.location, o.rotation_euler, o.scale = (a, c, float(dug(np.array([a]), np.array([c]))[0]) - 0.07 * size), (r.normal(0, 0.10), r.normal(0, 0.10), turn), (size,) * 3

# ---- the sea, just beyond: low, slow, drawing back, with a lace of foam where it ends
w.still_water(EYE, 9000, (0.0, 0.010, 0.014), 2.2)
bed = w.sheet("bed", *np.meshgrid([-9000.0, 9000.0], [60.0, 9000.0]), np.full((2, 2), -4.0))
q = w.Paint("bed")
q.set(Base_Color=(0.004, 0.008, 0.010, 1), Roughness=1.0)
bed.data.materials.append(q.m)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", 9, 14, 4.2, (1, 0.97, 0.92), 0.2)
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
    w.air(20000, (0.017, 0.038, 0.068), mirrored=True)
else:
    kit.sky("belfast_sunset_puresky", 9, 3.6, 4.0, (1, 0.84, 0.66), 0.13)
    w.one_sun(16.0)
    w.deepen_sky(0.55)  # the page's camera adds the colour
    w.air(20000, (0.40, 0.37, 0.42), (0.72, 0.50, 0.40), 9, mirrored=True)
scene = bpy.context.scene
scene.cycles.sample_clamp_indirect, scene.cycles.max_bounces, scene.cycles.transmission_bounces = 5, 14, 12
w.focus(6.0, 0.0035)
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
