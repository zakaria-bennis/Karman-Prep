"""The hummingbird itself: a body from measured cross sections, some three thousand feathers grown on it barb by barb,
the throat's small mirrors, and wings beaten through a figure of eight with an open shutter. Rendered with Cycles.
Run from the repository with Blender's Python:
  python scripts/dev/exam-scenes/hummingbird-bird.py <scratch folder> body night|day|data <pixels wide> <samples>
  python scripts/dev/exam-scenes/hummingbird-bird.py <scratch folder> wings night|day <pixels wide> <samples>
`data` gives what the shader needs to light the feathers' mirrors live: which way each faces, how near it is, where
the green and the throat are, and how open to the light."""
import math
import sys

import bpy
import numpy as np

OUT, WHAT, LIGHT, WIDE, SAMPLES = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5])
rng = np.random.default_rng(11)
# along the bird, in centimeters: where its middle line runs, and how far the body reaches up, down and sideways
LINE = np.array([
    [0.06, -0.01, 0.09, 0.09, 0.09], [-0.14, 0.02, 0.22, 0.18, 0.20], [-0.40, 0.06, 0.43, 0.36, 0.38],
    [-0.74, 0.09, 0.54, 0.50, 0.49], [-1.12, 0.03, 0.53, 0.60, 0.51], [-1.55, -0.13, 0.52, 0.72, 0.55],
    [-2.08, -0.37, 0.64, 0.90, 0.72], [-2.70, -0.66, 0.74, 1.00, 0.82], [-3.32, -0.94, 0.70, 0.90, 0.77],
    [-3.88, -1.18, 0.54, 0.66, 0.59], [-4.40, -1.38, 0.35, 0.40, 0.40], [-4.82, -1.54, 0.20, 0.18, 0.25]])


def ramp(a, b, x):
    k = np.clip((np.asarray(x, dtype=float) - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


def line_at(u):
    f = np.clip(u, 0, 0.9999) * (len(LINE) - 1)
    i = np.floor(f).astype(int)
    k = (f - i)[..., None]
    p = lambda j: LINE[np.clip(j, 0, len(LINE) - 1)]
    a, b, d, e = p(i - 1), p(i), p(i + 1), p(i + 2)
    return b + 0.5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a)))


def skin(u, turn):
    """A point of the skin: `turn` goes from the back (0) over the left side to the belly (half a turn)."""
    here, ahead = line_at(u), line_at(u + 0.01) - line_at(u - 0.01)
    back = unit(np.stack([ahead[..., 0], ahead[..., 1]], -1))
    c = np.cos(turn)
    r = np.where(c > 0, here[..., 2], here[..., 3])
    return np.stack([here[..., 0] + back[..., 1] * c * r, here[..., 1] - back[..., 0] * c * r, np.sin(turn) * here[..., 4]], -1)


def lie(u, turn):
    run = unit(skin(u + 0.012, turn) - skin(u - 0.012, turn))
    over = skin(u, turn + 0.03) - skin(u, turn - 0.03)
    return unit(np.cross(run, over)), run


YAW = 0.34
TURN = np.array([[math.cos(YAW), 0, -math.sin(YAW)], [0, 1, 0], [math.sin(YAW), 0, math.cos(YAW)]])


def seen(v):
    """From the bird's own space to the camera's: it turns its bill a little toward us."""
    return np.asarray(v) @ TURN.T


scene = None


def material(name, build):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    tree.links.new(build(tree), out.inputs[0])
    return mat


def add(tree, kind, inputs=None, **values):
    made = tree.nodes.new(kind)
    for key, value in values.items():
        setattr(made, key, value)
    for key, value in (inputs or {}).items():
        if hasattr(value, "is_output"):
            tree.links.new(value, made.inputs[key])
        else:
            made.inputs[key].default_value = value
    return made


def own(tree, name, kind="Color"):
    return add(tree, "ShaderNodeAttribute", attribute_name=name).outputs[kind]


def blend(tree, a, b, k):
    return add(tree, "ShaderNodeMixShader", {0: k, 1: a, 2: b}).outputs[0]


