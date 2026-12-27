# The Library's open book (founder, 2026-12-23: "I wanted the book to be more realistic"): the light of a low evening sun
# on real paper, sheet edges and leather, worked out here once and laid on the live book (heroes/book.ts), whose pages
# still turn. Space is the live book's own: x right, y up, z towards you.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
import struct, zlib
arg = sys.argv[sys.argv.index("--") + 1:]; OUT, SPP = arg[0], int(arg[1]); reset(); rs = np.random.RandomState(7)
W, H, T, OPEN, ZG = 1.55, 2.1, .2, .24, .04 + .2 - .1
arch = lambda u: .24 * (1 - np.exp(-u / .07)) - .13 * u
BOOK = Matrix.Rotation(-.76, 4, "X") @ Matrix.Rotation(.26, 4, "Y") @ Matrix.Rotation(.04, 4, "Z")
paper = Mat("paper", color=(.8, .8, .8), rough=.95)
sheets = Mat("sheets", rough=.85); at = sheets.t.nodes.new("ShaderNodeAttribute"); at.attribute_name = "row"
nn = sheets.node("TexNoise", Vector=sheets.pos((3, 3, 160)), Scale=1., Detail=5., Roughness=.7); n3 = sheets.node("TexNoise", Vector=sheets.pos(), Scale=2.2, Detail=6.)
sheets.set("color", sheets.mix(.55, sheets.ramp(nn, [(.28, (.25, .17, .09)), (.5, (.62, .5, .34)), (.7, (.83, .73, .56))]), sheets.ramp(n3, [(.3, (.72, .58, .38)), (.7, (1., .93, .78))]), "MULTIPLY")); sheets.bump(nn, .8, .012)
lea = Mat("lea", rough=.5); v1 = lea.node("TexVoronoi", Vector=lea.pos(), Scale=95.); v2 = lea.node("TexNoise", Vector=lea.pos(), Scale=3.2, Detail=9., Roughness=.65); v3 = lea.node("TexNoise", Vector=lea.pos(), Scale=22., Detail=8., Roughness=.7)
gm = lea.t.nodes.new("ShaderNodeNewGeometry"); worn = lea.ramp(gm.outputs["Pointiness"], [(.505, 0.), (.56, 1.)]); worn = lea.math("MULTIPLY", worn, lea.ramp(v3, [(.35, .1), (.65, 1.)]))
base = lea.ramp(v2, [(.28, (.05, .013, .009)), (.55, (.13, .034, .02)), (.78, (.2, .062, .035))]); lea.set("color", lea.mix(worn, base, (.42, .23, .12))); lea.set("rough", lea.ramp(v3, [(.3, .34), (.7, .6)])); lea.bump(lea.math("ADD", lea.math("MULTIPLY", v1, 1.), lea.math("MULTIPLY", v3, .5)), .5, .01)
parts = {}
for s in (-1, 1):
    HM = BOOK @ Matrix.Rotation(-s * OPEN, 4, "Y")
    wob = lambda u, y: .006 * np.sin(y * 5.1 + s) * u + .005 * np.sin(y * 11 + u * 4) * u * u
    top = lambda u, y: ZG + arch(u) + wob(u, y)
    nu, nv = 72, 28
    pg = grid(f"page{s}", lambda U, V: ((s * W * .985 * U), (V - .5) * H * .985, top(U, (V - .5) * H)), nu, nv, paper.m)
    if s < 0: pg.data.flip_normals()
    l = pg.data.uv_layers.new(name="UVMap")
    for li in pg.data.loops: c = pg.data.vertices[li.vertex_index].co; u = abs(c.x) / (W * .985); l.data[li.index].uv = (u if s > 0 else 1 - u, c.y / (H * .985) + .5)
    # the three cut sides of the pages, row by row, no two sheets quite even
    rows = 46; jit = np.cumsum(rs.normal(0, .0016, rows + 1)); jit = jit - np.linspace(jit[0], jit[-1], rows + 1) + rs.normal(0, .0022, rows + 1); V, F = [], []
    us = np.concatenate([np.linspace(0, 1, 36) ** 1.4, np.ones(30), np.linspace(1, 0, 36) ** 1.4]); ys = np.concatenate([np.full(36, -.5), np.linspace(-.5, .5, 32)[1:-1], np.full(36, .5)]); m = len(us)
    for r in range(rows + 1):
        d = r / rows; x = W * us * (.985 + .028 * d) + jit[r] * (us > .98); y = ys * (H * .985 + .012 * d) + np.where(us < .999, np.sign(ys) * jit[r] * .8, 0); zt = top(us, ys * H); z = zt + (.041 - zt) * d
        V.append(np.stack([s * x, y, z], 1))
    V = np.concatenate(V); i, j = np.meshgrid(np.arange(rows), np.arange(m - 1), indexing="ij"); a = (i * m + j).ravel(); F = np.stack([a, a + m, a + m + 1, a + 1], 1); F = F if s > 0 else F[:, ::-1]
    bl = mesh("sides", V, F, sheets.m, False)
    cv = box((s * (W + .16) / 2, 0, 0), (W + .16, H + .18, .08), lea.m, bevel=0); b = cv.modifiers.new("b", "BEVEL"); b.width = .026; b.segments = 5; sb = cv.modifiers.new("s", "SUBSURF"); sb.subdivision_type = "SIMPLE"; sb.levels = sb.render_levels = 1
    bpy.context.view_layer.objects.active = cv; cv.select_set(True)
    for md in list(cv.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    cv.data.transform(cv.matrix_world); cv.matrix_world = Matrix(); bpy.ops.object.select_all(action="DESELECT"); bl.select_set(True); cv.select_set(True); bpy.context.view_layer.objects.active = bl; bpy.ops.object.join()
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.004); bpy.ops.object.mode_set(mode="OBJECT"); bl.select_set(False)
    pg.matrix_world = HM; bl.matrix_world = HM; parts[s] = (pg, bl)
