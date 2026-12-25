"""Broad-leaved trees whose every leaf is a photograph of a real one, for the woods.

ambientCG's leaf sets (CC0) are sheets of real leaves, each photographed flat. `leaves` cuts every leaf out along its
own edge; `tree` grows a trunk in scanned bark that divides as trees do, down to twigs, and hangs those leaves on them;
`fallen` lays them on the ground by the ten thousand, curled as dry leaves curl.
"""
import glob
import importlib.util
import math
import os

import bpy
import cv2
import numpy as np
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

spec = importlib.util.spec_from_file_location("woods", os.path.join(os.path.dirname(os.path.abspath(__file__)), "woods-kit.py"))
woods = importlib.util.module_from_spec(spec)
spec.loader.exec_module(woods)
kit = woods.kit


def sheet(name, value=1.0, saturation=1.0, through=0.5, hue=0.5, turn=0.03, sheen=0.3):
    """The material of a leaf set: light falls on a leaf and also through it. Every leaf has its own shade."""
    folder = f"{kit.ASSETS}/{name}"
    m = bpy.data.materials.new(name + " leaf")
    m.use_nodes = True
    t = m.node_tree
    new, link = t.nodes.new, t.links.new
    photo, own, split, grade, skin, glow, mix = (new("ShaderNode" + n) for n in (
        "TexImage", "Attribute", "SeparateColor", "HueSaturation", "BsdfPrincipled", "BsdfTranslucent", "MixShader"))  # fmt: skip
    photo.image = bpy.data.images.load(glob.glob(folder + "/*_Color.jpg")[0], check_existing=True)
    own.attribute_name = "own"
    link(own.outputs["Color"], split.inputs[0])

    def ranged(socket, low, high, to):
        n = new("ShaderNodeMapRange")
        n.inputs[3].default_value, n.inputs[4].default_value = low, high
        link(socket, n.inputs[0])
        link(n.outputs[0], to)

    ranged(split.outputs[0], value * 0.6, value * 1.3, grade.inputs["Value"])
    ranged(split.outputs[1], saturation * 0.75, saturation * 1.1, grade.inputs["Saturation"])
    ranged(split.outputs[2], hue - 0.018, hue + 0.012, grade.inputs["Hue"])
    link(photo.outputs[0], grade.inputs["Color"])
    # and every tree has its own: one still greener, one nearly brown
    each, season = new("ShaderNodeObjectInfo"), new("ShaderNodeHueSaturation")
    much = new("ShaderNodeMath")
    much.operation, much.inputs[1].default_value = "MULTIPLY", 7.13
    link(each.outputs["Random"], much.inputs[0])
    part = new("ShaderNodeMath")
    part.operation = "FRACT"
    link(much.outputs[0], part.inputs[0])
    ranged(each.outputs["Random"], 0.5 - turn, 0.5 + turn, season.inputs["Hue"])
    ranged(part.outputs[0], 0.6, 1.2, season.inputs["Value"])
    link(grade.outputs[0], season.inputs["Color"])
    link(season.outputs[0], skin.inputs["Base Color"])
    link(season.outputs[0], glow.inputs[0])
    skin.inputs["Roughness"].default_value, skin.inputs["Specular IOR Level"].default_value = 0.8 - sheen, sheen
    mix.inputs[0].default_value = through
    link(skin.outputs[0], mix.inputs[1])
    link(glow.outputs[0], mix.inputs[2])
    link(mix.outputs[0], next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL").inputs["Surface"])
    return m


def leaves(name, long=0.11, fine=0.012):
    """Every leaf on a sheet: its outline (stalk at the origin, growing along y, `long` metres), where that lies on the
    photograph, and its triangles. `fine`: how closely the outline follows the edge, as a share of the leaf."""
    mask = cv2.imread(glob.glob(f"{kit.ASSETS}/{name}/*_Opacity.jpg")[0], 0) > 128
    h, w = mask.shape
    n, label, stats, _ = cv2.connectedComponentsWithStats(mask.astype("u1"))
    found = []
    for k in range(1, n):
        if stats[k, 4] < h * w * 0.004:
            continue
        one = np.pad((label == k).astype("u1"), 40)
        blade = cv2.morphologyEx(one, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (25, 25)))
        middle = np.argwhere(blade).mean(0)
        stalk = np.argwhere((one > 0) & (cv2.dilate(blade, np.ones((5, 5), "u1")) == 0))
        if not len(stalk):
            continue
        tip = stalk[np.linalg.norm(stalk - middle, axis=1).argmax()]
        size = np.linalg.norm(np.argwhere(one) - tip, axis=1).max()
        edge = max(cv2.findContours(one, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len)
        edge = cv2.approxPolyDP(edge, size * fine, True)[:, 0].astype(float)
        up = (middle - tip)[::-1] / np.linalg.norm(middle - tip)
        rel = edge - tip[::-1]
        x, y = rel @ [-up[1], up[0]], rel @ up
        flat = np.stack([x, y], -1) / size * long
        uv = np.stack([(edge[:, 0] - 39.5) / w, 1 - (edge[:, 1] - 39.5) / h], -1)
        tris = np.array(tessellate_polygon([[Vector((*p, 0)) for p in flat]]))
        found.append((flat, uv, tris))
    print(name, len(found), "leaves,", sum(len(f[2]) for f in found) // len(found), "faces each", flush=True)
    return found


def bent(flat, r, much=1.0):
    """A flat leaf as it really hangs or lies: folded a little on its middle vein, and curled along it."""
    long = flat[:, 1].max()
    fold, curl, twist = r.uniform(-0.1, 0.5) * much, r.normal(-0.5, 0.8) * much / long, r.normal(0, 3.0) * much
    x, y = flat[:, 0], flat[:, 1]
    return np.stack([x, y, fold * np.abs(x) + curl * y**2 * 0.6 + twist * x * y + much * 0.004 * np.sin(x * 90 + y * 70 + r.uniform(0, 6))], -1)


def surface_of(name, parts, material):
    """One mesh of many leaves: parts are (points n x 3, uv, triangles, own shade)."""
    counts = [len(p[0]) for p in parts]
    start = np.repeat(np.concatenate([[0], np.cumsum(counts)[:-1]]), [len(p[2]) for p in parts])
    verts, uv = np.concatenate([p[0] for p in parts]), np.concatenate([p[1] for p in parts])
    tris = np.concatenate([p[2] for p in parts]) + start[:, None]
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(verts))
    m.vertices.foreach_set("co", verts.astype("f4").ravel())
    m.loops.add(tris.size)
    m.loops.foreach_set("vertex_index", tris.astype("i4").ravel())
    m.polygons.add(len(tris))
    m.polygons.foreach_set("loop_start", np.arange(0, tris.size, 3, dtype="i4"))
    m.uv_layers.new(name="UVMap").data.foreach_set("uv", uv[tris.ravel()].astype("f4").ravel())
    shade = np.repeat(np.array([[*p[3], 1] for p in parts], "f4"), counts, 0)
    m.attributes.new("own", "FLOAT_COLOR", "POINT").data.foreach_set("color", shade.ravel())
    m.update(calc_edges=True)
    m.materials.append(material)
    return bpy.data.objects.new(name, m)


def fallen(name, height, sheets, count, box, r, long=(0.8, 1.25), keep=None):
    """Leaves on the ground: `sheets` are (leaves, material, share)."""
    kinds, share = [], []
    for found, material, part in sheets:
        for k, (flat, uv, tris) in enumerate(found * 3):
            kinds.append(surface_of(f"fallen {material.name} {k}", [(bent(flat, r, 0.35 if k % 3 else 1.3), uv, tris, r.uniform(size=3) * [0.9 if k % 3 else 0.5, 1, 1])], material))
            share.append(part / len(found))
    return woods.strew(name, kinds, height, count, box, long, share, keep, -0.006, 0.12)


def banked(name, height, sheets, near, count, r, wide=1.1, high=0.16):
    """Leaves the wind has heaped against the feet of the trees `near` (x, y, ...): most on the side it blew from."""
    kinds = [surface_of(f"banked {m.name} {k}", [(bent(flat, r, 0.9), uv, tris, r.uniform(size=3) * [0.6, 1, 1])], m) for found, m, _ in sheets for k, (flat, uv, tris) in enumerate(found)]
    spots = []
    for x, y, *more in near:
        foot = more[0] * 1.35 if len(more) == 1 else 0.25  # (x, y, radius) or (x, y, size, ...)
        far, way = foot + r.exponential(wide / 3, count), r.normal(-1.9, 1.3, count)
        a, b = x + far * np.cos(way), y + far * np.sin(way)
        spots.append(np.stack([a, b, height(a, b) + high * np.exp(-(((far - foot) / (wide * 0.5)) ** 2)) * r.uniform(0.2, 1, count)], -1))
    spots = np.concatenate(spots)
    return kit.scatter(name, kinds, spots, r.uniform(0.6, 1.2, len(spots)), [1] * len(kinds), 0.45)


def tube(points, wide, sides, across):
    """A branch: rings round a line, with room for bark."""
    d = np.gradient(points, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    side = np.cross(d, [0.31, 0.17, 0.93])
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    other = np.cross(d, side)
    a = np.linspace(0, math.tau, sides + 1)
    ring = side[:, None] * np.cos(a)[None, :, None] + other[:, None] * np.sin(a)[None, :, None]
    verts = points[:, None] + ring * wide[:, None, None]
    along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))])
    uv = np.stack(np.broadcast_arrays(a[None] / math.tau * max(wide[0] * 6.3, 0.12), along[:, None]), -1) / across
    i = np.arange(verts.shape[0] * verts.shape[1]).reshape(verts.shape[:2])
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    return verts.reshape(-1, 3), faces, uv.reshape(-1, 2)