def data_shader(tree, normal, green, throat):
    """Two pictures' worth of numbers in one: DATA picks which."""
    if DATA == 0:
        parts = add(tree, "ShaderNodeSeparateXYZ", {0: normal})
        place = add(tree, "ShaderNodeSeparateXYZ", {0: add(tree, "ShaderNodeNewGeometry").outputs["Position"]})
        half = lambda v, k, c: add(tree, "ShaderNodeMath", {0: v, 1: k, 2: c}, operation="MULTIPLY_ADD").outputs[0]
        color = add(tree, "ShaderNodeCombineXYZ", {0: half(parts.outputs[0], 0.5, 0.5), 1: half(parts.outputs[1], 0.5, 0.5), 2: half(place.outputs[2], 0.25, 0.5)})
    else:
        open_ = add(tree, "ShaderNodeAmbientOcclusion", {"Distance": 0.10, "Normal": normal}, samples=6)
        color = add(tree, "ShaderNodeCombineXYZ", {0: green, 1: throat, 2: open_.outputs["AO"]})
    return add(tree, "ShaderNodeEmission", {0: color.outputs[0]}).outputs[0]


DATA = 0


def feather_shader(tree):
    normal = own(tree, "facing", "Vector")
    if LIGHT == "data":
        return data_shader(tree, normal, own(tree, "green", "Fac"), 0.0)
    tone = own(tree, "tone")
    matte = add(tree, "ShaderNodeBsdfDiffuse", {"Color": tone, "Normal": normal}).outputs[0]
    clear = add(tree, "ShaderNodeBsdfTranslucent", {"Color": tone, "Normal": normal}).outputs[0]
    silk = add(tree, "ShaderNodeBsdfAnisotropic", {"Color": (0.5, 0.5, 0.5, 1), "Roughness": 0.42, "Normal": normal}).outputs[0]
    return blend(tree, blend(tree, matte, clear, 0.22), silk, own(tree, "gloss", "Fac"))


def scale_shader(tree):
    if LIGHT == "data":
        normal = add(tree, "ShaderNodeNewGeometry").outputs["Normal"]
        return data_shader(tree, normal, 0.0, own(tree, "rim", "Fac"))
    base = add(tree, "ShaderNodeBsdfPrincipled", {"Base Color": (0.020, 0.012, 0.012, 1), "Roughness": 0.34, "Specular IOR Level": 0.6})
    return base.outputs[0]


def simple(color, rough, coat=0.0, glow=0.0):
    def build(tree):
        if LIGHT == "data":
            normal = add(tree, "ShaderNodeNewGeometry").outputs["Normal"]
            return data_shader(tree, normal, 0.0, 0.0)
        return add(tree, "ShaderNodeBsdfPrincipled", {"Base Color": (*color, 1), "Roughness": rough, "Coat Weight": coat, "Coat Roughness": 0.02}).outputs[0]

    return build


def skin_shader(tree):
    normal = add(tree, "ShaderNodeNewGeometry").outputs["Normal"]
    if LIGHT == "data":
        return data_shader(tree, normal, own(tree, "green", "Fac"), 0.0)
    return add(tree, "ShaderNodeBsdfDiffuse", {"Color": own(tree, "tone")}).outputs[0]


def mesh(name, points, faces, mat, uvs=None, **fields):
    data = bpy.data.meshes.new(name)
    data.from_pydata(np.asarray(points).tolist(), [], np.asarray(faces).tolist())
    data.polygons.foreach_set("use_smooth", np.ones(len(data.polygons), bool))
    if uvs is not None:
        layer = data.uv_layers.new(name="uv")
        spots = np.zeros(len(data.loops), int)
        data.loops.foreach_get("vertex_index", spots)
        layer.data.foreach_set("uv", np.asarray(uvs, dtype=np.float32)[spots].ravel())
    for key, value in fields.items():
        value = np.asarray(value, dtype=np.float32)
        layer = data.attributes.new(key, "FLOAT" if value.ndim == 1 else "FLOAT_COLOR", "POINT")
        layer.data.foreach_set("value" if value.ndim == 1 else "color", value.ravel())
    data.materials.append(mat)
    made = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(made)
    return made


def grid(rows, columns, closed=False):
    faces = []
    for i in range(rows - 1):
        for k in range(columns if closed else columns - 1):
            a, b = i * columns + k, i * columns + (k + 1) % columns
            faces.append((a, b, b + columns, a + columns))
    return faces


