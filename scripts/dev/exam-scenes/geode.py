"""Renders the cut stone of the geode scene with Blender's Cycles. Run from the repository with a Python that has bpy:
   python scripts/dev/exam-scenes/geode.py <work folder> <night|day> <wide|small> [state ...]
The work folder also holds small_empty_room_1_2k.hdr (Poly Haven, CC0), the room that the facets mirror.
For each state (days of growth) it leaves in the work folder what geode-pack.py needs: the picture under soft light, the
picture with light coming out of the stone, and which way every facet looks."""
import math
import sys
from pathlib import Path

import bpy
import numpy as np

WORK, LIGHT, CARD = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
STATES = [int(s) for s in sys.argv[4:] if s.isdigit()] or [0, 1, 2, 3]
# how far each size of crystal has grown in each state: at first there is only the fine lining
GROWN = {"lining": (1, 1, 1, 1), "small": (0, 0.9, 1, 1), "middle": (0, 0.6, 0.8, 1), "large": (0, 0.46, 0.64, 1)}
NIGHT = LIGHT == "night"
FINE = 0.6 if "--fast" in sys.argv else 1.0
rng = np.random.default_rng(11 if NIGHT else 23)
# one unit is the card's height; the wide card is 9 long
W, H = 10.4, 1.7
STEP = 1 / 150


def noise(x: np.ndarray, y: np.ndarray, seed: int) -> np.ndarray:
    """Smooth noise from -1 to 1."""
    r = np.random.default_rng(seed).uniform(-1, 1, (64, 64))
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = x - i, y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    at = lambda a, b: r[b % 64, a % 64]
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v


