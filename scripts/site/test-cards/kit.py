"""Shared pieces for the two card pictures: materials, turned shapes, rounded boxes, light and render."""
import bpy, math, random, os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../../.."))
OUT = os.environ.get("OUT", "/tmp")


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def rgb(h):
    h = h.lstrip("#")
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4) for x in c) + (1,)


def mat(name, color, rough=0.5, metal=0.0, bump=0.0, scale=40.0, vary=0.0, coat=0.0, stretch=None, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Sheen Weight"].default_value = sheen
    if bump or vary:
        co = n.new("ShaderNodeTexCoord")
        mp = n.new("ShaderNodeMapping")
        if stretch:
            mp.inputs["Scale"].default_value = stretch
        l.new(co.outputs["Object"], mp.inputs["Vector"])
        t = n.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value = scale
        t.inputs["Detail"].default_value = 6
        l.new(mp.outputs["Vector"], t.inputs["Vector"])
        if bump:
            bp = n.new("ShaderNodeBump")
            bp.inputs["Strength"].default_value = bump
            bp.inputs["Distance"].default_value = 0.02
            l.new(t.outputs["Fac"], bp.inputs["Height"])
            l.new(bp.outputs["Normal"], b.inputs["Normal"])
        if vary:
            r = n.new("ShaderNodeValToRGB")
            base = rgb(color)
            r.color_ramp.elements[0].position = 0.3
            r.color_ramp.elements[1].position = 0.7
            r.color_ramp.elements[0].color = tuple(x * (1 - vary) for x in base[:3]) + (1,)
            r.color_ramp.elements[1].color = tuple(min(1, x * (1 + vary)) for x in base[:3]) + (1,)
            l.new(t.outputs["Fac"], r.inputs["Fac"])
            l.new(r.outputs["Color"], b.inputs["Base Color"])
    return m


def image_mat(name, path, glow=0.0, rough=0.6):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    t = n.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(path)
    b.inputs["Roughness"].default_value = rough
    if glow:
        b.inputs["Base Color"].default_value = (0, 0, 0, 1)
        l.new(t.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = glow
        b.inputs["Specular IOR Level"].default_value = 0.2
    else:
        l.new(t.outputs["Color"], b.inputs["Base Color"])
    return m


def glass(name="glass", tint="#ffffff", mixed=0.07):
    """A thin clear cover: mostly see-through, with a soft reflection on top."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out = n.new("ShaderNodeOutputMaterial")
    tr = n.new("ShaderNodeBsdfTransparent")
    tr.inputs["Color"].default_value = rgb(tint)
    gl = n.new("ShaderNodeBsdfGlossy")
    gl.inputs["Roughness"].default_value = 0.03
    fr = n.new("ShaderNodeFresnel")
    fr.inputs["IOR"].default_value = 1.35
    mx = n.new("ShaderNodeMixShader")
    l.new(fr.outputs[0], mx.inputs[0])
    l.new(tr.outputs[0], mx.inputs[1])
    l.new(gl.outputs[0], mx.inputs[2])
    l.new(mx.outputs[0], out.inputs[0])
    return m


def blurred(hour, sigma):
    """The site's own valley, softened as a lens would, so it sits far behind the scene."""
    import numpy as np

    src = bpy.data.images.load(f"{ROOT}/public/valley/still-{hour}.webp")
    w, h = src.size
    px = np.array(src.pixels[:], dtype=np.float32).reshape(h, w, 4)
    k = np.exp(-0.5 * (np.arange(-3 * int(sigma + 1), 3 * int(sigma + 1) + 1) / sigma) ** 2)
    k /= k.sum()
    r = len(k) // 2
    for axis in (0, 1):
        pad = [(0, 0)] * 3
        pad[axis] = (r, r)
        wide = np.pad(px, pad, mode="edge")
        px = sum(np.take(wide, range(i, i + px.shape[axis]), axis=axis) * v for i, v in enumerate(k))
    img = bpy.data.images.new(f"back-{hour}", w, h)
    img.pixels = px.ravel()
    path = f"{OUT}/back-{hour}.png"
    img.filepath_raw, img.file_format = path, "PNG"
    img.save()
    return path


def link(name, mesh, m=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    if m:
        mesh.materials.append(m)
    o.location, o.rotation_euler = loc, rot
    if parent:
        o.parent = parent
    return o


def smooth(o, angle=35):
    for f in o.data.polygons:
        f.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(angle))


def lathe(name, profile, m, parent=None, seg=128, loc=(0, 0, 0), rot=(0, 0, 0), flute=None):
    """Turn a list of (radius, height) round the z axis, as a lathe does. flute=(count, depth) cuts grooves."""
    v, f = [], []
    k = len(profile)
    for s in range(seg):
        a = 2 * math.pi * s / seg
        for r, z in profile:
            q = r
            if flute and r > flute[2]:
                q = r - flute[1] * (0.5 + 0.5 * math.cos(a * flute[0]))
            v.append((q * math.cos(a), q * math.sin(a), z))
    for s in range(seg):
        t = (s + 1) % seg
        for i in range(k - 1):
            f.append((s * k + i, t * k + i, t * k + i + 1, s * k + i + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    me.validate()
    o = link(name, me, m, parent, loc, rot)
    smooth(o)
    return o


def box(name, size, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), r=0.02, corner=None, seg=4):
    """A box with rounded edges; corner rounds the four upright edges further."""
    x, y, z = (s / 2 for s in size)
    c = corner or 0
    pts = []
    if c:
        for cx, cy, a0 in ((x - c, y - c, 0), (-x + c, y - c, 90), (-x + c, -y + c, 180), (x - c, -y + c, 270)):
            for i in range(13):
                a = math.radians(a0 + i * 7.5)
                pts.append((cx + c * math.cos(a), cy + c * math.sin(a)))
    else:
        pts = [(x, y), (-x, y), (-x, -y), (x, -y)]
    k = len(pts)
    v = [(p[0], p[1], -z) for p in pts] + [(p[0], p[1], z) for p in pts]
    f = [tuple(range(k - 1, -1, -1)), tuple(range(k, 2 * k))]
    f += [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    o = link(name, me, m, parent, loc, rot)
    if r:
        b = o.modifiers.new("b", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = r, seg, "ANGLE", math.radians(40)
    smooth(o)
    return o


def sheet(name, w, h, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), curl=0.0, n=24):
    """A flat picture or a page; curl lifts one corner as paper does."""
    v, f, uv = [], [], []
    for j in range(n + 1):
        for i in range(n + 1):
            u, t = i / n, j / n
            lift = curl * max(0, u + t - 1.15) ** 2 + curl * 0.35 * max(0, 0.3 - u) ** 2
            v.append(((u - 0.5) * w, (t - 0.5) * h, lift))
            uv.append((u, t))
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i
            f.append((a, a + 1, a + n + 2, a + n + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    lay = me.uv_layers.new()
    for lp in me.loops:
        lay.data[lp.index].uv = uv[lp.vertex_index]
    o = link(name, me, m, parent, loc, rot)
    smooth(o)
    return o


def tube(name, pts, radius, m, parent=None, closed=False):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth, cu.bevel_resolution, cu.resolution_u = radius, 6, 16
    sp = cu.splines.new("NURBS")
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*q, 1)
    sp.use_cyclic_u, sp.order_u, sp.use_endpoint_u = closed, 4, not closed
    o = bpy.data.objects.new(name, cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(m)
    if parent:
        o.parent = parent
    return o


def text(s, size, m, parent, loc, rot=(0, 0, 0), font=None, depth=0.002):
    cu = bpy.data.curves.new("t" + s, "FONT")
    cu.body, cu.size, cu.extrude = s, size, depth
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    if font:
        cu.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new("t" + s, cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(m)
    o.parent, o.location, o.rotation_euler = parent, loc, rot
    return o


def empty(loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new("e", None)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    if parent:
        o.parent = parent
    return o


def area(loc, to, size, power, color="#ffffff"):
    li = bpy.data.lights.new("a", "AREA")
    li.size, li.energy, li.color = size, power, rgb(color)[:3]
    o = bpy.data.objects.new("a", li)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


def sky(color, strength):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    b = w.node_tree.nodes["Background"]
    b.inputs[0].default_value, b.inputs[1].default_value = rgb(color), strength


def camera(loc, to, lens=60, focus=None, fstop=2.8):
    c = bpy.data.cameras.new("c")
    c.lens = lens
    o = bpy.data.objects.new("c", c)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    if focus:
        c.dof.use_dof = True
        c.dof.focus_distance = (Vector(focus) - Vector(loc)).length
        c.dof.aperture_fstop = fstop
    bpy.context.scene.camera = o


def render(path, exposure=0.0, look="AgX - Medium High Contrast"):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    final = os.environ.get("FINAL")
    s.render.resolution_x, s.render.resolution_y = (1280, 800) if final else (720, 450)
    s.cycles.samples = 160 if final else 40
    s.cycles.use_denoising = True
    s.render.threads_mode, s.render.threads = "FIXED", 7
    s.view_settings.view_transform = "AgX"
    s.view_settings.look = look
    s.view_settings.exposure = exposure
    s.render.filepath = path
    s.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)
