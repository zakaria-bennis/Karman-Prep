"""The autumn brook in the best week of the year: slow dark water under red and golden maples, the sun behind them.

    python scripts/dev/autumn-brook-scene.py <day|night> <out.exr> <width> <height> <samples>

Every leaf is a scanned one (ambientCG LeafSet007, 008, 011, 021, 027, 028): on the ground, on the water and on the trees.
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import find_objects, label
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s = importlib.import_module("streams-kit")
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN = 0.95, 3.0, 31.0, math.radians(-27)
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(10, 1), s.Wander(2.8, 2), s.Wander(0.8, 3)


# ---- the brook: broad and slow in front, bending away to the right behind a low bank
def middle(y):
    return -0.9 + 0.055 * np.maximum(0, y - 4) ** 1.75 - 0.9 * np.sin(y / 5.5) * smooth(2, 9, y)


def half(y):
    return 2.7 + 0.5 * np.sin(y / 2.7 + 2) - 0.7 * smooth(6, 16, y)


def floor(y):
    return 0.10 * smooth(8.2, 9.0, y) + 0.14 * smooth(14.2, 15.0, y) + 0.16 * smooth(20, 21, y) + 0.004 * y


def ground(x, y):
    d = np.abs(x - middle(y)) - half(y) - 0.4 * mid(x, y) * smooth(1, 4, y)
    channel = -0.42 * smooth(0.25, -1.5, d)
    bank = 0.34 * smooth(-0.05, 0.6, d) + 0.10 * np.clip(d - 0.3, 0, 4) + 0.022 * np.maximum(0, d - 4)
    return floor(y + 0.4 * mid(x, y)) + channel + bank + 0.035 * small(x, y) + 0.24 * big(x, y) * smooth(0.5, 5, d)


rocks = s.Rocks()
KINDS = [("rock_moss_set_01", f"rock_moss_set_01_rock0{k}") for k in (1, 2, 3, 4, 5, 6)]
KINDS += [("rock_moss_set_02", f"rock_moss_set_02_rock{k:02d}") for k in (7, 8, 9, 10, 11, 12, 13)]


def stone(x, y, size, turn, sink=0.4, kind=None):
    a, n = KINDS[kind if kind is not None else rng.integers(13)]
    return rocks.put(a, x, y, float(ground(np.array(x), np.array(y))) - size * sink * 0.5, size, turn, n, tuple(rng.normal(0, 0.1, 2)))


for x, y, size, turn, k in (
    (-3.6, 4.6, 1.5, 0.6, 2), (2.5, 5.4, 1.2, 2.2, 8), (-0.2, 6.8, 0.75, 4.0, 9), (-2.9, 7.7, 1.1, 1.0, 4), (1.7, 8.4, 0.9, 3.1, 11), (0.6, 8.7, 0.6, 5.0, 12),
    (-1.0, 8.6, 0.7, 0.2, 6), (-1.9, 9.0, 0.8, 2.6, 10), (3.1, 3.3, 0.7, 1.0, 9), (3.3, 12.0, 1.4, 2.0, 0), (-1.5, 13.0, 1.2, 1.5, 5),
):  # fmt: skip
    stone(x, y, size, turn, 0.42, k)
for at in (8.6, 14.6, 20.5):
    c, w = float(middle(np.array(at))), float(half(np.array(at)))
    for t in np.linspace(-1, 1, 11):
        stone(c + t * w + rng.normal(0, 0.1), at + rng.normal(0, 0.2), rng.uniform(0.25, 0.55), rng.uniform(0, 6.3), 0.8)
for _ in range(170):
    x, y = (float(v[0]) for v in s.sow(1, 1.7, 24, 0.6))
    d = abs(x - float(middle(np.array(y)))) - float(half(np.array(y)))
    if -0.7 < d < 0.5 or rng.uniform() < 0.1:
        stone(x, y, 0.10 + 0.35 * rng.uniform() ** 2.4, rng.uniform(0, 6.3), 0.5)

CELL, X0, Y0 = 0.035, -5.5, 1.0
gy, gx = np.meshgrid(Y0 + np.arange(690) * CELL, X0 + np.arange(400) * CELL, indexing="ij")
solid = rocks.over(ground(gx, gy), X0, Y0, CELL)
solid[:3] = np.maximum(solid[:3], -0.16)  # a sill below the eye keeps the near water deep and slow
full = ground(gx, gy) + 0.30 - 9 * (np.abs(gx - middle(gy)) > half(gy) - 0.2)
level = s.run("autumn-brook", solid, X0, Y0, CELL, 0.10, 20, full, foam=0.45, thread=1.0, life=0.6)
water = s.water_sheet(level)
water.data.materials.append(s.water_material(level, ridge=0.0009, ripple=0.0007, tint=(0.95, 0.90, 0.80), roughness=0.015))

# ---- its ground: a floor of leaves
heap, dirt = s.height_picture("leaves_forest_ground"), s.height_picture("ganges_river_pebbles")
x, y = s.view_grid(1.2, 260, int(1300 * fine), int(1500 * fine), 0.8, 2)
bed = 1 - smooth(-0.5, -0.08, np.abs(x - middle(y)) - half(y) + 0.2 * small(x, y))
z = ground(x, y) + smooth(40, 12, y) * ((1 - bed) * (s.lay(heap, x, y, 1.5) - 0.5) * 0.05 + bed * (s.lay(dirt, x, y, 1.4) - 0.5) * 0.06)
land = s.sheet("land", x, y, z, [("bed", bed), ("wild", 0.6 * mid(x + 9, y) + 0.5 * big(x, y + 5))])
p = s.Paint("land")
gold = p.mix(p.step(p.number("wild"), -0.7, 0.5), p.scan("leaves_forest_ground", "diff", 1.5), p.mix(1.0, p.scan("dry_decay_leaves", "diff", 1.3, 0.6), (1.0, 0.72, 0.42, 1), "MULTIPLY"))
moss = p.mix(1.0, p.scan("Ground037", "diff", 1.7), (0.55, 0.58, 0.40, 1), "MULTIPLY")
top = p.mix(p.step(p.number("wild"), 0.8, 1.2), p.mix(1.0, gold, (0.86, 0.74, 0.60, 1), "MULTIPLY"), moss)
p.put(p.mix(p.step(p.number("bed"), 0.4, 0.8), top, p.tone(p.scan("ganges_river_pebbles", "diff", 1.4), 0.7, 0.24)), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.85
p.put(p.bump(p.scan("leaves_forest_ground", "disp", 1.5), 0.02, 0.7), p.body.inputs["Normal"])
s.wetted(p, level, (0.70, 0.46, 0.20), 0.5)
land.data.materials.append(p.m)
for m in rocks.materials:
    q = s.Paint("", m)
    q.put(q.tone(q.current("Base Color"), 0.45, 0.62), q.body.inputs["Base Color"])
    s.grained(q)
    s.mossy(q, 0.45, tint=(1.15, 1.0, 0.8))
    s.wetted(q, level, (0.70, 0.46, 0.20), 0.5)

# ---- leaves, one by one: on the banks, on the stones, on the water
DULL = (0.96, 0.86, 0.74)  # just fallen
maple = s.cut_leaves("LeafSet027", 0.115, 0.45, colour=DULL) + s.cut_leaves("LeafSet028", 0.100, 0.50, colour=DULL) + s.cut_leaves("LeafSet021", 0.10, 0.45, colour=DULL)
beech = s.cut_leaves("LeafSet007", 0.080, 0.45, colour=(0.90, 0.72, 0.50)) + s.cut_leaves("LeafSet008", 0.080, 0.45) + s.cut_leaves("LeafSet011", 0.085, 0.45)
fallen = maple + beech
weights = [4.0 / len(maple)] * len(maple) + [2.0 / len(beech)] * len(beech)

tops = s.Map("tops", (solid,), X0, Y0, CELL)
x, y = (np.concatenate(v) for v in zip(s.sow(150000, 1.3, 26, 0.72, 1.5), s.sow(110000, 6, 20, 0.72, 1.5, -1.0)))
inside = (x > X0) & (x < X0 + 400 * CELL) & (y < 24)
h = np.where(inside, tops.at(0, x, y), ground(x, y))
wet = np.where(inside, level.at(2, x, y), 0) > 0.012
ok = ~wet & (mid(x + 40, y) > -2.6 + rng.normal(0, 0.5, len(x)))
s.plant("fallen", fallen, x[ok], y[ok], h[ok] + 0.012 + 0.02 * rng.uniform(size=ok.sum()), 0.55, 1.35, weights, 0.6)
x, y = s.sow(330000, 18, 170, 0.72, 1.5, -0.1)
ok = np.abs(x - middle(y)) - half(y) > 0.1
s.plant("fallen far", fallen, x[ok], y[ok], ground(x[ok], y[ok]) + 0.02 + 0.03 * rng.uniform(size=ok.sum()), 1.0, 2.6, weights, 0.5)
# afloat: gathered in the slow water by the banks and behind the stones
x, y = s.sow(9000, 1.3, 22, 0.6, 1.5)
inside = (x > X0) & (x < X0 + 400 * CELL)
x, y = x[inside], y[inside]
wet = level.at(2, x, y) > 0.03
fast = np.hypot(*(s.map_coordinates(f, [(y - Y0) / level.cell, (x - X0) / level.cell], order=1, mode="nearest") for f in (level.u, level.v)))
d = np.abs(x - middle(y)) - half(y)
ok = wet & (rng.uniform(size=len(x)) < 0.05 + 0.75 * smooth(-0.9, -0.1, d) * smooth(0.35, 0.05, fast) * (mid(x * 1.7, y * 1.7) > -0.1))
afloat = s.plant("afloat", fallen, x[ok], y[ok], level.at(0, x[ok], y[ok]) + 0.004, 0.8, 1.2, weights, 0.05)


# ---- plants and trees in their autumn colours
def autumn(objects, words, low, high, saturation=1.1, value=1.15):
    """Turns only the leaves: each tree a little further along than the next."""
    for m in {m for o in objects for m in o.data.materials if m and any(w in m.name for w in words)}:
        p = s.Paint("", m)
        vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
        for n in [n for n in p.t.nodes if n.type == "TEX_IMAGE" and n.image and n.image.colorspace_settings.name == "sRGB" and "alpha" not in n.image.name]:
            for wire in list(n.outputs[0].links):
                p.t.links.new(p.tone(n.outputs[0], saturation, value, p.sum("ADD", low, p.sum("MULTIPLY", vary, high - low))), wire.to_socket)
    return objects


def maples(tree, kinds, each=2, size=0.036, seed=9):
    """The scanned tree with every leaf taken off and scanned maple leaves hung in their places, one tree for each of
    `kinds`: the part of the scans' colours it wears (0 the reddest leaves, 1 the yellowest)."""
    r, m = np.random.default_rng(seed), tree.data
    count = lambda what, key, n=1, kind="i4": (lambda f: (what.foreach_get(key, f), f)[1])(np.empty(len(what) * n, kind))  # noqa: E731
    at, mat, start, long = count(m.vertices, "co", 3, "f4").reshape(-1, 3), count(m.polygons, "material_index"), count(m.polygons, "loop_start"), count(m.polygons, "loop_total")
    corner, edge = count(m.loops, "vertex_index"), count(m.edges, "vertices", 2).reshape(-1, 2)
    green = next(k for k, a in enumerate(m.materials) if "leaves" in a.name)
    part = connected_components(coo_matrix((np.ones(len(edge)), edge.T), shape=(len(at),) * 2))[1]
    leafy = np.zeros(len(at), bool)
    leafy[corner[np.repeat(mat == green, long)]] = True
    ids, back = np.unique(part[leafy], return_inverse=True)
    many = np.bincount(back)
    mean = np.stack([np.bincount(back, at[leafy][:, k]) for k in range(3)], -1) / many[:, None]
    wide = np.sqrt(sum(np.bincount(back, (at[leafy][:, k] - mean[back, k]) ** 2) for k in range(3)) / many)
    near = r.integers(len(ids), size=len(ids) * each)
    spot = mean[near] + r.normal(0, 0.6, (len(near), 3)) * np.maximum(wide[near], 0.012)[:, None]
    # the wood alone
    bare = tree.copy()
    bare.data = m.copy()
    import bmesh

    b = bmesh.new()
    b.from_mesh(bare.data)
    bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index == green], context="FACES")
    b.to_mesh(bare.data)
    b.free()
    # the leaves to choose from, and how yellow each one is
    found = []
    for asset in ("LeafSet027", "LeafSet028"):
        img, over = (bpy.data.images.load(s.scan_file(asset, k), check_existing=True) for k in ("diff", "alpha"))
        w, h = img.size
        c, a = (np.array(i.pixels[:], "f4").reshape(h, w, 4) for i in (img, over))
        marks, _ = label(a[..., 0] > 0.5)
        for k, (rows, cols) in enumerate(find_objects(marks)):
            tall, broad, on = rows.stop - rows.start, cols.stop - cols.start, marks[rows, cols] == k + 1
            if min(tall, broad) > 0.09 * h and 0.55 < tall / broad < 1.8:
                red, grn, _ = c[rows, cols, :3][on].mean(0)
                if red > 0.10:
                    found.append((grn / red, asset, cols.start / w, cols.stop / w, rows.start / h, rows.stop / h, asset == "LeafSet028"))
    found.sort()
    print("maple leaves", len(found), [round(float(f[0]), 2) for f in found], flush=True)
    paints = {f[1]: leaf_paint(f[1]) for f in found}
    out_ = spot - [0, 0, spot[:, 2].mean() * 0.7]
    out_ /= np.linalg.norm(out_, axis=1, keepdims=True)
    trees = []
    for low, high, tint in kinds:
        pick = found[int(low * len(found)) : max(int(high * len(found)), int(low * len(found)) + 2)]
        n = len(spot)
        face = out_ * 0.7 + [0, 0, 0.75] + r.normal(0, 0.45, (n, 3))
        face /= np.linalg.norm(face, axis=1, keepdims=True)
        tip = out_ * 0.6 - [0, 0, 0.8] + r.normal(0, 0.5, (n, 3))
        tip -= face * (tip * face).sum(1, keepdims=True)
        tip /= np.linalg.norm(tip, axis=1, keepdims=True)
        side = np.cross(tip, face)
        big_ = size * r.uniform(0.65, 1.3, n)[:, None]
        # stem, tip and two edges, folded along the middle
        fold = r.uniform(0.05, 0.35, n)[:, None]
        cards = np.stack([spot, spot + tip * big_, *(spot + tip * big_ * at_ + sign * side * big_ * 0.5 + face * big_ * fold * 0.5 for sign in (-1, 1) for at_ in (0, 1))], 1)
        which = r.integers(len(pick), size=n)
        c0, c1, r0, r1 = np.array([p_[2:6] for p_ in pick])[which].T
        lying = np.array([p_[6] for p_ in pick])[which]  # one of the two scans has its stems to the left
        u, v = np.array([0, 0, -0.5, -0.5, 0.5, 0.5]) + 0.5, np.array([0, 1, 0, 1, 0, 1.0])
        flat = lambda a0, a1, k: a0[:, None] + (a1 - a0)[:, None] * k  # noqa: E731
        uv = np.where(lying[:, None, None], np.stack([flat(c0, c1, v), flat(r0, r1, u)], -1), np.stack([flat(c0, c1, u), flat(r0, r1, v)], -1))
        faces = (np.arange(n)[:, None, None] * 6 + np.array([[0, 2, 3, 1], [0, 1, 5, 4]])).reshape(-1, 4)
        crown = bpy.data.meshes.new("crown")
        crown.vertices.add(n * 6)
        crown.vertices.foreach_set("co", cards.astype("f4").ravel())
        crown.loops.add(len(faces) * 4)
        crown.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
        crown.polygons.add(len(faces))
        crown.polygons.foreach_set("loop_start", np.arange(len(faces), dtype="i4") * 4)
        crown.uv_layers.new(name="uv").data.foreach_set("uv", uv.reshape(-1, 2)[faces.ravel()].astype("f4").ravel())
        shade = crown.attributes.new("tone", "FLOAT_COLOR", "POINT")
        own = np.repeat(np.array(tint) * r.uniform(0.72, 1.2, n)[:, None], 6, 0)
        shade.data.foreach_set("color", np.column_stack([own, np.ones(len(own))]).astype("f4").ravel())
        names = list(paints)
        for k in names:
            crown.materials.append(paints[k])
        crown.polygons.foreach_set("material_index", np.repeat([names.index(pick[k][1]) for k in which], 2).astype("i4"))
        crown.update(calc_edges=True)
        trees.append((bare, bpy.data.objects.new("crown", crown)))
    return trees