def edge(x: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Above 0 inside the hollow."""
    x = x + 0.10 * noise(x * 1.3 + 5, y * 1.3, 1)
    y = y + 0.07 * noise(x * 1.1, y * 1.1 + 9, 2) + 0.03 * noise(x * 3.7, y * 3.7, 3) - (0.03 if NIGHT else -0.02)
    middle, half = (5.65, 3.20) if NIGHT else (5.60, 3.15)
    k = np.clip((x - middle) / half, -1, 1)
    return 0.43 * (1 - np.abs(k) ** 4.6) ** 0.62 * (1 + 0.10 * np.sin(x * 1.7 + (0 if NIGHT else 2))) - np.abs(y)


def far_from_edge() -> np.ndarray:
    """How far every point of the cut is from the hollow's edge (outside: below 0)."""
    x, y = np.meshgrid((np.arange(NX) + 0.5) * STEP - 0.7, (np.arange(NY) + 0.5) * STEP - H / 2)
    fx = np.linspace(-0.7, W - 0.7, 4000)
    fy = np.linspace(-0.6, 0.6, 1600)
    gx, gy = np.meshgrid(fx, fy)
    on = edge(gx, gy) > 0
    line = (on[:-1, :-1] != on[1:, :-1]) | (on[:-1, :-1] != on[:-1, 1:])
    lx, ly = gx[:-1, :-1][line][::3], gy[:-1, :-1][line][::3]
    out = np.empty(x.size)
    flat = np.stack([x.ravel(), y.ravel()], -1)
    for n in range(0, len(flat), 4000):
        part = flat[n : n + 4000]
        out[n : n + 4000] = np.sqrt(((part[:, None, 0] - lx) ** 2 + (part[:, None, 1] - ly) ** 2).min(1))
    out = out.reshape(x.shape)
    return np.where(edge(x, y) > 0, out, -out)


NX, NY = int(W / STEP), int(H / STEP)
FAR = far_from_edge()


def inside(x: np.ndarray, y: np.ndarray) -> np.ndarray:
    u = np.clip((x + 0.7) / STEP - 0.5, 0, NX - 1.001)
    v = np.clip((y + H / 2) / STEP - 0.5, 0, NY - 1.001)
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    u, v = u - i, v - j
    return (FAR[j, i] * (1 - u) + FAR[j, i + 1] * u) * (1 - v) + (FAR[j + 1, i] * (1 - u) + FAR[j + 1, i + 1] * u) * v


def depth(d: np.ndarray) -> np.ndarray:
    """How deep the hollow goes, by the distance from its edge."""
    e = np.clip(d / 0.42, 0, 1)
    return -0.72 * (1 - (1 - e) ** 2.4) ** 0.7


def material(name: str) -> tuple[bpy.types.Material, bpy.types.Nodes, bpy.types.NodeLinks]:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links


def mesh(name: str, points: np.ndarray, faces: np.ndarray) -> bpy.types.Object:
    me = bpy.data.meshes.new(name)
    me.from_pydata(points.tolist(), [], faces.tolist())
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def stone() -> bpy.types.Object:
    """The cut face with its bands of agate, the hollow in it, and the rough skin of the stone outside."""
    nx, ny = NX, NY
    x, y = np.meshgrid((np.arange(nx) + 0.5) * STEP - 0.7, (np.arange(ny) + 0.5) * STEP - H / 2)
    d = inside(x, y)
    skin = np.clip((-d - 0.50 + 0.06 * noise(x * 4, y * 4, 5)) / 0.10, 0, 1)
    rough = sum(noise(x * f, y * f, 20 + n) / f for n, f in enumerate((5, 11, 23, 47)))
    z = np.where(d > 0, depth(d), 0) - skin * (0.05 + 0.5 * np.clip(-d - 0.5, 0, 1)) + skin * rough * 0.40
    points = np.stack([x, y, z], -1).reshape(-1, 3)
    i = np.arange(nx * ny).reshape(ny, nx)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    ob = mesh("stone", points, faces)

    # bands: thin rings that all follow the hollow, each a little different, as they were laid down
    ring = -d + 0.016 * noise(x * 5, y * 5, 7) + 0.006 * noise(x * 15, y * 15, 8)
    lay = np.random.default_rng(4 if NIGHT else 9)
    n = 2400
    tone = np.zeros((n, 3))
    if NIGHT:
        kinds = [(0.80, 0.80, 0.86), (0.36, 0.40, 0.52), (0.13, 0.15, 0.24), (0.58, 0.56, 0.66), (0.24, 0.20, 0.34), (0.50, 0.34, 0.26)]
        odds = [0.24, 0.26, 0.17, 0.17, 0.10, 0.06]
    else:
        kinds = [(0.84, 0.87, 0.93), (0.30, 0.50, 0.80), (0.93, 0.93, 0.95), (0.82, 0.38, 0.52), (0.52, 0.68, 0.90), (0.92, 0.66, 0.75)]
        odds = [0.3, 0.18, 0.24, 0.08, 0.14, 0.06]
    at = 0
    while at < n:
        wide = int(lay.choice([14, 26, 48, 95], p=[0.36, 0.34, 0.2, 0.1]))
        tone[at : at + wide] = np.array(kinds[lay.choice(6, p=odds)]) * lay.uniform(0.86, 1.1)
        at += wide
    tone = np.stack([np.convolve(tone[:, c], np.ones(5) / 5, "same") for c in range(3)], -1)
    band = tone[np.clip(ring / 0.62 * n, 0, n - 1).astype(int)]
    # just round the hollow: a rim of milky quartz
    rim = np.clip(1 - np.abs(-d - 0.012) / 0.034, 0, 1)[..., None]
    band = band * (1 - rim * 0.85) + np.array([0.84, 0.82, 0.88] if NIGHT else [0.95, 0.95, 0.97]) * rim * 0.85
    gray = np.array([0.20, 0.20, 0.215] if NIGHT else [0.60, 0.62, 0.66])
    shell = gray * (0.8 + 0.8 * rough[..., None] * 2 + 0.25 * noise(x * 60, y * 60, 9)[..., None])
    wall = np.array([0.13, 0.07, 0.24] if NIGHT else [0.46, 0.40, 0.86])
    color = np.where((d > 0)[..., None], wall, band * (1 - skin[..., None]) + shell * skin[..., None])
    layer = ob.data.color_attributes.new("tone", "FLOAT_COLOR", "POINT")
    layer.data.foreach_set("color", np.concatenate([np.clip(color, 0.01, 1), np.ones((ny, nx, 1))], -1).reshape(-1).astype(np.float32))
    flat = ob.data.attributes.new("rough", "FLOAT", "POINT")
    flat.data.foreach_set("value", np.where(d > 0, 0.4, 0.10 + 0.75 * skin).reshape(-1).astype(np.float32))
    hollow = ob.data.attributes.new("hollow", "FLOAT", "POINT")
    hollow.data.foreach_set("value", (d > 0).astype(np.float32).reshape(-1) + 0.10 * np.clip(1 + d / 0.25, 0, 1).reshape(-1) * (d <= 0).reshape(-1))
    for p in ob.data.polygons:
        p.use_smooth = True
    m, nodes, links = material("stone")
    b = nodes["Principled BSDF"]
    for name, socket in (("tone", "Base Color"), ("rough", "Roughness")):
        a = nodes.new("ShaderNodeAttribute")
        a.attribute_name = name
        links.new(a.outputs["Color" if name == "tone" else "Fac"], b.inputs[socket])
    a = nodes.new("ShaderNodeAttribute")
    a.attribute_name = "hollow"
    glow = nodes.new("ShaderNodeMath")
    glow.operation, glow.name = "MULTIPLY", "glow"
    glow.inputs[1].default_value = 0
    links.new(a.outputs["Fac"], glow.inputs[0])
    links.new(glow.outputs[0], b.inputs["Emission Strength"])
    b.inputs["Emission Color"].default_value = (0.62, 0.36, 1, 1) if NIGHT else (0.92, 0.88, 1, 1)
    ob.data.materials.append(m)
    return ob


def quartz(milky: float, clearest: float, tints: tuple[tuple[float, float, float], ...]) -> bpy.types.Material:
    """Clear and deep in color at the tip, milky at the root, with veils inside. `clearest`: how clear the tip is, 0
    to 1; `tints`: root, middle, tip."""
    m, nodes, links = material("quartz")
    b = nodes["Principled BSDF"]
    b.inputs["IOR"].default_value = 1.545
    b.inputs["Roughness"].default_value = 0.0
    place = nodes.new("ShaderNodeTexCoord")
    part = nodes.new("ShaderNodeSeparateXYZ")
    links.new(place.outputs["Object"], part.inputs[0])
    cloud = nodes.new("ShaderNodeTexNoise")
    cloud.inputs["Scale"].default_value, cloud.inputs["Detail"].default_value = 3.2, 5
    links.new(place.outputs["Object"], cloud.inputs["Vector"])
    mix = nodes.new("ShaderNodeMath")
    mix.operation = "MULTIPLY_ADD"
    links.new(cloud.outputs["Fac"], mix.inputs[0])
    mix.inputs[1].default_value = -0.55
    links.new(part.outputs["Z"], mix.inputs[2])
    clear = nodes.new("ShaderNodeMapRange")
    links.new(mix.outputs[0], clear.inputs["Value"])
    clear.inputs["From Min"].default_value, clear.inputs["From Max"].default_value = -0.24 + milky, 0.24 + milky
    clear.inputs["To Min"].default_value, clear.inputs["To Max"].default_value = 0.25, clearest
    links.new(clear.outputs["Result"], b.inputs["Transmission Weight"])
    ramp = nodes.new("ShaderNodeValToRGB")
    links.new(part.outputs["Z"], ramp.inputs["Fac"])
    stops = ramp.color_ramp.elements
    stops[0].color, stops[0].position = (*tints[0], 1), 0.05
    stops[1].color, stops[1].position = (*tints[2], 1), 0.92
    stops.new(0.45).color = (*tints[1], 1)
    links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    return m


def crystal(n: int) -> bpy.types.Mesh:
    """One six-sided point, 1 long, its sides and the faces of its tip all a little unequal."""
    import bmesh

    r = np.random.default_rng(100 + n)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    wide = r.uniform(0.17, 0.27)
    planes = [((0, 0, 0), (0, 0, -1))]
    for k in range(6):
        a = k * math.pi / 3
        c = math.cos(a), math.sin(a)
        s = wide * r.uniform(0.78, 1.15)
        planes.append(((c[0] * s, c[1] * s, 0), (c[0], c[1], r.uniform(-0.01, 0.05))))
        # real quartz: three large faces and three small ones meet at the tip, 38 degrees from the axis
        t = r.uniform(0.90, 1.0) if k % 2 else r.uniform(1.0, 1.10)
        if n < 6:
            t = r.uniform(0.98, 1.03)
        planes.append(((0, 0, t), (c[0] * 0.785, c[1] * 0.785, 0.62)))
    for at, way in planes:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=at, plane_no=way, clear_outer=True)
        edges = [e for e in bm.edges if e.is_boundary]
        if edges:
            bmesh.ops.holes_fill(bm, edges=edges)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.006, segments=1, affect="EDGES")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(f"crystal{n}")
    bm.to_mesh(me)
    return me


