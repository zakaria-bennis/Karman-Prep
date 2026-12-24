"""The research gallery's workshop (founder, 2026-12-24: "Build the gallery"): real scanned materials, shapes with
soft edges, and the light of the hall worked out once in Blender and kept, so a phone only has to look it up.

Run inside Blender: see hall.py and pieces.py. Lengths are meters. x runs along the hall, z is up, the wall with
the works is y = 0 and the room is on its negative side, with the windows opposite.
"""
import math
import os

import bmesh
import bpy
import numpy as np

ASSETS = os.environ["PLACE_ASSETS"]
OUT = os.environ["GALLERY_OUT"]

# the hall: one bay, repeated
PITCH, DEEP, TALL = 6.4, 7.6, 5.2
PIER_W, PIER_D = 0.7, 0.5
WIN_W, WIN_LOW, WIN_HIGH, REVEAL = 4.6, 0.46, 4.5, 0.62

# what each surface is made of: the scan, how many meters one repeat covers, its tint, how rough it is
MADE_OF = {
    "floor": ("laminate_floor_02", 2.4, (1.35, 1.32, 1.28), 0.34),
    "plaster": ("beige_wall_001", 2.2, (2.16, 2.62, 3.3), 0.9),
    "stone": ("marble_01", 3.0, (1.25, 1.27, 1.35), 0.7),
    "oak": ("oak_veneer_01", 1.3, (1.3, 1.3, 1.3), 0.5),
    "pale": ("oak_veneer_04", 1.1, (1.0, 1.0, 1.0), 0.5),
    "walnut": ("natural_walnut_veneer", 1.0, (0.62, 0.45, 0.35), 0.45),
    "linen": ("rough_linen", 0.42, (1.0, 0.97, 0.9), 0.95),
    "cloth": ("book_pattern", 0.3, (1.0, 1.0, 1.0), 0.85),
    "brass": (None, 1, (0.78, 0.55, 0.25), 0.26),
    "plain": (None, 1, (1.0, 1.0, 1.0), 0.6),
    "glaze": (None, 1, (1.0, 1.0, 1.0), 0.12),
    "wool": (None, 1, (1.0, 1.0, 1.0), 0.95),
}


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def scan(name, kind="diff"):
    folder = os.path.join(ASSETS, name, "textures")
    for word in (kind, "col1") if kind == "diff" else (kind,):
        for f in sorted(os.listdir(folder)):
            if f"_{word}_" in f:
                return os.path.join(folder, f)
    raise FileNotFoundError(f"{name} {kind}")


GREY = {"rough_linen", "book_pattern"}


