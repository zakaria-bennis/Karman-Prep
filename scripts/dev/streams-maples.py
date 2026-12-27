"""Maples in their autumn colours: Poly Haven's scanned Tree Small 02 with every leaf taken off, and ambientCG's scanned
maple leaves hung in their places. For the autumn brook and the moss garden.
"""
import importlib
import math

import bpy
import numpy as np
from scipy.ndimage import find_objects, label
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

s = importlib.import_module("streams-kit")
kit, rng = s.kit, s.rng
RED, ORANGE, GOLD, YELLOW = range(4)
COLOURS = ((0.0, 0.35, (1.18, 0.70, 0.55)), (0.2, 0.6, (1.35, 0.95, 0.8)), (0.45, 0.85, (1.25, 1.0, 0.8)), (0.6, 0.95, (1.2, 1.08, 0.8)))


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


class Maples:
    """All four trees, and where they stand: `ground` gives the height at x, y."""

    def __init__(self, ground, each=2, size=0.036):
        self.ground, self.trees = ground, maples(kit.grab("tree_small_02", ["tree_small_02_LOD0"])[0], COLOURS, each, size)
        s.leaves([crown for _, crown in self.trees])

    def at(self, x, y, size, k, turn, lean=(0.03, 0.03)):
        for part in self.trees[k]:
            o = s.link(part.copy())
            o.parent = None
            o.location, o.scale, o.rotation_euler = (x, y, float(self.ground(np.array(x), np.array(y))) - 0.12), (size,) * 3, (*lean, turn)

    def grove(self, x, y, low, high, kinds):
        """Trees at these places, `kinds`: the share of each colour."""
        kind, size, turn = rng.choice(4, len(x), p=kinds), rng.uniform(low, high, len(x)), rng.uniform(0, math.tau, len(x))
        for px, py, sz, k, tu in zip(x, y, size, kind, turn):
            self.at(float(px), float(py), float(sz), int(k), float(tu))
