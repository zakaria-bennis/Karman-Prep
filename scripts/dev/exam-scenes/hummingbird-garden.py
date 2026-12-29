"""The garden behind the hummingbird: real plants, scanned (Poly Haven, CC0), standing out of focus as a long lens shows
them, by day and at the blue hour. Run from the repository with Blender's Python:
  python scripts/dev/exam-scenes/hummingbird-garden.py <folder with the scans, one folder each, glTF 1k, its alpha
  picture beside it as alpha.png> <out> [samples] [day] [night]
Scans: periwinkle_plant, flower_gazania, fern_02, celandine_01."""
import math
import random
import sys

import bpy
from mathutils import Matrix, Vector

SCANS, OUT = sys.argv[1], sys.argv[2]
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
kinds = {}
for name in ("periwinkle_plant", "flower_gazania", "fern_02", "celandine_01"):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f"{SCANS}/{name}/{name}.gltf")
    made = [o for o in set(bpy.data.objects) - before if o.type == "MESH"]
    kinds[name] = sorted(made, key=lambda o: o.name)
    # the scans' leaves are flat cards: their alpha picture cuts them out
    cut = bpy.data.images.load(f"{SCANS}/{name}/alpha.png")
    cut.colorspace_settings.name = "Non-Color"
    for mat in {slot.material for one in made for slot in one.material_slots}:
        tree = mat.node_tree
        shader = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
        picture = tree.nodes.new("ShaderNodeTexImage")
        picture.image = cut
        tree.links.new(picture.outputs[0], shader.inputs["Alpha"])
        shader.inputs["Metallic"].default_value = 0
        for link in list(shader.inputs["Metallic"].links):
            tree.links.remove(link)
        # light comes through leaves and petals
        if shader.inputs["Base Color"].links:
            through = tree.nodes.new("ShaderNodeBsdfTranslucent")
            tree.links.new(shader.inputs["Base Color"].links[0].from_socket, through.inputs[0])
            clear = tree.nodes.new("ShaderNodeBsdfTransparent")
            gone = tree.nodes.new("ShaderNodeMixShader")
            tree.links.new(picture.outputs[0], gone.inputs[0])
            tree.links.new(clear.outputs[0], gone.inputs[1])
            tree.links.new(through.outputs[0], gone.inputs[2])
            both = tree.nodes.new("ShaderNodeMixShader")
            both.inputs[0].default_value = 0.4
            tree.links.new(shader.outputs[0], both.inputs[1])
            tree.links.new(gone.outputs[0], both.inputs[2])
            out = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
            tree.links.new(both.outputs[0], out.inputs[0])
    for one in made:
        size = max(one.dimensions)
        print(name, one.name, [round(v, 2) for v in one.dimensions], len(one.data.polygons))
        one["size"] = size
        scene.collection.objects.unlink(one) if one.name in scene.collection.objects else None
        one.parent = None


def plant(name, tall, at, lean=0.25):
    one = random.choice(kinds[name])
    made = bpy.data.objects.new(name, one.data)
    k = tall / one["size"]
    turn = Matrix.Rotation(random.random() * 6.28, 4, "Z") @ Matrix.Rotation(lean * (random.random() - 0.3), 4, "X")
    made.matrix_world = Matrix.Translation(at) @ turn @ Matrix.Scale(k, 4)
    scene.collection.objects.link(made)


# the camera looks along +Y; lengths in centimeters; the strip it sees is 60 wide
for i in range(900):
    deep = random.uniform(0, 40)
    x = random.uniform(-40, 40) * (1 + deep / 90)
    foot = -13 + deep * 0.55
    name = random.choices(("periwinkle_plant", "flower_gazania", "fern_02", "celandine_01"), (4, 3, 2.2, 2))[0]
    plant(name, {"fern_02": 13, "flower_gazania": 5, "periwinkle_plant": 7.5, "celandine_01": 5}[name] * random.uniform(0.75, 1.25), (x, deep, foot + random.uniform(-3, 3)))
eye = bpy.data.cameras.new("eye")
eye.lens, eye.sensor_width = 85, 36
camera = bpy.data.objects.new("eye", eye)
away = 60 * 85 / 36
camera.matrix_world = Matrix.Translation((0, -away, 3)) @ Matrix.Rotation(math.radians(89), 4, "X")
scene.collection.objects.link(camera)
scene.camera = camera
eye.clip_end = 2000
eye.dof.use_dof = True
eye.dof.focus_distance = away - 42
eye.dof.aperture_fstop = 0.085 / 4.6
scene.world = bpy.data.worlds.new("air")
scene.world.use_nodes = True
air = scene.world.node_tree.nodes["Background"]
scene.render.engine = "CYCLES"
scene.cycles.samples = int(sys.argv[3]) if len(sys.argv) > 3 else 64
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.cycles.transparent_max_bounces = 16
scene.render.threads_mode, scene.render.threads = "FIXED", 2
scene.render.resolution_x, scene.render.resolution_y = 1024, 272
scene.view_settings.view_transform = "Standard"


def lamp(at, power, color, size):
    data = bpy.data.lights.new("lamp", "AREA")
    data.energy, data.color, data.size = power, color, size
    made = bpy.data.objects.new("lamp", data)
    spot = Vector(at)
    made.matrix_world = Matrix.Translation(spot) @ (spot - Vector((0, 15, 0))).to_track_quat("Z", "Y").to_matrix().to_4x4()
    scene.collection.objects.link(made)
    return made


for light in sys.argv[4:] or ("day", "night"):
    if light == "day":
        air.inputs[0].default_value, air.inputs[1].default_value = (0.80, 0.93, 0.98, 1), 1.0
        lamps = [lamp((-90, 110, 130), 2.6e6, (1.0, 0.93, 0.78), 30), lamp((60, -120, 90), 1.6e6, (1.0, 0.97, 0.90), 60)]
    else:
        air.inputs[0].default_value, air.inputs[1].default_value = (0.05, 0.10, 0.23, 1), 1.1
        lamps = [lamp((70, 60, 25), 2.6e5, (1.0, 0.62, 0.30), 12), lamp((-50, 90, 60), 3.0e5, (0.35, 0.55, 1.0), 40)]
    scene.render.filepath = f"{OUT}/garden-{light}.png"
    bpy.ops.render.render(write_still=True)
    for one in lamps:
        bpy.data.objects.remove(one)