EYE_AT, EYE_TURN, EYE_SIZE = 0.262, 1.36, 0.145


def tint(u, deg, luck):
    """What grows at a place: its color, how green it is (0 to 1), how downy (0 to 1)."""
    pale = ramp(80, 126, deg + 30 * (luck - 0.5) - 10 * ramp(0.5, 0.75, u)) * ramp(0.30, 0.40, u)
    green = np.stack([0.030 + 0.030 * luck, 0.075 + 0.030 * luck, 0.022 + 0 * luck], -1)
    # white under the throat, buff and gray down the belly, a warm flush on the flanks
    white, buff = np.array([0.74, 0.70, 0.63]), np.array([0.60, 0.555, 0.48])
    flank = np.array([0.33, 0.27, 0.18])
    low = white + (buff - white) * ramp(0.50, 0.72, u)[..., None]
    side = ramp(132, 98, deg) * ramp(0.5, 0.62, u)
    low = low + (flank - low) * (0.75 * side)[..., None]
    color = green + (low - green) * pale[..., None]
    dusk = np.maximum(ramp(0.10, 0.05, u) * ramp(30, 50, deg), ramp(0.36, 0.31, u) * ramp(60, 74, deg))
    color = color + (np.array([0.012, 0.013, 0.012]) - color) * dusk[..., None]
    return color, (1 - pale) * (1 - dusk), pale


def on_throat(u, deg, luck):
    under = 88 + 26 * ramp(0.24, 0.05, u) - 8 * ramp(0.30, 0.42, u)
    bib = 0.448 + 0.022 * np.cos((deg - 118) * 0.055) + 0.010 * luck
    return (u < bib) & (deg > under + 3 * (luck - 0.5)) & (u > 0.055)


def rows(size_at, step, spread):
    """Places for feathers in rows from bill to tail, each row set between the last one's."""
    us, turns, sizes = [], [], []
    u, n = 0.02, 0
    while u < 0.985:
        here = line_at(np.array(u))
        size = float(size_at(u))
        around = math.pi * (0.25 * (here[2] + here[3]) + 0.5 * here[4]) * 1.3
        many = max(5, round(around / (size * spread)))
        k = (np.arange(many) + 0.5 * (n % 2) + 0.7 * (rng.random(many) - 0.5)) / many
        us.append(np.clip(u + (rng.random(many) - 0.5) * size * 0.12, 0.01, 0.99))
        turns.append((k * 1.3 - 0.15) * math.pi)
        sizes.append(size * (0.85 + 0.3 * rng.random(many)))
        u += size * step / 5.6
        n += 1
    return np.concatenate(us), np.concatenate(turns), np.concatenate(sizes)