def tree(name, seed, high, radius, sheets, bark, across=1.0, crown=4.0, first=0.4, full=1.0, detail=1.0, lean=0.03, leafy=1.0, forks=0, per=16, twigs=(), wander=1.0, deep=0.02, foot=None, rise=0.75, bole=None, tips=None, gnarl=0.0, bare=0.0):
    """One tree. `high` metres, `radius` of the trunk, `crown` how far its branches reach, `first` where they begin
    (share of the height), `full` how closely they stand, `leafy` the share of leaves still on, `forks` how many times
    its trunk divides, `per` how many leaves a twig has: few, and each is seen by itself; `twigs`
    (scanned sprays of needles, grown along y) take the place of leaves; `wander`: how crooked it grows,
    `deep` its bark, `foot` and `rise` as in woods.trunk.
    `bole`: a real trunk (see boles) in place of one made here; the branches grow from where it stands. `sheets` as in fallen.
    `tips`: a list, filled with where every shoot is and which way it points, for what grows there (woods-flowers.py).
    `gnarl`: lumps, as woods.trunk has them; `bare`: no side shoots below this height, as where a tree has been pruned."""
    r = np.random.default_rng(seed + 400)
    waves = [(r.normal(0, 0.22) * wander * high / 20 / k, r.uniform(0.2, 0.5) * k, r.uniform(0, 6), r.uniform(0, 6)) for k in (1, 2, 3)]
    tilt = r.normal(0, lean, 2)

    def path(h):
        h = np.maximum(np.asarray(h, float), 0)
        off = [tilt[0] * h, tilt[1] * h]
        for much, speed, p, q in waves:
            off[0] = off[0] + much * (np.sin(h * speed + p) - math.sin(p)) * np.minimum(h / 4, 1)
            off[1] = off[1] + much * (np.sin(h * speed + q) - math.sin(q)) * np.minimum(h / 4, 1)
        return off

    taper = lambda h: np.clip(1 - np.maximum(h, 0) / high, 0.012, 1) ** 0.75  # noqa: E731
    if bole:
        bole, path, taper, high = standing(bole, radius, high)
    else:
        bole = woods.trunk(name, radius, high * 0.93, bark, across, deep, 0.7 + min(radius, 0.5) * 2.4 if foot is None else foot, int(300 * detail), int(1100 * detail), seed, True, 3, path, taper, 1.15, rise, gnarl)
    tubes, ends = [], []
    last = 2 if len(twigs) else 3

    def branch(p, d, length, wide, level):
        """Grows one and all that springs from it; a shoot of the last level carries leaves."""
        n = max(4, int(length / (0.28 if level == 1 else 0.16)))
        step, at, line = length / n, np.array(p, float), [np.array(p, float)]
        d = np.array(d, float)
        for i in range(n):
            d = d + r.normal(0, 0.13 if level == 1 else 0.2, 3) + [0, 0, (0.045 if level == 1 else 0.02) * (1 if d[2] < 0.75 else -1)]
            d /= np.linalg.norm(d)
            at = at + d * step
            line.append(at)
            share = (i + 1) / n
            if level < last and at[2] > bare and share > (0.22 if level == 1 else 0.12):
                chance = step * full * (3.4 if level == 1 else 4.6)
                for _ in range(int(chance + r.uniform())):
                    side = np.cross(d, [0, 0, 1]) * r.choice([-1, 1]) + r.normal(0, 0.3, 3)
                    out = d * r.uniform(0.5, 1.0) + side * r.uniform(0.6, 1.1)
                    out[2] *= 0.35  # boughs of leaves lie in tiers, with air between them
                    branch(at, out / np.linalg.norm(out), max(length * (1.05 - share) * r.uniform(0.3, 0.6), 0.25), wide * (1 - share * 0.8) * 0.5, level + 1)
            elif level == last and (i % 2 or last == 3):
                ends.append((at, d))
        if level < last or last == 2:
            ends.append((at, d))
        line = np.array(line)
        thin = np.maximum(wide * (1 - np.linspace(0, 0.9, n + 1)), 0.0016)
        if level == 1:  # a collar where it leaves the trunk, and knots along it
            way = np.arange(n + 1) * length / n
            thin = thin * (1 + 0.55 * np.exp(-way / (wide * 2.2)) + 0.10 * np.sin(way * 7 + r.uniform(0, 6)) * np.exp(-way / 3))
        tubes.append(tube(line, thin, {1: 18, 2: 6, 3: 3}[level], across))

    h, turn = high * first, r.uniform(0, 6)
    while h < high * 0.9:
        t = (h / high - first) / (1 - first)
        reach = crown * max(1 - ((t - 0.42) / 0.66) ** 2, 0.12) ** 0.5 * r.uniform(0.55, 1.15)  # a round head
        turn += 2.4 + r.normal(0, 0.5)
        steep = r.uniform(0.35, 0.85) + 0.9 * t
        d = np.array([math.cos(turn), math.sin(turn), steep])
        off = path(h)
        branch((float(off[0]), float(off[1]), h), d / np.linalg.norm(d), reach, radius * float(taper(h)) * r.uniform(0.3, 0.5), 1)
        h += r.uniform(0.25, 0.75) * high / 20 / full
    for k in range(forks):
        h, way = high * r.uniform(0.18, 0.5), r.uniform(0, 6.3)
        d, off = np.array([math.cos(way), math.sin(way), r.uniform(1.6, 2.8)]), path(h)
        branch((float(off[0]), float(off[1]), h), d / np.linalg.norm(d), (high - h) * r.uniform(0.6, 0.85), radius * float(taper(h)) * r.uniform(0.5, 0.75), 1)
    counts = np.cumsum([0] + [len(t[0]) for t in tubes[:-1]])
    wood = woods.quads(name + " wood", np.concatenate([t[0] for t in tubes]), np.concatenate([t[1] + c for t, c in zip(tubes, counts)]))
    wood.data.uv_layers.new(name="UVMap")
    faces = np.concatenate([t[1] + c for t, c in zip(tubes, counts)])
    wood.data.uv_layers[0].data.foreach_set("uv", np.concatenate([t[2] for t in tubes])[faces.ravel()].astype("f4").ravel())
    wood.data.materials.append(bark)
    bpy.context.scene.collection.objects.unlink(wood)

    if tips is not None:
        tips += ends
        ends = []
    made, share = [bole, wood], np.array([s[2] for s in sheets], float)
    hung = [[] for _ in sheets]
    share = share if len(share) else np.ones(1)
    mood = r.uniform(size=3) * 0.4  # a whole branch turns together, more or less
    if twigs:
        ends = [e for e in ends if r.uniform() < leafy]
        made += sprays(name, twigs, ends, r) if ends else []
        ends = []
    for at, d in ends:
        if r.uniform() < 0.08:
            mood = r.uniform(size=3) * 0.4
        which = r.choice(len(sheets), p=share / share.sum())
        found, _, _ = sheets[which]
        if math.sin(at[0] * 2.3 + seed) + math.sin(at[1] * 2.1 + seed * 2) + math.sin(at[2] * 1.7) < r.uniform(-2.6, 0.2):
            continue  # some boughs have dropped theirs
        for _ in range(r.binomial(per, leafy)):
            flat, uv, tris = found[r.integers(len(found))]
            v = bent(flat, r, 1.0) * np.clip(r.lognormal(-0.25, 0.38), 0.25, 1.5)  # young ones, full ones, a few great ones
            # it grows out and away from the twig, hangs a little, and turns its face to the light
            out = d * 0.5 + np.cross(d, [0, 0, 1]) * r.choice([-1, 1]) + r.normal(0, 0.45, 3) - [0, 0, 0.35 if per > 9 else 0.15]
            out /= np.linalg.norm(out)
            face = np.array([0, 0, 1.0]) + r.normal(0, 0.38 if per > 9 else 0.24, 3)
            face -= out * (face @ out)
            face /= np.linalg.norm(face)
            v = at - d * r.uniform(0, 0.26 if per > 9 else 0.34) + r.normal(0, 0.03 if per > 9 else 0.004, 3) + v @ np.stack([np.cross(out, face), out, face])
            hung[which].append((v, uv, tris, np.clip(mood + r.uniform(size=3) * 0.6, 0, 1)))
    for parts, (_, material, _) in zip(hung, sheets):
        if parts:
            made.append(surface_of(f"{name} {material.name}", parts, material))
    print(name, len(ends), "twigs,", sum(map(len, hung)), "leaves", flush=True)
    return joined(name, made)


