"""The salt flat after rain: a finger's depth of water over an endless plain of salt, and the whole evening sky in it twice.
The hills on the horizon are measured (Salar de Uyuni, Bolivia); the salt at one's feet is a photograph of that
very plain, taken when it was dry (Leonardo Rossatti, Pexels 2613110; kept out of the repository). The
water is see-through as far as it reflects, so that the very sky of the picture can be laid behind it upside down
(PLACE_MIRROR in deserts-plate.py). public/places/salt-flat/CREDITS.md names what it is made of.

    python scripts/dev/deserts-kit.py land salt-flat
    python scripts/dev/places/assets.py 2k kloppenheim_06_puresky rogland_moonlit_night; python scripts/dev/places/assets.py 4k marble_cliff_02
    for l in day night; do python scripts/dev/salt-flat-scene.py $l /tmp/salt/salt-flat-$l.exr 2560 1600 192; done
    PLACE_MIRROR=1 PLACE_SKY=<16k kloppenheim_06_puresky.hdr>:71:0.5:0.4 PLACE_STARS=-20.15:276:6:0.012:60 PLACE_SMALL=5 PLACE_SHUTTER=4 \\
        python scripts/dev/deserts-plate.py salt-flat /tmp/salt 1.5 2 24 1.0 1.0
"""
import importlib
import os
import sys

import bpy
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 1.5, 2.0, 24.0
kit.start()
land = desert.Land("salt-flat", 610000, 7770000, 276)

