"""The reed pond: still water between walls of tall reeds, the evening sky lying in it.

    python scripts/dev/reed-pond-scene.py <day|night> <out.exr> <width> <height> <samples>

The reeds are put together from scanned blades and seed heads (ambientCG Foliage001 and Foliage002).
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
EYE, PITCH, HALF, SUN = 1.55, 0.5, 31.0, 38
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
plume_boxes, _ = parts("Foliage002", 0.6)
print("blades", len(blade_boxes), "plumes", len(plume_boxes), flush=True)


def leaf_paint(asset, tint, thin):
    p = s.Paint(asset)
    at = p.node("ShaderNodeUVMap", uv_map="uv").outputs[0]
    diff = p.node("ShaderNodeTexImage", at, image=bpy.data.images.load(s.scan_file(asset, "diff"))).outputs[0]
    vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
    # green reeds, and among them last year's, the colour of straw
    diff = p.tone(diff, 0.72, p.sum("ADD", 1.05, p.sum("MULTIPLY", vary, 0.55)), p.sum("ADD", 0.425, p.sum("MULTIPLY", vary, 0.045)))
    old = p.step(p.node("ShaderNodeObjectInfo").outputs["Random"], 0.70, 0.86)
    straw = p.mix(1.0, p.tone(diff, 0.25, 1.9), (0.92, 0.72, 0.42, 1), "MULTIPLY")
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


BLADE, PLUME = leaf_paint("Foliage001", (1, 1, 1), 0.5), leaf_paint("Foliage002", (0.60, 0.52, 0.47), 0.4)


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
    c0, c1, r0, r1 = blade_boxes[r.integers(len(blade_boxes))]
    core = (c0 + (c1 - c0) * 0.35, c0 + (c1 - c0) * 0.65, r0 + (r1 - r0) * 0.2, r0 + (r1 - r0) * 0.6)
    thick = (0.0050 * (1 - 0.65 * t))[:, None]
    for turn in (0, math.pi / 3, 2 * math.pi / 3):
        strip(stalk, np.array([[math.cos(turn), math.sin(turn), 0]]) * thick, core, 0)
    face = r.uniform(0, math.tau)
    for k, at in enumerate(np.arange(0.22 if not bare else 0.5, 0.97, 0.052 if not bare else 0.16)):
        at = at + r.uniform(-0.015, 0.015)
        start = np.array([np.interp(at, t, stalk[:, j]) for j in range(3)])
        turn = face + (k % 2) * math.pi + r.normal(0, 0.45)
        long = r.uniform(0.34, 0.56) * (0.65 + 0.7 * math.sin(math.pi * min(at, 0.9)))
        begin, droop = r.uniform(0.25, 0.5), r.uniform(0.5, 1.9) * (1.2 - 0.5 * at)
        q = np.linspace(0, 1, 9)
        bend = begin + droop * q**1.5
        step = long / 8
        out_, up = np.cumsum(np.sin(bend)) * step, np.cumsum(np.cos(bend)) * step
        line = start + np.stack([math.cos(turn) * (out_ - out_[0]), math.sin(turn) * (out_ - out_[0]), up - up[0]], -1)
        twist = r.normal(0, 0.5) * q
        across = np.stack([-math.sin(turn) * np.cos(twist), math.cos(turn) * np.cos(twist), np.sin(twist)], -1)
        strip(line, across * r.uniform(0.012, 0.018), blade_boxes[r.integers(len(blade_boxes))], 0, 0.35)
    if r.uniform() < 0.75:
        q = np.linspace(0, 1, 8)
        long, lie = r.uniform(0.30, 0.46), way + r.normal(0, 0.3)
        bend = 0.12 + r.uniform(0.2, 0.9) * q
        o_, up = np.cumsum(np.sin(bend)) * long / 7, np.cumsum(np.cos(bend)) * long / 7
        line = stalk[-1] + np.stack([math.cos(lie) * o_, math.sin(lie) * o_, up], -1) - [0, 0, 0.03]
        c0, c1, r0, r1 = plume_boxes[r.integers(len(plume_boxes))]
        for turn in (0.0, 1.05, 2.1):
            wide = np.array([[math.cos(turn), math.sin(turn), 0]]) * np.full((8, 1), 0.055)
            strip(line, wide, (c0, c1, r0 + (r1 - r0) * 0.35, r1), 1)
    o = kit.mesh(name, np.array(verts), np.array(faces))
    bpy.context.scene.collection.objects.unlink(o)
    m = o.data
    m.uv_layers.new(name="uv")
    index = np.empty(len(m.loops), "i4")
    m.loops.foreach_get("vertex_index", index)
    m.uv_layers["uv"].data.foreach_set("uv", np.array(uvs)[index].astype("f4").ravel())
    m.materials.append(BLADE)
    m.materials.append(PLUME)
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
s.tinted(alder, 0.8, 0.8)
n = 260
x, y = rng.uniform(-75, 75, n), 64 + 70 * rng.uniform(size=n) ** 1.6
ok = big(x, y * 0.5) + 0.02 * np.abs(x) > -0.35
s.plant("trees", alder, x[ok], y[ok], ground(x[ok], y[ok]) - 0.1, 1.7, 3.4, [3, 1, 1], 0.03)
n = 700
x, y = rng.uniform(-240, 240, n), rng.uniform(140, 330, n)
s.plant("wood", alder, x, y, ground(x, y) - 0.1, 2.6, 4.6, [3, 1, 1], 0.03)
for x, y, size, k, turn in ((-15.5, 33.0, 2.1, 0, 0.4), (19.5, 40.0, 2.5, 0, 2.0), (23.5, 44.0, 2.4, 2, 1.0)):
    o = s.link(alder[k].copy())
    o.location, o.scale, o.rotation_euler = (x, y, 0.1), (size,) * 3, (0, 0, turn)

# ---- the water: a dark mirror, hardly moving
gy, gx = np.meshgrid(np.arange(0, 80, 0.5), np.arange(-45, 45, 0.5), indexing="ij")
level = s.Map("water", (np.zeros_like(gx), np.zeros_like(gx), np.maximum(0, -ground(gx, gy)), np.zeros_like(gx)), -45, 0, 0.5)
s.wetted(s.Paint("land", land.data.materials[0]), level, (0.42, 0.34, 0.16), 0.3)
y, x = np.meshgrid(np.geomspace(0.8, 90, 60), np.linspace(-1, 1, 40), indexing="ij")
water = s.sheet("water", x * (y * 0.9 + 4), y, np.zeros_like(y))
water.data.materials.append(s.water_material(level, ridge=0, ripple=0.00055, roughness=0.012))

s.focus(12.0, 9.0)
s.light_up(
    light,
    ("evening_road_01_puresky", SUN, 15, 15.0, (1, 0.70, 0.40), 0.5),
    ("qwantani_moonrise_puresky", SUN, 26, 6.0, (1, 1, 1), 0.3),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
