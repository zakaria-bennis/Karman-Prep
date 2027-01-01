"""The light before sunrise, the swan's stuffs and the camera (Cycles)."""
import math
import bpy, numpy as np
from mathutils import Matrix, Vector

SC = bpy.context.scene
MADE = []


def add(tree, kind, inputs=None, **values):
    n = tree.nodes.new(kind)
    for k, v in values.items():
        setattr(n, k, v)
    for k, v in (inputs or {}).items():
        if hasattr(v, "is_output"):
            tree.links.new(v, n.inputs[k])
        else:
            n.inputs[k].default_value = v
    return n


def material(name, build):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    o = t.nodes.new("ShaderNodeOutputMaterial")
    t.links.new(build(t), o.inputs[0])
    return m


def math_(t, op, a, b=0.0, c=0.0):
    return add(t, "ShaderNodeMath", {0: a, 1: b, 2: c}, operation=op).outputs[0]


def plume(t):
    """White barbs: they let the light behind them through, more where a feather lies alone. The shaft lets none."""
    uv = add(t, "ShaderNodeAttribute", attribute_name="uv")
    xy = add(t, "ShaderNodeSeparateXYZ", {0: uv.outputs["Vector"]})
    tone = add(t, "ShaderNodeAttribute", attribute_name="tone").outputs["Fac"]
    off = math_(t, "ABSOLUTE", math_(t, "SUBTRACT", xy.outputs[1], 0.5))
    # barbs run out from the shaft toward the tip
    line = math_(t, "MULTIPLY_ADD", off, -1.3, xy.outputs[0])
    wave = add(t, "ShaderNodeTexNoise", {"Vector": add(t, "ShaderNodeCombineXYZ", {0: math_(t, "MULTIPLY", line, 70.0), 1: math_(t, "MULTIPLY", xy.outputs[1], 3.0), 2: math_(t, "MULTIPLY", tone, 37.0)}).outputs[0], "Scale": 1.0, "Detail": 2.0}).outputs[0]
    shaft = add(t, "ShaderNodeMapRange", {0: off, 1: 0.012, 2: 0.045, 3: 1.0, 4: 0.0}).outputs[0]
    bump = add(t, "ShaderNodeBump", {"Strength": 0.35, "Distance": 0.0015, "Height": wave}).outputs[0]
    shade = add(t, "ShaderNodeMapRange", {0: wave, 1: 0.3, 2: 0.7, 3: 0.80, 4: 0.93}).outputs[0]
    col = add(t, "ShaderNodeCombineColor", {0: shade, 1: math_(t, "MULTIPLY", shade, 0.985), 2: math_(t, "MULTIPLY", shade, 0.95)}).outputs[0]
    matte = add(t, "ShaderNodeBsdfDiffuse", {"Color": col, "Normal": bump}).outputs[0]
    clear = add(t, "ShaderNodeBsdfTranslucent", {"Color": col, "Normal": bump}).outputs[0]
    k = math_(t, "MULTIPLY", add(t, "ShaderNodeMapRange", {0: tone, 1: 0.0, 2: 1.0, 3: 0.20, 4: 0.50}).outputs[0], math_(t, "SUBTRACT", 1.0, math_(t, "MULTIPLY", shaft, 0.7)))
    both = add(t, "ShaderNodeMixShader", {0: k, 1: matte, 2: clear}).outputs[0]
    soft = add(t, "ShaderNodeBsdfSheen", {"Color": (0.9, 0.9, 0.95, 1), "Roughness": 0.4}).outputs[0]
    return add(t, "ShaderNodeMixShader", {0: 0.10, 1: both, 2: soft}).outputs[0]


