"""The coast: scanned sea cliffs and shore rocks (Poly Haven, CC0) at the water's edge, the open sea beside them.

    python scripts/dev/places/assets.py 2k coastal_cliff_01 coastal_cliff_02 coastal_cliff_04 coast_rocks_02 \
        coast_rocks_03 coast_rocks_05 coast_land_rocks_02 coast_land_rocks_03 belfast_sunset_puresky table_mountain_1_puresky
    python scripts/dev/coast-scene.py day /tmp/day.exr 1920 1200 64 [seconds]
"""
import hashlib
import math
import os
import pickle
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coast_sea as sea  # noqa: E402
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
when = float(sys.argv[6]) if len(sys.argv) > 6 else 0.0
EYE, PITCH, HALF = 3.4, 2.0, 27.0
scene = kit.start()
D = math.radians

SCANS = {}


def put(asset, x, y, turn, size=1.0, z=0.0, flip=False, lean=0.0, tall=1.0):
    """A scan, its foot at the water. `turn`: 0 faces the camera, positive turns it to face right."""
    if asset not in SCANS:
        SCANS[asset] = kit.grab(asset, [f"{asset}_LOD0"])[0]
    o = SCANS[asset].copy()
    o.location = (x, y, z)
    o.rotation_mode = "XYZ"
    o.rotation_euler = (lean, 0, D(turn))
    o.scale = (-size if flip else size, size, size * tall)
    scene.collection.objects.link(o)
    return o


# the cliffs: near on the right, then stepping away along the shore to a headland that closes the view
put("coastal_cliff_02", 23, 27, -66, 1.6, -0.5)
put("coastal_cliff_04", 35, 96, -50, 1.8, -0.5)
put("coastal_cliff_01", 35, 175, -28, 2.1, -0.5)
put("coastal_cliff_02", 26, 262, -10, 2.5, -0.8, flip=True)
put("coastal_cliff_04", 30, 440, -8, 2.8, -1.0, flip=True)
# rocks in the water
put("coast_land_rocks_03", -10.5, 17, 30, 1.7, -1.15)
put("coast_land_rocks_02", 12.5, 21, -50, 1.7, -1.1)
put("coast_rocks_05", 6.2, 12.5, 60, 1.6, -0.75)
put("coast_land_rocks_02", -30, 62, 10, 2.6, -1.7)
put("coast_rocks_05", -20, 40, 200, 3.5, -1.5)
put("coast_rocks_05", 8.5, 44, 130, 4.0, -1.6)
put("coast_rocks_05", -80, 330, 20, 11, -5.0, tall=1.9)
put("coast_rocks_05", -118, 345, 130, 6, -2.5)