# ---- the salt: its own ground, from a photograph taken there in the dry season at the height of a man's eye. Every point of
# our ground is looked up where that camera saw it, the other way round, so that its low sun stands on our sun's side
fine = 1.1 if width > 2000 else 1.0 if width > 1200 else 0.6  # 1.3 is more than 16 GB can hold
rows = np.r_[np.geomspace(4.6, 60, int(2300 * fine)), np.geomspace(60.5, 3000, int(300 * fine))]
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(2000 * fine)), indexing="ij")
x = across * (y * 0.48 + 1)
soft = desert.soft((1024, 1024), 5, 7)
noise = lambda metres, shift=0: map_coordinates(soft, [(y / metres * 16 + shift) % 1024, x / metres * 16 % 1024], order=1, mode="grid-wrap")
photo = np.asarray(Image.open(f"{desert.ASSETS}/near/uyuni-2613110.jpg").convert("RGB").reduce(2), "f4")[:, ::-1] / 255
photo = np.where(photo > 0.04045, ((photo + 0.055) / 1.055) ** 2.4, photo / 12.92)
SKYLINE, WIDE = 1433 / 2, 0.51  # its horizon, in rows, and half its width at a distance of one
h, w_ = photo.shape[:2]
ground_ = photo[int(SKYLINE) + 3 :] @ np.array((0.3, 0.6, 0.1), "f4")
even = gaussian_filter(ground_, (60, 160))
crust = np.clip(ground_ / even, 0.1, 1.6)
# a ridge is a bright rim with its shadow beside it; far off they lie closer together, so the measure shrinks too
rise = np.maximum(np.clip((crust - 1.05) / 0.14, 0, 1), np.clip((0.80 - crust) / 0.25, 0, 1))
near_rise, far_rise = gaussian_filter(rise, (3.5, 5)), gaussian_filter(rise, (1.2, 4))
deep = np.clip(np.arange(len(rise)) / 500, 0, 1)[:, None]
rise = np.clip((far_rise * (1 - deep) + near_rise * deep) * 1.7 - 0.22, 0, 1)
where_ = [np.clip(w_ / (2 * WIDE) * EYE / y - 3, 0, len(crust) - 1), np.clip((0.5 + x / (2 * WIDE * y)) * (w_ - 1), 0, w_ - 1)]
seen = map_coordinates(crust, where_, order=1)
ridge = map_coordinates(rise, where_, order=1)
# the water stands over most of it: a ridge comes up here, and there it is only a pale line below the surface
z = -0.017 + 0.0035 * noise(5.0) + 0.0025 * noise(1.1, 300) + ridge * (0.0180 + 0.0085 * noise(2.6, 200) + 0.004 * noise(0.6, 90))
z = z - 0.012 * np.clip((y - 14) / 40, 0, 1) - (0.0015 if light == "night" else 0)
up = np.clip(z / 0.006, 0, 1)
tone = np.clip(seen, 0.18, 1.5)
salt = desert.sheet("salt", x, y, z, [("up", up), ("tone", tone)])
twin = bpy.data.objects.new("salt in the mirror", salt.data)  # the same mesh turned over, so that it is held only once
twin.scale = (1, 1, -1)
bpy.context.scene.collection.objects.link(twin)
p = desert.Paint("salt")
grain = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value, grain.inputs["Roughness"].default_value = 60.0, 8.0, 0.8
dry = p.ramp(grain.outputs[0], (0.30, (0.52, 0.50, 0.47)), (0.50, (0.76, 0.75, 0.73)), (0.68, (0.90, 0.89, 0.87)))
wet = p.mix(1.0, dry, (0.55, 0.55, 0.55), "MULTIPLY")
shown = p.node("CombineColor", p.number("tone"), p.number("tone"), p.number("tone")).outputs[0]
p.put(p.mix(1.0, p.mix(p.number("up"), wet, dry), shown, "MULTIPLY"), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.6
p.body.inputs["Specular IOR Level"].default_value = 0.35
p.body.inputs["Subsurface Weight"].default_value = 0.2  # low sun shines through its thin edges
p.body.inputs["Subsurface Radius"].default_value = (1.0, 0.92, 0.82)
p.body.inputs["Subsurface Scale"].default_value = 0.015
p.put(p.bump(grain.outputs[0], 0.006), p.body.inputs["Normal"])
# what lies under the water is painted on the water itself (below); here it must not stand in the way of the sky
gone, own_ = p.node("BsdfTransparent"), p.node("MixShader")
lies = p.node("SeparateXYZ", p.node("NewGeometry").outputs["Position"]).outputs[2]
p.put(p.sum("GREATER_THAN", p.sum("MULTIPLY", lies, p.sum("SUBTRACT", p.sum("MULTIPLY", p.node("ObjectInfo").outputs["Object Index"], -2.0), -1.0)), 0.0003), own_.inputs[0])
p.put(gone.outputs[0], own_.inputs[1])
p.put(p.body.outputs[0], own_.inputs[2])
p.put(own_.outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
salt.data.materials.append(p.m)
twin.pass_index = 1  # what the still water shows of the ridges: the same ones upside down, seen through it

# ---- the water: what it lets through is the salt below, what it would mirror is left open for the sky itself
# one sheet from the feet to the horizon: where two met there was a black line
out_ = np.r_[rows, 60000.0]
wy, across_ = np.meshgrid(out_, np.linspace(-1, 1, x.shape[1]), indexing="ij")
near_ = desert.sheet("water", across_ * (wy * 0.48 + 1), wy, 0 * wy, [("shoal", np.r_[np.clip((z + 0.019) / 0.020, 0, 1), np.zeros((1, x.shape[1]))]), ("tone", np.r_[tone, np.ones((1, x.shape[1]))])])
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
for e, (at, c) in zip(tone.color_ramp.elements, ((0.35, (0.115, 0.12, 0.12, 1)), (0.65, (0.24, 0.24, 0.235, 1)))):
    e.position, e.color = at, c
link(nodes.new("ShaderNodeNewGeometry").outputs["Position"], patchy.inputs["Vector"])
link(patchy.outputs[0], tone.inputs[0])
shallow, pale = nodes.new("ShaderNodeAttribute"), nodes.new("ShaderNodeMix")
shallow.attribute_name, pale.data_type = "shoal", "RGBA"
link(shallow.outputs["Fac"], pale.inputs[0])
link(tone.outputs[0], pale.inputs[6])
pale.inputs[7].default_value = (0.62, 0.605, 0.575, 1)  # the crust just below the surface
# the photograph's own floor, wet: every grain and dent of it, darker for the water over it
print_, over, lift = nodes.new("ShaderNodeAttribute"), nodes.new("ShaderNodeMix"), nodes.new("ShaderNodeCombineColor")
print_.attribute_name = "tone"
over.data_type, over.blend_type = "RGBA", "MULTIPLY"
over.inputs[0].default_value = 1.0
for k in range(3):
    link(print_.outputs["Fac"], lift.inputs[k])
link(pale.outputs[2], over.inputs[6])
link(lift.outputs[0], over.inputs[7])
link(over.outputs[2], bed.inputs[0])
link(sees.outputs[0], both.inputs[0])
link(bed.outputs[0], both.inputs[1])
link(clear.outputs[0], both.inputs[2])
link(both.outputs[0], end.inputs[0])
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