def leaf_paint(asset):
    p = s.Paint(asset + " crown")
    at = p.node("ShaderNodeUVMap", uv_map="uv").outputs[0]
    diff = p.node("ShaderNodeTexImage", at, image=bpy.data.images.load(s.scan_file(asset, "diff"), check_existing=True)).outputs[0]
    diff = p.mix(1.0, diff, p.node("ShaderNodeAttribute", attribute_name="tone").outputs["Color"], "MULTIPLY")
    front = p.node("ShaderNodeBsdfPrincipled", diff)
    front.inputs["Roughness"].default_value = 0.45
    leaf = p.node("ShaderNodeMixShader", 0.55, front.outputs[0], p.node("ShaderNodeBsdfTranslucent", p.tone(diff, 1.1, 1.5)).outputs[0]).outputs[0]
    alpha = bpy.data.images.load(s.scan_file(asset, "alpha"), check_existing=True)
    alpha.colorspace_settings.name = "Non-Color"
    p.put(p.node("ShaderNodeMixShader", p.node("ShaderNodeTexImage", at, image=alpha).outputs[0], p.node("ShaderNodeBsdfTransparent").outputs[0], leaf).outputs[0], p.out.inputs[0])
    return p.m


RED, ORANGE, GOLD, YELLOW = range(4)
trees = maples(kit.grab("tree_small_02", ["tree_small_02_LOD0"])[0], ((0.0, 0.35, (1.35, 0.75, 0.8)), (0.2, 0.6, (1.35, 0.95, 0.8)), (0.45, 0.85, (1.25, 1.0, 0.8)), (0.6, 0.95, (1.2, 1.08, 0.8))))
crowns = s.leaves([crown for _, crown in trees])


