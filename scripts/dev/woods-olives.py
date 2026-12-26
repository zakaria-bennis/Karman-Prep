"""Very old olive trees for the Woods places: a trunk like twisted ropes that have grown together and come apart again, crooked
limbs, and shoots whose narrow leaves are dark above and silver below; and the dry stone walls and the hut that stand among them.
Used beside woods-trees.py and woods-flowers.py: `olives.trees, olives.flowers = trees, flowers`.
"""
import math

import bpy
import numpy as np
from mathutils import Vector, noise

trees = flowers = None  # set by the scene


def boxed(material, blend=0.35):
    """Lays a surface's photograph on from six sides, for shapes that have no seam to unroll."""
    t = material.node_tree
    for n in t.nodes:
        if n.type == "TEX_IMAGE":
            n.projection, n.projection_blend = "BOX", blend
    return material


def trunk(name, seed, radius, fork, limbs, bark, voxel=0.014):
    """A trunk `radius` thick that divides at `fork` metres into so many limbs. Gives it and, for every limb, where it ends,
    which way it points and how thick it is there."""
    r = np.random.default_rng(seed + 900)
    ropes, twist, lean = int(r.integers(8, 12)), r.choice([-1, 1]) * r.uniform(0.35, 0.8), r.normal(0, 0.10, 2)
    turn = r.uniform(0, 6.28)
    ways = [turn + 6.283 * k / limbs + r.normal(0, 0.3) for k in range(limbs)]
    out = [np.array([math.cos(w) * s, math.sin(w) * s, 1.0]) for w, s in zip(ways, r.uniform(0.45, 1.0, limbs))]
    reach = r.uniform(0.7, 1.3, limbs)
    solids, start = [], 0

    def add(p, wide):
        nonlocal start
        v, _, _ = trees.tube(p, wide, 14, 1.0)
        v = v.reshape(len(p), 15, 3)[:, :14].reshape(-1, 3)  # closed all round, and at both ends
        i = np.arange(len(v)).reshape(len(p), 14)
        j = np.roll(i, -1, 1)
        side = np.stack([i[:-1], j[:-1], j[1:], i[1:]], -1).reshape(-1, 4)
        ends = [np.stack([np.full(14, len(v) + e), a, b, b], -1) for e, a, b in ((0, j[0], i[0]), (1, i[-1], j[-1]))]
        solids.append((np.concatenate([v, p[[0]], p[[-1]]]) , side + start, np.concatenate(ends)[:, :3] + start))
        start += 2
        start += len(v)

    t = np.linspace(0, 1, 44)
    for k in range(ropes):
        a0 = turn + 6.283 * k / ropes + r.normal(0, 0.22)
        limb = int(np.argmin([abs(np.angle(np.exp(1j * (a0 + twist * fork - w)))) for w in ways]))
        top = fork + reach[limb]
        h = -0.25 + t * (top + 0.25)
        up = np.clip(h / fork, 0, 1)
        spread = radius * (0.66 + 0.42 * r.uniform(0.4, 1.6) * np.exp(-np.maximum(h, -0.1) / 0.28) + 0.14 * np.sin(h * 3 + r.uniform(0, 6)) + 0.18 * up**3)
        a = a0 + twist * h + 0.16 * np.sin(h * 2.3 + r.uniform(0, 6))
        middle = np.stack([lean[0] * h, lean[1] * h], -1)
        x, y = middle[:, 0] + np.cos(a) * spread, middle[:, 1] + np.sin(a) * spread
        go = np.clip((h - fork * 0.72) / (top - fork * 0.72), 0, 1)
        ease = go * go * (3 - 2 * go)
        aim = out[limb]
        lx, ly = (middle[:, i] + aim[i] * np.maximum(h - fork * 0.72, 0) * 0.95 + aim[i] * radius * 0.35 for i in (0, 1))
        near = 1 - ease * 0.86
        x, y = lx * ease + x * (1 - ease) + (np.cos(a) * radius * 0.30 * near) * ease, ly * ease + y * (1 - ease) + (np.sin(a) * radius * 0.30 * near) * ease
        wide = radius * r.uniform(0.24, 0.40) * (1 + 0.18 * np.exp(-np.maximum(h, 0) / 0.25)) * (1 - 0.52 * up) * (1 - 0.42 * ease) * (1 + 0.12 * np.sin(h * 5 + r.uniform(0, 6)))
        add(np.stack([x, y, h], -1), wide)
    core = np.linspace(-0.3, fork * r.uniform(0.6, 0.9), 14)
    add(np.stack([lean[0] * core, lean[1] * core, core], -1), radius * 0.50 * np.clip(1.15 - 0.35 * core / fork, 0.3, 2))
    for _ in range(int(r.integers(5, 10))):  # burls, and stubs where limbs were sawn off long ago
        a, h, s = r.uniform(0, 6.28), r.uniform(0.1, fork), radius * r.uniform(0.14, 0.36)
        c = np.array([lean[0] * h + math.cos(a) * radius * 0.95, lean[1] * h + math.sin(a) * radius * 0.95, h])
        q = np.linspace(-1, 1, 9)
        add(c + np.outer(q * s * r.uniform(0.7, 1.4), [math.cos(a) * 0.5, math.sin(a) * 0.5, r.uniform(-0.3, 0.9)]), s * np.sqrt(np.clip(1 - q**2, 0.02, 1)))
    for k in range(limbs):  # the heart of each limb
        h = np.linspace(fork * 0.55, fork + reach[k] + 0.1, 16)
        rise = np.maximum(h - fork * 0.72, 0)
        add(np.stack([lean[i] * h + out[k][i] * (rise * 0.95 + radius * 0.35 * np.clip(rise * 2, 0, 1)) for i in (0, 1)] + [h], -1), radius * np.linspace(0.52, 0.27, 16))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(np.concatenate([p[0] for p in solids]).tolist(), [], [*np.concatenate([p[1] for p in solids]).tolist(), *np.concatenate([p[2] for p in solids]).tolist()])
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    # one skin over all of it
    m = o.modifiers.new("skin", "REMESH")
    m.mode, m.voxel_size, m.adaptivity = "VOXEL", voxel, 0.0
    s = o.modifiers.new("smooth", "SMOOTH")
    s.factor, s.iterations = 0.5, 4
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(o.evaluated_get(graph))
    bpy.data.objects.remove(o)
    n = len(mesh.vertices)
    v, d = np.empty(n * 3, "f4"), np.empty(n * 3, "f4")
    mesh.vertices.foreach_get("co", v)
    mesh.vertex_normals.foreach_get("vector", d)
    v, d = v.reshape(-1, 3), d.reshape(-1, 3)
    c, s = np.cos(-twist * v[:, 2]), np.sin(-twist * v[:, 2])
    lies = np.stack([v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c, v[:, 2]], -1)  # the grain runs with the twist
    deep = np.empty(n, "f4")
    for i, (x, y, z) in enumerate(lies.tolist()):
        long = 1 - abs(noise.noise(Vector((x * 9 + seed, y * 9, z * 1.3)))) * 2.6
        fine = 1 - abs(noise.noise(Vector((x * 26, y * 26 + seed, z * 3.6)))) * 2.4
        deep[i] = 0.034 * long + 0.012 * fine + 0.030 * noise.noise(Vector((x * 3, y * 3, z * 1.6 + seed)))
    v = v + d * (deep - 0.018)[:, None]
    mesh.vertices.foreach_set("co", v.astype("f4").ravel())
    mesh.polygons.foreach_set("use_smooth", np.ones(len(mesh.polygons), bool))
    mesh.uv_layers.new(name="UVMap") if not mesh.uv_layers else None
    mesh.update()
    mesh.materials.clear()
    mesh.materials.append(bark)
    ends = []
    for k in range(limbs):
        h = fork + reach[k]
        rise = h - fork * 0.72
        ends.append((np.array([lean[i] * h + out[k][i] * (rise * 0.95 + radius * 0.35) for i in (0, 1)] + [h - 0.10]), out[k] / np.linalg.norm(out[k]), radius * 0.29))
    print(name, len(mesh.polygons), "faces", flush=True)
    return bpy.data.objects.new(name, mesh), ends


