"""Works out the light of the museum once, so that the page can show it live on any phone.

    MUSEUM_HOUR=day|dusk MUSEUM_BAKED=<folder> blender -b -P bake.py -- [quick] [tile size] <part ...>

The parts are hall, or one piece of it (wall, ceiling, floor, far). A piece at a time needs far less memory. The
sculptures are not baked: they are lit live (src/lib/gallery/works/).

Everything is baked as a visitor standing in front of it sees it: color, light, shadow and shine together (Cycles,
view from the eye). pack.py makes the files the page loads. Every bay's own frame: x along the wall, y into the wall, z up.
"""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import hall as H
import numpy as np
from hall import *
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1:]
QUICK = "quick" in args
TILE = next((int(a) for a in args if a.isdigit() and int(a) > 8), 512)
OUT = os.environ["MUSEUM_BAKED"]
HOUR = "dusk" if NIGHT else "day"
os.makedirs(OUT, exist_ok=True)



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


for what in args:
    if what == "quick" or what == str(TILE):
        continue
    clear()
    bpy.context.preferences.addons["cycles"].preferences.kernel_optimization_level = "OFF"  # its extra programs take a gigabyte
    H._made.clear()
    the_hall(None if what == "hall" else what)
