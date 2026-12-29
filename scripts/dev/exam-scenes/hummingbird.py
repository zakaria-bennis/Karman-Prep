"""The hummingbird's trumpet honeysuckle, modelled here and rendered by day and by night, in the bird's own light.
Run from the repository with Blender's Python: python scripts/dev/exam-scenes/hummingbird.py <scratch folder> [size]
Then hummingbird-garden.py makes the web pictures and the garden behind."""
import math
import random
import sys

import bpy
from mathutils import Matrix, Vector

OUT = sys.argv[1]
SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 960
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def material(name, build):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes["Principled BSDF"]
    build(tree, shader)
    return mat


def node(tree, kind, **values):
    made = tree.nodes.new(kind)
    for key, value in values.items():
        setattr(made, key, value)
    return made


def ramp(tree, source, stops):
    made = node(tree, "ShaderNodeValToRGB")
    band = made.color_ramp
    while len(band.elements) < len(stops):
        band.elements.new(0.5)
    for element, (at, color) in zip(band.elements, stops):
        element.position, element.color = at, (*color, 1)
    tree.links.new(source, made.inputs[0])
    return made


def petal(tree, shader):
    """Coral outside and gold inside, with fine veins down its length, waxy, and thin enough for light to come through."""
    uv = node(tree, "ShaderNodeUVMap")
    split = node(tree, "ShaderNodeSeparateXYZ")
    tree.links.new(uv.outputs[0], split.inputs[0])
    outside = ramp(tree, split.outputs[1], [(0.0, (0.62, 0.20, 0.13)), (0.3, (0.70, 0.13, 0.12)), (0.75, (0.80, 0.20, 0.17)), (1.0, (0.88, 0.40, 0.32))])
    inside = ramp(tree, split.outputs[1], [(0.0, (0.80, 0.52, 0.20)), (0.7, (0.92, 0.62, 0.30)), (0.86, (0.93, 0.50, 0.32)), (1.0, (0.90, 0.36, 0.29))])
    side = node(tree, "ShaderNodeNewGeometry")
    both = node(tree, "ShaderNodeMix", data_type="RGBA")
    tree.links.new(side.outputs["Backfacing"], both.inputs["Factor"])
    tree.links.new(outside.outputs[0], both.inputs[6])
    tree.links.new(inside.outputs[0], both.inputs[7])
    veins = node(tree, "ShaderNodeTexNoise")
    veins.inputs["Scale"].default_value = 1.0
    veins.inputs["Detail"].default_value = 6
    stretch = node(tree, "ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (70, 3.0, 1)
    tree.links.new(uv.outputs[0], stretch.inputs[0])
    tree.links.new(stretch.outputs[0], veins.inputs["Vector"])
    tone = ramp(tree, veins.outputs[0], [(0.3, (0.80, 0.80, 0.80)), (0.7, (1.06, 1.05, 1.04))])
    times = node(tree, "ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
    times.inputs["Factor"].default_value = 1
    tree.links.new(both.outputs[2], times.inputs[6])
    tree.links.new(tone.outputs[0], times.inputs[7])
    tree.links.new(times.outputs[2], shader.inputs["Base Color"])
    bump = node(tree, "ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.02
    tree.links.new(veins.outputs[0], bump.inputs["Height"])
    tree.links.new(bump.outputs[0], shader.inputs["Normal"])
    shader.inputs["Roughness"].default_value = 0.62
    shader.inputs["Sheen Weight"].default_value = 0.5
    through = node(tree, "ShaderNodeBsdfTranslucent")
    tree.links.new(times.outputs[2], through.inputs[0])
    join = node(tree, "ShaderNodeMixShader")
    join.inputs[0].default_value = 0.52
    tree.links.new(shader.outputs[0], join.inputs[1])
    tree.links.new(through.outputs[0], join.inputs[2])
    tree.links.new(join.outputs[0], tree.nodes["Material Output"].inputs[0])


def plain(color, rough=0.5, through=0.0, fine=8.0):
    def build(tree, shader):
        noise = node(tree, "ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = fine
        noise.inputs["Detail"].default_value = 6
        tone = ramp(tree, noise.outputs[0], [(0.3, tuple(v * 0.6 for v in color)), (0.7, tuple(min(1, v * 1.25) for v in color))])
        tree.links.new(tone.outputs[0], shader.inputs["Base Color"])
        shader.inputs["Roughness"].default_value = rough
        if through:
            glow = node(tree, "ShaderNodeBsdfTranslucent")
            tree.links.new(tone.outputs[0], glow.inputs[0])
            join = node(tree, "ShaderNodeMixShader")
            join.inputs[0].default_value = through
            tree.links.new(shader.outputs[0], join.inputs[1])
            tree.links.new(glow.outputs[0], join.inputs[2])
            tree.links.new(join.outputs[0], tree.nodes["Material Output"].inputs[0])

    return build


PETAL = material("petal", petal)
GREEN = material("green", plain((0.10, 0.20, 0.06), 0.45, 0.2))
LEAF = material("leaf", plain((0.075, 0.17, 0.055), 0.5, 0.3, 5))
GOLD = material("gold", plain((0.85, 0.50, 0.08), 0.8, 0, 40))
THREAD = material("thread", plain((0.85, 0.60, 0.25), 0.5, 0.3))


def mesh(name, points, faces, mat, uvs=None, levels=1):
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(p) for p in points], [], faces)
    if uvs:
        layer = data.uv_layers.new()
        for loop in data.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    for face in data.polygons:
        face.use_smooth = True
    data.materials.append(mat)
    made = bpy.data.objects.new(name, data)
    scene.collection.objects.link(made)
    if levels:
        fine = made.modifiers.new("fine", "SUBSURF")
        fine.levels = fine.render_levels = levels
    return made


def path(start, way, long, droop, steps):
    """Points along a tube that starts one way and bends by its weight, with the way it runs at each."""
    points, at, now = [], Vector(start), Vector(way).normalized()
    for i in range(steps + 1):
        points.append((at.copy(), now.copy()))
        at += now * long / steps
        now = (now + Vector((0, -droop / steps, 0))).normalized()
    return points


def tube(name, points, radius, mat, round_=12):
    rings, faces = [], []
    for i, (at, way) in enumerate(points):
        side = way.cross(Vector((0, 0, 1))).normalized()
        over = side.cross(way)
        r = radius(i / (len(points) - 1))
        rings += [at + (side * math.cos(a) + over * math.sin(a)) * r for a in (2 * math.pi * k / round_ for k in range(round_))]
    for i in range(len(points) - 1):
        for k in range(round_):
            a, b = i * round_ + k, i * round_ + (k + 1) % round_
            faces.append((a, b, b + round_, a + round_))
    return mesh(name, rings, faces, mat)


def ease(a, b, x):
    k = min(1, max(0, (x - a) / (b - a)))
    return k * k * (3 - 2 * k)


def trumpet(start, way, long, open_, droop=0.35):
    """A flower: a long tube that widens to its mouth and turns out into five lobes; `open_` 0 is a bud."""
    steps, round_ = 26, 60
    line = path(start, way, long, droop, steps)
    points, uvs, faces = [], [], []
    turn = random.random() * 6
    for i, (at, run) in enumerate(line):
        s = i / steps
        side = run.cross(Vector((0, 0, 1))).normalized()
        over = side.cross(run)
        r = 0.115 + 0.03 * math.sin(s * 5) + (0.22 if open_ else 0.10) * ease(0.35, 1.0, s) ** 1.6
        if not open_:
            r *= math.sqrt(max(0.0, 1 - ease(0.72, 1.0, s) ** 2)) + 0.02
        for k in range(round_):
            a = 2 * math.pi * k / round_
            rib = 1 + 0.035 * math.cos(5 * a + turn) * ease(0.2, 0.9, s)
            points.append(at + (side * math.cos(a) + over * math.sin(a)) * r * rib)
            uvs.append((k / round_, 0.82 * s))
    if open_:
        at, run = line[-1]
        side = run.cross(Vector((0, 0, 1))).normalized()
        over = side.cross(run)
        for j in range(1, 11):
            f = j / 10
            for k in range(round_):
                a = 2 * math.pi * k / round_
                lobe = abs(math.cos(2.5 * a + turn / 2)) ** 0.55
                wave = 0.03 * math.sin(3 * a + turn * 3) + 0.02 * math.sin(7 * a + turn)
                out_ = (0.60 * open_) * f * lobe
                bend = 0.30 * math.sin(f * 2.3) * lobe - 0.42 * open_ * f * f * lobe
                cup = 0.05 * f * abs(math.sin(2.5 * a + turn / 2)) * lobe
                ring = 0.335 + 0.03 * math.cos(5 * a + turn)
                points.append(at + (side * math.cos(a) + over * math.sin(a)) * (ring + out_) + run * (bend + wave * f + cup))
                uvs.append((k / round_, 0.82 + 0.18 * f * lobe))
    rows = len(points) // round_
    for i in range(rows - 1):
        for k in range(round_):
            a, b = i * round_ + k, i * round_ + (k + 1) % round_
            faces.append((a, a + round_, b + round_, b))
    mesh("trumpet", points, faces, PETAL, uvs)
    tube("cup", line[:3], lambda s: 0.15 * (1 - 0.35 * s), GREEN)
    if open_:
        at, run = line[-1]
        side = run.cross(Vector((0, 0, 1))).normalized()
        over = side.cross(run)
        for k in range(5):
            a = k * 1.257 + turn
            off = side * math.cos(a) + over * math.sin(a)
            thread = path(at - run * 0.4 + off * 0.12, run + off * 0.16, 0.95 + 0.15 * random.random(), 0.25, 8)
            tube("thread", thread, lambda s: 0.012, THREAD, 6)
            end, way_ = thread[-1]
            tube("anther", path(end - over * 0.07, over + way_ * 0.4, 0.16, 0, 5), lambda s: 0.030 * math.sin(math.pi * min(0.97, max(0.05, s))) + 0.004, GOLD, 8)


def leaf(start, way, up, long, wide):
    way, up = Vector(way).normalized(), Vector(up).normalized()
    side = way.cross(up).normalized()
    points, faces, uvs = [], [], []
    for i in range(15):
        s = i / 14
        w = wide * math.sin(math.pi * min(1, s * 0.94 + 0.03)) ** 0.75
        for k in range(9):
            q = k / 4 - 1
            lift = 0.16 * wide * abs(q) + 0.02 * math.sin(s * 14 + q * 3) - 0.35 * long * s * s * 0.5
            points.append(Vector(start) + way * long * s + side * w * q + up * lift)
            uvs.append((q, s))
    for i in range(14):
        for k in range(8):
            a = i * 9 + k
            faces.append((a, a + 1, a + 10, a + 9))
    mesh("leaf", points, faces, LEAF, uvs)


# the cluster: it hangs from the right; one flower stands open toward the bird
MOUTH = Vector((0, 0, 0))
heart = Vector((3.45, 0.75, -0.25))
first = MOUTH + Vector((0.05, -0.12, 0)) - heart
trumpet(heart, (first.x, first.y + 0.62, first.z), first.length, 1.0, 0.42)
for way, long, open_ in [
    ((-0.62, -0.78, 0.25), 3.0, 0.95),
    ((-0.78, 0.60, -0.45), 2.7, 0.85),
    ((0.10, -1.0, -0.35), 2.7, 0.9),
    ((-0.30, 0.95, 0.2), 2.0, 0),
    ((0.45, -0.72, 0.4), 2.2, 0),
    ((0.35, 0.9, -0.3), 2.3, 0),
]:
    trumpet(heart + Vector(way).normalized() * 0.12, way, long, open_, 0.4)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.21, location=heart)
bpy.context.object.data.materials.append(GREEN)
bpy.ops.object.shade_smooth()
stem = path(heart + Vector((-0.1, -0.05, 0)), (0.75, 0.55, -0.2), 5.5, -0.35, 14)
tube("stem", stem, lambda s: 0.085 + 0.03 * s, GREEN)
at, run = stem[6]
leaf(at, (-0.3, 0.9, 0.35), (-0.5, -0.1, 0.8), 2.7, 0.85)
leaf(at, (0.75, -0.75, 0.35), (0.2, 0.45, 0.85), 2.9, 0.9)

# the bird's camera sees no perspective; the mouth is in focus, what lies deeper is soft
eye = bpy.data.cameras.new("eye")
eye.type = "PERSP"
eye.lens = 200
eye.sensor_width = 36
camera = bpy.data.objects.new("eye", eye)
scene.collection.objects.link(camera)
WIDE, TALL = 10.0, 6.2
away = WIDE * eye.lens / eye.sensor_width
# the mouth stands at 0.1128, 0.563 of the picture
camera.location = ((0.5 - 0.1128) * WIDE, (0.5 - 0.563) * TALL, away)
eye.dof.use_dof = True
eye.dof.focus_distance = away
eye.dof.aperture_fstop = 0.26
scene.camera = camera


def lamp(way, power, color, size):
    data = bpy.data.lights.new("lamp", "AREA")
    data.energy, data.color, data.size = power, color, size
    made = bpy.data.objects.new("lamp", data)
    spot = Vector(way).normalized() * 14 + Vector((2, 0, 0))
    made.matrix_world = Matrix.Translation(spot) @ (spot - Vector((2, 0, 0))).to_track_quat("Z", "Y").to_matrix().to_4x4()
    scene.collection.objects.link(made)
    return made


world = bpy.data.worlds.new("air")
scene.world = world
world.use_nodes = True
air = world.node_tree.nodes["Background"]
scene.render.engine = "CYCLES"
scene.cycles.samples = 64
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.render.threads_mode = "FIXED"
scene.render.threads = 2
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = SIZE, round(SIZE * TALL / WIDE)
scene.view_settings.view_transform = "Standard"
scene.render.image_settings.color_mode = "RGBA"
for light in ("night", "day"):
    # large soft lights, and most of the light from behind, so the tubes glow
    if light == "night":
        air.inputs[0].default_value, air.inputs[1].default_value = (0.13, 0.19, 0.34, 1), 0.60
        lamps = [lamp((0.55, 0.38, 0.80), 900, (1.0, 0.78, 0.56), 9), lamp((-0.35, 0.8, -0.75), 1500, (1.0, 0.70, 0.46), 9)]
    else:
        air.inputs[0].default_value, air.inputs[1].default_value = (0.78, 0.88, 1.0, 1), 1.0
        lamps = [lamp((0.4, 0.72, 0.62), 1100, (1.0, 0.95, 0.86), 9), lamp((-0.35, 0.8, -0.8), 3000, (1.0, 0.94, 0.80), 8)]
    scene.render.filepath = f"{OUT}/flower-{light}.png"
    bpy.ops.render.render(write_still=True)
    for one in lamps:
        bpy.data.objects.remove(one)
