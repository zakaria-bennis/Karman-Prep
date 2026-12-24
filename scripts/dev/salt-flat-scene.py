"""The salt flat after rain: a finger's depth of water over an endless plain of salt, and the whole evening sky in it twice.
The hills on the horizon are measured (Salar de Uyuni, Bolivia); the salt with its six-sided ridges is made here. The
water is see-through as far as it reflects, so that the very sky of the picture can be laid behind it upside down
(PLACE_MIRROR in deserts-plate.py). public/places/salt-flat/CREDITS.md names what it is made of.

    python scripts/dev/deserts-kit.py land salt-flat
    python scripts/dev/places/assets.py 2k kloppenheim_06_puresky rogland_moonlit_night
    for l in day night; do python scripts/dev/salt-flat-scene.py $l /tmp/salt/salt-flat-$l.exr 2560 1600 192; done
    PLACE_MIRROR=1 PLACE_SKY=<16k kloppenheim_06_puresky.hdr>:71:0.5:0.4 PLACE_STARS=-20.15:276:6:0.02:60 \\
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
rows = np.r_[np.geomspace(3.5, 60, int(1500 * fine)), np.geomspace(60.5, 3000, int(300 * fine))]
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
tall = 0.030 + 0.016 * noise(2.4, 200)  # a ridge breaks off, dips below the water and comes up again
z += np.maximum(tall, 0) * np.exp(-((seam / 0.085) ** 2)) * (1 + 0.45 * noise(0.16, 50))
z += 0.007 * np.exp(-((seam / 0.32) ** 2))
grit = 0.0016 * noise(0.07, 90) + 0.0010 * noise(0.03, 10)
z += grit * np.clip((26 - y) / 12, 0, 1)
z = z - 0.030 * np.clip((y - 9) / 30, 0, 1) ** 0.8  # farther out it all lies under
salt = desert.sheet("salt", x, y, z, [("up", np.clip((z + 0.004) / 0.012, 0, 1))])
p = desert.Paint("salt")
grain = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value, grain.inputs["Roughness"].default_value = 45.0, 6.0, 0.7
dry = p.ramp(grain.outputs[0], (0.35, (0.66, 0.645, 0.62)), (0.62, (0.86, 0.855, 0.84)))
wet = p.ramp(grain.outputs[0], (0.35, (0.30, 0.30, 0.295)), (0.62, (0.43, 0.43, 0.42)))
p.put(p.mix(p.number("up"), wet, dry), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.55
p.body.inputs["Specular IOR Level"].default_value = 0.4
p.put(p.bump(grain.outputs[0], 0.004), p.body.inputs["Normal"])
# what lies under the water is painted on the water itself (below); here it must not stand in the way of the sky
gone, own_ = p.node("BsdfTransparent"), p.node("MixShader")
lies = p.node("SeparateXYZ", p.node("NewGeometry").outputs["Position"]).outputs[2]
p.put(p.sum("GREATER_THAN", lies, -0.0015), own_.inputs[0])
p.put(gone.outputs[0], own_.inputs[1])
p.put(p.body.outputs[0], own_.inputs[2])
p.put(own_.outputs[0], next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
salt.data.materials.append(p.m)

# ---- the water: what it lets through is the salt below, what it would mirror is left open for the sky itself
far = desert.sheet("water", *np.meshgrid(np.array([-70000.0, 70000.0]), np.array([0.5, 60000.0])), np.zeros((2, 2)))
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
link(tone.outputs[0], bed.inputs[0])
link(sees.outputs[0], both.inputs[0])
link(bed.outputs[0], both.inputs[1])
link(clear.outputs[0], both.inputs[2])
link(both.outputs[0], end.inputs[0])
far.data.materials.append(w)

# ---- the hills far off (the water shows them too: PLACE_MIRROR)
hy, across = np.meshgrid(np.geomspace(9000, 95000, 1100), np.linspace(-1, 1, 1500), indexing="ij")
hx = across * hy * 0.48
hz = land.at(hx, hy)
hz = hz - (hy / 1000) ** 2 * 0.067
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
    desert.sky("kloppenheim_06_puresky", 30, 6, 4.0, (1, 0.62, 0.34), 0.7, soft=0.012)
bpy.context.view_layer.pass_alpha_threshold = 0.0  # the water has its own distance, however clear it is
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