def beak(t):
    uv = add(t, "ShaderNodeAttribute", attribute_name="uv")
    x = add(t, "ShaderNodeSeparateXYZ", {0: uv.outputs["Vector"]}).outputs[0]
    r = add(t, "ShaderNodeValToRGB", {0: x})
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0.10, (0.012, 0.011, 0.012, 1)
    e[1].position, e[1].color = 0.95, (0.03, 0.018, 0.015, 1)
    for p, c in ((0.17, (0.62, 0.17, 0.045, 1)), (0.86, (0.70, 0.22, 0.07, 1))):
        n = e.new(p)
        n.color = c
    return add(t, "ShaderNodeBsdfPrincipled", {"Base Color": r.outputs[0], "Roughness": 0.38}).outputs[0]


def plain(color, rough, coat=0.0):
    return lambda t: add(t, "ShaderNodeBsdfPrincipled", {"Base Color": (*color, 1), "Roughness": rough, "Coat Weight": coat}).outputs[0]


STUFF = {}


def stage(w, h, spp, sun=1.0):
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    r = SC.render
    r.engine = "CYCLES"
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.film_transparent = True
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA"
    r.image_settings.color_depth = "16"
    c = SC.cycles
    c.device, c.samples, c.use_denoising = "CPU", spp, True
    c.use_adaptive_sampling = True
    c.max_bounces, c.diffuse_bounces, c.transmission_bounces = 6, 4, 4
    r.use_persistent_data = False
    SC.view_settings.view_transform = "Standard"
    STUFF.update(white=material("plume", plume), dark=material("dark", plain((0.014, 0.013, 0.015), 0.5)), bill=material("bill", beak), eye=material("eye", plain((0.006, 0.004, 0.004), 0.08, 1.0)))
    # the sky a little before the sun: rose and amber low over the far shore (y ahead), blue everywhere else
    world = bpy.data.worlds.new("dawn")
    SC.world = world
    world.use_nodes = True
    t = world.node_tree
    t.nodes.clear()
    d = add(t, "ShaderNodeSeparateXYZ", {0: add(t, "ShaderNodeTexCoord").outputs["Generated"]})
    up = add(t, "ShaderNodeValToRGB", {0: math_(t, "MULTIPLY_ADD", d.outputs[2], 0.5, 0.5)})
    e = up.color_ramp.elements
    e[0].position, e[0].color = 0.0, (0.035, 0.05, 0.085, 1)
    e[1].position, e[1].color = 1.0, (0.15, 0.18, 0.28, 1)
    for p, col in ((0.49, (0.06, 0.075, 0.12, 1)), (0.52, (0.33, 0.29, 0.34, 1)), (0.66, (0.22, 0.235, 0.33, 1))):
        n = e.new(p)
        n.color = col
    toward = add(t, "ShaderNodeMapRange", {0: d.outputs[1], 1: 0.55, 2: 1.0, 3: 0.0, 4: 1.0}, interpolation_type="SMOOTHSTEP").outputs[0]
    low = add(t, "ShaderNodeMapRange", {0: math_(t, "ABSOLUTE", math_(t, "SUBTRACT", d.outputs[2], 0.04)), 1: 0.0, 2: 0.30, 3: 1.0, 4: 0.0}, interpolation_type="SMOOTHSTEP").outputs[0]
    glow = add(t, "ShaderNodeEmission", {0: (1.0, 0.44, 0.20, 1), 1: math_(t, "MULTIPLY", math_(t, "MULTIPLY", toward, low), 6.0 * sun)}).outputs[0]
    base = add(t, "ShaderNodeEmission", {0: up.outputs[0], 1: 2.1}).outputs[0]
    o = t.nodes.new("ShaderNodeOutputWorld")
    t.links.new(add(t, "ShaderNodeAddShader", {0: base, 1: glow}).outputs[0], o.inputs[0])
    l = bpy.data.lights.new("sun", "SUN")
    l.energy, l.angle, l.color = 7.0 * sun, math.radians(5), (1.0, 0.56, 0.30)
    s = bpy.data.objects.new("sun", l)
    SC.collection.objects.link(s)
    s.rotation_euler = Vector((0.10, -1, -0.10)).to_track_quat("-Z", "Y").to_euler()
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    SC.collection.objects.link(cam)
    SC.camera = cam
    return cam