def coat():
    u, turn, size = rows(lambda u: 0.046 + 0.044 * ramp(0.12, 0.45, u) + 0.050 * ramp(0.42, 0.75, u), 0.62, 0.62)
    deg, luck = np.abs(np.degrees(turn)), rng.random(len(u))
    out, run = lie(u, turn)
    at = skin(u, turn)
    eye = skin(np.array(EYE_AT), np.array(EYE_TURN))
    keep = ~on_throat(u, deg, luck) & (np.linalg.norm(at - eye, axis=-1) > EYE_SIZE * 1.02)
    u, turn, size, deg, luck, out, run, at = (v[keep] for v in (u, turn, size, deg, luck, out, run, at))
    color, green, down = tint(u, deg, luck)
    many, side_barbs, joints = len(u), 24, 5
    # a feather does not lie quite straight
    sway = (rng.random(many) - 0.5) * (0.35 + 0.5 * down)
    over = unit(np.cross(out, run))
    run = unit(run * np.cos(sway)[:, None] + over * np.sin(sway)[:, None])
    over = np.cross(out, run)
    long = size * (2.5 + 0.9 * down)
    q = np.linspace(0, 0.95, side_barbs)
    points, radii, tones, greens, faces_ = [], [], [], [], []
    for side in (-1.0, 1.0):
        r = lambda *s: rng.random((many, side_barbs, *s))
        root = at[:, None] + run[:, None] * (long[:, None] * (q - 0.34))[..., None] + out[:, None] * ((0.015 + long[:, None] * (0.05 + 0.10 * down[:, None]) * q) + 0.010 * r())[..., None]
        angle = np.radians(60 - 40 * q ** 1.3)[None] + (r() - 0.5) * (0.16 + 0.95 * down[:, None])
        reach = size[:, None] * 1.22 * (1 - 0.42 * q ** 2)[None] * (0.82 + 0.36 * r()) * (1 + 0.35 * down[:, None])
        bend, curl = -0.5 - 0.3 * r() + (r() - 0.5) * 1.8 * down[:, None], (r() - 0.45) * 0.9 * down[:, None]
        path = [root]
        for j in range(1, joints):
            s = j / (joints - 1)
            a = angle + bend * s
            step = run[:, None] * np.cos(a)[..., None] + over[:, None] * (side * np.sin(a))[..., None] + out[:, None] * (-0.30 * s * (1 - down[:, None]) + curl * s)[..., None]
            path.append(path[-1] + unit(step) * (reach / (joints - 1))[..., None])
        points.append(np.stack(path, 2).reshape(-1, joints, 3))
        shade = (0.80 + 0.4 * r()) * (0.50 + 0.72 * q ** 1.4)[None] * (0.82 + 0.36 * rng.random((many, 1)))
        tones.append((color[:, None] * shade[..., None]).reshape(-1, 3))
        greens.append(np.repeat(green, side_barbs))
        cup = unit(out[:, None] + over[:, None] * (side * 0.30) + run[:, None] * (0.45 * (q - 0.5))[None, :, None])
        faces_.append(cup.reshape(-1, 3))
        radii.append(np.repeat(0.0030 + 0.0010 * (size / 0.16), side_barbs) * (1 - 0.30 * np.repeat(down, side_barbs)))
    points, tones, greens, faces_, radii = (np.concatenate(v) for v in (points, tones, greens, faces_, radii))
    print("feathers", many, "barbs", len(points))
    hair = bpy.data.hair_curves.new("coat")
    hair.add_curves([joints] * len(points))
    hair.position_data.foreach_set("vector", seen(points).astype(np.float32).ravel())
    taper = np.array([1, 1, 0.9, 0.65, 0.2], dtype=np.float32)
    fields = [("radius", "FLOAT", "POINT", (radii[:, None] * taper).ravel(), "value"),
              ("tone", "FLOAT_COLOR", "CURVE", np.c_[tones, np.ones(len(tones))], "color"),
              ("facing", "FLOAT_VECTOR", "CURVE", seen(faces_), "vector"),
              ("green", "FLOAT", "CURVE", greens, "value"), ("gloss", "FLOAT", "CURVE", 0.03 + 0.10 * greens, "value")]
    for name, kind, domain, values, slot in fields:
        layer = hair.attributes.new(name, kind, domain)
        layer.data.foreach_set(slot, np.asarray(values, dtype=np.float32).ravel())
    hair.materials.append(material("feather", feather_shader))
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("coat", hair))


def body():
    us, turns = np.meshgrid(np.linspace(0.004, 0.996, 160), np.linspace(0, 2 * math.pi, 96, endpoint=False), indexing="ij")
    out, _ = lie(us, turns)
    deg = np.abs(np.degrees(np.minimum(turns, 2 * math.pi - turns)))
    color, green, _ = tint(us, deg, np.full_like(us, 0.5))
    points = skin(us, turns) - out * 0.035
    tone = np.c_[(color * 0.45).reshape(-1, 3), np.ones(us.size)]
    mesh("skin", seen(points.reshape(-1, 3)), grid(160, 96, True), material("skin", skin_shader), tone=tone, green=green.ravel())
    coat()
    throat()
    head()
    tail()