# the sea, one point for about every pixel and a half
w = sea.waves()
rows, cols = 1000, 1200
down = np.tan(np.concatenate([np.linspace(D(38), D(3), rows * 2 // 3), np.geomspace(D(3), D(0.012), rows - rows * 2 // 3 + 1)[1:]]))
ahead = EYE / down
side = np.linspace(-1.25, 1.25, cols) * math.tan(D(HALF))
Y, X = np.repeat(ahead[:, None], cols, 1), ahead[:, None] * side[None]
step = np.maximum(np.gradient(ahead)[:, None] * 0.35, np.abs(ahead[:, None]) * 0.0014) * np.ones_like(X)
clouds = []
for o in scene.objects:
    p = np.empty(len(o.data.vertices) * 3, "f4")
    o.data.vertices.foreach_get("co", p)
    p = p.reshape(-1, 3) * np.array(o.scale) @ np.array(o.rotation_euler.to_matrix()).T + np.array(o.location)
    clouds.append(p[p[:, 2] > -0.6].astype("f4"))
high = sea.solid(clouds)
mark = hashlib.sha1(high.tobytes() + w.tobytes() + open(sea.__file__, "rb").read()).hexdigest()[:12]
kept = f"{kit.ASSETS}/foam-{mark}-{when:.3f}.pkl"
if not os.path.exists(kept):
    states, away = sea.foam(high, w, [when])
    pickle.dump((states[0], away), open(kept, "wb"))
state, away = pickle.load(open(kept, "rb"))
near = sea.read(away, X.ravel(), Y.ravel(), 60.0)
calm = 0.45 + 0.55 * np.clip(near / 5, 0, 1)
pts = sea.surface(X.ravel(), Y.ravel(), (step * 2.2).ravel(), calm, w, when, 0.75)
milk = sea.read(state[0], X.ravel(), Y.ravel())
pts[:, 2] += np.clip(milk, 0, 1) * 0.04
open_ = np.clip((near - 4) / 26, 0, 1)  # how far out from the rock: shallow and green, then deep and blue
i = np.arange(X.size).reshape(X.shape)
faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
m = bpy.data.meshes.new("sea")
m.vertices.add(len(pts))
m.vertices.foreach_set("co", pts.ravel())
m.loops.add(faces.size)
m.loops.foreach_set("vertex_index", faces.ravel())
m.polygons.add(len(faces))
m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4))
m.update(calc_edges=True)
m.shade_smooth()
for key, value in (("milk", milk), ("open", open_)):
    m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", value.astype("f4"))
still = np.stack([(X.ravel() - sea.WEST) / (sea.EAST - sea.WEST), (Y.ravel() - sea.SOUTH) / (sea.NORTH - sea.SOUTH)], -1)
m.uv_layers.new(name="still").data.foreach_set("uv", still[faces.ravel()].astype("f4").ravel())


def foam_picture(name, x0, x1, y0, y1, fine):
    """How white the water is, seen from above, as a picture for the renderer: sharper than any mesh."""
    nx, ny = int((x1 - x0) / fine), int((y1 - y0) / fine)
    px, py = np.meshgrid(x0 + (np.arange(nx) + 0.5) * fine, y0 + (np.arange(ny) + 0.5) * fine)
    white = sea.cover(state, WEB, px.ravel(), py.ravel())[0].reshape(ny, nx)
    white[[0, -1]] = 0
    white[:, [0, -1]] = 0
    image = bpy.data.images.new(name, nx, ny, float_buffer=True, is_data=True)
    image.pixels.foreach_set(np.dstack([white] * 3 + [np.ones_like(white)]).astype("f4").ravel())
    return image


WEB = sea.bubbles()
CLOSE = (-14.0, 14.0, 5.0, 25.0)
near_foam, all_foam = foam_picture("near", *CLOSE, 0.008), foam_picture("all", sea.WEST, sea.EAST, sea.SOUTH, sea.NORTH, 0.025)
water = bpy.data.objects.new("sea", m)
scene.collection.objects.link(water)

mat = bpy.data.materials.new("water")
mat.use_nodes = True
N, L = mat.node_tree.nodes, mat.node_tree.links.new
N.clear()
end, glass = N.new("ShaderNodeOutputMaterial"), N.new("ShaderNodeBsdfPrincipled")
glass.inputs["Base Color"].default_value = (1, 1, 1, 1)
glass.inputs["Transmission Weight"].default_value = 1
glass.inputs["IOR"].default_value = 1.333
glass.inputs["Roughness"].default_value = 0.04
clear, path, mix = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeLightPath"), N.new("ShaderNodeMixShader")
deep, some = N.new("ShaderNodeBsdfDiffuse"), N.new("ShaderNodeMixShader")
deep.inputs[0].default_value = (0.010, 0.085, 0.10, 1)
some.inputs[0].default_value = 0.22
L(glass.outputs[0], some.inputs[1])
L(deep.outputs[0], some.inputs[2])
L(path.outputs["Is Shadow Ray"], mix.inputs[0])
# foam: bright, matt, thin at its edges; the water under it is full of air and pale
thick, foamy, place = N.new("ShaderNodeMapRange"), N.new("ShaderNodeMixShader"), N.new("ShaderNodeUVMap")
place.uv_map = "still"
shot, wide = N.new("ShaderNodeMapping"), N.new("ShaderNodeTexImage")
shot.vector_type = "TEXTURE"
W_, H_ = sea.EAST - sea.WEST, sea.NORTH - sea.SOUTH
shot.inputs["Location"].default_value = ((CLOSE[0] - sea.WEST) / W_, (CLOSE[2] - sea.SOUTH) / H_, 0)
shot.inputs["Scale"].default_value = ((CLOSE[1] - CLOSE[0]) / W_, (CLOSE[3] - CLOSE[2]) / H_, 1)
tight = N.new("ShaderNodeTexImage")
wide.image, tight.image = all_foam, near_foam
wide.extension = tight.extension = "CLIP"
froth_ = N.new("ShaderNodeMix")
L(place.outputs[0], wide.inputs[0])
L(place.outputs[0], shot.inputs[0])
L(shot.outputs[0], tight.inputs[0])
L(tight.outputs["Alpha"], froth_.inputs[0])
L(wide.outputs[0], froth_.inputs[2])
L(tight.outputs[0], froth_.inputs[3])
milky = N.new("ShaderNodeAttribute")
milky.attribute_name = "milk"
thick.interpolation_type = "SMOOTHSTEP"
thick.inputs["From Min"].default_value, thick.inputs["From Max"].default_value = 0.05, 0.85
white_ = N.new("ShaderNodeBsdfDiffuse")
white_.inputs[0].default_value = (0.80, 0.83, 0.84, 1)
airy, pale = N.new("ShaderNodeMapRange"), N.new("ShaderNodeMix")
airy.inputs["From Max"].default_value, airy.inputs["To Min"].default_value, airy.inputs["To Max"].default_value = 0.6, 0.20, 0.55
pale.data_type = "RGBA"
pale.inputs[6].default_value, pale.inputs[7].default_value = (0.010, 0.085, 0.10, 1), (0.10, 0.36, 0.36, 1)
L(froth_.outputs[0], thick.inputs["Value"])
L(milky.outputs["Fac"], airy.inputs["Value"])
L(milky.outputs["Fac"], pale.inputs[0])
out_, tint = N.new("ShaderNodeAttribute"), N.new("ShaderNodeMix")
out_.attribute_name = "open"
tint.data_type = "RGBA"
tint.inputs[6].default_value, tint.inputs[7].default_value = (0.012, 0.095, 0.105, 1), (0.007, 0.042, 0.085, 1)
L(out_.outputs["Fac"], tint.inputs[0])
L(tint.outputs[2], pale.inputs[6])
L(pale.outputs[2], deep.inputs[0])
L(airy.outputs[0], some.inputs[0])
L(thick.outputs[0], foamy.inputs[0])
L(some.outputs[0], foamy.inputs[1])
L(white_.outputs[0], foamy.inputs[2])
L(foamy.outputs[0], mix.inputs[1])
L(clear.outputs[0], mix.inputs[2])
L(mix.outputs[0], end.inputs[0])
soak = N.new("ShaderNodeVolumeAbsorption")
soak.inputs[0].default_value = (0.10, 0.80, 0.86, 1)
soak.inputs[1].default_value = 0.30
L(soak.outputs[0], end.inputs[1])
water.data.materials.append(mat)



def wet(material):
    """Rock near the water is dark and shines."""
    nodes, link = material.node_tree.nodes, material.node_tree.links.new
    skin = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    spot, split, rag, height, dark, sheen = (nodes.new("ShaderNode" + k) for k in ("NewGeometry", "SeparateXYZ", "TexNoise", "MapRange", "Mix", "Mix"))
    rag.inputs["Scale"].default_value = 0.7
    add = nodes.new("ShaderNodeMath")
    add.operation = "MULTIPLY_ADD"
    add.inputs[1].default_value = -1.6
    link(spot.outputs["Position"], split.inputs[0])
    link(spot.outputs["Position"], rag.inputs["Vector"])
    link(rag.outputs[0], add.inputs[0])
    link(split.outputs["Z"], add.inputs[2])
    height.inputs["From Min"].default_value, height.inputs["From Max"].default_value = 0.0, 0.9
    link(add.outputs[0], height.inputs["Value"])
    dark.data_type = "RGBA"
    dark.blend_type = "MULTIPLY"
    base = skin.inputs["Base Color"].links[0].from_socket
    how = nodes.new("ShaderNodeMath")
    how.operation = "SUBTRACT"
    how.inputs[0].default_value = 1
    link(height.outputs[0], how.inputs[1])
    link(how.outputs[0], dark.inputs[0])
    link(base, dark.inputs[6])
    dark.inputs[7].default_value = (0.30, 0.29, 0.28, 1)
    link(dark.outputs[2], skin.inputs["Base Color"])
    link(how.outputs[0], sheen.inputs[0])
    if skin.inputs["Roughness"].links:
        link(skin.inputs["Roughness"].links[0].from_socket, sheen.inputs[2])
    else:
        sheen.inputs[2].default_value = 0.8
    sheen.inputs[3].default_value = 0.22
    link(sheen.outputs[0], skin.inputs["Roughness"])


for o in SCANS.values():
    for skin_ in o.data.materials:
        wet(skin_)

bed = kit.mesh("bed", [(-9000, -50, -5), (9000, -50, -5), (9000, 40000, -9), (-9000, 40000, -9)], [(0, 1, 2, 3)])
sand = bpy.data.materials.new("bed")
sand.use_nodes = True
sand.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.16, 0.20, 0.17, 1)
bed.data.materials.append(sand)

if light == "night":
    kit.sky("belfast_sunset_puresky", 12, 2.5, 0.35, (1, 0.45, 0.2), 0.20)
else:
    kit.sky("table_mountain_1_puresky", 46, 28, 7.5, (1, 0.9, 0.76), 1.1)
    bpy.data.objects["sun"].rotation_euler[2] = D(66) + math.pi  # a little further round, onto the cliffs
photo = next(i for i in bpy.data.images if i.filepath.endswith(".hdr"))
pix = np.array(photo.pixels[:], "f4")
photo.pixels.foreach_set(np.minimum(pix, 30.0 if light == "day" else 60.0))  # the lamp is the sun
scene.render.use_persistent_data = True
kit.render(out, width, height, samples, EYE, PITCH, HALF)
