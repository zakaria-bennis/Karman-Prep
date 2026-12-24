# Small helpers for drawing in Blender from code alone.
import bpy, bmesh, math, numpy as np
from mathutils import Vector, Matrix
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def link(o): bpy.context.scene.collection.objects.link(o); return o
def mesh(name, verts, faces, mat=None, smooth=False, uv=None):
    m = bpy.data.meshes.new(name)
    if isinstance(faces, np.ndarray):
        v = np.asarray(verts, np.float32); n, k = faces.shape
        m.vertices.add(len(v)); m.vertices.foreach_set("co", v.ravel()); m.loops.add(n * k); m.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
        m.polygons.add(n); m.polygons.foreach_set("loop_start", np.arange(0, n * k, k, dtype=np.int32)); m.update(calc_edges=True); m.validate()
    else: m.from_pydata([tuple(v) for v in verts], [], faces); m.update()
    if smooth: m.polygons.foreach_set("use_smooth", [True] * len(m.polygons))
    if uv is not None:
        l = m.uv_layers.new(name="UVMap"); idx = np.empty(len(m.loops), np.int32); m.loops.foreach_get("vertex_index", idx); l.data.foreach_set("uv", np.asarray(uv, np.float32)[idx].ravel())
    if mat: m.materials.append(mat)
    return link(bpy.data.objects.new(name, m))
def grid(name, fn, nu, nv, mat=None, close_u=False, smooth=True, uv=False):
    """fn(u, v) -> point, over 0..1 squared (arrays)."""
    u = np.linspace(0, 1, nu + 1); v = np.linspace(0, 1, nv + 1); U, V = np.meshgrid(u, v, indexing="ij"); p = np.stack(fn(U, V), -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing="ij"); a = (i * (nv + 1) + j).ravel(); b = ((i + 1) * (nv + 1) + j).ravel(); f = np.stack([a, b, b + 1, a + 1], 1)
    return mesh(name, p, f, mat, smooth, np.stack([U, V], -1).reshape(-1, 2) if uv else None)
def box(c, s, mat, rot=0, bevel=.02, name="box"):
    x, y, z = [k / 2 for k in s]; v = [(sx * x, sy * y, sz * z) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    o = mesh(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat); o.location = c; o.rotation_euler = (0, 0, rot)
    if bevel: b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 2
    return o
def lathe(profile, mat, n=192, name="lathe", loc=(0, 0, 0), smooth=True):
    pr = np.array(profile, float); a = np.linspace(0, 2 * np.pi, n, endpoint=False); k = len(pr); v = np.stack([np.outer(np.cos(a), pr[:, 0]), np.outer(np.sin(a), pr[:, 0]), np.tile(pr[:, 1], (n, 1))], -1).reshape(-1, 3)
    f = [(i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + j + 1, i * k + j + 1) for i in range(n) for j in range(k - 1)]
    o = mesh(name, v, np.array(f), mat, smooth); o.location = loc
    if smooth: e = o.modifiers.new("e", "EDGE_SPLIT"); e.split_angle = math.radians(35)
    return o
def rod(a, b, r, mat, n=12, r2=None, name="rod"):
    a, b = Vector(a), Vector(b); d = b - a; q = d.to_track_quat("Z", "Y").to_matrix().to_4x4(); r2 = r if r2 is None else r2
    o = lathe([(0, 0), (r, 0), (r2, d.length), (0, d.length)], mat, n, name); o.matrix_world = Matrix.Translation(a) @ q; return o
# ---- noise
def _hash(i, j, k, s): h = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xFFFFFFFF; h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF; return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0
def noise(p, s=0):
    p = np.asarray(p, float); i = np.floor(p).astype(np.int64); f = p - i; f = f * f * f * (f * (f * 6 - 15) + 10); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[..., 0] if dx else 1 - f[..., 0]) * (f[..., 1] if dy else 1 - f[..., 1]) * (f[..., 2] if dz else 1 - f[..., 2]); r = r + w * _hash(i[..., 0] + dx, i[..., 1] + dy, i[..., 2] + dz, s)
    return r * 2 - 1