def sprays(name, twigs, ends, r):
    """Scanned twigs, one on every shoot, as a single mesh with their own paint."""
    shapes = []
    for o in twigs:
        m = o.data
        v, corner = np.empty(len(m.vertices) * 3, "f4"), np.empty(len(m.loops), "i4")
        uv, first = np.empty(len(m.loops) * 2, "f4"), np.empty(len(m.polygons), "i4")
        m.vertices.foreach_get("co", v)
        m.loops.foreach_get("vertex_index", corner)
        m.uv_layers[0].data.foreach_get("uv", uv)
        m.polygons.foreach_get("loop_start", first)
        shapes.append((v.reshape(-1, 3), corner, uv, first))
    verts, corners, uvs, firsts, n, k = [], [], [], [], 0, 0
    for at, d in ends:
        v, corner, uv, first = shapes[r.integers(len(shapes))]
        up = np.array([0, 0, 1.0]) + r.normal(0, 0.3, 3)
        up -= d * (up @ d)
        up /= np.linalg.norm(up) + 1e-6
        verts.append(at - d * 0.12 + v * r.uniform(0.7, 1.15) @ np.stack([np.cross(d, up), d, up]))
        corners.append(corner + n)
        firsts.append(first + k)
        uvs.append(uv)
        n, k = n + len(v), k + len(corner)
    m = bpy.data.meshes.new(name + " needles")
    m.vertices.add(n)
    m.vertices.foreach_set("co", np.concatenate(verts).astype("f4").ravel())
    m.loops.add(k)
    m.loops.foreach_set("vertex_index", np.concatenate(corners))
    m.polygons.add(sum(map(len, firsts)))
    m.polygons.foreach_set("loop_start", np.concatenate(firsts))
    m.uv_layers.new(name="UVMap").data.foreach_set("uv", np.concatenate(uvs))
    m.update(calc_edges=True)
    m.materials.append(twigs[0].data.materials[0])
    return [bpy.data.objects.new(m.name, m)]


