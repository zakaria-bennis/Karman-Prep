"""The trees of the winter places: scanned firs and pines that carry snow, bare trees and bushes grown twig by twig, and
where they stand (winter-kit.py holds the land, the snow and the paint)."""
import importlib
import json
import math

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

w = importlib.import_module("winter-kit")
kit, rng, Paint, points_of, soft, whiten = w.kit, w.rng, w.Paint, w.points_of, w.soft, w.whiten


def exposed(co, cell, above):
    """For every point, how open the sky is over it: 1 on top, 0 under more than `above` metres of tree."""
    key = np.floor(co[:, :2] / cell).astype("i8")
    key -= key.min(0)
    k = key[:, 0] * (key[:, 1].max() + 1) + key[:, 1]
    top = np.full(k.max() + 1, -1e9, "f4")
    np.maximum.at(top, k, co[:, 2])
    return np.clip(1 - (top[k] - co[:, 2]) / above, 0, 1)


def snowy_tree(o, load=1.0, cell=0.16, above=0.5):
    """Whitens what the sky can see of a scanned tree: every needle keeps its own shape under the snow."""
    co = points_of(o)
    lit = exposed(co, cell, above)
    # deeper in the crown some always lies too, patch by patch, as it falls through
    clump = soft((64, 64, 64), (3.0, 1.2), 7)
    inner = map_coordinates(clump, (co / (2.8 * cell) % 64).T, order=1, mode="grid-wrap")  # in pads, larger seen from afar
    much = np.clip(lit * 1.25 + 0.30 * inner - 0.38 + 0.55 * (load - 1), 0, 1)
    o.data.attributes.new("snow", "FLOAT", "POINT").data.foreach_set("value", much.astype("f4"))
    for m in o.data.materials:
        if m and not m.get("white"):
            m["white"] = True
            whiten(Paint("", m), dark=0.6)
    return o


def firs(level, load=1.0, kinds=("fir",), slim=1.0):
    """Firs carrying snow; `slim` narrows their crowns, as a heavy winter does."""
    asset = {"fir": "fir_tree_01", "pine": "pine_tree_01", "young": "fir_sapling_medium"}
    names = {k: [f"{asset[k]}_{a}_LOD{level}" for a in "abc"] for k in kinds}
    cell, above = {0: (0.16, 0.5), 1: (0.35, 0.9), 2: (0.8, 1.5)}[level]
    trees = [t for k in kinds for t in kit.grab(asset[k], names[k])]
    for t in trees:
        tall = 2.3 if "sapling" in t.name else 1.0  # the young fir's crown, on a grown tree
        t.data.vertices.foreach_set("co", (points_of(t) * [slim * tall * 0.8 if tall > 1 else slim, slim * tall * 0.8 if tall > 1 else slim, tall]).astype("f4").ravel())
        t.data.update()
    return [snowy_tree(t, load, cell, above) for t in trees]


def snags(level, load=0.6):
    """Dead firs: the same scanned trunks and boughs with every needle gone, grey, a line of snow on what is left."""
    import bmesh

    out = []
    for t in kit.grab("fir_tree_01", [f"fir_tree_01_{a}_LOD{level}" for a in "ab"]):
        t.data = t.data.copy()
        needles = [i for i, m in enumerate(t.data.materials) if m and ("twig" in m.name or "needle" in m.name or "leaves" in m.name)]
        b = bmesh.new()
        b.from_mesh(t.data)
        bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index in needles], context="FACES")
        b.to_mesh(t.data)
        b.free()
        out.append(snowy_tree(t, load, 0.3, 0.6))
    return out