def material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    asset, _, tint, rough = MADE_OF[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    b = t.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    paint = t.nodes.new("ShaderNodeVertexColor")
    paint.layer_name = "paint"
    mix = t.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.clamp_result = False
    mix.inputs["Factor"].default_value = 1
    if asset:
        uv = t.nodes.new("ShaderNodeUVMap")
        uv.uv_map = "grain"
        img = t.nodes.new("ShaderNodeTexImage")
        img.image = bpy.data.images.load(scan(asset), check_existing=True)
        t.links.new(uv.outputs[0], img.inputs[0])
        source = img.outputs[0]
        if asset in GREY:
            bw = t.nodes.new("ShaderNodeRGBToBW")
            t.links.new(source, bw.inputs[0])
            lift = t.nodes.new("ShaderNodeMath")
            lift.operation = "MULTIPLY"
            lift.inputs[1].default_value = 1.7 if asset == "rough_linen" else 5.0
            t.links.new(bw.outputs[0], lift.inputs[0])
            source = lift.outputs[0]
        t.links.new(source, mix.inputs["A"])
    else:
        mix.inputs["A"].default_value = (1, 1, 1, 1)
    t.links.new(paint.outputs[0], mix.inputs["B"])
    t.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    if name == "brass":
        b.inputs["Metallic"].default_value = 1
    return m


class Shape:
    """Collects parts into one mesh. Every part has a material, a tint and a direction for its grain."""

    def __init__(self, name):
        self.name = name
        self.v, self.f, self.uv, self.mat, self.paint, self.smooth = [], [], [], [], [], []
        self.slots = []

    def slot(self, mat):
        if mat not in self.slots:
            self.slots.append(mat)
        return self.slots.index(mat)

    def add(self, verts, faces, mat, tint=(1, 1, 1), grain="auto", smooth=False, shift=(0, 0)):
        base, size = len(self.v), MADE_OF[mat][1]
        co = np.asarray(verts, float)
        self.v.extend(map(tuple, co))
        k = self.slot(mat)
        made = np.array(MADE_OF[mat][2])
        ink = tuple(np.array(tint) * made)
        for face in faces:
            p = co[list(face)]
            n = np.zeros(3)
            for a, b in zip(p, np.roll(p, -1, 0)):
                n += np.cross(a, b)
            axis = int(np.argmax(np.abs(n)))
            u, w = [i for i in range(3) if i != axis]
            if grain != "auto" and "xyz".index(grain) == w:
                u, w = w, u
            self.uv.append([((q[u] + shift[0]) / size, (q[w] + shift[1]) / size) for q in p])
            self.f.append([base + i for i in face])
            self.mat.append(k)
            self.paint.append(ink)
            self.smooth.append(smooth)

    def box(self, lo, hi, mat, bevel=0.004, skip="", **kw):
        """A box with softened edges. `skip` names sides nobody sees, such as "+y"."""
        lo, hi = np.array(lo, float), np.array(hi, float)
        b = min(bevel, *(hi - lo) / 2.01)
        verts, faces = [], []
        corner = {}
        for sx in (0, 1):
            for sy in (0, 1):
                for sz in (0, 1):
                    s = (sx, sy, sz)
                    for axis in range(3):
                        p = [hi[i] - b if s[i] else lo[i] + b for i in range(3)]
                        p[axis] = hi[axis] if s[axis] else lo[axis]
                        corner[s, axis] = len(verts)
                        verts.append(p)
        for axis in range(3):
            u, w = [(axis + 1) % 3, (axis + 2) % 3]
            for side in (0, 1):
                if ("+" if side else "-") + "xyz"[axis] in skip:
                    continue
                ring = []
                for a, c in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    s = [0, 0, 0]
                    s[axis], s[u], s[w] = side, a, c
                    ring.append(corner[tuple(s), axis])
                faces.append(ring if side else ring[::-1])
        for axis in range(3):
            u, w = [(axis + 1) % 3, (axis + 2) % 3]
            for a in (0, 1):
                for c in (0, 1):
                    s0, s1 = [0, 0, 0], [0, 0, 0]
                    s0[u] = s1[u] = a
                    s0[w] = s1[w] = c
                    s1[axis] = 1
                    s0, s1 = tuple(s0), tuple(s1)
                    q = [corner[s0, u], corner[s1, u], corner[s1, w], corner[s0, w]]
                    out = np.zeros(3)
                    out[u], out[w] = (1 if a else -1), (1 if c else -1)
                    p = np.array([verts[i] for i in q])
                    faces.append(q if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), out) > 0 else q[::-1])
        for s in [(x, y, z) for x in (0, 1) for y in (0, 1) for z in (0, 1)]:
            q = [corner[s, 0], corner[s, 1], corner[s, 2]]
            p = np.array([verts[i] for i in q])
            out = np.array([1 if i else -1 for i in s])
            faces.append(q if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), out) > 0 else q[::-1])
        self.add(verts, faces, mat, **kw)

    def lathe(self, profile, at, axis, mat, turns=16, **kw):
        """A turned shape: (radius, height) pairs spun about an axis through `at`."""
        k = "xyz".index(axis)
        u, w = (k + 1) % 3, (k + 2) % 3
        verts, faces = [], []
        for r, h in profile:
            for i in range(turns):
                a = i / turns * 2 * math.pi
                p = [0, 0, 0]
                p[k] = at[k] + h
                p[u] = at[u] + r * math.cos(a)
                p[w] = at[w] + r * math.sin(a)
                verts.append(p)
        for j in range(len(profile) - 1):
            for i in range(turns):
                n = (i + 1) % turns
                faces.append([j * turns + i, j * turns + n, (j + 1) * turns + n, (j + 1) * turns + i])
        if min(h for _, h in profile) < 0:
            # turned toward the eye, down its axis: still facing out
            faces = [f[::-1] for f in faces]
        kw.setdefault("smooth", True)
        self.add(verts, faces, mat, **kw)

    def tube(self, points, radius, mat, sides=6, **kw):
        """A cord along a line of points."""
        p = np.asarray(points, float)
        d = np.gradient(p, axis=0)
        d /= np.linalg.norm(d, axis=1)[:, None]
        side = np.cross(d, [0, 1, 0.0])
        side /= np.linalg.norm(side, axis=1)[:, None]
        up = np.cross(side, d)
        verts, faces = [], []
        for c, s, q in zip(p, side, up):
            for i in range(sides):
                a = i / sides * 2 * math.pi
                verts.append(c + radius * (math.cos(a) * s + math.sin(a) * q))
        for j in range(len(p) - 1):
            for i in range(sides):
                n = (i + 1) % sides
                faces.append([(j + 1) * sides + i, (j + 1) * sides + n, j * sides + n, j * sides + i])
        self.add(verts, faces, mat, smooth=True, **kw)

    def put(self, other, matrix):
        """Adds another shape's parts, moved: `matrix` is a 4 by 4 (a stretch would spoil the normals)."""
        base, m = len(self.v), np.asarray(matrix, float)
        co = np.asarray(other.v, float)
        self.v.extend(map(tuple, co @ m[:3, :3].T + m[:3, 3]))
        slots = [self.slot(s) for s in other.slots]
        self.f.extend([base + i for i in face] for face in other.f)
        self.uv.extend(other.uv)
        self.mat.extend(slots[i] for i in other.mat)
        self.paint.extend(other.paint)
        self.smooth.extend(other.smooth)

    def build(self):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(self.v, [], self.f)
        for s in self.slots:
            me.materials.append(material(s))
        grain = me.uv_layers.new(name="grain")
        paint = me.color_attributes.new("paint", "FLOAT_COLOR", "CORNER")
        uv, col = [], []
        for ring, ink in zip(self.uv, self.paint):
            # one tint for a face, or one for each of its corners
            inks = ink if np.ndim(ink) == 2 else [ink] * len(ring)
            for q, i in zip(ring, inks):
                uv.extend(q)
                col.extend((*i, 1))
        grain.data.foreach_set("uv", uv)
        paint.data.foreach_set("color", col)
        me.polygons.foreach_set("material_index", self.mat)
        me.polygons.foreach_set("use_smooth", self.smooth)
        me.update()
        o = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(o)
        return o