def crown(name, seed, ends, bark, size=2.4, full=1.0):
    """The limbs above: they fork and fork again, crooked, the last twigs hanging. Gives the wood, and where each shoot grows."""
    r = np.random.default_rng(seed + 1700)
    tubes, tips = [], []

    def grow(p, d, long, wide, level):
        n = max(5, int(long / (0.20 if level < 2 else 0.12)))
        at, line, step = np.array(p, float), [np.array(p, float)], long / n
        for i in range(n):
            share = (i + 1) / n
            d = d + r.normal(0, (0.20, 0.26, 0.24, 0.2)[level], 3) + [0, 0, (0.05, 0.03, -0.05, -0.12)[level] - (0.10 if d[2] > 0.8 else 0)]
            d = d / np.linalg.norm(d)
            at = at + d * step
            line.append(at)
            if level < 3 and share > (0.25, 0.15, 0.1)[level]:
                for _ in range(r.poisson(step * full * (4.6, 7.5, 8.5)[level])):
                    side = np.cross(d, r.normal(0, 1, 3))
                    side /= np.linalg.norm(side) + 1e-9
                    go = d * r.uniform(0.3, 0.9) + side + [0, 0, 0.25 if level < 2 else 0]
                    grow(at, go / np.linalg.norm(go), long * (1.15 - 0.6 * share) * r.uniform(0.40, 0.72), wide * (1 - 0.7 * share) * r.uniform(0.4, 0.6), level + 1)
            if level == 3 and i % 2:
                tips.append((at, d))
        tips.append((at, d))
        w = np.linspace(wide, wide * (0.13 if level == 0 else 0.2), n + 1)
        w = w * (1 + 0.10 * np.sin(np.arange(n + 1) * 1.9 + r.uniform(0, 6)) * (level < 2))
        tubes.append(trees.tube(np.array(line), np.maximum(w, 0.0016), (16, 9, 5, 3)[level], 0.9))

    for p, d, wide in ends:
        grow(p, d, size * r.uniform(0.85, 1.25), wide, 0)
        for _ in range(int(r.integers(2, 4))):
            side = d + r.normal(0, 0.55, 3)
            grow(p + d * r.uniform(-0.2, 0.2), side / np.linalg.norm(side), size * r.uniform(0.6, 1.0), wide * r.uniform(0.4, 0.65), 1)
    counts = np.cumsum([0] + [len(t[0]) for t in tubes[:-1]])
    faces = np.concatenate([t[1] + c for t, c in zip(tubes, counts)])
    wood = trees.woods.quads(name, np.concatenate([t[0] for t in tubes]), faces)
    wood.data.uv_layers.new(name="UVMap")
    wood.data.uv_layers[0].data.foreach_set("uv", np.concatenate([t[2] for t in tubes])[faces.ravel()].astype("f4").ravel())
    wood.data.materials.append(bark)
    bpy.context.scene.collection.objects.unlink(wood)
    return wood, tips