def throat():
    """Small round mirrors, laid like tiles."""
    u, turn, size = rows(lambda u: 0.050 + 0.030 * ramp(0.10, 0.42, u), 0.80, 0.86)
    deg, luck = np.abs(np.degrees(turn)), rng.random(len(u))
    keep = on_throat(u, deg, luck)
    u, turn, size = u[keep], turn[keep], size[keep]
    out, run = lie(u, turn)
    jitter = (rng.random((len(u), 3)) - 0.5) * 0.24
    out = unit(out + run * -0.16 + jitter)
    run = unit(run - out * np.sum(run * out, -1, keepdims=True))
    over = np.cross(out, run)
    rings, round_ = 5, 14
    points, rims, faces = [], [], []
    a = np.linspace(0, 2 * math.pi, round_, endpoint=False)
    disc = grid(rings, round_, True)
    at = skin(u, turn)
    for i in range(len(u)):
        base = i * rings * round_
        frill = 1 + 0.05 * np.sin(a * 5 + i)
        for j in range(rings):
            r = 0.04 + 0.96 * j / (rings - 1)
            x, y = np.cos(a) * r * frill * size[i] * 0.60, np.sin(a) * r * frill * size[i] * 0.56
            points.append(at[i] + run[i] * x[:, None] + over[i] * y[:, None] + out[i] * (0.034 - 0.20 * size[i] * r * r))
            rims.append(np.full(round_, 1 - 0.85 * ramp(0.72, 1.0, r)))
        faces += [tuple(v + base for v in f) for f in disc]
    print("mirrors", len(u))
    mesh("throat", seen(np.concatenate(points)), faces, material("mirror", scale_shader), rim=np.concatenate(rims))


def ball(at, size, mat, squash=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=size, location=seen(at), segments=48, ring_count=32)
    made = bpy.context.object
    made.scale = squash
    bpy.ops.object.shade_smooth()
    made.data.materials.append(mat)


def head():
    eye = skin(np.array(EYE_AT), np.array(EYE_TURN))
    out, _ = lie(np.array(EYE_AT), np.array(EYE_TURN))
    ball(eye - out * 0.055, EYE_SIZE, material("eye", simple((0.006, 0.004, 0.003), 0.12, 1.0)))
    # a rim of bare dark skin
    ring, tube = 40, 10
    a, b = np.meshgrid(np.linspace(0, 2 * math.pi, ring, endpoint=False), np.linspace(0, 2 * math.pi, tube, endpoint=False), indexing="ij")
    n = seen(out)
    x = unit(np.cross([0, 1, 0], n))
    y = np.cross(n, x)
    r = 0.140 + 0.016 * np.cos(b)
    spots = seen(eye) + n * 0.004 + x * (r * np.cos(a) * 1.06)[..., None] + y * (r * np.sin(a) * 0.94)[..., None] + n * (0.016 * np.sin(b))[..., None]
    faces = [(i * tube + k, ((i + 1) % ring) * tube + k, ((i + 1) % ring) * tube + (k + 1) % tube, i * tube + (k + 1) % tube) for i in range(ring) for k in range(tube)]
    mesh("lid", spots.reshape(-1, 3), faces, material("lid", simple((0.020, 0.018, 0.017), 0.6)))
    # the small white tuft behind it
    tuft = material("tuft", simple((0.62, 0.59, 0.54), 0.9))
    for i in range(34):
        spot_u, spot_turn = 0.302 + 0.010 * rng.random(), EYE_TURN + 0.02 + 0.11 * (rng.random() - 0.5)
        o, f = lie(np.array(spot_u), np.array(spot_turn))
        p = skin(np.array(spot_u), np.array(spot_turn)) + o * 0.035
        s = np.cross(o, f)
        f = unit(f + s * (rng.random() - 0.5) * 0.4 + o * 0.12)
        w = 0.0035
        long = 0.045 + 0.02 * rng.random()
        mesh("tuft", seen(np.array([p - s * w, p + s * w, p + f * long + s * w * 0.3, p + f * long - s * w * 0.3])), [(0, 1, 2, 3)], tuft)
    horn = material("bill", simple((0.012, 0.011, 0.011), 0.30, 0.25))
    for part, (low, high) in enumerate([(0.05, 0.98), (1.02, 1.95)]):
        steps, round_ = 60, 14
        s = np.linspace(0, 1, steps)
        w = 0.092 * (1 - s) ** 0.75 * 0.75 + 0.021
        turn = np.linspace(low * math.pi, high * math.pi, round_)
        middle = np.stack([-0.12 + 2.0 * s, -0.02 - 0.075 * s * s, 0 * s], -1)
        ring_ = middle[:, None] + np.stack([0 * s[:, None] * turn[None], (w[:, None] * np.sin(turn)[None]) * (0.92 if part else 1.0), w[:, None] * np.cos(turn)[None]], -1)
        mesh("bill", seen(ring_.reshape(-1, 3)), grid(steps, round_), horn)


