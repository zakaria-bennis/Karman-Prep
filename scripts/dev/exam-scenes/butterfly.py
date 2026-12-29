"""Renders the still things of the exam scene "butterfly" with Blender's path tracer: the leafy twig, and the
chrysalis in four moments (closed, clear with the wings showing, about to open, left empty). The butterfly itself is
drawn live. Needs bpy, numpy, pillow and, in a folder of their own, these CC0 files unpacked: ambientCG LeafSet024
and Bark012 (1K-JPG) and Poly Haven's forest_slope and qwantani_moon_noon (1k hdr).
  python scripts/dev/exam-scenes/butterfly.py <folder with them> <work folder> <twig|shell|water> <night|day>
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector, noise

src, work, what, light = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(), sys.argv[3], sys.argv[4]
work.mkdir(parents=True, exist_ok=True)
DAY = light == "day"
rng = np.random.default_rng(12)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"
S.render.threads_mode, S.render.threads = "FIXED", 2
S.render.film_transparent = True
S.view_settings.view_transform = "Standard"
S.render.image_settings.file_format = "PNG"
S.render.image_settings.color_depth = "16"
S.cycles.use_denoising = True
S.cycles.max_bounces = 10
S.cycles.transparent_max_bounces = 16
S.cycles.sample_clamp_indirect = 4


class Nodes:
    """A short way to write a material."""

    def __init__(self, name):
        self.m = bpy.data.materials.new(name)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.t.nodes.clear()

    def add(self, kind, inputs=None, out=0, **props):
        n = self.t.nodes.new(f"ShaderNode{kind}")
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (inputs or {}).items():
            if isinstance(v, bpy.types.NodeSocket):
                self.t.links.new(v, n.inputs[k])
            else:
                n.inputs[k].default_value = v
        return n.outputs[out]

    def end(self, shader):
        self.t.links.new(shader, self.t.nodes.new("ShaderNodeOutputMaterial").inputs[0])
        return self.m

    def picture(self, path, uv=None, data=False, out=0):
        image = bpy.data.images.load(str(path), check_existing=True)
        if data:
            image.colorspace_settings.name = "Non-Color"
        n = self.t.nodes.new("ShaderNodeTexImage")
        n.image = image
        if uv is not None:
            self.t.links.new(uv, n.inputs[0])
        return n.outputs[out]

    def mix(self, a, b, k):
        return self.add("MixShader", {0: k, 1: a, 2: b})


def put(name, points, faces, mat, uv=None, smooth=True):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(p) for p in points], [], faces)
    if uv is not None:
        layer = mesh.uv_layers.new(name="uv")
        for loop in mesh.loops:
            layer.data[loop.index].uv = uv[loop.vertex_index]
    mesh.materials.append(mat)
    mesh.polygons.foreach_set("use_smooth", [smooth] * len(mesh.polygons))
    mesh.update()
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(thing)
    return thing


def sheet(rows, cols, ring=False):
    n = cols if ring else cols + 1
    return [(j * n + i, j * n + (i + 1) % n if ring else j * n + i + 1, (j + 1) * n + ((i + 1) % n if ring else i + 1), (j + 1) * n + i) for j in range(rows) for i in range(cols)]


def world(turn, strength, tint=(1, 1, 1)):
    w = bpy.data.worlds.new("w")
    S.world = w
    w.use_nodes = True
    t = w.node_tree
    t.nodes.clear()
    coord, turned, sky, color, back, end = (t.nodes.new(f"ShaderNode{n}") for n in ("TexCoord", "Mapping", "TexEnvironment", "Mix", "Background", "OutputWorld"))
    sky.image = bpy.data.images.load(str(src / ("forest_slope.hdr" if DAY else "qwantani_moon_noon.hdr")))
    turned.inputs["Rotation"].default_value = (0, 0, math.radians(turn))
    color.data_type, color.blend_type = "RGBA", "MULTIPLY"
    color.inputs[0].default_value = 1
    color.inputs[7].default_value = (*tint, 1)
    t.links.new(coord.outputs["Generated"], turned.inputs[0])
    t.links.new(turned.outputs[0], sky.inputs[0])
    t.links.new(sky.outputs[0], color.inputs[6])
    t.links.new(color.outputs[2], back.inputs[0])
    back.inputs[1].default_value = strength
    t.links.new(back.outputs[0], end.inputs[0])


def lamp(kind, at, to, power, color, size):
    data = bpy.data.lights.new(kind, kind)
    data.energy, data.color = power, color
    if kind == "SUN":
        data.angle = size
    else:
        data.size = size
    thing = bpy.data.objects.new(kind, data)
    thing.location = at
    thing.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(thing)


def light_up():
    if DAY:
        world(40, 1.0)
        lamp("SUN", (1.5, 2.4, 2.4), (0, 0, 0), 5.0, (1.0, 0.90, 0.72), math.radians(2))
        lamp("AREA", (-2, -5, 3), (0, 0, 0), 90, (0.92, 0.97, 1.0), 4)
    else:
        world(0, 0.05, (0.55, 0.75, 1.3))
        lamp("SUN", (-1.6, 2.2, 2.4), (0, 0, 0), 2.6, (0.58, 0.76, 1.0), math.radians(2))
        lamp("AREA", (3, -4, 2), (0, 0, 0), 26, (0.45, 0.62, 1.0), 3)


def shoot(name, wide, tall, middle, high, samples):
    """An even view (no perspective) along +y: `high` units over the picture's height."""
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = high * max(1, wide / tall)
    cam.location = (middle[0], -12, middle[1])
    cam.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.collection.objects.link(cam)
    S.camera = cam
    S.render.resolution_x, S.render.resolution_y = wide, tall
    S.cycles.samples = samples
    S.render.filepath = str(work / f"{name}-{light}.png")
    bpy.ops.render.render(write_still=True)