def apart(near, box, count, gap, keep):
    """Places inside box (x0, x1, y0, y1), no two closer than `gap` to each other or to those `near`; `keep(x, y)` is the
    chance that one stays."""
    kept = [np.array(p[:2]) for p in near]
    for q in np.stack([kit.rng.uniform(*box[:2], count), kit.rng.uniform(*box[2:], count)], -1):
        if kit.rng.uniform() < keep(*q) and min(np.hypot(*(q - k)) for k in kept) > gap:
            kept.append(q)
    return np.array(kept[len(near):])


def cushions(r, kinds=4, wide=0.17, strands=1500, long=1.0, high=0.045, fine=1.0):
    """Cushions of moss, strand by scanned strand (Poly Haven's moss_01), to lie on the ground by the ten thousand. `long`: how
    long the strands are, `high` how far the cushion swells, `fine` how large they are at all."""
    from_scan = [o for o in woods.every("moss_01", "LOD1") if o.type == "MESH" and "strand" in o.name and len(o.data.polygons)]
    shapes = []
    for o in from_scan:
        m = o.data
        v, corner, uv, first = np.empty(len(m.vertices) * 3, "f4"), np.empty(len(m.loops), "i4"), np.empty(len(m.loops) * 2, "f4"), np.empty(len(m.polygons), "i4")
        m.vertices.foreach_get("co", v)
        m.loops.foreach_get("vertex_index", corner)
        m.uv_layers[0].data.foreach_get("uv", uv)
        m.polygons.foreach_get("loop_start", first)
        shapes.append((v.reshape(-1, 3), corner, uv, first))
    made = []
    for k in range(kinds):
        verts, corners, uvs, firsts, n, c = [], [], [], [], 0, 0
        for _ in range(strands):
            v, corner, uv, first = shapes[r.integers(len(shapes))]
            far, way, turn = wide * r.uniform() ** 0.5, r.uniform(0, math.tau), r.uniform(0, math.tau)
            rise = high * max(1 - (far / wide) ** 2, 0) * (0.6 + 0.4 * math.sin(way * 3 + k))
            lean = r.normal(0, 0.35, 2) + 0.6 * far / wide * np.array([math.cos(way), math.sin(way)])
            v = v * r.uniform(0.6, 1.5) * fine * [1, 1, long]
            x, y = v[:, 0] * math.cos(turn) - v[:, 1] * math.sin(turn) + v[:, 2] * lean[0], v[:, 0] * math.sin(turn) + v[:, 1] * math.cos(turn) + v[:, 2] * lean[1]
            verts.append(np.stack([x + far * math.cos(way), y + far * math.sin(way), v[:, 2] + rise], -1))
            corners.append(corner + n)
            firsts.append(first + c)
            uvs.append(uv)
            n, c = n + len(v), c + len(corner)
        m = bpy.data.meshes.new(f"moss cushion {k}")
        m.vertices.add(n)
        m.vertices.foreach_set("co", np.concatenate(verts).astype("f4").ravel())
        m.loops.add(c)
        m.loops.foreach_set("vertex_index", np.concatenate(corners))
        m.polygons.add(sum(map(len, firsts)))
        m.polygons.foreach_set("loop_start", np.concatenate(firsts))
        m.uv_layers.new(name="UVMap").data.foreach_set("uv", np.concatenate(uvs))
        m.update(calc_edges=True)
        m.materials.append(from_scan[0].data.materials[0])
        made.append(bpy.data.objects.new(m.name, m))
        print(m.name, len(m.polygons), "faces", flush=True)
    return made