def blade_shader(kind):
    def build(tree):
        if LIGHT == "data":
            normal = add(tree, "ShaderNodeNewGeometry").outputs["Normal"]
            return data_shader(tree, normal, 0.35 if kind == "cover" else 0.0, 0.0)
        uv = add(tree, "ShaderNodeSeparateXYZ", {0: add(tree, "ShaderNodeUVMap", uv_map="uv").outputs[0]})
        math_ = lambda op, a, b=0.0, c=0.0: add(tree, "ShaderNodeMath", {0: a, 1: b, 2: c}, operation=op).outputs[0]
        x, y = uv.outputs[0], uv.outputs[1]
        # barbs slant out from the quill toward the tip
        slant = math_("MULTIPLY_ADD", math_("ABSOLUTE", x), -5.0, math_("MULTIPLY", y, 62.0))
        line = math_("MULTIPLY_ADD", math_("SINE", math_("MULTIPLY", slant, 6.2832)), 0.5, 0.5)
        noise = add(tree, "ShaderNodeTexNoise", {"Vector": add(tree, "ShaderNodeCombineXYZ", {0: math_("MULTIPLY", slant, 0.8), 1: x, 2: own(tree, "luck", "Fac")}).outputs[0], "Scale": 1.0, "Detail": 3.0}).outputs[0]
        quill = math_("SMOOTH_MIN", 1.0, math_("DIVIDE", math_("ABSOLUTE", x), 0.09), 0.1)
        tones = {"hand": ((0.120, 0.088, 0.070), (0.300, 0.225, 0.175)), "tail": ((0.012, 0.012, 0.016), (0.045, 0.045, 0.052)), "cover": ((0.050, 0.052, 0.034), (0.130, 0.120, 0.075))}[kind]
        color = add(tree, "ShaderNodeMix", {0: math_("MULTIPLY_ADD", line, 0.4, math_("MULTIPLY", noise, 0.6)), 6: (*tones[0], 1), 7: (*tones[1], 1)}, data_type="RGBA").outputs[2]
        color = add(tree, "ShaderNodeMix", {0: quill, 6: (0.016, 0.012, 0.010, 1), 7: color}, data_type="RGBA").outputs[2]
        horn = add(tree, "ShaderNodeBsdfPrincipled", {"Base Color": color, "Roughness": 0.45, "Sheen Weight": 0.3, "Specular IOR Level": 0.45}).outputs[0]
        clear = add(tree, "ShaderNodeBsdfTranslucent", {"Color": add(tree, "ShaderNodeMix", {0: 0.5, 6: color, 7: (0.78, 0.58, 0.42, 1)}, data_type="RGBA").outputs[2]}).outputs[0]
        both = blend(tree, horn, clear, 0.50 if kind == "hand" else 0.25)
        if kind != "hand":
            return both
        # the vanes are thin: the garden shows through, most at the tips
        thin = math_("MULTIPLY", quill, math_("MULTIPLY_ADD", y, 0.34, math_("MULTIPLY_ADD", line, -0.16, 0.24)))
        return blend(tree, both, add(tree, "ShaderNodeBsdfTransparent").outputs[0], thin)

    return build


def blades(specs):
    """Long feathers as curved leaves: foot, way, side, length, width, bend, where the quill runs, luck."""
    rows_, columns = 26, 9
    s, x = np.linspace(0, 1, rows_), np.linspace(-1, 1, columns)
    points, uvs, lucks, faces = [], [], [], []
    for foot, way, side, long, wide, bend, quill, luck in specs:
        up = np.cross(way, side)
        form = (0.40 + 0.60 * ramp(0, 0.35, s)) * np.where(s > 0.78, np.sqrt(np.maximum(1 - ((s - 0.78) / 0.225) ** 2, 0)), 1) * (1 - 0.22 * s)
        off = (x[None] - quill) * (wide / 2) * form[:, None]
        p = foot + way * (long * s)[:, None, None] + side * (bend * long * s ** 2)[:, None, None] + side * off[..., None]
        p = p + up * (-0.9 * off ** 2 / wide + 0.02 * long * s[:, None] ** 2)[..., None]
        faces += [tuple(v + len(points) * rows_ * columns for v in f) for f in grid(rows_, columns)]
        points.append(p.reshape(-1, 3))
        uvs.append(np.stack(np.broadcast_arrays(x[None] - quill, s[:, None]), -1).reshape(-1, 2))
        lucks.append(np.full(rows_ * columns, luck * 40))
    return np.concatenate(points), faces, np.concatenate(uvs), np.concatenate(lucks)