def grove(name, x, y, low, high, kinds):
    """Trees at these places: wood and crown planted by the same dice, so that they stay together."""
    kind, size, turn = rng.choice(4, len(x), p=kinds), rng.uniform(low, high, len(x)), rng.uniform(0, math.tau, len(x))
    for k, (wood, crown) in enumerate(trees):
        for px, py, sz, tu in zip(x[kind == k], y[kind == k], size[kind == k], turn[kind == k]):
            maple_at(px, py, sz, k, tu)


def maple_at(x, y, size, k, turn, lean=(0.03, 0.03)):
    for part in trees[k]:
        o = s.link(part.copy())
        o.parent = None
        o.location, o.scale, o.rotation_euler = (x, y, float(ground(np.array(x), np.array(y))) - 0.12), (size,) * 3, (*lean, turn)


for x, y, size, k, turn in (
    (-5.6, 7.6, 2.9, ORANGE, 0.4), (4.9, 8.6, 2.7, RED, 2.2), (-8.6, 14.5, 2.8, RED, 4.0), (-3.6, 17.0, 2.9, YELLOW, 1.2), (10.8, 3.6, 3.1, GOLD, 5.2), (3.4, 30.0, 2.8, RED, 3.0),
    (-9.5, 24.0, 3.0, GOLD, 5.0), (9.0, 21.0, 2.9, ORANGE, 1.0),
):  # fmt: skip
    maple_at(x, y, size, k, turn)