def clear():
    for o in MADE:
        d = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(d)
    MADE.clear()


def put(name, v, f, uv, tone, mat, at):
    d = bpy.data.meshes.new(name)
    d.vertices.add(len(v))
    d.vertices.foreach_set("co", np.asarray(v, np.float32).ravel())
    d.loops.add(len(f) * 4)
    d.loops.foreach_set("vertex_index", np.asarray(f, np.int32).ravel())
    d.polygons.add(len(f))
    d.polygons.foreach_set("loop_start", np.arange(0, len(f) * 4, 4, dtype=np.int32))
    d.update(calc_edges=True)
    d.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    a = d.attributes.new("uv", "FLOAT_VECTOR", "POINT")
    a.data.foreach_set("vector", np.concatenate([uv, uv[:, :1] * 0], 1).astype(np.float32).ravel())
    a = d.attributes.new("tone", "FLOAT", "POINT")
    a.data.foreach_set("value", tone.astype(np.float32))
    d.materials.append(mat)
    o = bpy.data.objects.new(name, d)
    o.matrix_world = Matrix(at.tolist())
    SC.collection.objects.link(o)
    MADE.append(o)
    return o


def show(parts, at):
    clear()
    for n, p in parts.items():
        put(n, *p, STUFF[n], np.asarray(at))


def camera_around(target, dist, az, el, across):
    """az 0 looks the swan in the face, 90 at its left side; the light always comes from beyond it."""
    cam = SC.camera
    t = Vector(target)
    # turn the swan, not the light: the camera always looks along +y
    rot = Matrix.Translation(t) @ Matrix.Rotation(-math.pi / 2 - az + 0.0, 4, "Z") @ Matrix.Translation(-t)
    for o in MADE:
        o.matrix_world = rot @ o.matrix_world
    cam.location = t + Vector((0, -math.cos(el) * dist, math.sin(el) * dist))
    cam.rotation_euler = (t - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.angle = 2 * math.atan(across / 2 / dist)
    cam.data.clip_end = 1000


def paper(t):
    """Heavy cream paper; the light comes through it a little."""
    tone = add(t, "ShaderNodeAttribute", attribute_name="tone").outputs["Fac"]
    col = add(t, "ShaderNodeMix", {0: tone, 6: (0.86, 0.80, 0.70, 1), 7: (0.95, 0.89, 0.79, 1)}, data_type="RGBA").outputs[2]
    a = add(t, "ShaderNodeBsdfDiffuse", {"Color": col}).outputs[0]
    b = add(t, "ShaderNodeBsdfTranslucent", {"Color": col}).outputs[0]
    return add(t, "ShaderNodeMixShader", {0: 0.22, 1: a, 2: b}).outputs[0]


def water(which):
    """What lies under the water is not seen from above: a holdout just at the water's face hides the belly and the
    paddling feet. For the mirrored picture the same sheet hides what stands above."""
    d = bpy.data.meshes.new("water")
    d.from_pydata([(-400, 0.5, 0), (400, 0.5, 0), (400, 400, 0), (-400, 400, 0)], [], [(0, 1, 2, 3)])
    if "water" not in STUFF:
        STUFF["water"] = material("water", lambda t: add(t, "ShaderNodeHoldout").outputs[0])
    d.materials.append(STUFF["water"])
    o = bpy.data.objects.new("water", d)
    if which == "mirror":
        # the mirrored swan hangs under the water's face: only what is above the face in the mirror is hidden
        o.hide_render = True
    # light passes it as though it were not there
    o.visible_diffuse = o.visible_glossy = o.visible_transmission = o.visible_shadow = False
    SC.collection.objects.link(o)
    MADE.append(o)