def bark():
    n = Nodes("bark")
    uv = n.add("UVMap")
    color = n.picture(src / "Bark012/Bark012_1K-JPG_Color.jpg", uv)
    dark = n.add("HueSaturation", {"Saturation": 0.75, "Value": 0.42, "Color": color})
    bump = n.add("Bump", {"Strength": 0.9, "Distance": 0.02, "Height": n.picture(src / "Bark012/Bark012_1K-JPG_Displacement.jpg", uv, True)})
    return n.end(n.add("BsdfPrincipled", {"Base Color": dark, "Roughness": 0.8, "Normal": bump}))


def leaf_skin():
    n = Nodes("leaf")
    uv = n.add("UVMap")
    at = "LeafSet024/LeafSet024_1K-JPG_"
    color = n.picture(src / f"{at}Color.jpg", uv)
    shape = n.picture(src / f"{at}Opacity.jpg", uv, True)
    normal = n.add("NormalMap", {"Strength": 1.6, "Color": n.picture(src / f"{at}NormalGL.jpg", uv, True)})
    # light that has come through a leaf is yellower and stronger in color, and the veins stay darker
    through = n.add("Gamma", {"Color": n.add("HueSaturation", {"Hue": 0.475, "Saturation": 1.25, "Value": 2.5, "Color": color}), "Gamma": 1.25})
    front = n.add("BsdfPrincipled", {"Base Color": n.add("HueSaturation", {"Saturation": 1.05, "Value": 0.9, "Color": color}), "Roughness": 0.42, "Normal": normal})
    both = n.mix(front, n.add("BsdfTranslucent", {"Color": through, "Normal": normal}), 0.52)
    return n.end(n.mix(n.add("BsdfTransparent"), both, shape))


def tube(line, thick, mat, name="twig", round_=14):
    points, uv = [], []
    far = 0.0
    for j, (p, r) in enumerate(zip(line, thick)):
        a, b = Vector(line[max(0, j - 1)]), Vector(line[min(len(line) - 1, j + 1)])
        way = (b - a).normalized()
        side = way.cross(Vector((0, 1, 0.1))).normalized()
        up = side.cross(way)
        far += (Vector(p) - Vector(line[max(0, j - 1)])).length
        for i in range(round_ + 1):
            t = i / round_ * 2 * math.pi
            rr = r * (1 + 0.16 * noise.noise(Vector((far * 9, math.cos(t) * 1.5, math.sin(t) * 1.5))))
            points.append(Vector(p) + side * math.cos(t) * rr + up * math.sin(t) * rr)
            uv.append((i / round_ * 0.22, far * 0.7))
    return put(name, points, sheet(len(line) - 1, round_), mat, uv)