def tail():
    foot = skin(np.array(0.955), np.array(0.4))
    _, run = lie(np.array(0.95), np.array(0.4))
    down = unit(run + np.array([0, -0.10, 0]))
    across = unit(np.cross(down, [0.25, 0.9, 0.55]))
    specs = []
    for i in np.argsort(-np.abs(np.arange(10) - 4.5)):
        k = i / 9 * 2 - 1
        a = k * 0.24
        way, side = down * math.cos(a) + across * math.sin(a), across * math.cos(a) - down * math.sin(a)
        off = np.cross(down, across) * 0.012 * (4.5 - abs(i - 4.5))
        specs.append((foot + across * 0.13 * k + off, way, side, 2.2 + 0.55 * abs(k), 0.34, 0.05 * k, 0.25 * np.sign(k), rng.random()))
    points, faces, uvs, lucks = blades(specs)
    mesh("tail", seen(points), faces, material("tail", blade_shader("tail")), uvs, luck=lucks)


def wing(beat, near):
    """One wing at one moment of its beat, in turns."""
    a = beat * 2 * math.pi
    out = 1 if near else -1
    sweep, speed = -0.76 + 0.72 * math.sin(a), math.cos(a)
    ahead, up, aside = np.array([0.95, -0.3, 0]), np.array([0.3, 0.95, 0]), np.array([0, 0, out])
    lift = 0.66 + 0.20 * math.sin(2 * a + 0.5) - 0.16 * math.sin(a)
    span = unit((aside * math.cos(sweep) + ahead * math.sin(sweep)) * math.cos(lift) + up * math.sin(lift))
    goes = unit(ahead * math.cos(sweep) - aside * math.sin(sweep))
    trail = goes * (-0.95 * speed) + up * (-0.62 + 0.2 * abs(speed))
    hind = unit(trail - span * np.dot(trail, span))
    root = skin(np.array(0.52), np.array(0.75 * out)) - np.array([0, 0, 0.12 * out])
    luck = np.random.default_rng(5)

    def put(at, angle, long, wide, bend, quill, lift_=0.0):
        way, side = span * math.cos(angle) + hind * math.sin(angle), hind * math.cos(angle) - span * math.sin(angle)
        return (root + span * at + np.cross(span, hind) * lift_, way, side, long, wide, bend, quill, luck.random())

    drag = 0.10 + 0.05 * speed * speed
    hand = [put(0.10 + 0.14 * i, 1.66 - 0.12 * i, 1.30 + 0.07 * i, 0.50, 0.05, -0.25, 0.004 * i) for i in range(6)]
    for i in range(10):
        k = i / 9
        hand.append(put(0.88 + 0.085 * i, 0.98 * (1 - k) ** 1.15 + 0.03, 1.8 + 2.9 * k ** 0.85, 0.50 - 0.12 * k, drag, -0.40, 0.024 + 0.004 * i))
    cover = []
    for row in range(4):
        for i in range(22):
            k = i / 21
            cover.append(put(0.0 + 1.45 * k, 1.5 - 1.15 * k - 0.08 * row, (0.74 - 0.15 * row) * (1 - 0.5 * k) * (0.85 + 0.3 * luck.random()), (0.19 - 0.025 * row) * (1 - 0.35 * k), 0.05, 0, (0.07 + 0.012 * row)))
    return hand, cover


def lamp(way, power, color, size):
    from mathutils import Matrix, Vector

    data = bpy.data.lights.new("lamp", "AREA")
    data.energy, data.color, data.size = power, color, size
    made = bpy.data.objects.new("lamp", data)
    middle = Vector((-2.2, -0.4, 0))
    toward = Vector(way).normalized()
    made.matrix_world = Matrix.Translation(middle + toward * 16) @ toward.to_track_quat("Z", "Y").to_matrix().to_4x4()
    bpy.context.scene.collection.objects.link(made)