def silver():
    """An olive leaf: leathery and dark on top, pale felt below."""
    m = flowers.silk("olive leaf", 0.16, 0.5)
    t = m.node_tree
    new, link = t.nodes.new, t.links.new
    paint = next(n for n in t.nodes if n.type == "ATTRIBUTE")
    skin, glow = (next(n for n in t.nodes if n.type == k) for k in ("BSDF_PRINCIPLED", "BSDF_TRANSLUCENT"))
    side, mix, rough = new("ShaderNodeNewGeometry"), new("ShaderNodeMix"), new("ShaderNodeMapRange")
    mix.data_type = "RGBA"
    a, b = [i for i in mix.inputs if i.type == "RGBA"][:2]
    link(side.outputs["Backfacing"], mix.inputs[0])
    link(paint.outputs["Color"], a)
    b.default_value = (0.36, 0.40, 0.34, 1)
    out = next(o for o in mix.outputs if o.type == "RGBA")
    rough.inputs[3].default_value, rough.inputs[4].default_value = 0.42, 0.85
    link(side.outputs["Backfacing"], rough.inputs[0])
    link(rough.outputs[0], skin.inputs["Roughness"])
    for n in (skin, glow):
        for l in list(n.inputs[0].links):
            t.links.remove(l)
        link(out, n.inputs[0])
    return m