sp = box((0, 0, -.015), (.2, H + .18, .13), lea.m); sp.matrix_world = BOOK @ sp.matrix_basis
# ---- the evening: a low sun from the upper left, a wide lilac sky, and the meadow's warm green from below
sc = cycles(64, 64, SPP); sc.cycles.use_denoising = False; sc.cycles.use_adaptive_sampling = False; world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True; nt = world.node_tree; bg = next(n for n in nt.nodes if n.type == "BACKGROUND"); tc = nt.nodes.new("ShaderNodeTexCoord"); sx = nt.nodes.new("ShaderNodeSeparateXYZ"); mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs[1].default_value = -1; rp = nt.nodes.new("ShaderNodeValToRGB"); nt.links.new(tc.outputs["Generated"], sx.inputs[0]); nt.links.new(sx.outputs[1], mr.inputs[0]); nt.links.new(mr.outputs[0], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs[0])
e = rp.color_ramp.elements; e[0].position = .0; e[0].color = (.16, .15, .06, 1); e[1].position = 1.; e[1].color = (.3, .38, .62, 1)
for p, c in ((.42, (.3, .2, .09)), (.52, (1., .6, .34)), (.68, (.62, .52, .6))): x = e.new(p); x.color = (*c, 1)
bg.inputs[1].default_value = .72; L = bpy.data.lights.new("sun", "SUN"); L.energy = 4.4; L.color = (1., .74, .46); L.angle = .06; lo = link(bpy.data.objects.new("sun", L)); lo.rotation_euler = (-Vector((-.42, .78, .34))).to_track_quat("-Z", "Y").to_euler()
def png(path, a):  # 8 bits, straight
    h, w, c = a.shape; raw = b"".join(b"\0" + a[y].tobytes() for y in range(h)); ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d)); open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, {3: 2, 4: 6}[c], 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw, 6)) + ch(b"IEND", b""))
def bake(o, w, h, path):
    im = bpy.data.images.new("b", w, h, float_buffer=True, is_data=True); mt = o.data.materials
    for m in mt: n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = im; n.name = "BAKE"; m.node_tree.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.margin = 6; bpy.ops.object.bake(type="COMBINED")
    a = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1, :, :3]; np.save(path + ".npy", a); print("BAKED", path, a.mean((0, 1)), a.max())
    png(path + ".png", (np.sqrt(np.clip(a / 3., 0, 1)) * 255 + .5).astype(np.uint8))  # the live book squares it and gives the 3 back
    for m in mt: m.node_tree.nodes.remove(m.node_tree.nodes["BAKE"])
for s, name in ((-1, "left"), (1, "right")):
    pg, bl = parts[s]; bake(pg, 512, 704, f"{OUT}/book-page-{name}"); bake(bl, 1280, 1280, f"{OUT}/book-body-{name}")
    me = bl.data; me.calc_loop_triangles(); uv = me.uv_layers.active.data; key, P, U, I = {}, [], [], []
    for t in me.loop_triangles:
        for li in t.loops:
            vi = me.loops[li].vertex_index; q = (vi, round(uv[li].uv.x, 5), round(uv[li].uv.y, 5))
            if q not in key: key[q] = len(P); P.append(me.vertices[vi].co[:]); U.append(q[1:])
            I.append(key[q])
    P = np.array(P); n = len(P); open(f"{OUT}/book-{name}.bin", "wb").write(struct.pack("<II", n, len(I)) + np.round(P / 2.5 * 32767).astype("<i2").tobytes() + np.round(np.array(U) * 65535).astype("<u2").tobytes() + np.array(I).astype("<u2").tobytes()); print("SHAPE", name, n, len(I))
sc.render.resolution_x, sc.render.resolution_y = 900, 700; sc.cycles.use_denoising = True; cam = bpy.data.cameras.new("c"); cam.lens_unit = "FOV"; cam.angle = .43; co = link(bpy.data.objects.new("c", cam)); co.location = (0, 0, 12.1); sc.camera = co; sc.render.filepath = f"{OUT}/book-look.png"; sc.view_settings.exposure = -.4; bpy.ops.render.render(write_still=True)