def leaf(at, way, size, face, which, mat, curl=0.0, stalk=None):
    """One leaf from the scanned set. `way` is where its tip points, `face` where its upper side looks."""
    col, row = which % 3, which // 3
    u0, v0 = col / 3 + 0.012, 1 - (row + 1) / 3 + 0.004
    way = Vector(way).normalized()
    side = way.cross(Vector(face)).normalized()
    up = side.cross(way).normalized()
    points, uv = [], []
    N, M = 14, 20
    for j in range(M + 1):
        for i in range(N + 1):
            x, y = i / N - 0.5, j / M
            fold = 0.30 * abs(x) ** 1.4 + 0.012 * math.sin(y * 34) * abs(x) * 2
            bend = -curl * y * y + 0.03 * noise.noise(Vector((x * 3 + which, y * 3, size * 9)))
            points.append(Vector(at) + (side * x * 0.98 + way * y * (1 - 0.18 * abs(curl)) + up * (fold + bend)) * size)
            uv.append((u0 + (i / N) * (1 / 3 - 0.024), v0 + y * (1 / 3 - 0.012)))
    put("leaf", points, sheet(M, N), mat, uv)


def twig():
    wood, green = bark(), leaf_skin()
    xs = np.linspace(-2.6, 5.2, 90)
    high = lambda x: -0.045 + 0.045 * math.sin(x * 1.3 + 0.4) + 0.020 * math.sin(x * 3.9) + 0.012 * max(0, x) ** 1.5 - 0.10 * max(0, -x - 0.6) ** 1.5
    line = [(x, 0.05 * math.sin(x * 2.1), high(x)) for x in xs]
    tube(line, 0.022 + 0.0085 * np.clip(xs + 2.6, 0, 8) ** 0.9 * 0.62, wood)
    # leaves stand on knots, left and right in turn; there is room left round the place the chrysalis hangs from
    spots = [(-2.58, -1), (-2.25, 1), (-1.85, -1), (-1.50, 1), (-1.12, -1), (-0.72, 1), (0.80, 1), (1.18, -1), (1.62, 1), (2.05, -1), (2.5, 1), (2.95, -1), (3.4, 1), (3.9, -1), (4.3, 1), (4.7, -1), (-2.05, -1), (-0.95, 1), (1.0, -1), (2.3, -1), (3.2, -1)]
    for k, (x, s) in enumerate(spots):
        at = Vector((x, 0.05 * math.sin(x * 2.1), high(x)))
        lean = rng.uniform(0.35, 0.95) * (-1 if x < 0.3 else 1) * (1 if rng.random() < 0.8 else -1)
        way = Vector((lean, rng.uniform(-0.45, 0.1), (0.62 if s > 0 else -0.85) + rng.uniform(-0.2, 0.2))).normalized()
        foot = at + way * 0.085
        tube([at, at + way * 0.04 + Vector((0, 0, 0.004)), foot + way * 0.02], [0.013, 0.009, 0.008], wood, "stalk", 8)
        size = rng.uniform(0.44, 0.66) * (0.8 if k == 0 else 1)
        face = Vector((rng.uniform(-0.5, 0.5), -1, rng.uniform(0.1, 0.8)))
        leaf(foot, way, size, face, int(rng.integers(0, 6)), green, rng.uniform(-0.05, 0.28))
    light_up()
    # one unit is the card's height; the chrysalis hangs from (0, 0), a tenth under the top
    shoot("twig", 2400, 285, (0.85, -0.375), 0.95, 40)


# ---- the chrysalis, hanging from (0, 0): one unit is the card's height
PROFILE = [(0.0, 0.011), (0.045, 0.012), (0.070, 0.020), (0.085, 0.045), (0.11, 0.090), (0.15, 0.128), (0.20, 0.152), (0.25, 0.163), (0.30, 0.168), (0.36, 0.170), (0.43, 0.166), (0.50, 0.156), (0.56, 0.142), (0.62, 0.120), (0.665, 0.094), (0.70, 0.062), (0.72, 0.030), (0.728, 0.0)]


def radius(d):
    ds, rs = zip(*PROFILE)
    return float(np.interp(d, ds, rs))


