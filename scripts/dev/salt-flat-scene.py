"""The salt flat after rain: a finger's depth of water over an endless plain of salt, and the whole evening sky in it twice.
The hills on the horizon are measured (Salar de Uyuni, Bolivia); the salt with its six-sided ridges is made here. The
water is see-through as far as it reflects, so that the very sky of the picture can be laid behind it upside down
(PLACE_MIRROR in deserts-plate.py). public/places/salt-flat/CREDITS.md names what it is made of.

    python scripts/dev/deserts-kit.py land salt-flat
    python scripts/dev/places/assets.py 2k kloppenheim_06_puresky rogland_moonlit_night; python scripts/dev/places/assets.py 4k marble_cliff_02
    for l in day night; do python scripts/dev/salt-flat-scene.py $l /tmp/salt/salt-flat-$l.exr 2560 1600 192; done
    PLACE_MIRROR=1 PLACE_SKY=<16k kloppenheim_06_puresky.hdr>:71:0.5:0.4 PLACE_STARS=-20.15:276:6:0.012:60 PLACE_SMALL=5 \\
        python scripts/dev/deserts-plate.py salt-flat /tmp/salt 1.5 2 24 1.0 1.0
"""
import importlib
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.5, 2.0, 24.0
kit.start()
land = desert.Land("salt-flat", 610000, 7770000, 276)
r = np.random.default_rng(4)