# the great ones, two to a line: across, how far from the lower edge (or, below 0, the upper), way (3), length, thickness
LARGE = [
    (2.94, 0.11, -0.12, 0.62, 0.76, 0.42, 1.12), (3.26, 0.11, 0.16, 0.84, 0.50, 0.66, 1.05),
    (3.62, -0.13, -0.16, -0.66, 0.70, 0.40, 1.05), (3.66, 0.13, 0.42, 0.62, 0.66, 0.50, 1.1),
    (4.32, 0.11, -0.24, 0.80, 0.52, 0.60, 1.05), (4.66, 0.08, 0.16, 0.70, 0.68, 0.38, 1.1),
    (4.92, -0.13, 0.22, -0.70, 0.66, 0.46, 1.0), (5.14, 0.12, 0.20, 0.86, 0.46, 0.74, 1.04),
    (5.62, 0.13, 0.46, 0.60, 0.66, 0.54, 1.1), (6.02, -0.13, -0.26, -0.66, 0.70, 0.44, 1.0),
    (6.42, 0.11, -0.16, 0.86, 0.48, 0.72, 1.08), (6.74, 0.08, 0.10, 0.70, 0.68, 0.40, 1.1),
    (7.02, 0.13, 0.38, 0.68, 0.62, 0.54, 1.0), (7.46, -0.14, -0.20, -0.60, 0.76, 0.40, 1.05),
]