def pupa(shrink, mat, split=False, name="pupa"):
    N, M = 120, 150
    points, uv = [], []
    for j in range(M + 1):
        d = 0.728 * (j / M)
        r = np.mean([radius(d + o) for o in (-0.012, -0.006, 0, 0.006, 0.012)]) - shrink * min(1, d / 0.12)
        r = max(r * 0.93, 0.0008)
        for i in range(N + 1):
            a = i / N * 2 * math.pi - math.pi / 2  # 0 in the middle faces us
            c, s = math.cos(a), math.sin(a)
            k = 1.0
            # rings of the abdomen, and the soft ridges of the wing cases
            if d < 0.30:
                k += 0.010 * math.sin((d - 0.11) * 2 * math.pi / 0.043) * min(1, max(0, (d - 0.10) / 0.03)) * min(1, (0.30 - d) / 0.06)
            k += 0.030 * math.exp(-(((d - 0.235) / 0.012) ** 2))
            ridge = abs(math.sin(a * 1.5 + 0.5 + d * 2.2))
            k -= 0.022 * (1 - ridge) ** 5 * min(1, max(0, (d - 0.26) / 0.08))
            k += 0.008 * noise.noise(Vector((c * 2.2, s * 2.2, d * 14)))
            x, y = c * r * k, s * r * k * (1.06 if s < 0 else 0.92)
            y -= 0.018 * math.sin(d / 0.728 * math.pi)
            if split:
                # empty, it is dry and light: dented, and open at the front below
                x += 0.016 * noise.noise(Vector((c * 3, d * 9, s * 3 + 4))) + 0.006 * noise.noise(Vector((c * 9, d * 26, s * 9)))
                gap = max(0, (d - 0.30) / 0.43)
                x += math.copysign(0.035, x) * gap * max(0, -s)
                y -= 0.030 * gap * max(0, -s)
            points.append((x, y, -d))
            uv.append((i / N, 1 - j / M))
    faces = sheet(M, N)
    if split:
        def gone(f):
            j, i = f[0] // (N + 1), f[0] % (N + 1)
            d, a = 0.728 * j / M, (i / N - 0.0) * 360
            a = min(a, 360 - a)
            wide = 62 * max(0, (d - 0.31) / 0.42) ** 0.7 + 7 * noise.noise(Vector((d * 30, 0, 0))) if d > 0.31 else -1
            return a < wide or d > 0.722
        faces = [f for f in faces if not gone(f)]
    # their outer side has to look out, or the skin is a mirror
    return put(name, points, [f[::-1] for f in faces], mat, uv)


def wing_skin(clear):
    """What lies inside: the folded wings, black, veined and colored, over a dark body."""
    n = Nodes("inside")
    uv = n.add("UVMap")
    split = n.t.nodes.new("ShaderNodeSeparateXYZ")
    n.t.links.new(uv, split.inputs[0])
    # each side has a fore wing, tip down, mirrored at the middle in front (u 0 and 1)
    far = n.add("Math", {0: n.add("Math", {0: split.outputs[0], 1: 0.5}, operation="SUBTRACT")}, operation="ABSOLUTE")
    across = n.add("Math", {0: 0.5, 1: far}, operation="SUBTRACT")
    down = n.add("Math", {0: 1.0, 1: split.outputs[1]}, operation="SUBTRACT")
    # the wing's picture: along it from root (top) to tip (below), across it from the front rim to the back
    along = n.add("MapRange", {0: down, 1: 0.26, 2: 1.02, 3: 0.03, 4: 0.94})
    rise = n.add("MapRange", {0: across, 1: 0.0, 2: 0.42, 3: 0.02, 4: 0.60})
    tilt = n.add("Math", {0: rise, 1: n.add("Math", {0: along, 1: 0.62}, operation="MULTIPLY")}, operation="ADD")
    wx = n.add("Math", {0: along, 1: 0.5}, operation="MULTIPLY")
    wy = n.add("Math", {0: n.add("Math", {0: tilt, 1: 0.5}, operation="MULTIPLY"), 1: 0.56}, operation="ADD")
    place = n.add("CombineXYZ", {0: wx, 1: wy})
    wing = n.picture(Path(f"public/exam-scenes/butterfly/wings-{light}.webp").resolve(), place)
    in_wing = n.add("MapRange", {0: down, 1: 0.27, 2: 0.33})
    body = (0.035, 0.026, 0.020, 1) if DAY else (0.030, 0.026, 0.024, 1)
    color = n.add("Mix", {0: in_wing, 6: body, 7: wing}, out=2, data_type="RGBA")
    color = n.add("HueSaturation", {"Saturation": 1.0, "Value": 0.85 if DAY else 0.8, "Color": color})
    return n.end(n.add("BsdfPrincipled", {"Base Color": color, "Roughness": 0.55}))