def fernery(r, kinds=36):
    """Ferns no two of which are alike: the scanned ones (Poly Haven's fern_02) taken apart into their 53 fronds and put
    together anew, few or many, young or old, every frond bent its own way; the lowest are brown and lie down."""
    fronds = []
    for o in kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]):
        m = o.data
        n = len(m.vertices)
        v, edges, corner = np.empty(n * 3, "f4"), np.empty(len(m.edges) * 2, "i4"), np.empty(len(m.loops), "i4")
        uv, first = np.empty(len(m.loops) * 2, "f4"), np.empty(len(m.polygons), "i4")
        m.vertices.foreach_get("co", v)
        m.edges.foreach_get("vertices", edges)
        m.loops.foreach_get("vertex_index", corner)
        m.uv_layers[0].data.foreach_get("uv", uv)
        m.polygons.foreach_get("loop_start", first)
        v, edges, uv = v.reshape(-1, 3), edges.reshape(-1, 2), uv.reshape(-1, 2)
        size = np.diff(np.append(first, len(corner)))
        _, of = woods.connected_components(woods.coo_matrix((np.ones(len(edges)), edges.T), (n, n)), directed=False)
        for k in range(of.max() + 1):
            mine = np.flatnonzero(of == k)
            faces = np.flatnonzero(of[corner[first]] == k)
            loops = np.concatenate([np.arange(first[f], first[f] + size[f]) for f in faces])
            at = v[mine]
            foot = at[np.linalg.norm(at[:, :2], axis=1).argmin()]
            way = at.mean(0) - foot
            a = math.atan2(way[0], way[1])
            at = at - foot
            at = np.stack([at[:, 0] * math.cos(a) - at[:, 1] * math.sin(a), at[:, 0] * math.sin(a) + at[:, 1] * math.cos(a), at[:, 2]], -1)
            fronds.append((at, np.searchsorted(mine, corner[loops]), uv[loops], np.cumsum(np.append(0, size[faces][:-1]))))
        green = m.materials[0]
    brown = green.copy()
    woods.regrade(brown, 0.85, 0.85, (1, 0.68, 0.40), 0.35, 0.42)
    made = []
    for k in range(kinds):
        verts, corners, uvs, firsts, dead, n, c = [], [], [], [], [], 0, 0
        many, age, turn = int(r.integers(4, 21)), r.uniform(0.7, 1.35), r.uniform(0, 6)
        for i in range(many):
            v, corner, uv, first = fronds[r.integers(len(fronds))]
            old = i / many  # the outer ones are older: longer, lower, and at last brown
            long = v[:, 1].max()
            y, share = v[:, 1], np.clip(v[:, 1] / long, 0, 1)
            wilted = old > 0.72 and r.uniform() < 0.4
            v = np.stack([v[:, 0] * r.uniform(0.8, 1.2) + r.normal(0, 0.24) * long * share**2 + 0.05 * long * np.sin(share * r.uniform(2, 6) + r.uniform(0, 6)) * share, y, v[:, 2] + long * (r.uniform(0.1, 0.5) * share * (1 - share) - (0.12 + 0.55 * old * r.uniform(0.5, 1.4)) * share**2.2)], -1)
            twist = r.normal(0, 0.5) * share
            v = np.stack([v[:, 0] * np.cos(twist) - 0.3 * v[:, 0] * np.sin(twist), v[:, 1], v[:, 2] + v[:, 0] * np.sin(twist)], -1)
            up = 0.05 if wilted else max(r.normal(1.15 - 1.0 * old, 0.18), 0.0)
            v = np.stack([v[:, 0], v[:, 1] * math.cos(up) - v[:, 2] * math.sin(up), v[:, 1] * math.sin(up) + v[:, 2] * math.cos(up)], -1)
            v = v * age * r.uniform(0.35, 1.25) * (0.6 + 0.6 * old)
            turn += 2.4 + r.normal(0, 0.45)
            verts.append(np.stack([v[:, 0] * math.cos(turn) - v[:, 1] * math.sin(turn), v[:, 0] * math.sin(turn) + v[:, 1] * math.cos(turn), np.maximum(v[:, 2], 0.004)], -1))
            corners.append(corner + n)
            uvs.append(uv)
            firsts.append(first + c)
            dead.append(np.full(len(first), int(wilted)))
            n, c = n + len(v), c + len(corner)
        m = bpy.data.meshes.new(f"fern {k}")
        m.vertices.add(n)
        m.vertices.foreach_set("co", np.concatenate(verts).astype("f4").ravel())
        m.loops.add(c)
        m.loops.foreach_set("vertex_index", np.concatenate(corners).astype("i4"))
        m.polygons.add(sum(map(len, firsts)))
        m.polygons.foreach_set("loop_start", np.concatenate(firsts).astype("i4"))
        m.uv_layers.new(name="UVMap").data.foreach_set("uv", np.concatenate(uvs).ravel())
        m.materials.append(green)
        m.materials.append(brown)
        m.polygons.foreach_set("material_index", np.concatenate(dead).astype("i4"))
        m.update(calc_edges=True)
        made.append(bpy.data.objects.new(m.name, m))
    print(kinds, "ferns of", len(fronds), "fronds", flush=True)
    return made