def shoots(r, kinds=14, long=0.24):
    """Olive twigs grown along z: narrow leaves in pairs, each pair crossed over the last."""
    made, leafy = [], silver()
    for k in range(kinds):
        parts, bow, size = [], r.normal(0, 0.22, 2), long * r.uniform(0.7, 1.25)
        path = lambda t: np.array([bow[0] * t * t, bow[1] * t * t, t]) * size  # noqa: B023, E731
        v, f, _ = trees.tube(np.array([path(t) for t in np.linspace(-0.1, 1, 6)]), np.linspace(0.0026, 0.0010, 6), 4, 1.0)
        parts.append((v, f, (0.20, 0.20, 0.14)))
        pairs = int(size / 0.017)
        for i in range(pairs):
            at, a = path((i + 0.6) / pairs), i * 1.571 + r.normal(0, 0.25)
            for turn in (0, math.pi):
                if r.uniform() < 0.10:
                    continue
                leaf, wide = r.uniform(0.040, 0.066) * (1 - 0.45 * (i / pairs) ** 3), r.uniform(0.0050, 0.0072)
                t, u = np.meshgrid(np.linspace(0, 1, 7), np.linspace(-1, 1, 3), indexing="ij")
                half = wide * np.sin(np.pi * np.clip(t * 0.97 + 0.015, 0, 1)) ** 0.75
                p = np.stack([u * half, t * leaf, 0.25 * np.abs(u) * half + r.normal(-0.12, 0.18) * leaf * t**2], -1).reshape(-1, 3)
                out = np.array([math.cos(a + turn), math.sin(a + turn), r.uniform(0.5, 1.3)])
                out /= np.linalg.norm(out)
                face = np.array([0, 0, 1.0]) + r.normal(0, 0.45, 3)
                face -= out * (face @ out)
                face /= np.linalg.norm(face)
                tone = np.array([0.072, 0.086, 0.052]) * r.uniform(0.7, 1.5) if r.uniform() > 0.02 else np.array([0.30, 0.24, 0.05])
                parts.append((at + p @ np.stack([np.cross(out, face), out, face]), flowers.sheet_of(7, 3), tone))
        made.append(flowers.painted(f"olive shoot {k}", parts, leafy))
    print("olive shoots", len(made[0].data.polygons), "faces each", flush=True)
    return made


def evened(objects, least=0.38):
    """The chunky ones among scanned stones, each made one metre across, so that a size given is a size had."""
    made = []
    for o in objects:
        size = np.array(o.dimensions)
        if min(size) < least * max(size):
            continue
        n = len(o.data.vertices)
        v = np.empty(n * 3, "f4")
        mesh = o.data.copy()
        mesh.vertices.foreach_get("co", v)
        v = v.reshape(-1, 3)
        low, high = v.min(0), v.max(0)
        mesh.vertices.foreach_set("co", ((v - (low + high) / 2) / (high - low).max()).astype("f4").ravel())
        mesh.update()
        made.append(bpy.data.objects.new(o.name + " evened", mesh))
    print("stones", len(made), "of", len(objects), flush=True)
    return made