n = 420
x, y = rng.uniform(-70, 75, n), rng.uniform(-8, 105, n)
ok = (np.abs(x - middle(np.clip(y, 0, 26))) > 4.6) & (np.hypot(x, y) > 9) & ((y > 20) | (np.abs(x) > 8)) & (rng.uniform(size=n) < 0.22 + 0.55 * smooth(24, 50, y))
# the sun comes in low from the right: keep its way open
aside, along = x * math.cos(SUN) + (y - 6) * math.sin(SUN), -x * math.sin(SUN) + (y - 6) * math.cos(SUN)
ok &= ~((np.abs(aside) < 6) & (along > 0) & (along < 40))
grove("wood", x[ok], y[ok], 2.0, 3.3, (0.24, 0.30, 0.26, 0.20))
n = 700
x, y = rng.uniform(-190, 190, n), rng.uniform(100, 240, n)
grove("back wood", x, y, 2.2, 3.8, (0.22, 0.32, 0.26, 0.20))
# dark firs among them, which make the red ones redder
firs = kit.grab("fir_tree_01", ["fir_tree_01_c_LOD1"])
x, y = rng.uniform(-120, 120, 130), rng.uniform(34, 190, 130)
ok = (np.abs(x - middle(np.clip(y, 0, 26))) > 7) & (big(x * 0.4, y * 0.4 + 60) > -0.2)
s.plant("firs", firs, x[ok], y[ok], ground(x[ok], y[ok]) - 0.3, 0.75, 1.25, None, 0.03)
ferns = s.leaves(s.tinted(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), 0.95, 1.1, 0.42))
x, y = s.sow(1800, 2.2, 50, 0.72, 1.5)
ok = (np.abs(x - middle(y)) - half(y) > 0.4) & (mid(x + 70, y) > 0.35)
s.plant("ferns", ferns, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.5, 1.1, None, 0.18)
# undergrowth between the trees, thicker further back
low = autumn(kit.grab("shrub_02", [f"shrub_02_{k}_LOD0" for k in "abcd"]), ("shrub",), 0.33, 0.47, 1.25, 0.7)
low = s.leaves(low)
x, y = s.sow(1500, 13, 150, 0.75, 3, 0.1)
ok = (np.abs(x - middle(np.minimum(y, 26))) - 2.7 > 1.2) & (big(x + 33, y) > -0.5)
s.plant("undergrowth", low, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.8, 1.9, None, 0.1)
x, y = s.sow(3000, 12, 90, 0.75, 3, 0.1)
ok = (np.abs(x - middle(np.minimum(y, 26))) - 2.7 > 0.8) & (mid(x + 70, y) > -0.1)
s.plant("far ferns", ferns, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.7, 1.5, None, 0.18)
grass = s.leaves(s.tinted(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_c")]), 0.9, 1.1, 0.46))
x, y = s.sow(14000, 1.5, 40, 0.72, 1.5)
d = np.abs(x - middle(y)) - half(y)
ok = (d > 0.02) & (mid(x + 30, y) > 0.35 + rng.normal(0, 0.4, len(x)) - 0.9 * smooth(0.8, 0.0, d))
s.plant("grass", grass, x[ok], y[ok], ground(x[ok], y[ok]) - 0.01, 0.8, 1.5, None, 0.22)

s.focus(9.0, 8.0)
s.light_up(
    light,
    ("kloofendal_43d_clear_puresky", math.degrees(SUN), 32, 13.0, (1, 0.86, 0.70), 1.5),
    ("qwantani_moonrise_puresky", math.degrees(SUN), 40, 8.0, (1, 1, 1), 0.5),
)
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