def herbs(name, r, sheets, kinds=8, stems=(5, 22), high=(0.05, 0.28), wide=0.16, creeping=False):
    """Small plants of the wood floor with photographed leaves: each leaf on a stalk of its own, turned to the light.
    `creeping`: along runners on the ground, as ivy goes."""
    found, material, _ = sheets[0]
    stalk = bpy.data.materials.new(name + " stalk")
    stalk.use_nodes = True
    stalk.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.10, 0.13, 0.04, 1)
    made = []
    for k in range(kinds):
        parts, tubes = [], []
        way, at = r.uniform(0, 6), np.zeros(3)
        for i in range(int(r.integers(*stems))):
            if creeping:
                way += r.normal(0, 0.5) + (3.1 if r.uniform() < 0.08 else 0)
                foot = at.copy()
                at = at + [0.05 * math.cos(way), 0.05 * math.sin(way), 0]
            else:
                foot = np.array([*(r.normal(0, wide * 0.25, 2)), -0.01])
            top = foot + [*(r.normal(0, wide * 0.55, 2)), r.uniform(*high)]
            line = np.stack([foot + (top - foot) * t + np.array([0, 0, 0.18 * high[1] * math.sin(math.pi * t)]) for t in np.linspace(0, 1, 5)])
            tubes.append(tube(line, np.full(5, 0.0011), 3, 1.0))
            flat, uv, tris = found[r.integers(len(found))]
            v = bent(flat, r, 0.6) * r.uniform(0.45, 1.15)
            out = (top - foot) * [1, 1, 0] + r.normal(0, 0.02, 3)
            out[2] = -0.25 * np.linalg.norm(out)
            out /= np.linalg.norm(out) + 1e-9
            face = np.array([0, 0, 1.0]) + r.normal(0, 0.28, 3)
            face -= out * (face @ out)
            face /= np.linalg.norm(face)
            parts.append((top + v @ np.stack([np.cross(out, face), out, face]), uv, tris, r.uniform(size=3)))
        starts = np.cumsum([0] + [len(t[0]) for t in tubes[:-1]])
        wood = woods.quads(f"{name} stalks", np.concatenate([t[0] for t in tubes]), np.concatenate([t[1] + c for t, c in zip(tubes, starts)]))
        wood.data.uv_layers.new(name="UVMap")
        wood.data.materials.append(stalk)
        bpy.context.scene.collection.objects.unlink(wood)
        made.append(joined(f"{name} {k}", [surface_of(f"{name} {k}", parts, material), wood]))
    return made