def wall(r, stones, line, land, high=1.0, thick=0.55, big=0.26):
    """A dry stone wall along `line` (points on the ground): courses of field stones, two faces and a filling, here and there fallen."""
    line = np.asarray(line, float)
    way = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    spots, sizes = [], []
    for course in range(int(high / (big * 0.42))):
        for side in (-0.5, 0.0, 0.5):
            s = np.arange(0, way[-1], big * 0.72)
            s = s + r.uniform(-0.3, 0.3, len(s)) * big + course * big * 0.4
            x, y = np.interp(s, way, line[:, 0]), np.interp(s, way, line[:, 1])
            dx, dy = np.gradient(x), np.gradient(y)
            n = np.hypot(dx, dy) + 1e-9
            lean = (thick - 0.10 * course * big) * side
            z = land(x, y) + big * (0.18 + 0.42 * course)
            stands = z - land(x, y) < high * (0.80 + 0.22 * np.sin(s * 0.45 + 1) + 0.10 * np.sin(s * 1.7))
            p = np.stack([x - dy / n * lean, y + dx / n * lean, z], -1) + r.normal(0, big * 0.07, (len(s), 3))
            spots.append(p[stands])
            sizes.append(big * r.uniform(0.75, 1.45, stands.sum()))
    s = r.uniform(0, way[-1], int(way[-1] * 1.2))  # those that fell
    x, y = (np.interp(s, way, line[:, i]) + r.normal(0, 0.7, len(s)) for i in (0, 1))
    spots.append(np.stack([x, y, land(x, y) + 0.02], -1))
    sizes.append(big * r.uniform(0.3, 1.0, len(s)))
    return trees.woods.kit.scatter("wall", stones, np.concatenate(spots), np.concatenate(sizes), [1] * len(stones), 0.35)


def trullo(r, stones, x, y, z, lime, dark, wide=2.3, high=1.9, roof=3.1):
    """A small round field hut of southern Italy: whitewashed walls, a doorway, and a cone of gray stones laid ring on ring."""
    woods = trees.woods
    t, a = np.meshgrid(np.linspace(-0.4, high, 24), np.linspace(0, math.tau, 97), indexing="ij")
    out = wide * (1.04 - 0.03 * t / high) + 0.03 * np.sin(a * 5 + t * 2) + 0.02 * np.sin(a * 13 - t * 5)
    i = np.arange(t.size).reshape(t.shape)
    faces = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    row, column = np.divmod(faces[:, 0], 97)
    door = math.atan2(-y, -x) + 0.5  # it looks almost at us
    off = np.angle(np.exp(1j * (a[0][column] + math.tau / 192 - door)))
    faces = faces[~((np.abs(off) * wide < 0.45) & (t[row, 0] < 1.55))]
    body = woods.quads("hut", np.stack([np.cos(a) * out + x, np.sin(a) * out + y, t + z], -1).reshape(-1, 3), faces)
    body.data.materials.append(lime)
    inner = woods.quads("hut inside", np.stack([np.cos(a) * (out - 0.45) + x, np.sin(a) * (out - 0.45) + y, t + z], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4))
    inner.data.materials.append(dark)
    spots, sizes = [], []
    for k, h in enumerate(np.arange(0, roof, 0.085)):
        ring = (wide + 0.22) * (1 - (h / roof) ** 1.12) + 0.06
        n = max(5, int(math.tau * ring / 0.17))
        b = np.arange(n) / n * math.tau + k * 0.7 + r.normal(0, 0.2 / n, n)
        spots.append(np.stack([x + np.cos(b) * ring, y + np.sin(b) * ring, np.full(n, z + high + h)], -1) + r.normal(0, 0.012, (n, 3)))
        sizes.append(r.uniform(0.24, 0.36, n))
    woods.kit.scatter("hut roof", stones, np.concatenate(spots), np.concatenate(sizes), [1] * len(stones), 0.10)
    q = np.linspace(-1, 1, 12)
    v, f, _ = trees.tube(np.stack([0 * q + x, 0 * q + y, z + high + roof + 0.22 + q * 0.24], -1), 0.24 * np.sqrt(np.clip(1 - q**2, 0.01, 1)), 18, 1.0)
    woods.quads("hut ball", v, f).data.materials.append(lime)