def wild(things, each):
    """Mountain trees out of a few scanned forest ones, which are bare for half their trunk: `each` new ones from every
    scan, in their skirts to the ground, the firs true cones, thinned on one side, bitten into, bent or broken off
    short. Each keeps its bark, its twigs and its snow. (As in heights-kit.py.)"""
    out = []
    for o in things:
        n = len(o.data.vertices)
        co = np.empty(n * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        tall, angle, wide = co[:, 2].max(), np.arctan2(co[:, 1], co[:, 0]), np.hypot(co[:, 0], co[:, 1])
        for k in range(each):
            c = o.copy()
            c.data = o.data.copy()
            p, up = co.copy(), np.clip(co[:, 2] / tall, 0, 1)
            a, b, s = rng.uniform(0, math.tau, 3), rng.uniform(4, 11, 3), rng.uniform(0.10, 0.26, 3)
            shape = 1 + s[0] * np.cos(angle - a[0]) + s[1] * np.sin(up * b[0] + 2 * angle + a[1]) + s[2] * np.sin(up * b[1] * 2.3 - angle + a[2])
            fir = "fir" in o.name
            bare = rng.uniform(0.26, 0.42) if fir else rng.uniform(0.08, 0.30)
            p[:, 2] = (p[:, 2] - bare * tall) / (1 - bare)
            up = np.clip(p[:, 2] / tall, 0, 1)
            shape = shape * (np.interp(up, [0, 0.12, 0.6, 1], [1.25, 1.42, 0.86, 0.42]) if fir else np.interp(up, [0, 0.3, 0.75, 1], [0.9, 1.25, 1.05, 0.6]))
            p[:, :2] *= np.clip(shape * rng.uniform(0.72, 1.02), 0.25, 1.7)[:, None] ** np.clip(wide / 0.35, 0, 1)[:, None]
            lean = rng.normal(0, 0.05 * tall, 2)
            p[:, :2] += lean * up[:, None] ** 2
            cut = rng.uniform(0.72, 0.9) if rng.random() < 0.3 else 2.0
            p[:, 2] = np.where(up > cut, cut * tall + (p[:, 2] - cut * tall) * 0.12, p[:, 2])
            c.data.vertices.foreach_set("co", p.ravel())
            c.data.update()
            out.append(c)
    return out


def bare_tree(seed, tall, stems=1, frost=0.9, spread=1.0, droop=0.25, bark=(0.115, 0.098, 0.082), stout=1.0, foot=0.28, limb=1.0):
    """A leafless tree or bush, grown twig by twig: every branch thins, bends toward the light, forks where it likes and
    ends in fine shoots that hang a little (`droop`). `stems`: over 1 for a willow bush that comes out of the ground in
    a sheaf. `frost`: how white its twigs are; the trunk keeps its bark.
    `stout`: how thick it is for its height; `foot`: the share of its trunk below the first branch;
    `limb`: how thick its boughs are for their trunk."""
    r = np.random.default_rng(seed)
    lines, widths = [], []

    def branch(p, d, length, thick, level):
        steps = (14, 9, 7, 5, 4, 3)[level]
        pull = (0.05, 0.10, 0.05, -0.3 * droop, -droop, -droop)[level]
        way, at, line, wide = d, p, [p], [thick]
        for k in range(steps):
            way = way + r.normal(0, ((0.07 if stout > 0.6 else 0.035), 0.15, 0.19, 0.22, 0.22, 0.22)[level], 3) + [0, 0, pull]
            way = way / np.linalg.norm(way)
            at = at + way * length / steps
            line.append(at)
            wide.append(thick * (1 - (0.62 if level < 3 else 0.75) * ((k + 1) / steps) ** 0.8))
        lines.append(np.array(line))
        widths.append(np.array(wide))
        if level == 5 or length < 0.05:
            return
        many = int(r.integers(*((9, 14), (7, 11), (6, 9), (4, 8), (3, 6))[level]))
        turn = r.uniform(0, 6.3)
        for t in np.sort(np.append(r.uniform(foot if level == 0 and stems == 1 else 0.12, 1.0, many), 1.0)):
            k = min(int(t * steps), steps - 1)
            f = t * steps - k
            start, own = line[k] * (1 - f) + line[k + 1] * f, wide[k] * (1 - f) + wide[k + 1] * f
            ahead = (line[k + 1] - line[k]) / (length / steps)
            turn += 2.4 + r.normal(0, 0.5)
            side = np.cross(ahead, [math.cos(turn), math.sin(turn), 0.3])
            side /= np.linalg.norm(side) + 1e-6
            open_ = (r.normal(0.95, 0.18) if level == 0 else r.normal(0.75, 0.2)) * spread * (0.45 if t == 1 else 1 - 0.3 * t)
            branch(start, ahead * math.cos(open_) + side * math.sin(open_), length * r.uniform(0.38, 0.68) * (1.12 - 0.55 * t), own * (0.85 if t == 1 else r.uniform(0.42, 0.7) * (limb if level == 0 else 1)), level + 1)

    for _ in range(stems):
        lean = r.normal(0, 0.08 if stems == 1 else 0.38, 2)
        d = np.array([*lean, 1.0])
        first = 0 if stems == 1 else 1
        branch(np.array([*(r.normal(0, 0.12, 2) if stems > 1 else (0, 0)), -0.2]), d / np.linalg.norm(d), tall * (0.74 if stems == 1 else r.uniform(0.6, 0.95)), stout * tall * (0.021 if stems == 1 else 0.007), first)
    data = bpy.data.hair_curves.new("bare")
    data.add_curves([len(a) for a in lines])
    co, wide = np.concatenate(lines), np.maximum(np.concatenate(widths), 0.0008)
    hoar = frost * np.clip(1.25 - wide / 0.022, 0.12, 1)
    data.attributes["position"].data.foreach_set("vector", co.astype("f4").ravel())
    (data.attributes.get("radius") or data.attributes.new("radius", "FLOAT", "POINT")).data.foreach_set("value", (wide + 0.0022 * hoar).astype("f4"))
    data.attributes.new("snow", "FLOAT", "POINT").data.foreach_set("value", hoar.astype("f4"))
    p = Paint("bare")
    n = p.nodes if hasattr(p, "nodes") else p.m.node_tree.nodes
    link = p.m.node_tree.links.new
    have, face, split = n.new("ShaderNodeAttribute"), n.new("ShaderNodeNewGeometry"), n.new("ShaderNodeSeparateXYZ")
    have.attribute_name = "snow"
    link(face.outputs["Normal"], split.inputs[0])
    patch_ = n.new("ShaderNodeTexNoise")
    patch_.inputs["Scale"].default_value = 9
    top = n.new("ShaderNodeMath")  # hoar everywhere on the twigs, snow and hoar on what faces the sky lower down
    top.operation = "MULTIPLY_ADD"
    link(split.outputs[2], top.inputs[0])
    link(patch_.outputs[0], top.inputs[1])
    link(have.outputs["Fac"], top.inputs[2])
    mix = n.new("ShaderNodeMix")
    mix.data_type, mix.clamp_factor = "RGBA", True
    mix.inputs[6].default_value, mix.inputs[7].default_value = (*bark, 1), (0.84, 0.87, 0.91, 1)
    link(top.outputs[0], mix.inputs[0])
    link(mix.outputs[2], p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.8
    data.materials.append(p.m)
    o = bpy.data.objects.new("bare", data)
    bpy.context.scene.cycles_curves.shape = "THICK"
    print("bare tree", len(lines), "branches", flush=True)
    return o


def grown_fir(seed, tall=14.0, load=1.0, full=1.0, fine=1.0, lost=1.0, green=(0.020, 0.034, 0.020)):
    """A mountain fir after a snowfall, grown bough by bough for a camera some 40 m away and more: whorls of boughs that
    rise at the top and hang lower down, bent by what lies on them, combs of shoots along each, and pads of snow on
    their backs, with the green showing underneath. `full`: how wide its crown is; `fine`: how many shoots; `lost`: where its top
    broke off (1: it did not)."""
    r = np.random.default_rng(seed)
    lines, widths, white = [], [], []
    broad = fine**-0.75  # fewer shoots are thicker ones: from afar the crown is as closed

    def add(line, wide, snow):
        lines.append(line)
        widths.append(wide if len(wide) == 24 else wide * broad)
        white.append(np.broadcast_to(snow, wide.shape))

    h = np.linspace(0, lost, 24)
    lean = r.normal(0, 0.02 * tall, 2)
    add(np.stack([lean[0] * h**2, lean[1] * h**2, h * tall], -1), 0.013 * tall * (1.02 - h) + 0.01, 0.0)
    z, turn = r.uniform(0.02, 0.08) * tall, 0.0
    gap = r.uniform(0.2, 0.8), r.uniform(0, 6.3), r.uniform(0.1, 0.4)  # one side thinner over a part of its height
    while z < 0.985 * lost * tall:
        t = z / tall
        reach = full * tall * 0.19 * ((1 - t) ** 0.85 * min(1.0, 0.55 + 3 * t) + 0.007)
        for _ in range(int(r.integers(4, 7))):
            turn += 2.4 + r.normal(0, 0.35)
            long = reach * r.uniform(0.62, 1.15)
            if abs(t - gap[0]) < 0.13 and math.cos(turn - gap[1]) > gap[2]:
                long *= r.uniform(0.25, 0.7)
            if r.random() < 0.05:
                continue
            held = max(0.0, r.normal(0.75, 0.35)) * load * min(1.0, 0.35 + 3 * (1 - t))  # what lies on this one
            rise = math.radians(np.interp(t, [0, 0.35, 0.8, 1], [-14, -4, 22, 55]) + r.normal(0, 7) - 13 * held)
            out = np.array([math.cos(turn), math.sin(turn), 0])
            side = np.array([-out[1], out[0], 0])
            s = np.linspace(0, 1, 8)
            sway = r.normal(0, 0.07) * long
            hang = 0.22 * long * (0.4 + 0.6 * held)
            foot = np.array([lean[0] * t * t, lean[1] * t * t, z + r.normal(0, 0.12)])
            bough = foot + np.outer(s * long * math.cos(rise), out) + np.outer(sway * np.sin(s * 3), side)
            bough[:, 2] += s * long * math.sin(rise) - hang * s**2 + 0.10 * long * np.clip(s - 0.7, 0, 1)  # and its tip looks up
            add(bough, 0.012 * long * (1.1 - s) + 0.006, 0.0)
            many = max(int(long / 0.085 * fine), 3)
            for k in range(many):
                a = (k + r.uniform(0, 0.8)) / many * 0.94 + 0.06
                at = np.array([np.interp(a, s, bough[:, j]) for j in range(3)])
                off = (1 if k % 2 else -1) * side * r.uniform(0.75, 1.0) + out * r.uniform(0.35, 0.8)
                off /= np.linalg.norm(off)
                w_ = long * 0.40 * (1 - a) ** 0.75 * min(1.0, 0.3 + 2.6 * a) * r.uniform(0.6, 1.25) + 0.10
                u = np.linspace(0, 1, 4)
                shoot = at + np.outer(u * w_, off)
                shoot[:, 2] -= (0.22 + 0.25 * held) * w_ * u**1.5 + r.uniform(0, 0.05)
                add(shoot, 0.030 * (1.15 - u) + 0.006, 0.12 * held)
                for m in range(int(w_ / 0.10 * fine)):  # the small shoots on it, green, hanging a little
                    b = r.uniform(0.1, 1)
                    q = at + (shoot[-1] - at) * b + [0, 0, 0.1 * w_ * b * (1 - b)]
                    d = off * r.uniform(0.3, 1) + (1 if m % 2 else -1) * np.cross(off, [0, 0, 1]) + [0, 0, r.uniform(-0.75, -0.1)]
                    d = d / np.linalg.norm(d) * r.uniform(0.09, 0.2)
                    add(np.stack([q, q + d * 0.55, q + d + [0, 0, -0.02]]), np.array([0.016, 0.014, 0.004]), 0.10 * held * r.random())  # white above, dark below: hardly any on the hanging tips
                if r.random() < 0.94 * min(held, 1.0) ** 0.6:  # snow on its back
                    pad = shoot * [1, 1, 1] + [0, 0, 0.035 + 0.02 * held]
                    pad = pad[0] + (pad - pad[0]) * r.uniform(0.7, 0.98)
                    add(pad, (0.030 + 0.045 * held * r.uniform(0.5, 1.2)) * np.array([0.9, 1.1, 0.95, 0.45]), 1.0)
            if held > 0.35:  # and along the bough, in lumps
                add(bough[1:] + [0, 0, 0.05], (0.035 + 0.05 * held) * r.uniform(0.4, 1.3, 7), 1.0)
        z += tall * r.uniform(0.012, 0.026) * (1.25 - 0.6 * t)
    data = bpy.data.hair_curves.new("fir")
    data.add_curves([len(a) for a in lines])
    data.attributes["position"].data.foreach_set("vector", np.concatenate(lines).astype("f4").ravel())
    (data.attributes.get("radius") or data.attributes.new("radius", "FLOAT", "POINT")).data.foreach_set("value", np.concatenate(widths).astype("f4"))
    data.attributes.new("snow", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(white).astype("f4"))
    p = Paint("fir")
    colour = p.mix(p.number("snow"), green, (0.84, 0.87, 0.91))
    p.set(Base_Color=colour, Roughness=0.75, Specular_IOR_Level=0.25)
    data.materials.append(p.m)
    o = bpy.data.objects.new("grown", data)
    bpy.context.scene.cycles_curves.shape = "THICK"
    print("fir", len(lines), "shoots", sum(map(len, lines)), "points", flush=True)
    return o


FIRS = ((0.75, 0.85), (0.5, 1.15), (0.95, 0.68), (0.25, 1.0), (0.7, 1.3), (0.6, 0.6))


def grown_firs(fine, much=1.0):
    """Six that differ, by what lies on them (`much` more or less) and how wide they are; the fifth has lost its top."""
    return [grown_fir(11 + 7 * i, 14, load * much, full, fine, lost=0.7 if i == 4 else 1.0) for i, (load, full) in enumerate(FIRS)]


def photographed(name, land):
    """Where trees stand on this land, from 0 to 1, by an aerial photograph in infrared (winter-land.py, trees)."""
    green = gaussian_filter(np.load(f"{w.ASSETS}/land/{name}-trees.npy")[0].astype("f4") / 255, 0.7)
    at = json.load(open(f"{w.ASSETS}/land/photo/{name}-trees.json"))

    def stands(x, y):
        e = land.e + y * math.sin(land.b) + x * math.cos(land.b)
        n = land.n + y * math.cos(land.b) - x * math.sin(land.b)
        v = map_coordinates(green, [(at["north"] - n) / at["step"], (e - at["east"]) / at["step"]], order=1, mode="nearest")
        return np.interp(v, [0.17, 0.36], [0.0, 1.0])  # below that it is brush, buried now

    return stands


def slope(land, x, y, d=12.0):
    """How steep the land is, in degrees."""
    return np.degrees(np.arctan(np.hypot(land(x + d, y) - land(x - d, y), land(x, y + d) - land(x, y - d)) / 2 / d))


def grow(name, trees, weights, land, eye, start, end, apart, low, high, thick, half=33, top=1e9):
    """Trees from `start` to `end` metres away, where the camera can see them; `thick(x, y, z)` from 0 to 1 says how
    close they stand."""
    side = math.tan(math.radians(half + 3))
    rows = [np.stack([x := np.arange(-(y * side + 40), y * side + 40, apart), np.full(len(x), y)], -1) for y in np.arange(start, end, apart)]
    q = np.concatenate(rows)
    q += rng.uniform(-0.5, 0.5, q.shape) * apart
    h = land(q[:, 0], q[:, 1])
    keep = rng.uniform(size=len(q)) < thick(q[:, 0], q[:, 1], h)
    q, h = q[keep], h[keep]
    seen = h < top
    for k in np.linspace(0.04, 0.97, 30):  # is a ridge in front?
        seen &= eye + (h + 30 - eye) * k > land(q[:, 0] * k, q[:, 1] * k) - 2
    q, h = q[seen], h[seen]
    # trees of an age stand together: old stands, thickets of young ones, and odd ones in both
    stand = soft((256, 256), (9, 4), 11)
    age = map_coordinates(stand, [q[:, 1] / 9 % 256, q[:, 0] / 9 % 256], order=1, mode="grid-wrap")
    size = np.clip((low + high) / 2 + (high - low) * (0.20 * age + 0.22 * rng.normal(size=len(q))), low * 0.6, high * 1.2)
    return kit.scatter(name, trees, np.stack([q[:, 0], q[:, 1], h - 0.4], -1), size, weights)