def studio(box, samples):
    """An empty room with the camera on a box (left, foot, right, top) in centimeters, and the light of the hour."""
    global scene
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    left, foot, right, top = box
    eye = bpy.data.cameras.new("eye")
    eye.type, eye.ortho_scale = "ORTHO", max(right - left, top - foot)
    camera = bpy.data.objects.new("eye", eye)
    camera.location = ((left + right) / 2, (foot + top) / 2, 30)
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.world = bpy.data.worlds.new("air")
    scene.world.use_nodes = True
    air = scene.world.node_tree.nodes["Background"]
    if LIGHT == "night":
        # a warm lamp before it on the right, the last cool sky behind it on the left
        air.inputs[0].default_value, air.inputs[1].default_value = (0.16, 0.25, 0.46, 1), 0.42
        lamp((0.55, 0.38, 0.80), 4600, (1.0, 0.76, 0.50), 5)
        lamp((-0.55, 0.80, -0.62), 6200, (0.42, 0.66, 1.0), 5)
        lamp((0.55, -0.35, -0.75), 2200, (0.40, 0.60, 1.0), 4)
        lamp((-0.2, -0.85, 0.55), 1100, (1.0, 0.72, 0.52), 7)
    else:
        air.inputs[0].default_value, air.inputs[1].default_value = (0.66, 0.80, 1.0, 1), 0.72
        lamp((0.40, 0.72, 0.62), 3400, (1.0, 0.94, 0.82), 3)
        lamp((-0.45, 0.85, -0.55), 4200, (1.0, 0.92, 0.76), 4)
        lamp((-0.2, -0.85, 0.55), 1300, (0.86, 1.0, 0.72), 7)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 5
    scene.cycles.transparent_max_bounces = 24
    scene.cycles_curves.shape = "RIBBONS"
    scene.render.threads_mode, scene.render.threads = "FIXED", 2
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = WIDE, round(WIDE * (top - foot) / (right - left))
    scene.view_settings.view_transform = "Raw" if LIGHT == "data" else "Standard"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "16"


BODY = (-7.2, -3.45, 2.1, 1.05)
WINGS = (-5.6, -1.9, 2.4, 5.6)
PHASES = 12
if WHAT == "body":
    for DATA in (0, 1) if LIGHT == "data" else (0,):
        rng = np.random.default_rng(11)
        studio(BODY, SAMPLES)
        if LIGHT != "data":
            scene.cycles.use_denoising = True
            scene.cycles.denoising_prefilter = "ACCURATE"
        body()
        scene.render.filepath = f"{OUT}/bird-{LIGHT}{DATA if LIGHT == 'data' else ''}.png"
        bpy.ops.render.render(write_still=True)
else:
    for near in (False, True):
        for phase in [int(v) for v in sys.argv[6:]] or range(PHASES):
            studio(WINGS, SAMPLES)
            scene.cycles.use_denoising = True
            # the shutter stays open until the next picture begins, so one runs into the other
            moments = 6
            parts = [wing((phase + 0.85 * (m / (moments - 1) - 0.5)) / PHASES, near) for m in range(moments)]
            for which, name in enumerate(("hand", "cover")):
                poses = [blades(part[which]) for part in parts]
                made = mesh(name, seen(poses[0][0]), poses[0][1], material(name, blade_shader(name)), poses[0][2], luck=poses[0][3])
                made.shape_key_add(name="Basis")
                for m in range(1, moments):
                    key = made.shape_key_add(name=f"m{m}")
                    key.data.foreach_set("co", seen(poses[m][0]).astype(np.float32).ravel())
                    for frame, value in ((m - 1, 0.0), (m, 1.0), (m + 1, 0.0)):
                        key.value = value
                        key.keyframe_insert("value", frame=frame + 1)
                for layer in made.data.shape_keys.animation_data.action.layers:
                    for strip in layer.strips:
                        for bag in strip.channelbags:
                            for curve in bag.fcurves:
                                for point in curve.keyframe_points:
                                    point.interpolation = "LINEAR"
                made.cycles.use_motion_blur = made.cycles.use_deform_motion = True
                made.cycles.motion_steps = 3
            scene.render.use_motion_blur = True
            scene.render.motion_blur_shutter = moments - 1
            scene.frame_set(1)
            scene.render.motion_blur_position = "START"
            scene.render.filepath = f"{OUT}/wing-{LIGHT}-{'near' if near else 'far'}-{phase:02d}.png"
            bpy.ops.render.render(write_still=True)