def clods(r, kinds=8):
    """Lumps of snow, as they stick in bark: no two alike, half a hand wide."""
    made = []
    for k in range(kinds):
        b = woods.bmesh.new()
        woods.bmesh.ops.create_icosphere(b, subdivisions=3, radius=1)
        p, q = r.uniform(0, 6, (3, 3)), r.uniform(1.2, 3.2, (3, 3))
        for v in b.verts:
            n = np.array(v.co)
            much = 1 + sum(0.24 * math.sin(q[i] @ n * (i + 1.5) + p[i, 0]) for i in range(3))
            v.co = Vector(n * much * [0.05, 0.022 + 0.03 * p[0, 1] / 6, 0.012])
        m = bpy.data.meshes.new(f"clod {k}")
        b.to_mesh(m)
        b.free()
        m.polygons.foreach_set("use_smooth", np.ones(len(m.polygons), bool))
        made.append(bpy.data.objects.new(m.name, m))
    return made


def clothe(name, objects, kinds, count, r, toward=(0, 0, 1), above=0.0, size=(0.5, 1.1), low=9.0, ragged=0.0, plumb=False):
    """Lays small things (cushions of moss) on objects that stand in the scene, square to their surface: `count` over all
    of them, only on faces that look `toward` that way more than `above`, in ragged patches, and none higher than `low`
    metres over the foot of its object. Leaves carry none. `plumb`: they hang straight down, whatever they hang from."""
    bpy.context.view_layer.update()
    spots, faces, share, thick = [], [], [], []
    toward = np.array(toward) / np.linalg.norm(toward)
    for o in objects:
        m = o.data
        n = len(m.polygons)
        at, normal, area, kind = np.empty(n * 3, "f4"), np.empty(n * 3, "f4"), np.empty(n, "f4"), np.empty(n, "i4")
        for key, to in (("center", at), ("normal", normal), ("area", area), ("material_index", kind)):
            m.polygons.foreach_get(key, to)
        world = np.array(o.matrix_world)
        at = at.reshape(-1, 3) @ world[:3, :3].T + world[:3, 3]
        turn = world[:3, :3] / np.linalg.norm(world[:3, :3], axis=0)
        normal = normal.reshape(-1, 3) @ turn.T
        bare = np.array([not (x and "leaf" in x.name) for x in m.materials] or [True])[kind]
        x, y, z = at.T
        patch = np.sin(x * 3.1 + 1.7 * np.sin(z * 2.3)) + np.sin(y * 3.7 + 1.5 * np.sin(x * 2.9)) + np.sin(z * 2.7 + y * 2) + ragged * np.sin(z * 9.3 + 3 * np.sin(x * 7 + z * 4))
        fits = np.clip((normal @ toward - above) * 1.3 + patch * 0.22, 0, 1) ** 2 * bare * (z < world[2, 3] + low) * np.clip(1.3 - (z - world[2, 3]) / low, 0.1, 1)
        w = area * fits * np.linalg.norm(world[:3, 0]) ** 2
        some = np.flatnonzero(w > 0)
        spots.append(at[some])
        faces.append(normal[some])
        share.append(w[some])
        thick.append(fits[some])
    spots, faces, share, thick = map(np.concatenate, (spots, faces, share, thick))
    pick = r.choice(len(spots), count, p=share / share.sum())
    normal = faces[pick]
    points = kit.scatter(name, kinds, spots[pick] + r.normal(0, 0.012, (count, 3)) - normal * 0.006, r.uniform(*size, count) * (0.45 + 0.55 * thick[pick] ** 0.5), [1] * len(kinds))  # thin at its edges
    turn = np.stack([np.zeros(count), np.arccos(np.clip(normal[:, 2], -1, 1)), np.arctan2(normal[:, 1], normal[:, 0])], -1)
    if plumb:
        turn = np.stack([r.normal(0, 0.05, count), math.pi + r.normal(0, 0.05, count), r.uniform(0, math.tau, count)], -1)
    points.data.attributes["turn"].data.foreach_set("vector", turn.astype("f4").ravel())
    return points