def fbm(p, o=5, s=0, gain=.5, ridged=False):
    t, a = 0, 1
    for k in range(o):
        n = noise(np.asarray(p) * 2 ** k + k * 7.3, s + k); t = t + a * ((1 - 2 * np.abs(n)) if ridged else n); a *= gain
    return t
# ---- materials
class Mat:
    def __init__(s, name, **p):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.b = next(n for n in s.t.nodes if n.type == "BSDF_PRINCIPLED")
        for k, v in p.items(): s.set(k, v)
    def set(s, k, v):
        k = {"color": "Base Color", "rough": "Roughness", "metal": "Metallic", "emit": "Emission Color", "power": "Emission Strength", "coat": "Coat Weight", "alpha": "Alpha", "trans": "Transmission Weight", "sheen": "Sheen Weight", "sss": "Subsurface Weight"}.get(k, k)
        i = s.b.inputs[k]
        if hasattr(v, "is_output"): s.t.links.new(v, i)
        else: i.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and i.type == "RGBA" else v
    def node(s, kind, out=0, **inp):
        n = s.t.nodes.new("ShaderNode" + kind)
        for k, v in inp.items():
            if k.startswith("_"): setattr(n, k[1:], v); continue
            i = n.inputs[k.replace("__", " ") if not k.isdigit() else int(k)] if not k.startswith("i") or not k[1:].isdigit() else n.inputs[int(k[1:])]
            if hasattr(v, "is_output"): s.t.links.new(v, i)
            else: i.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and i.type == "RGBA" else v
        return n.outputs[out]
    def ramp(s, fac, stops):
        n = s.t.nodes.new("ShaderNodeValToRGB"); s.t.links.new(fac, n.inputs[0]); e = n.color_ramp.elements
        while len(e) < len(stops): e.new(.5)
        for x, (p, c) in zip(e, stops): x.position = p; x.color = (*c, 1) if isinstance(c, tuple) else (c, c, c, 1)
        return n.outputs[0]
    def mix(s, f, a, b, mode="MIX"):
        n = s.t.nodes.new("ShaderNodeMix"); n.data_type = "RGBA"; n.blend_type = mode
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, "is_output"): s.t.links.new(v, n.inputs[i])
            else: n.inputs[i].default_value = (*v, 1) if isinstance(v, tuple) else v
        return n.outputs[2]
    def math(s, op, a, b=0.):
        n = s.t.nodes.new("ShaderNodeMath"); n.operation = op
        for i, v in enumerate((a, b)):
            if hasattr(v, "is_output"): s.t.links.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    def bump(s, h, strength=.4, dist=.05, normal=None):
        n = s.t.nodes.new("ShaderNodeBump"); n.inputs["Strength"].default_value = strength; n.inputs["Distance"].default_value = dist; s.t.links.new(h, n.inputs["Height"])
        if normal is not None: s.t.links.new(normal, n.inputs["Normal"])
        s.t.links.new(n.outputs[0], s.b.inputs["Normal"]); return n.outputs[0]
    def pos(s, scale=(1, 1, 1), kind="Object"):
        c = s.t.nodes.new("ShaderNodeTexCoord"); m = s.t.nodes.new("ShaderNodeMapping"); m.inputs["Scale"].default_value = scale; s.t.links.new(c.outputs[kind], m.inputs[0]); return m.outputs[0]
def cycles(w, h, samples, pct=100, clear=True):
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; pr = bpy.context.preferences.addons["cycles"].preferences
    try: pr.compute_device_type = "METAL"; pr.get_devices(); [setattr(d, "use", d.type != "CPU") for d in pr.devices]; sc.cycles.device = "GPU"
    except Exception as e: print("cpu", e)
    sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = .02; sc.cycles.max_bounces = 8; sc.cycles.sample_clamp_indirect = 6
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, pct; sc.render.film_transparent = clear; sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"; sc.view_settings.view_transform = "AgX"
    return sc