# ---------------------------------------------------------------- light

def ramp_world(low, mid, high, power):
    """A sky that changes from the horizon up. Colors are linear."""
    w = bpy.data.worlds.new("sky")
    bpy.context.scene.world = w
    w.use_nodes = True
    t = w.node_tree
    co = t.nodes.new("ShaderNodeTexCoord")
    sep = t.nodes.new("ShaderNodeSeparateXYZ")
    ramp = t.nodes.new("ShaderNodeValToRGB")
    t.links.new(co.outputs["Generated"], sep.inputs[0])
    t.links.new(sep.outputs[2], ramp.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (*low, 1)
    e[1].position, e[1].color = 0.75, (*high, 1)
    m = e.new(0.22)
    m.color = (*mid, 1)
    bg = t.nodes["Background"]
    bg.inputs[1].default_value = power
    t.links.new(ramp.outputs[0], bg.inputs[0])


def light(kind, name, at, look, power, color, **kw):
    from mathutils import Vector
    d = bpy.data.lights.new(name, kind)
    d.energy, d.color = power, color
    for k, v in kw.items():
        setattr(d, k, v)
    o = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    return o


def hour(which, bays=(-2, -1, 0, 1, 2)):
    """Day: a low winter sun through the windows. Dusk: the last sky outside, and a warm lamp on every work."""
    for o in [o for o in bpy.data.objects if o.type == "LIGHT"]:
        bpy.data.objects.remove(o)
    if which == "day":
        ramp_world((0.62, 0.72, 0.86), (0.6, 0.76, 0.95), (0.3, 0.5, 0.85), 3.4)
        # from outside, high enough that the sun lies on the floor and never on the works
        light("SUN", "sun", (0, 0, 0), (0.42, 1.0, -0.86), 9.5, (1.0, 0.86, 0.68), angle=0.012)
    else:
        ramp_world((1.0, 0.46, 0.3), (0.6, 0.27, 0.42), (0.16, 0.12, 0.4), 1.5)
    for b in bays:
        x = b * PITCH
        portal = light("AREA", "portal", (x, -DEEP - 0.5, 2.5), (x, 0, 2.5), 1, (1, 1, 1), shape="RECTANGLE",
                       size=WIN_W, size_y=WIN_HIGH - WIN_LOW)
        portal.data.cycles.is_portal = True
        # the lamp over the work, and a wide faint one for the words beside it
        for at, look, day, dusk, wide in (
            ((x - 1.35, -2.7, 4.8), (x - 1.35, 0, 1.75), 60, 560, 50),
            ((x + 1.35, -2.8, 4.8), (x + 1.35, 0, 1.75), 0, 26, 74),
        ):
            light("SPOT", "lamp", at, look, day if which == "day" else dusk, (1.0, 0.83, 0.64),
                  spot_size=math.radians(wide), spot_blend=1.0, shadow_soft_size=0.05)


# ---------------------------------------------------------------- baking and saving

def engine(samples, bounces=6):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = False
    s.cycles.max_bounces = bounces
    s.cycles.diffuse_bounces = bounces
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.cycles.sample_clamp_indirect = 6
    s.cycles.use_denoising = True
    s.view_settings.view_transform = "Raw"


def alone(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def unwrap(o, margin):
    alone(o)
    o.data.uv_layers.new(name="light")
    o.data.uv_layers["light"].active = True
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=margin, area_weight=0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, rotate_method="AXIS_ALIGNED", margin=margin, margin_method="FRACTION")
    bpy.ops.object.mode_set(mode="OBJECT")


def dull():
    """Metal takes no plain light, so brass is baked as paint: its shine is added on the page."""
    if "brass" in bpy.data.materials:
        bpy.data.materials["brass"].node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0


def bake_picture(o, size, samples, name):
    """The light that falls on every point of `o`, as a picture."""
    img = bpy.data.images.new(name, size, size, float_buffer=True, alpha=True)
    img.colorspace_settings.name = "Non-Color"
    for m in o.data.materials:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.name = "target"
        n.image = img
        m.node_tree.nodes.active = n
    alone(o)
    o.data.uv_layers["light"].active = True
    dull()
    engine(samples)
    s = bpy.context.scene
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=12, margin_type="EXTEND",
                        use_clear=True)
    px = np.empty(size * size * 4, np.float32)
    img.pixels.foreach_get(px)
    for m in o.data.materials:
        m.node_tree.nodes.remove(m.node_tree.nodes["target"])
    np.save(os.path.join(OUT, name + ".npy"), px.reshape(size, size, 4)[::-1, :, :3].astype(np.float16))
    bpy.data.images.remove(img)
    print("baked", name, flush=True)
    return s