def boles():
    """Three trunks scanned from the wood, 12 to 17 metres of each, with their roots, moss and the soil about them."""
    found = kit.grab("pine_tree_01", [f"pine_tree_01_trunk_{k}" for k in "abc"])
    for o in found:
        o.data.uv_layers[0].name = "UVMap"
    return found


def standing(scan, radius, high):
    """A copy of a scanned trunk made `radius` thick at the chest and `high` tall, and how its middle and thickness run with height."""
    o = bpy.data.objects.new(scan.name, scan.data.copy())
    n = len(o.data.vertices)
    v = np.empty(n * 3, "f4")
    o.data.vertices.foreach_get("co", v)
    v = v.reshape(-1, 3)
    chest = v[np.abs(v[:, 2] - 1.4) < 0.15]
    middle = np.median(chest[:, :2], axis=0)
    size = radius / np.median(np.linalg.norm(chest[:, :2] - middle, axis=1))
    # the soil that was scanned with it dips away under ours, and its roots with it
    away = np.linalg.norm(v[:, :2] - np.median(v[np.abs(v[:, 2] - 0.5) < 0.1][:, :2], axis=0), axis=1)
    v[:, 2] -= np.where(v[:, 2] < 0.6, 0.10 + 0.55 * np.maximum(away - 0.36, 0), 0.10 * np.clip(1.6 - v[:, 2], 0, 1))
    v = v * size
    up = v[:, 2] - 2.5  # as tall as it should be: what is above the eye is drawn together
    v[:, 2] = np.where(up > 0, 2.5 + up * (high - 2.8) / up.max(), v[:, 2])
    o.data.vertices.foreach_set("co", v.ravel())
    high = v[:, 2].max() + 0.3
    steps = np.arange(1.0 * size, high - 0.3, 0.4)
    ring = [v[np.abs(v[:, 2] - h) < 0.3] for h in steps]
    full = [k for k, p in enumerate(ring) if len(p) > 5]  # some scans have few points high up
    steps, ring = steps[full], [ring[k] for k in full]
    x, y = (np.array([np.median(p[:, k]) for p in ring]) for k in (0, 1))
    wide = np.array([np.median(np.hypot(p[:, 0] - a, p[:, 1] - b)) for p, a, b in zip(ring, x, y)]) / radius
    top = steps[-1]
    path = lambda h: [np.interp(h, steps, x), np.interp(h, steps, y)]  # noqa: E731
    taper = lambda h: np.interp(h, steps, wide) * np.clip((high - np.asarray(h, float)) / max(high - top, 0.1), 0.05, 1)  # noqa: E731
    return o, path, taper, top + 0.3


def joined(name, objects):
    """Trunk, branches and leaves as one object, so that the whole tree can be scattered."""
    whole = objects[0]
    for o in objects:
        if o.name not in bpy.context.scene.collection.objects:
            bpy.context.scene.collection.objects.link(o)
    with bpy.context.temp_override(active_object=whole, selected_editable_objects=objects):
        bpy.ops.object.join()
    bpy.context.scene.collection.objects.unlink(whole)
    whole.name = name
    return whole
