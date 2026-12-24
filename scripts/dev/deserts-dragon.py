"""Dragon trees (Dracaena cinnabari, Socotra): a stout pale trunk, limbs that part in two again and again, and every last
one of them ending in the same flat umbrella of stiff leaves. So a crown is built from the outside in: first the tips,
spread over the umbrella, then the limbs that gather them two by two down to the trunk.

`grow(seed, tall)` gives one Blender object, `tall` metres high, standing at the origin."""
import importlib
import math

import numpy as np

quiver = importlib.import_module("deserts-quiver")
desert = importlib.import_module("deserts-kit")


def skin():
    """Smooth gray skin, darker where the rain runs down it, ringed where old leaves fell."""
    import bpy

    if bpy.data.materials.get("dragon bark"):
        return bpy.data.materials["dragon bark"]
    p = desert.Paint("dragon bark")
    spot = p.node("TexCoord").outputs["Object"]
    stains = p.node("TexNoise", p.node("Mapping", spot).outputs[0])
    stains.inputs["Vector"].links[0].from_node.inputs["Scale"].default_value = (5, 5, 1.2)
    stains.inputs["Scale"].default_value, stains.inputs["Detail"].default_value = 1.0, 6.0
    gray = p.ramp(stains.outputs[0], (0.32, (0.165, 0.150, 0.130)), (0.52, (0.33, 0.305, 0.27)), (0.72, (0.46, 0.43, 0.385)))
    grain = p.ramp(p.shade(p.scan("rock_face_03", "diff", 0.9, 0.2, True), 0.5, 0.0, 1.0), (0.05, 0.6), (0.5, 1.25))
    p.put(p.mix(1.0, gray, grain, "MULTIPLY"), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.8
    p.body.inputs["Specular IOR Level"].default_value = 0.25
    p.put(p.bump(p.scan("rock_face_03", "disp", 0.6, 0.4, True), 0.02), p.body.inputs["Normal"])
    return p.m


def tuft(r, at, way, size):
    """Stiff swords standing up and out, so thick that nothing shows between them."""
    a, b = quiver.around(way)
    n = int(r.integers(30, 40))
    q, e = r.uniform(0, math.tau, n), np.radians(r.uniform(8, 88, n))
    out = (np.cos(q) * np.cos(e))[:, None] * a + (np.sin(q) * np.cos(e))[:, None] * b + np.sin(e)[:, None] * way
    side = np.cross(out, way)
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    long = size * r.uniform(0.75, 1.1, n)[:, None, None]
    steps, broad = np.array([0, 0.35, 0.72, 1.0])[:, None], np.array([0.8, 1.0, 0.75, 0.05])[:, None]
    path = at + out[:, None] * steps * long - np.array([0, 0, 0.10]) * steps**2 * long
    half = 0.034 * size * broad
    fold = np.cross(side, out)[:, None] * half * 0.5
    ring = np.stack([path - side[:, None] * half + fold, path - fold, path + side[:, None] * half + fold], 2)
    i = np.arange(n * 12).reshape(n, 4, 3)
    faces = np.concatenate([np.stack([i[:, :-1, k], i[:, :-1, k + 1], i[:, 1:, k + 1], i[:, 1:, k]], -1).reshape(-1, 4) for k in (0, 1)])
    tone = np.array((0.105, 0.140, 0.075)) * r.uniform(0.7, 1.35, (n, 1, 1, 1)) * (0.65 + 0.5 * steps)[None, :, None]
    return ring.reshape(-1, 3), faces, (tone * np.ones((n, 4, 3, 3))).reshape(-1, 3)


def grow(seed=1, tall=5.5, tips=420, spread=1.0):
    import bpy

    r = np.random.default_rng(seed)
    trunk = r.uniform(0.40, 0.50) * tall
    wide = 0.56 * tall * spread
    lean = np.array([r.normal(0, 0.06), r.normal(0, 0.06), 1.0]) * trunk
    # the tips lie on a shallow dome, evenly but not in rows; one side of it is always a little fuller
    k = np.arange(tips) + 0.5
    far, turn = np.sqrt(k / tips), k * 2.39996
    far = far * (1 + 0.10 * np.cos(turn - r.uniform(0, 6)))
    dome = np.stack([wide * far * np.cos(turn), wide * far * np.sin(turn), (tall - trunk) * (0.90 - 0.42 * far**2.2)], -1)
    dome += r.normal(0, [0.05 * wide, 0.05 * wide, 0.030 * tall], dome.shape)
    parts = []

    def limb(path, thick, old):
        p, f = quiver.limb(path, thick)
        parts.append((p, f, np.full(len(p), old), np.zeros((len(p), 3)), 0))

    t = np.linspace(0, 1, 9)
    belly = 0.056 * tall * (1 + 0.75 * np.exp(-t * 8) + 0.10 * np.sin(t * 7 + seed) + 0.05 * np.sin(t * 17 + 2 * seed) - 0.10 * t)
    limb(np.array([0, 0, -0.15]) + t[:, None] * (lean + [0, 0, 0.15]) + (t * (1 - t))[:, None] * r.normal(0, 0.12, 3) * trunk * [1, 1, 0], belly, 0.35)

    def gather(own, foot, came, thick):
        """The limb from `foot` that carries the tips `own`, and all that grows from it."""
        goal = dome[own].mean(0)
        n = len(own)
        if n == 1:
            end = dome[own[0]]
        else:
            share = 1 - 0.60 * (n / tips) ** 0.22 if n < tips else 0.12
            end = foot + (goal - foot) * np.clip(share, 0.16, 0.6)
        way = end - foot
        long = np.linalg.norm(way)
        s = np.linspace(0, 1, 5)[:, None]
        path = foot + way * s + (s * (1 - s)) * (came * long * 0.55 + r.normal(0, 0.05, 3) * long)
        slim = max(0.017 * tall / 5.5, thick * 0.80)
        limb(path, np.linspace(thick, slim, 5), 0.10)
        on = path[-1] - path[-2]
        on /= np.linalg.norm(on)
        if n == 1:
            up = on * 0.4 + [0, 0, 1.0]
            p, f, tone = tuft(r, path[-1], up / np.linalg.norm(up), 0.090 * tall * r.uniform(0.85, 1.15))
            parts.append((p, f, np.zeros(len(p)), tone, 1))
            return
        # in two, across the way the group is widest
        flat = dome[own] - goal
        axis = np.linalg.svd(flat, full_matrices=False)[2][0]
        order = np.argsort(flat @ axis)
        cut = int(np.clip(round(n * r.uniform(0.40, 0.60)), 1, n - 1))
        for some in (own[order[:cut]], own[order[cut:]]):
            gather(some, path[-1] - on * slim * 0.3, on, slim * (len(some) / n) ** 0.42)

    dome += lean
    gather(np.arange(tips), lean - [0, 0, 0.1], np.array([0, 0, 1.0]), belly[-1])
    base, points, faces, bark, tones, kinds = 0, [], [], [], [], []
    for p, f, old, tone, kind in parts:
        points.append(p), faces.append(f + base), bark.append(old), tones.append(tone), kinds.append(np.full(len(f), kind, "i4"))
        base += len(p)
    points, faces = np.concatenate(points), np.concatenate(faces)
    m = bpy.data.meshes.new(f"dragon {seed}")
    m.vertices.add(len(points))
    m.vertices.foreach_set("co", points.astype("f4").ravel())
    m.loops.add(faces.size)
    m.loops.foreach_set("vertex_index", faces.astype("i4").ravel())
    m.polygons.add(len(faces))
    m.polygons.foreach_set("loop_start", np.arange(0, faces.size, 4, dtype="i4"))
    m.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    m.polygons.foreach_set("material_index", np.concatenate(kinds))
    m.update(calc_edges=True)
    m.attributes.new("bark", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(bark).astype("f4"))
    m.attributes.new("tone", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.c_[np.concatenate(tones), np.ones(len(points))].astype("f4").ravel())
    m.materials.append(skin())
    m.materials.append(quiver.leaf())
    print("dragon tree", seed, len(points), "points", flush=True)
    return bpy.data.objects.new(f"dragon {seed}", m)