def plant() -> list[tuple[bpy.types.Object, float, str]]:
    """Seeds the hollow's wall. Gives each crystal with its full length and its size's name."""
    from mathutils import Matrix, Vector

    shapes = [crystal(n) for n in range(18)]
    if NIGHT:
        tints = [((0.90, 0.85, 0.97), (0.80, 0.62, 0.97), (0.60, 0.34, 0.93))] * 3
    else:
        # rock crystal with a breath of blue, pale amethyst, rose
        tints = [
            ((0.98, 0.99, 1.0), (0.84, 0.95, 1.0), (0.66, 0.88, 1.0)),
            ((0.98, 0.95, 1.0), (0.84, 0.70, 1.0), (0.68, 0.48, 1.0)),
            ((1.0, 0.95, 0.97), (1.0, 0.76, 0.86), (1.0, 0.60, 0.76)),
        ]
    kinds = [quartz(m, 1.0, c) for m, c in zip((-0.12, 0.0, 0.12), tints)]
    # the great ones have more veils in them, so they stand out from the dark behind them
    grand = [quartz(-0.02, 0.9, c) for c in tints]
    out = []
    cells: dict[tuple[int, int], list[tuple[float, float, float]]] = {}

    def free(x: float, y: float, base: float) -> bool:
        i, j = int(x / 0.12), int(y / 0.12 + 50)
        near = (q for a in range(-1, 2) for b in range(-1, 2) for q in cells.get((i + a, j + b), ()))
        return all((x - a) ** 2 + (y - b) ** 2 > (base + c) ** 2 for a, b, c in near)

    def put(x: float, y: float, way: "Vector", length: float, thick: float, size: str, base: float) -> None:
        cells.setdefault((int(x / 0.12), int(y / 0.12 + 50)), []).append((x, y, base))
        z = float(depth(inside(np.array(x), np.array(y)))) - 0.03 * length
        ob = bpy.data.objects.new("c", shapes[rng.integers(6) if size == "large" else rng.integers(len(shapes))])
        spin = Matrix.Rotation(rng.uniform(0, 2 * math.pi), 4, "Z")
        ob["at"] = [v for row in Matrix.Translation((x, y, z)) @ way.to_track_quat("Z", "Y").to_matrix().to_4x4() @ spin for v in row]
        ob["thick"] = thick
        if not ob.data.materials:
            ob.data.materials.append(kinds[0])
        ob.material_slots[0].link = "OBJECT"
        ob.material_slots[0].material = grand[len(out) % 3] if size == "large" else kinds[1 if size == "lining" else rng.integers(3)]
        bpy.context.collection.objects.link(ob)
        out.append((ob, length, size))

    for x, off, *way, length, thick in LARGE:
        up = np.linspace(-0.6, 0.6, 600)
        within = up[inside(np.full(600, x), up) > 0]
        y = within[0] + off if off > 0 else within[-1] + off
        put(x, y, Vector(way).normalized(), length, thick, "large", 0.07)
    # (size, how many tries, shortest, longest, room each takes of its length, how far it leans at random)
    for size, many, short, long, room, loose in (
        ("middle", 5000, 0.17, 0.36, 0.20, 0.24),
        ("small", 16000, 0.08, 0.16, 0.20, 0.30),
        ("lining", 90000, 0.030, 0.062, 0.17, 0.40),
    ):
        for _ in range(many):
            x, y = rng.uniform(2.1, 9.2), rng.uniform(-0.56, 0.56)
            d = float(inside(np.array(x), np.array(y)))
            length = min(short + (long - short) * rng.random() ** 1.6, 0.05 + 1.6 * d)
            # the lining goes on under all others, so nothing is bare when they are still small
            if d < 0.006 or not free(x if size != "lining" else x + 100, y, length * room):
                continue
            e = 0.02
            slope = [
                float(depth(inside(np.array(x + a), np.array(y + b))) - depth(inside(np.array(x - a), np.array(y - b)))) / (2 * e)
                for a, b in ((e, 0), (0, e))
            ]
            way = Vector((-slope[0] * 0.8, -slope[1] * 0.8 + 0.12, 0.8)).normalized() + Vector(rng.normal(0, loose, 3))
            way.z = max(way.z, 0.15)
            put(x, y, way.normalized(), length, rng.uniform(0.85, 1.25), size, length * room)
            if size == "lining":
                last = cells[(int(x / 0.12), int(y / 0.12 + 50))].pop()
                cells.setdefault((int((x + 100) / 0.12), int(y / 0.12 + 50)), []).append((x + 100, y, last[2]))
    print(len(out), "crystals")
    return out