# ---- the salt: plates a metre or two across, and at their seams the ridges that drying salt pushes up
fine = 1.3 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.r_[np.geomspace(3.5, 60, int(2300 * fine)), np.geomspace(60.5, 3000, int(300 * fine))]
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(2000 * fine)), indexing="ij")
x = across * (y * 0.48 + 1)
soft = desert.soft((1024, 1024), 5, 7)
noise = lambda metres, shift=0: map_coordinates(soft, [(y / metres * 16 + shift) % 1024, x / metres * 16 % 1024], order=1, mode="grid-wrap")
seeds = np.stack(np.meshgrid(np.arange(-34, 34, 1.45), np.arange(2, 66, 1.28)), -1)
seeds[1::2, :, 0] += 0.72
seeds = seeds.reshape(-1, 2) + r.normal(0, 0.24, (seeds.size // 2, 2))
bent = np.stack([x + 0.10 * noise(0.9), y + 0.10 * noise(0.9, 400)], -1)
near = rows < 64
away, who = cKDTree(seeds).query(bent[near], 2, workers=-1)
seam = np.full(x.shape, 9.0)
seam[near] = away[..., 1] - away[..., 0]
own = r.uniform(size=len(seeds))
z = np.full(x.shape, -0.022) + 0.006 * noise(3.0) + 0.0025 * noise(0.35)
tall = 0.017 + 0.017 * noise(2.4, 200) + 0.007 * noise(0.5, 90)  # a ridge breaks off, dips below the water and comes up again
broad = np.clip(0.055 + 0.035 * noise(0.8, 300), 0.030, 0.14)
broad = np.maximum(broad, 1.5 * np.gradient(rows)[:, None])  # never thinner than the net's own meshes, or it turns into a comb
# here a hairline, there a crust as wide as a hand
broken = 0.62 + 0.42 * noise(0.10, 50) + 0.30 * noise(0.035, 10)  # it is all crumbs and flakes, never a smooth bead
z += np.maximum(tall, 0) * np.exp(-((np.abs(seam) / broad) ** 2.2)) * np.clip(broken, 0.05, 1.25)
z += 0.009 * np.exp(-((seam / 0.32) ** 2)) * (0.8 + 0.5 * noise(0.3, 120))
z += (0.0020 * noise(0.05, 90) + 0.0012 * noise(0.018, 10)) * np.clip((22 - y) / 10, 0, 1)
shoal = np.clip((z + 0.028) / 0.026, 0, 1)  # how near the salt comes to the top of the water
z = z - 0.030 * np.clip((y - 9) / 30, 0, 1) ** 0.8  # farther out it all lies under
salt = desert.sheet("salt", x, y, z, [("up", np.clip((z + 0.001) / 0.013, 0, 1))])
twin = desert.sheet("salt in the mirror", x, y, -z, [("up", np.clip((z + 0.001) / 0.013, 0, 1))])
p = desert.Paint("salt")
grain = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value, grain.inputs["Roughness"].default_value = 45.0, 6.0, 0.7
dry = p.ramp(grain.outputs[0], (0.30, (0.42, 0.385, 0.34)), (0.46, (0.70, 0.68, 0.64)), (0.66, (0.87, 0.86, 0.84)))  # grit and dust lie on it
wet = p.ramp(grain.outputs[0], (0.35, (0.30, 0.30, 0.295)), (0.62, (0.43, 0.43, 0.42)))
p.put(p.mix(p.number("up"), wet, dry), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.55
p.body.inputs["Specular IOR Level"].default_value = 0.4
p.put(p.bump(grain.outputs[0], 0.009), p.body.inputs["Normal"])
p.body.inputs["Subsurface Weight"].default_value = 0.22  # low sun shines through its thin edges
p.body.inputs["Subsurface Radius"].default_value = (1.0, 0.92, 0.82)
p.body.inputs["Subsurface Scale"].default_value = 0.02
# what lies under the water is painted on the water itself (below); here it must not stand in the way of the sky
gone, own_ = p.node("BsdfTransparent"), p.node("MixShader")
lies = p.node("SeparateXYZ", p.node("NewGeometry").outputs["Position"]).outputs[2]
p.put(p.sum("GREATER_THAN", p.sum("MULTIPLY", lies, p.sum("SUBTRACT", p.sum("MULTIPLY", p.node("ObjectInfo").outputs["Object Index"], -2.0), -1.0)), -0.0015), own_.inputs[0])
p.put(gone.outputs[0], own_.inputs[1])
p.put(p.body.outputs[0], own_.inputs[2])
p.put(own_.outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
salt.data.materials.append(p.m)
twin.data.materials.append(p.m)
twin.pass_index = 1  # what the still water shows of the ridges: the same ones upside down, seen through it


def crumb(k):
    """A clod of salt crystals, half a metre of nothing but corners before it is made small."""
    import bmesh

    b = bmesh.new()
    bmesh.ops.create_icosphere(b, subdivisions=4, radius=0.5)
    own = np.random.default_rng(k)
    cuts = own.normal(size=(26, 3))
    cuts /= np.linalg.norm(cuts, axis=1, keepdims=True)
    deep = own.uniform(0.26, 0.46, 26)
    for v in b.verts:
        q = np.array(v.co)
        over = cuts @ q - deep
        q = q - (np.maximum(over, 0)[:, None] * cuts).sum(0) * 0.8
        v.co = q * [1, own.uniform(0.98, 1.02), 0.55] * (1 + 0.05 * own.normal())
    m = bpy.data.meshes.new(f"crumb {k}")
    b.to_mesh(m)
    m.materials.append(clod.m)
    return bpy.data.objects.new(f"crumb {k}", m)


clod = desert.Paint("clod")
speck = clod.node("TexNoise", clod.node("NewGeometry").outputs["Position"])
speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value = 60.0, 6.0
clod.put(clod.ramp(speck.outputs[0], (0.32, (0.36, 0.325, 0.285)), (0.48, (0.66, 0.635, 0.595)), (0.66, (0.85, 0.84, 0.82))), clod.body.inputs["Base Color"])
clod.body.inputs["Roughness"].default_value = 0.6
clod.body.inputs["Subsurface Weight"].default_value = 0.2
clod.body.inputs["Subsurface Radius"].default_value = (1.0, 0.92, 0.82)
clod.body.inputs["Subsurface Scale"].default_value = 0.015
clod.put(clod.bump(speck.outputs[0], 0.008), clod.body.inputs["Normal"])
crumbs = [crumb(k) for k in range(9)]
# they lie thickest along the ridges, in loose crowds, and here and there one far from any other
count = 90000
cy = np.sqrt(r.uniform(3.2**2, 62**2, count))
cx = r.uniform(-1, 1, count) * (cy * 0.48 + 0.6)
gap = cKDTree(seeds).query(np.stack([cx, cy], -1), 2, workers=-1)[0]
crowd = map_coordinates(soft, [cy / 5 * 16 % 1024 + 77, cx / 5 * 16 % 1024], order=1, mode="grid-wrap")
ok = r.uniform(size=count) < 0.5 * np.exp(-(((gap[:, 1] - gap[:, 0]) / 0.14) ** 2)) * np.clip(0.4 + 0.5 * crowd, 0.03, 1) + 0.010
size = 0.012 + 0.10 * r.uniform(size=count) ** 5
kit.scatter("crumbs", crumbs, np.stack([cx, cy, 0.10 * size - 0.004], -1)[ok], size[ok], [1] * 9, 0.4)
cy = np.sqrt(r.uniform(55**2, 1500**2, 260000))
cx = r.uniform(-1, 1, len(cy)) * (cy * 0.48 + 1)
crowd = map_coordinates(soft, [cy / 70 * 16 % 1024, cx / 40 * 16 % 1024], order=1, mode="grid-wrap")
ok = r.uniform(size=len(cy)) < np.clip(0.18 + 0.28 * crowd, 0.01, 1) * np.clip(260 / cy, 0.1, 1)
size = 0.06 + 0.34 * r.uniform(size=len(cy)) ** 4
kit.scatter("crumbs far", crumbs, np.stack([cx, cy, 0 * cy], -1)[ok], size[ok], [1] * 9, 0.3)

# ---- the water: what it lets through is the salt below, what it would mirror is left open for the sky itself
close = rows < 62
near_ = desert.sheet("water", x[close], y[close], 0 * x[close], [("shoal", shoal[close])])
far = desert.sheet("water far", *np.meshgrid(np.array([-70000.0, 70000.0]), np.array([rows[close][-1], 60000.0])), np.zeros((2, 2)))
w = bpy.data.materials.new("water")
w.use_nodes = True
nodes, link = w.node_tree.nodes, w.node_tree.links.new
nodes.clear()
end, both, clear, sees = (nodes.new("ShaderNode" + k) for k in ("OutputMaterial", "MixShader", "BsdfTransparent", "Fresnel"))
sees.inputs["IOR"].default_value = 1.33
# the salt under the water, seen from above it: made of a colour, for beyond the ridges there is nothing else to see
bed = nodes.new("ShaderNodeBsdfDiffuse")
patchy = nodes.new("ShaderNodeTexNoise")
patchy.inputs["Scale"].default_value, patchy.inputs["Detail"].default_value = 0.35, 7.0
tone = nodes.new("ShaderNodeValToRGB")
for e, (at, c) in zip(tone.color_ramp.elements, ((0.35, (0.22, 0.225, 0.225, 1)), (0.65, (0.36, 0.36, 0.355, 1)))):
    e.position, e.color = at, c
link(nodes.new("ShaderNodeNewGeometry").outputs["Position"], patchy.inputs["Vector"])
link(patchy.outputs[0], tone.inputs[0])
shallow, pale = nodes.new("ShaderNodeAttribute"), nodes.new("ShaderNodeMix")
shallow.attribute_name, pale.data_type = "shoal", "RGBA"
link(shallow.outputs["Fac"], pale.inputs[0])
link(tone.outputs[0], pale.inputs[6])
pale.inputs[7].default_value = (0.62, 0.605, 0.575, 1)  # the crust just below the surface
link(pale.outputs[2], bed.inputs[0])
link(sees.outputs[0], both.inputs[0])
link(bed.outputs[0], both.inputs[1])
link(clear.outputs[0], both.inputs[2])
link(both.outputs[0], end.inputs[0])
far.data.materials.append(w)
near_.data.materials.append(w)
near_.visible_shadow = False

# ---- the hills far off (the water shows them too: PLACE_MIRROR)
hy, across = np.meshgrid(np.geomspace(9000, 95000, 1100), np.linspace(-1, 1, 1500), indexing="ij")
hx = across * hy * 0.48
hz = land.at(hx, hy)
hz = hz - (hy / 1000) ** 2 * 0.067
gully = desert.relief("marble_cliff_02", 1024)  # finer than the survey: the runnels of rain
for metres, tall_m in ((3800, 34), (1100, 12)):
    hz = hz + np.clip(hz / 250, 0, 1) * tall_m * map_coordinates(gully, [(hy * 0.5 + hz * 3) / metres * 1024 % 1024, hx / metres * 1024 % 1024], order=1, mode="grid-wrap")
p2 = desert.Paint("hills")
rough = p2.node("TexNoise", p2.node("NewGeometry").outputs["Position"])
rough.inputs["Scale"].default_value, rough.inputs["Detail"].default_value = 0.0012, 8.0
p2.put(p2.ramp(rough.outputs[0], (0.35, (0.10, 0.075, 0.055)), (0.65, (0.24, 0.18, 0.13))), p2.body.inputs["Base Color"])
p2.body.inputs["Roughness"].default_value = 0.95
# only what stands above the plain is there at all
void, there = p2.node("BsdfTransparent"), p2.node("MixShader")
tall_ = p2.sum("ABSOLUTE", p2.node("SeparateXYZ", p2.node("NewGeometry").outputs["Position"]).outputs[2])
p2.put(p2.sum("GREATER_THAN", tall_, 6.0), there.inputs[0])
p2.put(void.outputs[0], there.inputs[1])
p2.put(p2.body.outputs[0], there.inputs[2])
p2.put(there.outputs[0], next(n for n in p2.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
desert.sheet("hills", hx, hy, np.maximum(hz, 0)).data.materials.append(p2.m)

if light == "night":
    desert.sky("rogland_moonlit_night", -60, 28, 2.6, (0.72, 0.87, 1.0), 0.30, soft=0.008, tint=(0.75, 0.95, 1.2))
else:
    desert.sky("kloppenheim_06_puresky", 38, 7, 7.0, (1, 0.62, 0.34), 0.62, soft=0.012, tint=(1.10, 0.98, 0.88))
# the sun of the mirror stands as far below the water as the true one above it, and lights nothing but what hangs there
sun = bpy.data.objects["sun"]
under = bpy.data.objects.new("sun in the mirror", sun.data.copy())
under.rotation_euler = (np.pi - sun.rotation_euler[0], 0, sun.rotation_euler[2])
bpy.context.scene.collection.objects.link(under)
for lamp, state in ((under, "INCLUDE"), (sun, "EXCLUDE")):
    group = bpy.data.collections.new(f"lit by {lamp.name}")
    group.objects.link(twin)
    group.collection_objects[0].light_linking.link_state = state
    lamp.light_linking.receiver_collection = group
bpy.context.view_layer.pass_alpha_threshold = 0.0  # the water has its own distance, however clear it is
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
