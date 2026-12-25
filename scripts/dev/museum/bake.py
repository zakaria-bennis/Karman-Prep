"""Works out the light of the museum once, so that the page can show it live on any phone.

    MUSEUM_HOUR=day|dusk MUSEUM_BAKED=<folder> blender -b -P bake.py -- [quick] [tile size] <part ...>

The parts are hall, or one piece of it (wall, ceiling, floor, far), and the exhibits 1 to 8, or one piece of an exhibit
(still1, shade1, moving1). A piece at a time needs far less memory.

Everything is baked as a visitor standing in front of it sees it: color, light, shadow and shine together (Cycles,
view from the eye). What moves is baked where it starts and where it ends, and keeps the brighter of the two on every
side. pack.py makes the files the page loads. Every bay's own frame: x along the wall, y into the wall, z up.
"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import exhibits
import hall as H
import numpy as np
from hall import *
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
QUICK = "quick" in args
TILE = next((int(a) for a in args if a.isdigit() and int(a) > 8), 512)
OUT = os.environ["MUSEUM_BAKED"]
HOUR = "dusk" if NIGHT else "day"
os.makedirs(OUT, exist_ok=True)

# when each exhibit's moving parts are baked, in seconds of its film
WHEN = {1: ("flipped", 0), 2: (0, 13), 3: (3, 8), 4: (0, 8.5), 5: (0,), 6: (7.9,), 7: (0, 8.3), 8: (4.9, 8.3)}
FPS = 30


def flatten(objs, back, name):
    """Many objects as one mesh in a bay's own frame, with their materials, picture places and rounded edges."""
    dg = bpy.context.evaluated_depsgraph_get()
    V, L, F, S, MI, N, U1, U2, R, part = [], [], [], [], [], [], [], [], [], []
    mats, base = [], 0
    for k, (o, p) in enumerate(objs):
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        nv, nl, nf = len(me.vertices), len(me.loops), len(me.polygons)
        if not nf:
            e.to_mesh_clear()
            continue
        m = np.array(back @ o.matrix_world)
        co = np.empty(nv * 3, np.float32)
        me.vertices.foreach_get("co", co)
        V.append(co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3])
        a = np.empty(nl, np.int32)
        me.loops.foreach_get("vertex_index", a)
        L.append(a + base)
        a = np.empty(nf, np.int32)
        me.polygons.foreach_get("loop_total", a)
        F.append(a)
        a = np.empty(nf, np.int32)
        me.polygons.foreach_get("material_index", a)
        slots = []
        for s in [x.material for x in e.material_slots] or [None]:
            if s not in mats:
                mats.append(s)
            slots.append(mats.index(s))
        MI.append(np.array(slots)[np.clip(a, 0, len(slots) - 1)])
        n = np.empty(nl * 3, np.float32)
        me.corner_normals.foreach_get("vector", n)
        n = n.reshape(-1, 3) @ np.linalg.inv(m[:3, :3])
        N.append(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9))
        for out_, names in ((U1, ["m"]), (U2, [x.name for x in me.uv_layers if x.name != "m"])):
            u = np.zeros(nl * 2, np.float32)
            if names and names[0] in me.uv_layers:
                me.uv_layers[names[0]].data.foreach_get("uv", u)
            out_.append(u)
        R.append(np.full(nv, (k * 0.61803) % 1, np.float32))
        part.append(np.full(nv, p, np.int32))
        base += nv
        e.to_mesh_clear()
    V, L, F = np.concatenate(V), np.concatenate(L), np.concatenate(F)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.ravel().astype(np.float32))
    me.loops.add(len(L))
    me.loops.foreach_set("vertex_index", L)
    me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.concatenate([[0], np.cumsum(F)[:-1]]).astype(np.int32))
    me.polygons.foreach_set("loop_total", F)
    me.polygons.foreach_set("material_index", np.concatenate(MI).astype(np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    me.update(calc_edges=True)
    for s in mats:
        me.materials.append(s)
    for nm, u in (("UVMap", U2), ("m", U1)):
        me.uv_layers.new(name=nm).data.foreach_set("uv", np.concatenate(u))
    me.attributes.new("rnd", "FLOAT", "POINT").data.foreach_set("value", np.concatenate(R))
    me.attributes.new("part", "INT", "POINT").data.foreach_set("value", np.concatenate(part))
    me.normals_split_custom_set(np.concatenate(N).tolist())
    me.uv_layers.active_index = 0
    me.uv_layers["UVMap"].active_render = True
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = back.inverted()
    return o


def alone(o):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


EYES = [(x, y, 1.55) for x in (-9, -6.5, -4.4, -2.6, -1.2, 0, 1.1, 2.4, 3.8, 5.6, 8, 11) for y in (-4.4, -4.9)]


def trim(o, others=()):
    """Drops every face that no visitor can see. Cycles needs none of them: the real hall still stands behind."""
    me = o.data
    trees = [BVHTree.FromPolygons([v.co for v in x.data.vertices], [p.vertices for p in x.data.polygons]) for x in (o, *others)]
    eyes = [Vector((x - y * 0, y, z)) for x, y, z in EYES]
    # the visitor walks along the curve, so their places are bent as the wall is
    eyes = [Vector(((R + e.y) * math.sin(e.x / R), (R + e.y) * math.cos(e.x / R) - R, e.z)) for e in eyes]
    gone = []
    for p in me.polygons:
        c = p.center
        vs = [me.vertices[i].co for i in p.vertices]
        reach = vs + [(a + b) / 2 for a, b in zip(vs, vs[1:] + vs[:1])]
        # a long face shows wherever any of it does
        spots = [c + (v - c) * k for k in ((0.92, 0.7, 0.45, 0.2) if p.area > 0.01 else (0.85,)) for v in reach] + [c]
        seen = False
        for s in spots:
            for e in eyes:
                d = e - s
                far = d.length
                d /= far
                if all(t.ray_cast(s + d * 0.0012, d, far - 0.01)[0] is None for t in trees):
                    seen = True
                    break
            if seen:
                break
        if not seen:
            gone.append(p.index)
    if gone:
        import bmesh

        b = bmesh.new()
        b.from_mesh(me)
        b.faces.ensure_lookup_table()
        bmesh.ops.delete(b, geom=[b.faces[i] for i in gone], context="FACES")
        b.to_mesh(me)
        b.free()
    print("trimmed", o.name, len(gone), "of", len(gone) + len(me.polygons), flush=True)


def unwrap(o, size, name, angle=60):
    """Lays the mesh out flat. The second hour takes the layout of the first: both light the same mesh."""
    was = os.path.join(OUT, f"{name}.npz")
    if os.path.exists(was):
        z = np.load(was)
        co = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get("co", co)
        vi = np.empty(len(o.data.loops), np.int32)
        o.data.loops.foreach_get("vertex_index", vi)
        here = co.reshape(-1, 3)[vi]
        if z["stood"].shape == here.shape and np.allclose(z["stood"], here, atol=2e-4):
            o.data.uv_layers.new(name="light").data.foreach_set("uv", z["uv"].ravel())
            return print("laid out as before", name, flush=True)
        far = np.abs(z["stood"] - here).max() if z["stood"].shape == here.shape else (z["stood"].shape, here.shape)
        print("NEW LAYOUT", name, "bake the other hour again:", far, flush=True)
    alone(o)
    o.data.uv_layers.new(name="light")
    o.data.uv_layers["light"].active = True
    margin = 3.0 / size
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, rotate_method="AXIS_ALIGNED", margin=margin, margin_method="FRACTION")
    bpy.ops.object.mode_set(mode="OBJECT")


def bake(o, size, samples, kind="COMBINED"):
    """What falls on every point of `o`, as an array, the first row at the top."""
    if QUICK:
        size, samples = size // 4, 24
    img = bpy.data.images.new("baked", size, size, float_buffer=True, alpha=True)
    img.colorspace_settings.name = "Non-Color"
    mats = {m for m in o.data.materials if m}
    for m in mats:
        n = m.node_tree.nodes.new("ShaderNodeTexImage")
        n.name, n.image = "target", img
        m.node_tree.nodes.active = n
    alone(o)
    o.data.uv_layers["light"].active = True
    s = bpy.context.scene
    s.cycles.samples = samples
    # small tiles and nothing kept between pictures: memory is short on a laptop
    s.cycles.use_auto_tile, s.cycles.tile_size, s.render.use_persistent_data = True, TILE, False
    b = s.render.bake
    b.view_from, b.margin, b.margin_type, b.use_clear = "ACTIVE_CAMERA", 8, "EXTEND", True
    b.use_pass_direct = b.use_pass_indirect = True
    b.use_pass_color = b.use_pass_diffuse = b.use_pass_glossy = b.use_pass_transmission = b.use_pass_emit = True
    if kind == "MATT":
        b.use_pass_glossy = False
    t0 = time.time()
    bpy.ops.object.bake(type="COMBINED")
    px = np.empty(size * size * 4, np.float32)
    img.pixels.foreach_get(px)
    for m in mats:
        m.node_tree.nodes.remove(m.node_tree.nodes["target"])
    bpy.data.images.remove(img)
    print("BAKED", o.name, HOUR, size, round(time.time() - t0, 1), flush=True)
    return px.reshape(size, size, 4)[::-1, :, :3]


def keep(name, a):
    np.save(os.path.join(OUT, f"{name}-{HOUR}.npy"), a.astype(np.float16))


def save_mesh(o, name, local=None, **more):
    me = o.data
    me.calc_loop_triangles()
    tri = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get("loops", tri)
    n = len(me.loops)
    vi = np.empty(n, np.int32)
    me.loops.foreach_get("vertex_index", vi)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", co)
    stood = co.reshape(-1, 3)
    co = stood if local is None else local
    uv = np.empty(n * 2, np.float32)
    me.uv_layers["light"].data.foreach_get("uv", uv)
    np.savez(os.path.join(OUT, f"{name}.npz"), tri=tri.reshape(-1, 3), pos=co[vi], stood=stood[vi], uv=uv.reshape(-1, 2), **{k: v[vi] for k, v in more.items()})


def number(o, name, kind=np.float32):
    a = np.empty(len(o.data.vertices), kind)
    o.data.attributes[name].data.foreach_get("value", a)
    return a


def eye_at(k, dx=None):
    c = H.camera(52)
    c.matrix_world = H.eye(k, dx if dx is not None else 1.1 if k == 0 else 0.35)
    return c


def the_hall(only=None):
    made = H.hall(range(-3, 4))
    H.engine(64, 64, 64)
    eye_at(0)
    bpy.context.view_layer.update()
    back = at(0).inverted()
    shown = {n: flatten([(o, 0) for o in made[n]], back, n) for n in ("wall", "floor", "ceiling", "far")}
    for n, others in (("wall", ()), ("ceiling", ("wall",)), ("floor", ()), ("far", ())):
        if n != "floor" and only in (None, n):
            trim(shown[n], [shown[x] for x in others])
    for o in shown.values():
        o.hide_render = True
    for n, size, samples in (("wall", 4096, 48), ("ceiling", 2048, 40), ("floor", 2048, 48), ("far", 512, 48)):
        if only not in (None, n):
            continue
        o = shown[n]
        unwrap(o, size, n)
        # the copy stands exactly where the hall is: the hall's own piece steps aside while it is lit
        for x in made[n]:
            x.hide_render = True
        o.hide_render = False
        lit = bake(o, size, samples, "MATT" if n == "floor" else "COMBINED")
        if n == "ceiling":
            # a side turned away from the eye stays black: the beams are looked at from both ends
            for dx in (-4.0, 5.5):
                eye_at(0, dx)
                lit = np.maximum(lit, bake(o, size, samples))
            eye_at(0)
        keep(n, lit)
        o.hide_render = True
        for x in made[n]:
            x.hide_render = False
        save_mesh(o, n)


def made(o):
    """The order things were made in. By name alone .1000 comes before .998, and the evening has more lamps to count."""
    name, _, n = o.name.rpartition(".")
    return (name, int(n)) if name and n.isdigit() else (o.name, 0)


def under(o):
    out = [o]
    for c in sorted(o.children, key=made):
        out += under(c)
    return out


def shown_parts(objs):
    return [o for o in objs if o.type in ("MESH", "CURVE", "FONT")]


def shade(k, root, movers):
    """How the exhibit and its lamp change the light on the wall behind it and the floor under it."""
    W, TOP, DEEP = 1.35, 3.24, 1.62
    white = plain((0.6, 0.6, 0.6), 1.0, name="white")
    n = 24
    xs = np.linspace(-W, W, n + 1)
    bent = lambda x, y: ((R + y) * math.sin(x / R), (R + y) * math.cos(x / R) - R)
    v, f, uv = [], [], []
    tall = TOP + DEEP
    for x in xs:
        a = (x + W) / (2 * W)
        for y, z, c in ((0, TOP, 1), (0, 0, DEEP / tall), (0, 0, DEEP / tall), (-DEEP, 0, 0)):
            v.append((*bent(x, y), z))
            uv.append((a, c))
    for i in range(n):
        for j in (0, 2):
            f.append((4 * i + j, 4 * i + j + 1, 4 * i + j + 5, 4 * i + j + 4))
    o = mesh("shade", v, f)
    u = o.data.uv_layers.new(name="light")
    for l in o.data.loops:
        u.data[l.index].uv = uv[l.vertex_index]
    put(o, None, white)
    o.matrix_world = at(k)
    walls = [x for x in bpy.data.objects if x.name.split(".")[0] in ("wall", "floor")]
    for x in walls:
        x.hide_render = True
    # plain ones in their place, a hair behind
    rest = [ring(R + 0.002, R + 0.002, 0, TALL + 1, (k - 3.4) * STEP, (k + 3.4) * STEP, white, name="plain"), ring(R - WIDE, R + 0.002, -0.002, -0.002, (k - 3.4) * STEP, (k + 3.4) * STEP, white, name="plain")]
    size = 512
    parts = [x for x in under(root)]
    with_ = bake(o, size, 192)
    was = {x: x.hide_render for x in parts}
    for x in parts:
        x.hide_render = True
    without = bake(o, size, 192)
    for x, h in was.items():
        x.hide_render = h
    for x in walls:
        x.hide_render = False
    for x in [o, *rest]:
        bpy.data.objects.remove(x)
    keep(f"shade{k}", with_ / np.maximum(without, 1e-3))


def the_exhibit(k, only=None):
    H.hall(range(k - 2, k + 3))
    pose = exhibits.build(k)
    H.engine(64, 64, 64)
    eye_at(k)
    root, back = pose.root, at(k).inverted()
    curves = [o for o in under(root) if o.type == "CURVE" and o.data in getattr(pose, "curves", [])]
    movers = list(pose.movers) + curves
    moving = {}
    for i, m in enumerate(movers):
        for o in under(m):
            moving[o] = i
    still = [o for o in shown_parts(under(root)) if o not in moving]
    moved = [(o, i) for o, i in moving.items() if o.type in ("MESH", "CURVE", "FONT")]

    def stand(t):
        if t == "flipped":
            pose(0)
            for m in movers:
                m.rotation_euler.x += math.pi
        else:
            pose(t)
        for m in movers:
            if m.scale.x < 0.01:
                m.scale = (1, 1, 1)
        bpy.context.view_layer.update()

    # what stands still: lit without the moving parts, whose shadow the page draws
    stand(WHEN[k][-1])
    if hasattr(pose, "values"):
        for v in pose.values:
            v.outputs[0].default_value = -1
    for o in moving:
        o.hide_render = True
    if only in (None, "still"):
        a = flatten([(o, 0) for o in still], back, "still")
        trim(a)
        size = 2048
        unwrap(a, size, f"still{k}")
        for o in still:
            o.hide_render = True
        keep(f"still{k}", bake(a, size, 48))
        save_mesh(a, f"still{k}")
        for o in still:
            o.hide_render = False
        bpy.data.objects.remove(a)
    if only in (None, "shade"):
        shade(k, root, moving)
    if only not in (None, "moving"):
        return

    # what moves
    for o in moving:
        o.hide_render = True
    best, uv, size = None, None, 2048 if k in (1, 6) else 1024
    for t in WHEN[k]:
        stand(t)
        b = flatten(moved, back, "moving")
        if uv is None:
            unwrap(b, size, f"moving{k}")
            uv = np.empty(len(b.data.loops) * 2, np.float32)
            b.data.uv_layers["light"].data.foreach_get("uv", uv)
            # each part in its own frame, as it was when it stood here
            part = number(b, "part", np.int32)
            co = np.empty(len(b.data.vertices) * 3, np.float32)
            b.data.vertices.foreach_get("co", co)
            co = co.reshape(-1, 3)
            local = np.empty_like(co)
            for i, m in enumerate(movers):
                q = np.array((back @ m.matrix_world).inverted())
                w = part == i
                local[w] = co[w] @ q[:3, :3].T + q[:3, 3]
            save_mesh(b, f"moving{k}", local, part=part, grow=grown(curves, movers, part, local))
        else:
            b.data.uv_layers.new(name="light").data.foreach_set("uv", uv)
        c = bake(b, size, 48)
        best = c if best is None else np.maximum(best, c)
        bpy.data.objects.remove(b)
    keep(f"moving{k}", best)

    # how it moves, a frame at a time
    n = int(round(exhibits.LENGTH[k - 1] * FPS)) + 1
    track = np.zeros((n, len(movers), 9), np.float32)
    for f in range(n):
        pose(f / FPS)
        bpy.context.view_layer.update()
        for i, m in enumerate(movers):
            q = back @ m.matrix_world
            loc, rot, sc = q.decompose()
            track[f, i] = (*loc, rot.x, rot.y, rot.z, rot.w, sc.x if sc.x > 0.01 else 0, m.data.bevel_factor_end if m in curves else 1)
    ink = {}
    if hasattr(pose, "values"):
        ink["clock"] = np.zeros((n, len(pose.values)), np.float32)
        for f in range(n):
            pose(f / FPS)
            ink["clock"][f] = [v.outputs[0].default_value for v in pose.values]
        ink["ink"] = np.stack(pose.inks)
    # one turn is written two ways: keep to the nearer one, so it can be blended
    for f in range(1, n):
        flip = (track[f, :, 3:7] * track[f - 1, :, 3:7]).sum(-1) < 0
        track[f, flip, 3:7] *= -1
    np.savez(os.path.join(OUT, f"track{k}.npz"), track=track, **ink)


def grown(curves, movers, part, local):
    """For a plant: how far along its stem every point is."""
    out = np.zeros(len(part), np.float32)
    for c in curves:
        w = part == movers.index(c)
        s = c.data.splines[0]
        pts = []
        P = s.bezier_points
        from mathutils.geometry import interpolate_bezier

        for a, b in zip(P[:-1], P[1:]):
            pts += interpolate_bezier(a.co, a.handle_right, b.handle_left, b.co, 24)[:-1]
        p = np.array(pts, np.float32)
        d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        q = local[w]
        near = np.concatenate([((q[i : i + 2000, None] - p[None]) ** 2).sum(-1).argmin(1) for i in range(0, len(q), 2000)])
        out[w] = d[near] / d[-1]
    return out


if __name__ == "__main__":
    for what in args:
        if what == "quick" or what == str(TILE):
            continue
        clear()
        bpy.context.preferences.addons["cycles"].preferences.kernel_optimization_level = "OFF"  # its extra programs take a gigabyte
        H._made.clear()
        if what in ("hall", "wall", "ceiling", "floor", "far"):
            the_hall(None if what == "hall" else what)
        else:
            the_exhibit(int(what[-1]), what[:-1] or None)