def lamp(at: tuple[float, float, float], size: tuple[float, float], power: float, color: tuple[float, float, float]) -> bpy.types.Object:
    from mathutils import Vector

    power *= 1 if NIGHT else 0.42
    data = bpy.data.lights.new("lamp", "AREA")
    data.shape, data.size, data.size_y, data.energy, data.color = "RECTANGLE", *size, power, color
    ob = bpy.data.objects.new("lamp", data)
    ob.location = at
    ob.rotation_euler = (Vector((at[0] * 0.8 + 1.1, 0, -0.2)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(ob)
    return ob


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.render.threads_mode, scene.render.threads = "FIXED", 2
    c = scene.cycles
    c.device, c.samples, c.use_denoising, c.max_bounces, c.transmission_bounces = "CPU", 26, True, 14, 12
    c.caustics_reflective = c.caustics_refractive = True
    c.sample_clamp_indirect = 6
    rock = stone()
    crystals = plant()
    lamps = [
        lamp((1.5, 2.6, 2.6), (2.2, 0.6), 190, (0.86, 0.90, 1)),
        lamp((5.2, 3.0, 1.9), (1.4, 0.5), 220, (1, 0.93, 0.95)),
        lamp((8.2, -2.4, 2.4), (1.8, 0.5), 130, (0.80, 0.72, 1) if NIGHT else (1, 0.92, 0.84)),
        lamp((4.6, 0.6, 5.5), (4.2, 0.35), 190, (1, 1, 1)),
    ]
    # small lights deep in the hollow, for the second picture
    lights = []
    for n in range(13):
        data = bpy.data.lights.new("deep", "POINT")
        data.energy, data.shadow_soft_size = 1.5, 0.05
        data.color = (0.72, 0.55, 1) if NIGHT else (1, 0.96, 0.97)
        one = bpy.data.objects.new("deep", data)
        one.location = (2.7 + n * 0.5, (-0.12, 0.10, 0.0)[n % 3], -0.42)
        bpy.context.collection.objects.link(one)
        lights.append(one)
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    air = world.node_tree.nodes["Background"]
    # a real room with one tall window, so that the facets have something to mirror
    links, place = world.node_tree.links, world.node_tree.nodes.new("ShaderNodeTexCoord")
    sky, turn = world.node_tree.nodes.new("ShaderNodeTexEnvironment"), world.node_tree.nodes.new("ShaderNodeMapping")
    sky.image = bpy.data.images.load(str(WORK / "small_empty_room_1_2k.hdr"))
    # the stone lies flat and looks at the room's window
    turn.inputs["Rotation"].default_value = (math.radians(78), math.radians(12), 0)
    links.new(place.outputs["Generated"], turn.inputs[0])
    links.new(turn.outputs[0], sky.inputs[0])
    links.new(sky.outputs[0], air.inputs[0])
    eye = bpy.data.cameras.new("eye")
    see = bpy.data.objects.new("eye", eye)
    bpy.context.collection.objects.link(see)
    scene.camera = see
    wide = CARD == "wide"
    across, x = (9.0, 4.5) if wide else (3.52, 3.36)
    far = 9.0
    see.location = (x, 0, far)
    eye.angle = 2 * math.atan(across / 2 / far)
    size = (1840, 206) if wide else (732, 208)
    scene.render.resolution_x, scene.render.resolution_y = (round(v * FINE) for v in size)
    view = scene.view_layers[0]
    view.use_pass_normal = True
    scene.render.image_settings.media_type = "MULTI_LAYER_IMAGE"
    scene.render.image_settings.file_format = "OPEN_EXR_MULTILAYER"
    scene.render.image_settings.color_depth = "16"
    from mathutils import Matrix

    glow = rock.data.materials[0].node_tree.nodes["glow"].inputs[1]
    for s in STATES:
        for ob, length, size in crystals:
            grown = GROWN[size][s]
            ob.hide_render = grown == 0
            k = max(length * grown, 1e-4)
            # a young point is short and stout
            fat = k * ob["thick"] * (1.25 - 0.25 * grown)
            m = Matrix([ob["at"][i * 4 : i * 4 + 4] for i in range(4)])
            ob.matrix_world = m @ Matrix.Diagonal((fat, fat, k, 1))
        for kind in ("lit",) if "--lit" in sys.argv else ("lit", "glow"):
            for one in lamps:
                one.hide_render = kind == "glow"
            air.inputs[1].default_value = (0.30 if NIGHT else 1.25) if kind == "lit" else 0.0
            glow.default_value = 0 if kind == "lit" else 2.0
            for one in lights:
                one.hide_render = kind == "lit"
            scene.render.resolution_percentage = 100 if kind == "lit" else 72
            scene.render.filepath = str(WORK / f"{LIGHT}-{CARD}-{s}-{kind}.exr")
            bpy.ops.render.render(write_still=True)


main()