def skin(cover, tint):
    """The skin over it: `cover` 1 is milky jade, 0 clear as thin glass."""
    n = Nodes("skin")
    where = n.add("TexCoord", out=3)
    cloud = n.add("TexNoise", {"Vector": where, "Scale": 16.0, "Detail": 6.0})
    fine = n.add("TexNoise", {"Vector": where, "Scale": 130.0, "Detail": 3.0})
    bump = n.add("Bump", {"Strength": 0.10, "Distance": 0.004, "Height": fine})
    color = n.add("Mix", {0: cloud, 6: (*[c * 0.72 for c in tint], 1), 7: (*[min(1, c * 1.22) for c in tint], 1)}, out=2, data_type="RGBA")
    milk = n.add("BsdfPrincipled", {"Base Color": color, "Subsurface Weight": 0.75, "Subsurface Radius": (0.03, 0.05, 0.02), "Subsurface Scale": 1.0, "Roughness": 0.34, "Normal": bump})
    milk = n.mix(milk, n.add("BsdfTranslucent", {"Color": color}), 0.30)
    clear = n.add("BsdfTransparent", {"Color": (*[0.80 + 0.2 * c for c in tint], 1)})
    # clouds and rims stay milky longest
    rim = n.add("LayerWeight", {"Blend": 0.35}, out=1)
    much = n.add("Math", {0: n.add("Math", {0: cloud, 1: 0.35}, operation="MULTIPLY"), 1: cover - 0.17}, operation="ADD")
    much = n.add("Math", {0: much, 1: n.add("Math", {0: rim, 1: 0.30}, operation="MULTIPLY")}, operation="ADD", use_clamp=True)
    body = n.mix(clear, milk, much)
    gloss = n.add("BsdfGlossy", {"Roughness": 0.16, "Normal": bump})
    shine = n.add("Fresnel", {"IOR": 1.42, "Normal": bump})
    return n.end(n.mix(body, gloss, shine))


def plain(color, rough=0.3, metal=0.0):
    n = Nodes("plain")
    return n.end(n.add("BsdfPrincipled", {"Base Color": (*color, 1), "Roughness": rough, "Metallic": metal}))


def shell(state):
    jade = (0.36, 0.62, 0.40) if DAY else (0.34, 0.58, 0.44)
    straw = (0.80, 0.74, 0.60)
    cover = {"closed": 0.74, "clear": 0.30, "ready": 0.05, "empty": 0.27}[state]
    dark = plain((0.02, 0.016, 0.014), 0.5)
    # the pad of silk and the little black stalk it hangs by
    for k in range(5):
        a = k * 1.3
        silk = [(0.030 * math.cos(a) * (1 - t) ** 2, 0.02 * math.sin(a) * (1 - t), 0.028 * (1 - t) - 0.012) for t in np.linspace(0, 1, 6)]
        tube(silk, [0.006, 0.0055, 0.005, 0.0045, 0.004, 0.003], plain((0.82, 0.80, 0.74), 0.7), "silk", 6)
    tube([(0, 0, 0.004), (0, 0, -0.03), (0, 0, -0.066), (0, 0, -0.082)], [0.009, 0.0085, 0.011, 0.018], dark, "stalk", 12)
    if state == "empty":
        pupa(0.0, skin(cover, straw), split=True)
    else:
        pupa(0.0035, wing_skin(cover))
        pupa(0.0, skin(cover, jade))
        gold = plain((0.95, 0.66, 0.22), 0.16, 1.0)
        places = [(0.235, a) for a in np.radians(np.arange(-168, 0, 11.5))] + [(0.52, math.radians(-128)), (0.52, math.radians(-52)), (0.60, math.radians(-118)), (0.60, math.radians(-62)), (0.655, math.radians(-104)), (0.655, math.radians(-76))]
        for d, a in places:
            r = radius(d) * 0.95 + 0.001
            bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.0046 if d < 0.3 else 0.0056, location=(math.cos(a) * r, math.sin(a) * r * 1.06 - 0.018 * math.sin(d / 0.728 * math.pi), -d))
            dot = bpy.context.object
            dot.scale = (1.15, 0.7, 0.75)
            dot.data.materials.append(gold)
            bpy.ops.object.shade_smooth()
    turn = bpy.data.objects.new("turn", None)
    bpy.context.collection.objects.link(turn)
    for o in list(bpy.context.collection.objects):
        if o.type == "MESH":
            o.parent = turn
    turn.rotation_euler = (0, 0, math.radians(-26))
    light_up()
    shoot(f"shell-{state}", 288, 512, (0, -0.375), 0.86, 96)


if what == "twig":
    twig()
else:
    shell(sys.argv[5])
