"""The reed pond just after sunrise: gold reeds round blue water, with water lilies open on it.

    python scripts/dev/reed-pond-scene.py <day|night> <out.exr> <width> <height> <samples>

<<<<<<< HEAD
The reeds are put together from scanned blades (ambientCG Foliage001) and plumes built hair by hair.
=======
The reeds are put together from scanned blades and seed heads (ambientCG Foliage001 and Foliage002).
>>>>>>> dfc577fd03a6d15f3744c6195caadd16bf943bff
The sun stands low behind us, so it lights the reeds from the front and the sky in the water is the blue one across from it.
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import find_objects, label

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s = importlib.import_module("streams-kit")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN, MOON = 1.55, 0.5, 31.0, 142, 38
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(14, 1), s.Wander(4, 2), s.Wander(1.1, 3)


# ---- the pond: narrow at the eye, opening toward its far bank
def outside(x, y):
    """How far a point is beyond the water's edge (below 0: in the water)."""
    left = -(2.2 + 0.30 * y + 1.1 * np.sin(y / 6.5) * smooth(4, 14, y))
    right = 2.3 + 0.36 * y - 1.5 * np.sin(y / 8.0 + 0.6) * smooth(5, 16, y)
    d = np.maximum(np.maximum(left - x, x - right), y - 58 - 5 * np.sin(x / 13))
    return d + 0.55 * mid(x, y) + 0.2 * small(x, y)


def ground(x, y):
    d = outside(x, y)
    return -1.3 * smooth(0.6, -2.4, d) - 0.12 + 0.42 * smooth(-0.6, 2.2, d) + 0.05 * small(x, y) + 0.5 * smooth(4, 40, d) * (1 + 0.6 * big(x, y))