def bake_points(o, samples, name):
    """The same, one color for each corner of the mesh: for hundreds of small round things."""
    a = o.data.color_attributes.new(name, "FLOAT_COLOR", "CORNER")
    o.data.color_attributes.active_color = a
    alone(o)
    dull()
    engine(samples)
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS")
    print("baked", name, flush=True)


def save_mesh(o, name, lights=()):
    """Positions, normals, both sets of picture places, tint and light, three corners at a time, by material."""
    me = o.data
    me.calc_loop_triangles()
    tri = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get("loops", tri)
    slot = np.empty(len(me.loop_triangles), np.int32)
    me.loop_triangles.foreach_get("material_index", slot)
    loops = len(me.loops)
    vi = np.empty(loops, np.int32)
    me.loops.foreach_get("vertex_index", vi)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)[vi]
    nor = np.empty(loops * 3, np.float32)
    me.corner_normals.foreach_get("vector", nor)
    nor = nor.reshape(-1, 3)

    def layer(n):
        a = np.zeros(loops * 2, np.float32)
        if n in me.uv_layers:
            me.uv_layers[n].data.foreach_get("uv", a)
        return a.reshape(-1, 2)

    def color(n):
        a = np.empty(loops * 4, np.float32)
        me.color_attributes[n].data.foreach_get("color", a)
        return a.reshape(-1, 4)[:, :3]

    np.savez(os.path.join(OUT, name + ".npz"), tri=tri.reshape(-1, 3), slot=slot, pos=co, nor=nor,
             grain=layer("grain"), light=layer("light"), paint=color("paint"),
             names=np.array([m.name for m in me.materials]), **{"at_" + n: color(n) for n in lights})


def camera(at, look, fov_v, w, h):
    from mathutils import Vector
    c = bpy.data.cameras.new("eye")
    c.sensor_fit = "VERTICAL"
    c.angle = math.radians(fov_v)
    o = bpy.data.objects.new("eye", c)
    bpy.context.scene.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    s = bpy.context.scene
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = w, h
    return o


def picture(path, samples, exposure=0.0):
    engine(samples)
    s = bpy.context.scene
    s.view_settings.view_transform = "AgX"
    s.view_settings.exposure = exposure
    s.render.image_settings.file_format = "JPEG"
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