mud = s.height_picture("brown_mud_02")
x, y = s.view_grid(1.0, 400, int(700 * fine), int(900 * fine), 0.85, 3)
z = ground(x, y) + (s.lay(mud, x, y, 1.9) - 0.5) * 0.05 * smooth(60, 15, y)
land = s.sheet("land", x, y, z, [("wild", 0.5 * big(x, y + 9) + 0.5 * mid(x + 7, y))])
p = s.Paint("land")
grassy = p.mix(p.step(p.number("wild"), -0.6, 0.8), p.tone(p.scan("leafy_grass", "diff", 2.6), 0.9, 0.55), p.tone(p.scan("sparse_grass", "diff", 2.2), 0.9, 0.9))
p.put(p.mix(p.step(p.height, 0.0, 0.16), p.tone(p.scan("brown_mud_02", "diff", 1.9), 0.9, 0.6), grassy), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.9
land.data.materials.append(p.m)


# ---- one reed, put together from scans
def parts(asset, least):
    img = bpy.data.images.load(s.scan_file(asset, "alpha"))
    w, h = img.size
    a = np.array(img.pixels[:], "f4").reshape(h, w, 4)[..., 0]
    marks, _ = label(a > 0.4)
    boxes = [(c.start / w, c.stop / w, r.start / h, r.stop / h) for r, c in find_objects(marks) if (r.stop - r.start) > least * h]
    return boxes, h / w


blade_boxes, _ = parts("Foliage001", 0.5)
print("blades", len(blade_boxes), flush=True)


def leaf_paint(asset, tint, thin):
    p = s.Paint(asset)
    at = p.node("ShaderNodeUVMap", uv_map="uv").outputs[0]
    diff = p.node("ShaderNodeTexImage", at, image=bpy.data.images.load(s.scan_file(asset, "diff"))).outputs[0]
    vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
    # reeds in autumn: most have turned gold, some are still green low down
    diff = p.tone(diff, 0.72, p.sum("ADD", 1.05, p.sum("MULTIPLY", vary, 0.55)), p.sum("ADD", 0.425, p.sum("MULTIPLY", vary, 0.045)))
    old = p.step(p.node("ShaderNodeObjectInfo").outputs["Random"], 0.16, 0.52)
    straw = p.mix(1.0, p.tone(diff, 0.35, 2.1), (1.0, 0.70, 0.30, 1), "MULTIPLY")
    diff = p.mix(1.0, p.mix(old, diff, straw), (*tint, 1), "MULTIPLY")
    front = p.node("ShaderNodeBsdfPrincipled", diff)
    front.inputs["Roughness"].default_value = 0.45
    back = p.node("ShaderNodeBsdfTranslucent", p.tone(diff, 1.1, 1.3))
    leaf = p.node("ShaderNodeMixShader", thin, front.outputs[0], back.outputs[0]).outputs[0]
    alpha = bpy.data.images.load(s.scan_file(asset, "alpha"), check_existing=True)
    alpha.colorspace_settings.name = "Non-Color"
    solid = p.node("ShaderNodeTexImage", at, image=alpha).outputs[0]
    p.put(p.node("ShaderNodeMixShader", solid, p.node("ShaderNodeBsdfTransparent").outputs[0], leaf).outputs[0], p.out.inputs[0])
    return p.m


<<<<<<< HEAD
def plume_paint():
    """Silky, brown at the root of each hair and pale at its tip; some heads are older and paler than others."""
    p = s.Paint("plume")
    vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
    along = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeUVMap", uv_map="uv").outputs[0]).outputs[1]
    dark, pale = p.mix(vary, (0.20, 0.105, 0.070, 1), (0.34, 0.235, 0.15, 1)), p.mix(vary, (0.42, 0.29, 0.20, 1), (0.62, 0.52, 0.38, 1))
    colour = p.mix(along, dark, pale)
    front = p.node("ShaderNodeBsdfPrincipled", colour)
    front.inputs["Roughness"].default_value = 0.4
    p.put(p.node("ShaderNodeMixShader", 0.55, front.outputs[0], p.node("ShaderNodeBsdfTranslucent", colour).outputs[0]).outputs[0], p.out.inputs[0])
    return p.m


def stem_paint():
    """Dark and wet at the foot, green to straw above, as its leaves are."""
    p = s.Paint("stem")
    vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
    along = p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeUVMap", uv_map="uv").outputs[0]).outputs[1]
    colour = p.mix(p.step(vary, 0.16, 0.52), (0.13, 0.16, 0.045, 1), (0.46, 0.33, 0.13, 1))
    p.put(p.mix(p.step(along, 0.10, 0.34), p.mix(1.0, colour, (0.22, 0.17, 0.12, 1), "MULTIPLY"), colour), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.4
    return p.m


BLADE, PLUME, STEM = leaf_paint("Foliage001", (1, 1, 1), 0.5), plume_paint(), stem_paint()
=======
BLADE, PLUME = leaf_paint("Foliage001", (1, 1, 1), 0.5), leaf_paint("Foliage002", (0.60, 0.55, 0.47), 0.4)
>>>>>>> dfc577fd03a6d15f3744c6195caadd16bf943bff


def reed(name, r, tall, bare=False):
    """Stalk, blades in two ranks, and a seed head that leans with the wind."""
    verts, faces, uvs, which = [], [], [], []

    def strip(points, wide, box, mat, fold=0.0):
        """A ribbon along `points`; `wide`: its half-width as a vector at each."""
        n, base = len(points), len(verts)
        c0, c1, r0, r1 = box
        along = np.linspace(0, 1, n)
        normal = np.cross(np.gradient(points, axis=0), wide)
        normal /= np.linalg.norm(normal, axis=1, keepdims=True) + 1e-9
        half = np.linalg.norm(wide, axis=1, keepdims=True)
        for k, (side, u) in enumerate(((-1, c0), (0, (c0 + c1) / 2), (1, c1))):
            verts.extend(points + wide * side - normal * half * fold * (side == 0))
            uvs.extend(np.stack([np.full(n, u), r0 + (r1 - r0) * along], -1))
        for k in range(2):
            for i in range(n - 1):
                a = base + k * n + i
                faces.append((a, a + n, a + n + 1, a + 1))
                which.append(mat)

    lean, way = r.uniform(0.01, 0.10), r.uniform(0, math.tau)
    t = np.linspace(0, 1, 14)
    stalk = np.stack([np.cos(way) * lean * tall * t**2, np.sin(way) * lean * tall * t**2, tall * t], -1)
    thick = 0.0046 * (1 - 0.6 * t) * r.uniform(0.85, 1.15)
    around = np.linspace(0, math.tau, 7, endpoint=False)
    base = len(verts)
    verts.extend((stalk[:, None] + thick[:, None, None] * np.stack([np.cos(around), np.sin(around), 0 * around], -1)[None]).reshape(-1, 3))
    uvs.extend(np.stack([np.zeros(14 * 7), np.repeat(t, 7)], -1))
    for i in range(13):
        for j in range(7):
            faces.append((base + i * 7 + j, base + i * 7 + (j + 1) % 7, base + i * 7 + 7 + (j + 1) % 7, base + i * 7 + 7 + j))
            which.append(2)
    face = r.uniform(0, math.tau)
    for k, at in enumerate(np.arange(0.22 if not bare else 0.5, 0.97, 0.052 if not bare else 0.16)):
        at = at + r.uniform(-0.015, 0.015)
        start = np.array([np.interp(at, t, stalk[:, j]) for j in range(3)])
        turn = face + (k % 2) * math.pi + r.normal(0, 0.45)
        long = r.uniform(0.38, 0.66) * (0.65 + 0.7 * math.sin(math.pi * min(at, 0.9)))
        begin, droop = r.uniform(0.25, 0.5), r.uniform(0.5, 1.9) * (1.2 - 0.5 * at)
        q = np.linspace(0, 1, 9)
        bend = begin + droop * q**1.5
        step = long / 8
        out_, up = np.cumsum(np.sin(bend)) * step, np.cumsum(np.cos(bend)) * step
        line = start + np.stack([math.cos(turn) * (out_ - out_[0]), math.sin(turn) * (out_ - out_[0]), up - up[0]], -1)
        twist = r.normal(0, 0.5) * q
        across = np.stack([-math.sin(turn) * np.cos(twist), math.cos(turn) * np.cos(twist), np.sin(twist)], -1)
        strip(line, across * r.uniform(0.009, 0.015), blade_boxes[r.integers(len(blade_boxes))], 0, 0.35)
    if r.uniform() < 0.75:
        q = np.linspace(0, 1, 8)
        long, lie = r.uniform(0.30, 0.46), way + r.normal(0, 0.3)
        bend = 0.12 + r.uniform(0.2, 0.9) * q
        o_, up = np.cumsum(np.sin(bend)) * long / 7, np.cumsum(np.cos(bend)) * long / 7
        line = stalk[-1] + np.stack([math.cos(lie) * o_, math.sin(lie) * o_, up], -1) - [0, 0, 0.03]
        # the plume: fine branches that droop to one side, each hung with hair-thin seeds
        side_way = np.array([math.cos(lie), math.sin(lie), 0.0])
        hairs = [(line[:-1], line[1:], 0.0017), (stalk[-2:-1], line[:1], 0.0019)]
        for at in np.linspace(0.03, 0.99, 46):
            root = np.array([np.interp(at, q, line[:, j]) for j in range(3)])
            span = 0.18 * (1 - at) ** 0.55 * min(1.0, 0.45 + 2.2 * at) * r.uniform(0.7, 1.15) + 0.018
            turn = lie + r.normal(0, 1.0)
            out_way = np.array([math.cos(turn), math.sin(turn), 0.0])
            v = np.linspace(0, 1, 7)[:, None]
            branch = root + span * (v * (0.42 * out_way + 0.22 * side_way) + (0.75 * v - 0.62 * v**2.2) * [0, 0, 1])
            n = int(130 * span / 0.18) + 6
            u = r.uniform(0.12, 1.0, n)
            foot = np.stack([np.interp(u, v[:, 0], branch[:, j]) for j in range(3)], -1)
            point = out_way * 0.35 + side_way * 0.35 + np.array([0, 0, -0.10]) + r.normal(0, 0.55, (n, 3))
            hairs.append((foot, foot + point / np.linalg.norm(point, axis=1, keepdims=True) * r.uniform(0.008, 0.019, n)[:, None], 0.0008))
            hairs.append((branch[:-1], branch[1:], 0.00035))
        for start_, end_, thin_ in hairs:
            flat = np.cross(end_ - start_, r.normal(size=(len(start_), 3)))
            flat *= thin_ / (np.linalg.norm(flat, axis=1, keepdims=True) + 1e-12)
            base = len(verts)
            verts.extend(np.stack([start_ - flat, start_ + flat, end_ + flat * 0.4, end_ - flat * 0.4], 1).reshape(-1, 3))
            uvs.extend(np.tile([[0.0, 0.0], [1.0, 0.0], [1.0, 1.0], [0.0, 1.0]], (len(start_), 1)))
            faces.extend((np.arange(len(start_))[:, None] * 4 + np.arange(4) + base).tolist())
            which.extend([1] * len(start_))
    o = kit.mesh(name, np.array(verts), np.array(faces))
    bpy.context.scene.collection.objects.unlink(o)
    m = o.data
    m.uv_layers.new(name="uv")
    index = np.empty(len(m.loops), "i4")
    m.loops.foreach_get("vertex_index", index)
    m.uv_layers["uv"].data.foreach_set("uv", np.array(uvs)[index].astype("f4").ravel())
    m.materials.append(BLADE)
    m.materials.append(PLUME)
    m.materials.append(STEM)
    m.polygons.foreach_set("material_index", np.array(which, "i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(which), bool))
    m.update()
    return o


r = np.random.default_rng(8)
reeds = s.leaves([reed(f"reed-{k}", r, r.uniform(2.0, 2.7), k % 6 == 5) for k in range(30)])


def bed(name, n, near, far, spread, low, high, inner, outer, clump, cut):
    x, y = s.sow(n, near, far, spread, 2.0)
    d = outside(x, y)
    ok = (d > inner + 0.5 * clump(x, y)) & (d < outer) & (clump(x + 50, y) > cut + rng.normal(0, 0.3, n)) & (np.hypot(x, y) > 1.6)
    x, y, d = x[ok], y[ok], d[ok]
    return s.plant(name, reeds, x, y, np.minimum(ground(x, y), 0.3) - 0.02, low, high, None, 0.05)


bed("near reeds", 15000, 1.9, 14, 0.8, 0.85, 1.25, -0.55, 5, s.Wander(1.3, 5), -0.9)
bed("reeds", 60000, 12, 48, 0.8, 0.85, 1.2, -0.9, 6, s.Wander(2.5, 6), -0.8)
bed("far reeds", 60000, 40, 75, 0.75, 0.8, 1.15, -1.2, 9, s.Wander(5, 7), -0.8)
# two little islands of them, out in the water
for cx, cy, wide, n in ((-3.6, 15.5, 0.8, 110), (5.6, 23.0, 1.3, 200), (-1.7, 34.0, 1.5, 170)):
    q = rng.normal(0, 0.5, (n, 2)) * [wide, wide * 0.8]
    s.plant("island", reeds, cx + q[:, 0], cy + q[:, 1], np.full(n, -0.25), 0.75, 1.1, None, 0.08)
# a few short ones standing in the water in front, and grass on the near bank
q = rng.uniform(size=(36, 2)) * [[0.8, 1.6]] + [[-3.2, 3.0]]
s.plant("front", reeds, q[:, 0], q[:, 1], np.full(36, -0.7), 0.7, 1.0, None, 0.12)
grass = s.leaves(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c")]))
x, y = s.sow(9000, 1.8, 30, 0.8, 2.0)
ok = outside(x, y) > -0.1
s.plant("grass", grass, x[ok], y[ok], ground(x[ok], y[ok]), 1.0, 2.2, None, 0.2)

# ---- the far bank: broad trees and bushes in the evening air
alder = s.leaves(kit.grab("tree_small_02", ["tree_small_02_LOD0"]) + kit.grab("island_tree_02", ["island_tree_02_LOD0"]) + kit.grab("island_tree_01", ["island_tree_01_LOD0"]))
<<<<<<< HEAD
alder += s.leaves(kit.grab("jacaranda_tree", ["jacaranda_tree_LOD0"]))
fir = kit.grab("fir_tree_01", ["fir_tree_01_b_LOD1", "fir_tree_01_c_LOD1"])
=======
>>>>>>> dfc577fd03a6d15f3744c6195caadd16bf943bff
s.tinted(alder, (0.9, 1.1), (0.8, 1.05), (0.42, 0.485))  # turning, each a little further than the next
n = 260
x, y = rng.uniform(-75, 75, n), 64 + 70 * rng.uniform(size=n) ** 1.6
ok = big(x, y * 0.5) + 0.02 * np.abs(x) > -0.35
s.plant("trees", alder, x[ok], y[ok], ground(x[ok], y[ok]) - 0.1, 1.7, 3.4, [3, 1.5, 1.5, 0.01], 0.03)
x, y = rng.uniform(-80, 80, 34), rng.uniform(72, 120, 34)
s.plant("dark firs", fir, x, y, ground(x, y) - 0.3, 0.45, 0.95, None, 0.03)
x, y = rng.uniform(-70, 70, 12), rng.uniform(70, 110, 12)
s.plant("tall ones", alder[3:], x, y, ground(x, y) - 0.2, 0.7, 1.05, None, 0.03)
n = 700
x, y = rng.uniform(-240, 240, n), rng.uniform(140, 330, n)
s.plant("wood", alder, x, y, ground(x, y) - 0.1, 2.6, 4.6, [3, 1, 1, 0.01], 0.03)
for x, y, size, k, turn in ((-15.5, 33.0, 2.1, 0, 0.4), (19.5, 40.0, 2.5, 0, 2.0), (23.5, 44.0, 2.4, 2, 1.0)):
    o = s.link(alder[k].copy())
    o.location, o.scale, o.rotation_euler = (x, y, 0.1), (size,) * 3, (0, 0, turn)

# ---- the water: a dark mirror, hardly moving
gy, gx = np.meshgrid(np.arange(0, 80, 0.5), np.arange(-45, 45, 0.5), indexing="ij")
level = s.Map("water", (np.zeros_like(gx), np.zeros_like(gx), np.maximum(0, -ground(gx, gy)), np.zeros_like(gx)), -45, 0, 0.5)
s.wetted(s.Paint("land", land.data.materials[0]), level, (0.42, 0.34, 0.16), 0.3)


def waves(x, y, cell):
    """The skin of the pond: some hundred ripples of every length, those of a light breeze, gone in the lanes where the
    air is still. `cell`: how fine the net is there; what is too short for it is left to the mirror's roughness."""
    r, z = np.random.default_rng(3), np.zeros_like(x)
    breeze = smooth(-0.7, 0.9, s.Wander(9, 51)(x, y * 0.45) + 0.4 * s.Wander(3, 52)(x, y * 0.6))
    for k, long in enumerate(np.geomspace(0.07, 2.6, 130)):
        way = 0.9 + r.normal(0, 0.75)
        steep = 0.0052 * (0.5 if long > 0.8 else 1.0)
        near = smooth(2.0, 5.0, long / cell)
        z += near * steep * long / math.tau * np.sin((x * math.cos(way) + y * math.sin(way)) * math.tau / long + r.uniform(0, math.tau))
    return z * (0.22 + 0.78 * breeze)


# rows evenly spaced by the angle one looks down at them
down = np.linspace(math.atan(EYE / 0.9), math.atan(EYE / 95), int(1500 * fine))
row, side = EYE / np.tan(down), np.linspace(-1, 1, int(1500 * fine))
y, x = np.meshgrid(row, side, indexing="ij")
x = x * (y * 0.72 + 1.2)
cell = np.maximum(np.gradient(y, axis=0), np.gradient(x, axis=1))
lie = waves(x, y, cell)
water = s.sheet("water", x, y, lie)
water.data.materials.append(s.water_material(level, ridge=0, ripple=0.00012, tint=(0.80, 0.93, 0.88), roughness=0.012))


# ---- water lilies: round leaves lying on the water, and their flowers open to the sun
def lily_leaf(r, name):
    """A round leaf with its slit, a rim that lifts here and there, and ribs running out from the stalk."""
    a, q = np.meshgrid(np.linspace(0.10, math.tau - 0.10, 73), np.linspace(0, 1, 15) ** 0.8, indexing="ij")
    edge = 1 + 0.05 * np.sin(2 * a + r.uniform(0, 6)) + 0.03 * np.sin(5 * a + r.uniform(0, 6)) + 0.014 * np.sin(13 * a + r.uniform(0, 6))
    for _ in range(r.integers(0, 4)):  # bitten by beetles and torn by the wind
        edge = edge - r.uniform(0.06, 0.26) * np.exp(-(((a - r.uniform(0.4, 5.9)) / r.uniform(0.04, 0.12)) ** 2))
    x_, y_ = np.cos(a) * q * edge, np.sin(a) * q * edge
    curl = smooth(0.35, 1, np.sin(a + r.uniform(0, 6))) * r.uniform(0.0, 0.30)
    lift = 0.03 * smooth(0.85, 1.0, q) + curl * smooth(0.55, 1.0, q) ** 2 + 0.03 * np.sin(2 * a + r.uniform(0, 6)) * q**2 + 0.004 * np.abs(np.sin(a * 9)) * q
    o = s.sheet(name, x_, y_, lift + 0.012, [("out", q), ("rib", np.abs(np.sin(a * 9 + 0.5 * np.sin(q * 5))))])
    o.data.materials.append(PAD)
    bpy.context.scene.collection.objects.unlink(o)
    return o


def pad_paint():
    p = s.Paint("pad")
    vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
    green = p.mix(p.step(vary, 0.0, 0.8), (0.030, 0.070, 0.016, 1), (0.095, 0.130, 0.026, 1))
    green = p.mix(p.step(vary, 0.80, 0.97), green, (0.26, 0.13, 0.030, 1))  # a few have yellowed
    blotch = p.node("ShaderNodeTexNoise", p.node("ShaderNodeTexCoord").outputs["Object"], None, 2.2, 8.0, 0.68).outputs[0]
    spots = p.node("ShaderNodeTexNoise", p.node("ShaderNodeTexCoord").outputs["Object"], None, 11.0, 5.0, 0.6).outputs[0]
    green = p.mix(1.0, green, p.ramp(blotch, (0.3, (0.50, 0.50, 0.48)), (0.7, (1.45, 1.35, 1.1))), "MULTIPLY")
    green = p.mix(p.sum("MULTIPLY", p.step(spots, 0.60, 0.70), 0.8), green, (0.060, 0.030, 0.012, 1))  # brown specks
<<<<<<< HEAD
    green = p.mix(p.step(p.number("rib"), 0.12, 0.0, 0, 0.12), green, (0.17, 0.24, 0.06, 1))
=======
    green = p.mix(p.step(p.number("rib"), 0.12, 0.0, 0, 0.22), green, (0.17, 0.24, 0.06, 1))
>>>>>>> dfc577fd03a6d15f3744c6195caadd16bf943bff
    green = p.mix(p.step(p.number("out"), 0.95, 1.0), green, (0.16, 0.06, 0.02, 1))
    p.put(green, p.body.inputs["Base Color"])
    p.put(p.ramp(blotch, (0.3, 0.16), (0.7, 0.42)), p.body.inputs["Roughness"])
    p.put(p.bump(p.sum("ADD", blotch, p.number("rib")), 0.05, 0.25), p.body.inputs["Normal"])
    return p.m


def petal_paint():
    p = s.Paint("petal")
    vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
    pale, deep = p.mix(p.step(vary, 0.45, 0.55), (0.86, 0.84, 0.80, 1), (0.83, 0.42, 0.55, 1)), p.mix(p.step(vary, 0.45, 0.55), (0.82, 0.72, 0.62, 1), (0.70, 0.12, 0.28, 1))
    white = p.mix(p.step(p.number("out"), 0.75, 0.0), pale, deep)
    front = p.node("ShaderNodeBsdfPrincipled", white)
    front.inputs["Roughness"].default_value = 0.5
    p.put(p.node("ShaderNodeMixShader", 0.4, front.outputs[0], p.node("ShaderNodeBsdfTranslucent", white).outputs[0]).outputs[0], p.out.inputs[0])
    return p.m


def lily_flower(r, name):
    """Four rings of pointed petals round a heart of yellow threads."""
    verts, faces, tone, which = [], [], [], []

    def strip(turn, open_, long, broad, cup, mat):
        q, u = np.meshgrid(np.linspace(0, 1, 9), np.linspace(-1, 1, 5), indexing="ij")
        half_ = broad * np.sin(np.pi * np.clip(q * 0.86 + 0.12, 0, 1)) ** 0.8 * (1 - q**6)
        bend = open_ - cup * q
        out_ = long * np.cumsum(np.cos(bend), 0) / 9
        up = long * np.cumsum(np.sin(bend), 0) / 9 + 0.22 * half_ * u**2
        across = half_ * u
        base = len(verts)
        verts.extend(np.stack([np.cos(turn) * out_ - np.sin(turn) * across, np.sin(turn) * out_ + np.cos(turn) * across, up + 0.02], -1).reshape(-1, 3))
        tone.extend(q.ravel())
        for i in range(8):
            for j in range(4):
                k = base + i * 5 + j
                faces.append((k, k + 1, k + 6, k + 5))
                which.append(mat)

<<<<<<< HEAD
    shut = 0.75 if light == "night" else r.choice([0.0, 0.1, 0.25, 0.8], p=[0.4, 0.3, 0.2, 0.1])  # at night they close; some are still buds
    for ring, (n, open_, long) in enumerate(((7, 0.25, 0.072), (8, 0.62, 0.068), (8, 0.95, 0.058), (7, 1.2, 0.046))):
        for k in range(n):
            strip(math.tau * (k + 0.5 * (ring % 2)) / n + r.normal(0, 0.07), min(open_ + shut, 1.5) + r.normal(0, 0.06), long * r.uniform(0.92, 1.06), 0.0145, -0.25, 0)
=======
    for ring, (n, open_, long) in enumerate(((7, 0.25, 0.072), (8, 0.62, 0.068), (8, 0.95, 0.058), (7, 1.2, 0.046))):
        for k in range(n):
            strip(math.tau * (k + 0.5 * (ring % 2)) / n + r.normal(0, 0.07), open_ + r.normal(0, 0.06), long * r.uniform(0.92, 1.06), 0.0145, -0.25, 0)
>>>>>>> dfc577fd03a6d15f3744c6195caadd16bf943bff
    for k in range(46):
        strip(r.uniform(0, math.tau), r.uniform(0.75, 1.45), r.uniform(0.018, 0.030), 0.0013, -0.3, 1)
    o = kit.mesh(name, np.array(verts), np.array(faces))
    bpy.context.scene.collection.objects.unlink(o)
    o.data.attributes.new("out", "FLOAT", "POINT").data.foreach_set("value", np.array(tone, "f4"))
    o.data.materials.append(PETAL)
    o.data.materials.append(HEART)
    o.data.polygons.foreach_set("material_index", np.array(which, "i4"))
    o.data.polygons.foreach_set("use_smooth", np.ones(len(which), bool))
    return o


PAD, PETAL = pad_paint(), petal_paint()
heart = s.Paint("heart")
heart.body.inputs["Base Color"].default_value, heart.body.inputs["Roughness"].default_value = (0.85, 0.42, 0.02, 1), 0.6
HEART = heart.m
lily = np.random.default_rng(14)
<<<<<<< HEAD
pads, flowers = [lily_leaf(lily, f"pad-{k}") for k in range(24)], [lily_flower(lily, f"flower-{k}") for k in range(12)]
=======
pads, flowers = [lily_leaf(lily, f"pad-{k}") for k in range(24)], [lily_flower(lily, f"flower-{k}") for k in range(5)]
>>>>>>> dfc577fd03a6d15f3744c6195caadd16bf943bff
at, wide = [], []
# rafts of them, thick in the middle and thinning outward: each leaf finds its own room
for cx, cy, rx, ry, n in ((1.35, 5.6, 1.5, 0.9, 420), (-1.7, 8.2, 1.7, 1.3, 520), (2.9, 11.0, 2.2, 1.6, 560), (-0.9, 16.5, 2.6, 2.0, 520), (3.6, 21.0, 3.2, 2.6, 520), (-5.0, 26.0, 3.0, 3.0, 420), (-0.3, 4.1, 0.6, 0.35, 40)):
    for _ in range(n):
        px, py = cx + lily.normal(0, 0.5) * rx, cy + lily.normal(0, 0.5) * ry
<<<<<<< HEAD
        size = 0.030 + 0.145 * lily.uniform() ** 1.5
        if outside(np.array(px), np.array(py)) < -0.25 and all((px - q[0]) ** 2 + (py - q[1]) ** 2 > (0.60 * (size + w)) ** 2 for q, w in zip(at, wide)):
=======
        size = 0.045 + 0.115 * lily.uniform() ** 1.3
        if outside(np.array(px), np.array(py)) < -0.25 and all((px - q[0]) ** 2 + (py - q[1]) ** 2 > (0.74 * (size + w)) ** 2 for q, w in zip(at, wide)):
>>>>>>> dfc577fd03a6d15f3744c6195caadd16bf943bff
            at.append((px, py))
            wide.append(size)
at, wide = np.array(at), np.array(wide)
print("lily leaves", len(at), flush=True)
for k, ((px, py), size) in enumerate(zip(at, wide)):
    o = s.link(pads[k % 24].copy())
<<<<<<< HEAD
    o.location, o.scale, o.rotation_euler = (px, py, 0.006 + 0.020 * lily.uniform()), (size, size, size), (*lily.normal(0, 0.035, 2), lily.uniform(0, math.tau))
    if lily.uniform() < 0.085:  # its flower stands beside it
        f, way = s.link(flowers[k % 12].copy()), lily.uniform(0, math.tau)
=======
    o.location, o.scale, o.rotation_euler = (px, py, 0.007 + 0.012 * lily.uniform()), (size, size, size), (*lily.normal(0, 0.035, 2), lily.uniform(0, math.tau))
    if lily.uniform() < 0.085:  # its flower stands beside it
        f, way = s.link(flowers[k % 5].copy()), lily.uniform(0, math.tau)
>>>>>>> dfc577fd03a6d15f3744c6195caadd16bf943bff
        f.location = (px + math.cos(way) * size, py + math.sin(way) * size, lily.uniform(0.0, 0.05))
        f.scale, f.rotation_euler = (lily.uniform(0.85, 1.25),) * 3, (*lily.normal(0, 0.16, 2), lily.uniform(0, math.tau))

s.focus(9.0, 9.0)
# kloofendal_48d_large: Poly Haven's Kloofendal 48d Partly Cloudy (Pure Sky) at 8k, for clouds that stay sharp
s.light_up(
    light,
    ("kloofendal_48d_large", SUN, 13, 9.0, (1, 0.74, 0.46), 1.5),
<<<<<<< HEAD
    ("qwantani_moonrise_puresky", MOON, 26, 3.6, (0.82, 0.92, 1), 0.6),
=======
    ("qwantani_moonrise_puresky", MOON, 26, 6.0, (1, 1, 1), 0.3),
>>>>>>> dfc577fd03a6d15f3744c6195caadd16bf943bff
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
