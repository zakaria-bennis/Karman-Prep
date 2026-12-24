# The Math half's observatory (founder, 2026-12-23): a stone drum and a copper dome, open to the sky, on a rock in the lake.
import sys, os, random; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
arg = sys.argv[sys.argv.index("--") + 1:]; OUT, PCT, SPP, WHICH = arg[0], int(arg[1]), int(arg[2]), arg[3].split(",")
reset(); random.seed(4); rs = np.random.RandomState(4); pi = math.pi; cos, sin = math.cos, math.sin
# ---- what things are made of
stone = Mat("stone", rough=.88); q = stone.pos(kind="UV", scale=(1, 1, 1))
n1 = stone.node("TexNoise", Vector=stone.pos((1, 1, 1)), Scale=1.1, Detail=8.); n2 = stone.node("TexNoise", Vector=stone.pos((1, 1, 1)), Scale=14., Detail=9., Roughness=.7)
br = stone.t.nodes.new("ShaderNodeTexBrick"); stone.t.links.new(q, br.inputs[0]); br.inputs["Color1"].default_value = (.4, .36, .3, 1); br.inputs["Color2"].default_value = (.24, .225, .2, 1); br.inputs["Mortar"].default_value = (.17, .16, .145, 1)
for k, v in (("Scale", 1.), ("Mortar Size", .018), ("Mortar Smooth", .35), ("Bias", -.1), ("Brick Width", 1.05), ("Row Height", .46)): br.inputs[k].default_value = v
c = stone.mix(.55, br.outputs[0], stone.ramp(n1, [(.3, (.36, .36, .36)), (.72, (.92, .88, .82))]), "MULTIPLY"); c = stone.mix(.4, c, stone.ramp(n2, [(.3, (.4, .4, .4)), (.7, (1., 1., 1.))]), "MULTIPLY"); stone.set("color", stone.mix(1., c, (1.45, 1.4, 1.32), "MULTIPLY"))
hgt = stone.math("ADD", stone.math("MULTIPLY", br.outputs[1], -1.), stone.math("MULTIPLY", n2, .55)); stone.bump(hgt, .9, .05)
trim = Mat("trim", rough=.8); n = trim.node("TexNoise", Vector=trim.pos(), Scale=9., Detail=8., Roughness=.7); trim.set("color", trim.ramp(n, [(.25, (.36, .33, .29)), (.75, (.62, .58, .51))])); trim.bump(n, .5, .02)
copper = Mat("copper"); a = copper.node("TexNoise", Vector=copper.pos((1, 1, .28)), Scale=1.5, Detail=9., Roughness=.68); b = copper.node("TexNoise", Vector=copper.pos((1, 1, 1)), Scale=7., Detail=8., Roughness=.7)
f = copper.math("ADD", copper.math("MULTIPLY", a, .68), copper.math("MULTIPLY", b, .34)); copper.set("color", copper.ramp(f, [(.34, (.13, .062, .032)), (.45, (.12, .135, .105)), (.56, (.16, .31, .26)), (.72, (.31, .5, .43))])); copper.set("metal", copper.ramp(f, [(.36, .95), (.52, .35)])); copper.set("rough", copper.ramp(f, [(.35, .34), (.6, .62)])); copper.bump(b, .25, .03)
inside = Mat("inside", rough=.6); w = inside.node("TexNoise", Vector=inside.pos((1, 1, 6)), Scale=2., Detail=6.); inside.set("color", inside.ramp(w, [(.2, (.42, .25, .12)), (.8, (.5, .31, .16))]))
iron = Mat("iron", color=(.032, .036, .042), rough=.45, metal=.8); brass = Mat("brass", color=(.83, .56, .22), rough=.24, metal=1.); w = brass.node("TexNoise", Vector=brass.pos(), Scale=5., Detail=6.); brass.set("rough", brass.ramp(w, [(.3, .16), (.75, .4)]))
enamel = Mat("enamel", color=(.74, .71, .63), rough=.3, coat=.4); lens = Mat("lens", color=(.02, .03, .05), rough=.04, coat=1., emit=(1., .72, .38), power=.12)
slate = Mat("slate", rough=.55); br2 = slate.t.nodes.new("ShaderNodeTexBrick"); slate.t.links.new(slate.pos(kind="UV"), br2.inputs[0]); br2.inputs["Color1"].default_value = (.055, .062, .078, 1); br2.inputs["Color2"].default_value = (.115, .12, .135, 1); br2.inputs["Mortar"].default_value = (.012, .012, .015, 1)
for k, v in (("Scale", 1.), ("Mortar Size", .012), ("Brick Width", .34), ("Row Height", .24)): br2.inputs[k].default_value = v
slate.set("color", br2.outputs[0]); slate.bump(slate.math("MULTIPLY", br2.outputs[1], -1.), 1., .04)
wood = Mat("wood", rough=.6); w = wood.node("TexNoise", Vector=wood.pos((6, 6, .6)), Scale=3., Detail=6.); wood.set("color", wood.ramp(w, [(.3, (.07, .034, .016)), (.7, (.17, .085, .04))]))
room = Mat("room", color=(0., 0., 0.)); g = room.node("TexNoise", Vector=room.pos((1, 1, .8)), Scale=.9, Detail=3.); room.set("emit", room.ramp(g, [(.3, (1., .3, .055)), (.7, (1., .56, .2))])); room.set("power", 5.5)
# ---- the rock
WATER = -5.6
N = 760; L = 46.; xs = np.linspace(-L / 2, L / 2, N); X, Y = np.meshgrid(xs, xs, indexing="ij"); P = np.stack([X, Y, X * 0], -1)
ang = np.arctan2(Y, X); R = np.hypot(X - 1.6, (Y + .4) * 1.12); edge = 10.2 + 2.0 * fbm(np.stack([np.cos(ang) * 1.6, np.sin(ang) * 1.6, X * 0 + 3], -1), 4) + 1.1 * fbm(P * .22, 4, 9)
t = np.clip((R - edge) / 6.4, 0, 1); fall = t * t * (3 - 2 * t) * .35 + t ** .62 * .65
Z = -8.0 * fall * np.where(R > edge, 1, 0) + .16 * fbm(P * .35, 5, 3) * (1 - np.exp(-np.maximum(R - 6, 0)))
crag = np.clip(t * 5, 0, 1) * np.clip((1 - t) * 3, 0, 1); Z += crag * (1.25 * fbm(P * np.array([.2, .2, 1]), 7, 21, .5, True) - .3)
st = 1.15; k = Z / st + .5 * fbm(P * .3, 3, 40); Z = Z + crag * .7 * (np.floor(k) + np.clip((k - np.floor(k)) * 3.4, 0, 1) - k) * st
Q = np.stack([X, Y, Z], -1); D = np.stack([fbm(Q * .8, 6, 60 + i, .58) for i in range(3)], -1); Q = Q + D * (.4 * crag)[..., None]
i, j = np.meshgrid(np.arange(N - 1), np.arange(N - 1), indexing="ij"); a = (i * N + j).ravel(); rock_f = np.stack([a, a + N, a + N + 1, a + 1], 1); low = Q[..., 2].ravel(); rock_f = rock_f[(low[rock_f] > WATER - 1.2).any(1)]
rock = Mat("rock", rough=.9); p = rock.pos(); r1 = rock.node("TexNoise", Vector=p, Scale=.55, Detail=10., Roughness=.62); r2 = rock.node("TexNoise", Vector=p, Scale=5.5, Detail=12., Roughness=.72); vo = rock.node("TexVoronoi", Vector=rock.pos((1, 1, 2.2)), Scale=1.7, _feature="DISTANCE_TO_EDGE")
base = rock.mix(.6, rock.ramp(r1, [(.28, (.085, .08, .078)), (.55, (.2, .185, .17)), (.76, (.36, .335, .3))]), rock.ramp(r2, [(.3, (.35, .35, .35)), (.68, (1.25, 1.2, 1.12))]), "MULTIPLY"); zz = rock.t.nodes.new("ShaderNodeSeparateXYZ"); rock.t.links.new(rock.t.nodes.new("ShaderNodeNewGeometry").outputs["Position"], zz.inputs[0]); lay = rock.node("TexNoise", Vector=rock.pos((.22, .22, 3.4)), Scale=1.1, Detail=8., Roughness=.62); base = rock.mix(.75, base, rock.ramp(lay, [(.34, (.42, .4, .4)), (.5, (1., .97, .92)), (.64, (.62, .6, .6)), (.76, (1.25, 1.16, 1.02))]), "MULTIPLY"); crack = rock.ramp(rock.node("TexNoise", Vector=p, Scale=16., Detail=10., Roughness=.75), [(.3, 0.), (.7, 1.)]); pt_ = rock.t.nodes.new("ShaderNodeNewGeometry"); base = rock.mix(1., base, rock.ramp(pt_.outputs["Pointiness"], [(.42, (.3, .3, .32)), (.5, (.9, .9, .9)), (.58, (1.7, 1.64, 1.5))]), "MULTIPLY")
geo = rock.t.nodes.new("ShaderNodeNewGeometry"); sep = rock.t.nodes.new("ShaderNodeSeparateXYZ"); rock.t.links.new(geo.outputs["True Normal"], sep.inputs[0]); up = rock.math("ADD", sep.outputs[2], rock.math("MULTIPLY", rock.math("SUBTRACT", r1, .5), .7)); grass = rock.ramp(up, [(.32, 0.), (.6, 1.)])
sp = rock.t.nodes.new("ShaderNodeSeparateXYZ"); rock.t.links.new(geo.outputs["Position"], sp.inputs[0]); wet = rock.ramp(rock.math("ADD", rock.math("MULTIPLY", sp.outputs[2], .5), 3.05), [(.25, 0.), (.7, 1.)])
moss = rock.ramp(r2, [(.3, (.03, .052, .016)), (.55, (.075, .1, .032)), (.75, (.16, .15, .06))]); col = rock.mix(grass, base, moss); rock.set("color", rock.mix(1., col, rock.ramp(wet, [(0., (.32, .33, .35)), (1., (1., 1., 1.))]), "MULTIPLY")); rock.set("rough", rock.ramp(wet, [(0., .22), (.8, .92)])); rock.bump(rock.math("ADD", r2, rock.math("MULTIPLY", crack, .45)), 1., .2)
land = mesh("land", Q.reshape(-1, 3), rock_f, rock.m, True)
def ground(x, y): return float(Z[int(round((x + L / 2) / L * (N - 1))), int(round((y + L / 2) / L * (N - 1)))])
# ---- the drum
def cut(o, tool):
    m = o.modifiers.new("cut", "BOOLEAN"); m.operation = "DIFFERENCE"; m.object = tool; m.solver = "EXACT"; tool.hide_render = True; tool.display_type = "WIRE"
def arch(w, h, depth, mat, name="arch", n=16):
    """a prism in the shape of an arched window, its foot at z 0, running along y"""
    pts = [(-w / 2, 0), (w / 2, 0), (w / 2, h - w / 2)] + [(w / 2 * cos(a), h - w / 2 + w / 2 * sin(a)) for a in np.linspace(0, pi, n)[1:-1]] + [(-w / 2, h - w / 2)]; k = len(pts); v = [(x, -depth / 2, z) for x, z in pts] + [(x, depth / 2, z) for x, z in pts]
    return mesh(name, v, [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(i, i + k, (i + 1) % k + k, (i + 1) % k) for i in range(k)], mat)
RD, HD = 5., 5.
def wall(r0, r1, z0, z1, mat, n=256):
    a = np.linspace(0, 2 * pi, n + 1); v, uv = [], []
    for r, z in ((r0, z0), (r1, z0), (r1, z1), (r0, z1)): v += [(r * cos(t), r * sin(t), z) for t in a[:-1]]
    f = [(k * n + i, k * n + (i + 1) % n, ((k + 1) % 4) * n + (i + 1) % n, ((k + 1) % 4) * n + i) for k in range(4) for i in range(n)]; o = mesh("wall", v, f, mat); l = o.data.uv_layers.new(name="UVMap")
    for poly in o.data.polygons:
        for li in poly.loop_indices: vi = o.data.loops[li].vertex_index; t = (vi % n) / n * 2 * pi; t = t + 2 * pi if t < .1 and poly.index % n == n - 1 else t; l.data[li].uv = (t * r1, o.data.vertices[vi].co.z)
    return o
drum = wall(RD - .5, RD, -1.2, HD, stone.m)
lathe([(5., -1.2), (5.42, -1.2), (5.42, .28), (5.32, .4), (5., .46)], trim.m, name="plinth"); lathe([(5., 4.5), (5.12, 4.5), (5.2, 4.62), (5.2, 4.74), (5.42, 4.86), (5.42, 4.98), (4.4, 5.)], trim.m, name="cornice"); lathe([(5., 3.86), (5.07, 3.86), (5.07, 4.0), (5., 4.)], trim.m, name="band")
tool = []
for k in range(12):
    a = -pi / 2 + .19 + k * 2 * pi / 12; M = Matrix.Rotation(a + pi / 2, 4, "Z")
    if k == 0: continue
    o = arch(1.0, 2.35, 2.2, None, "tool"); o.matrix_world = M @ Matrix.Translation((0, -RD, 1.05)); cut(drum, o)
    fr = arch(1.36, 2.62, .3, trim.m, "surround"); fr.matrix_world = M @ Matrix.Translation((0, -RD - .02, .96)); t2 = arch(1.0, 2.35, 2.2, None, "tool"); t2.matrix_world = o.matrix_world; cut(fr, t2)
    pane = arch(1.0, 2.35, .02, room.m, "pane"); pane.matrix_world = M @ Matrix.Translation((0, -RD + .42, 1.05))
    for x in (-.17, .17): r = box((0, 0, 0), (.045, .06, 2.3), wood.m, bevel=0); r.matrix_world = M @ Matrix.Translation((x, -RD + .33, 2.2))
    for z in (1.62, 2.2, 2.78): r = box((0, 0, 0), (1., .06, .045), wood.m, bevel=0); r.matrix_world = M @ Matrix.Translation((0, -RD + .33, z))
    s = box((0, 0, 0), (1.5, .44, .14), trim.m); s.matrix_world = M @ Matrix.Translation((0, -RD - .1, .97))
# the way in: a porch with two columns and a small gable
M = Matrix.Rotation(.19, 4, "Z"); at = lambda x, y, z: M @ Matrix.Translation((x, y, z))
o = arch(1.5, 3.1, 2.4, None, "tool"); o.matrix_world = at(0, -RD, .3); cut(drum, o)
for x in (-.38, .38): d = box((0, 0, 0), (.74, .1, 2.5), wood.m, bevel=.03); d.matrix_world = at(x, -RD + .3, 1.55)
pa = arch(1.5, 3.1, .02, room.m, "pane"); pa.matrix_world = at(0, -RD + .42, .3)
for x in (-1.15, 1.15): c = lathe([(.27, 0), (.27, .16), (.2, .24), (.17, 2.7), (.2, 2.8), (.28, 2.9), (.28, 3.05)], trim.m, 40, "column"); c.matrix_world = at(x, -RD - 1.25, .32)
b = box((0, 0, 0), (2.95, 1.7, .3), trim.m); b.matrix_world = at(0, -RD - .75, 3.52)
g = mesh("gable", [(-1.6, -1, 0), (1.6, -1, 0), (0, -1, .85), (-1.6, 1.1, 0), (1.6, 1.1, 0), (0, 1.1, .85)], [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (2, 1, 4, 5), (1, 0, 3, 4)], copper.m); g.matrix_world = at(0, -RD - .75, 3.68)
for k in range(5): b = box((0, 0, 0), (2.9 + k * .34, .42 + .0, .2), trim.m); b.matrix_world = at(0, -RD - 1.6 - k * .36, .22 - k * .17)
# ---- the walk round the dome, and its rail
lathe([(4.7, 5.), (6.05, 5.), (6.12, 5.05), (6.12, 5.16), (4.7, 5.16)], trim.m, name="walk")
for k in range(36): a = k * 2 * pi / 36; u = Vector((cos(a), sin(a), 0)); rod(u * 5.1 + Vector((0, 0, 4.45)), u * 5.98 + Vector((0, 0, 5.02)), .05, iron.m, 6)
for k in range(72): a = k * 2 * pi / 72; u = Vector((cos(a), sin(a), 0)); rod(u * 6. + Vector((0, 0, 5.1)), u * 6. + Vector((0, 0, 6.05)), .034 if k % 6 == 0 else .016, iron.m, 6)
for z, r in ((6.06, .035), (5.28, .02)): lathe([(6. + r * cos(a), z + r * sin(a)) for a in np.linspace(0, 2 * pi, 9)], iron.m, 160, "rail")
# ---- the dome, its slot turned a little to the left, and the shutters rolled back
C = Vector((0, 0, 5.75)); RO = 4.86; TURN = -.42; DM = Matrix.Translation(C) @ Matrix.Rotation(TURN, 4, "Z")
lathe([(4.6, 5.1), (4.98, 5.1), (4.98, 5.62), (5.06, 5.66), (5.06, 5.8), (4.6, 5.8)], copper.m, name="ring")
SLOT = 1.12
def skin(r, x0, x1, a0, a1, mat, nx=24, na=72, name="skin"):  # part of a ball between two upright cuts, from the front up and over
    o = grid(name, lambda U, V: ((x := x0 + (x1 - x0) * U), -np.cos(a0 + (a1 - a0) * V) * np.sqrt(np.maximum(r * r - x * x, 0)), np.sin(a0 + (a1 - a0) * V) * np.sqrt(np.maximum(r * r - x * x, 0))), nx, na, mat); o.matrix_world = DM; return o
BACK = 1.95; MO = 1
for s in (-1, 1): o = skin(RO, s * SLOT, s * RO * .99995, 0, pi, copper.m, 60, 160, "dome"); m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .1; m.offset = 0; o.data.materials.append(inside.m); m.material_offset = MO
o = skin(RO, -SLOT, SLOT, BACK, pi, copper.m, 12, 60, "dome"); m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .1; m.offset = 0; o.data.materials.append(inside.m); m.material_offset = 1
for k in range(28):  # raised seams, up from the foot to the crown
    a = k * 2 * pi / 28 + .11; pts = [(RO + .035) * Vector((cos(a) * cos(e), sin(a) * cos(e), sin(e))) for e in np.linspace(0, 1.45, 40)]
    pts = [p for p in pts if not (abs(p.x) < SLOT + .05 and math.atan2(p.z, -p.y) < BACK)]
    if len(pts) < 3: continue
    cu = bpy.data.curves.new("seam", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = .038; cu.bevel_resolution = 2; sp_ = cu.splines.new("POLY"); sp_.points.add(len(pts) - 1)
    for q_, p_ in zip(sp_.points, pts): q_.co = (*p_, 1)
    cu.materials.append(copper.m); ob = link(bpy.data.objects.new("seam", cu)); ob.matrix_world = DM
for e in (.38, .78, 1.12): o = lathe([(RO * cos(e) + .03 * cos(a), RO * sin(e) + .03 * sin(a)) for a in np.linspace(0, 2 * pi, 7)], copper.m, 200, "hoop"); t_ = box((0, 0, 0), (2 * SLOT, 12, 12), None, bevel=0, name="tool"); o.matrix_world = DM; t_.matrix_world = DM @ Matrix.Translation((0, -6 + .6, 0)); cut(o, t_)
for s in (-1, 1):
    o = skin(RO + .16, s * (SLOT + .1), s * (SLOT + 1.28), .1, BACK - .02, copper.m, 10, 70, "shutter"); m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .09
    o = skin(RO + .24, s * (SLOT - .03), s * (SLOT + .12), .0, BACK + .06, iron.m, 2, 70, "track"); m = o.modifiers.new("t", "SOLIDIFY"); m.thickness = .34
for a in np.linspace(.35, 1.9, 5): p0 = lambda s: DM @ Vector((s * (SLOT + 1.2), -cos(a) * (RO + .02), sin(a) * (RO + .02)))
# ---- the telescope
el = .84; d = Vector((0, -cos(el), sin(el))); S = Vector((0, .35, .7)); tube = lambda a, b, r, m, r2=None, n=48: setattr(rod(S + d * a, S + d * b, r, m, n, r2), "matrix_world", DM @ rod_mat(S + d * a, d))
def rod_mat(a, d): return Matrix.Translation(a) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
tube(-2.7, 2.6, .5, enamel.m); tube(2.6, 5.4, .5, enamel.m, .62); tube(5.4, 6.7, .74, brass.m); tube(6.66, 6.71, .66, lens.m)
for a in (-2.7, -.5, .5, 2.55, 5.35, 6.55): tube(a, a + .16, .585 if a < 2 else .66 if a < 3 else .8, brass.m)
tube(-3.5, -2.7, .26, brass.m)
off = Vector((.72, 0, .1)); f = rod(S + off + d * .2, S + off + d * 4.4, .13, brass.m, 24); f.matrix_world = DM @ rod_mat(S + off + d * .2, d)
p = rod((0, 0, 0), (0, 0, 3.), .55, iron.m, 32, .34); p.matrix_world = DM @ Matrix.Translation((0, .35, -2.6))
# ---- the keeper's house beside it
HM = Matrix.Translation((9.1, 1.0, .0)) @ Matrix.Rotation(.3, 4, "Z")
def house(w, dp, h, rise, loc, nwin):
    H = HM @ Matrix.Translation(loc); v = [(-w / 2, -dp / 2, -1.2), (w / 2, -dp / 2, -1.2), (w / 2, dp / 2, -1.2), (-w / 2, dp / 2, -1.2), (-w / 2, -dp / 2, h), (w / 2, -dp / 2, h), (w / 2, dp / 2, h), (-w / 2, dp / 2, h), (-w / 2, 0, h + rise), (w / 2, 0, h + rise)]
    o = mesh("house", v, [(0, 1, 5, 4), (1, 2, 6, 9, 5), (2, 3, 7, 6), (3, 0, 4, 8, 7), (0, 3, 2, 1), (4, 5, 9, 8), (6, 7, 8, 9)], stone.m); l = o.data.uv_layers.new(name="UVMap")
    for poly in o.data.polygons:
        for li in poly.loop_indices: c_ = o.data.vertices[o.data.loops[li].vertex_index].co; l.data[li].uv = (c_.x + c_.y, c_.z)
    o.matrix_world = H; sl = math.hypot(dp / 2, rise)
    for s in (-1, 1):
        e_ = .38; y1 = s * (dp / 2 + e_); z1 = h - rise * e_ / (dp / 2); r = mesh("roof", [(-w / 2 - .35, y1, z1 + .1), (w / 2 + .35, y1, z1 + .1), (w / 2 + .35, 0, h + rise + .1), (-w / 2 - .35, 0, h + rise + .1)], [(0, 1, 2, 3) if s < 0 else (3, 2, 1, 0)], slate.m); l = r.data.uv_layers.new(name="UVMap")
        for li in range(4): vi = r.data.loops[li].vertex_index; l.data[li].uv = ((0, w + .7, w + .7, 0)[vi], (0, 0, sl + e_, sl + e_)[vi])
        m = r.modifiers.new("t", "SOLIDIFY"); m.thickness = .14; r.matrix_world = H
    rg = rod((-w / 2 - .35, 0, h + rise + .12), (w / 2 + .35, 0, h + rise + .12), .1, trim.m); rg.matrix_world = H @ rg.matrix_world
    for k in range(nwin):
        x = (k - (nwin - 1) / 2) * w / nwin
        t_ = arch(.95, 1.55, 1.2, None, "tool"); t_.matrix_world = H @ Matrix.Translation((x, -dp / 2, .85)); cut(o, t_); fr = arch(1.25, 1.78, .24, trim.m); fr.matrix_world = H @ Matrix.Translation((x, -dp / 2 - .01, .78)); cut(fr, t_)
        pn = arch(.95, 1.55, .02, room.m); pn.matrix_world = H @ Matrix.Translation((x, -dp / 2 + .3, .85))
        for bx, bz, sx, sz in ((0, 1.6, .05, 1.5), (0, 1.35, .95, .05), (0, 1.8, .95, .05)): b = box((0, 0, 0), (sx, .06, sz), wood.m, bevel=0); b.matrix_world = H @ Matrix.Translation((x + bx, -dp / 2 + .22, bz))
        b = box((0, 0, 0), (1.35, .34, .12), trim.m); b.matrix_world = H @ Matrix.Translation((x, -dp / 2 - .08, .8))
    return H
H = house(6.6, 4.6, 2.75, 2.0, (0, 0, 0), 3); house(3.6, 2.6, 2.3, .95, (-4.3, .3, 0), 0)
ch = box((0, 0, 0), (.85, .75, 2.6), stone.m); ch.matrix_world = H @ Matrix.Translation((1.9, .5, 4.6)); ch = box((0, 0, 0), (1.05, .95, .18), trim.m); ch.matrix_world = H @ Matrix.Translation((1.9, .5, 5.9))
# ---- the stair down to the water, at a person's own scale (founder, 2026-12-23: "more detail in the steps"): worn stone
# treads over set-back risers, a landing half way, a low wall of coursed stone with a coping down each side, piers, and a quay
def masonry(name, dark, mid, pale, scale):
    m = Mat(name, rough=.86); g = m.t.nodes.new("ShaderNodeNewGeometry"); p = g.outputs["Position"]; n1 = m.node("TexNoise", Vector=p, Scale=scale, Detail=10., Roughness=.68); n2 = m.node("TexNoise", Vector=p, Scale=scale * 6, Detail=10., Roughness=.75); own = m.t.nodes.new("ShaderNodeObjectInfo").outputs["Random"]
    c = m.mix(.5, m.ramp(n1, [(.3, dark), (.55, mid), (.75, pale)]), m.ramp(n2, [(.3, dark), (.62, mid), (.8, pale)])); c = m.mix(1., c, m.ramp(own, [(0., (.68, .68, .7)), (.5, (1., .98, .94)), (1., (1.3, 1.22, 1.1))]), "MULTIPLY")
    # moss where it is flat and the noise lets it, and the dark that gathers in the joints
    sp = m.t.nodes.new("ShaderNodeSeparateXYZ"); m.t.links.new(g.outputs["Normal"], sp.inputs[0]); n3 = m.node("TexNoise", Vector=p, Scale=1.3, Detail=9., Roughness=.7); mo = m.math("MULTIPLY", m.ramp(sp.outputs[2], [(.2, .25), (.9, 1.)]), m.ramp(n3, [(.52, 0.), (.66, .85)])); c = m.mix(mo, c, m.ramp(n2, [(.3, (.03, .05, .015)), (.7, (.12, .14, .045))]))
    ao = m.t.nodes.new("ShaderNodeAmbientOcclusion"); ao.inputs["Distance"].default_value = .32; ao.samples = 8; c = m.mix(1., c, m.ramp(ao.outputs["AO"], [(.15, (.16, .15, .15)), (.8, (1., 1., 1.))]), "MULTIPLY"); m.set("color", c); m.bump(m.math("ADD", n1, m.math("MULTIPLY", n2, .6)), .75, .035); return m
tread_m = masonry("tread", (.17, .16, .145), (.36, .34, .3), (.56, .53, .47), 2.2); wall_m = masonry("dry", (.1, .097, .09), (.23, .22, .195), (.4, .375, .33), 1.8)
def slab(M, w, d, h, mat, wear=0., seed=0):
    """a cut stone: its corners rounded, its edges a little chipped, its top worn in the middle by feet"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.); bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts); bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(.028, h * .3), segments=2, affect="EDGES")
    if w > .5: bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).x) > w * .5], cuts=9)
    r = np.random.RandomState(seed)
    ph = r.uniform(0, 9)
    for v in bm.verts:
        x, y, z = v.co; k = noise(np.array([x * 4 + ph, y * 5, z * 5 + seed])); v.co.y += .012 * k; v.co.z += .008 * noise(np.array([x * 3, y * 3 + ph, z + 5.])) - (wear * math.exp(-(x / (w * .27)) ** 2) * (1.4 if y < 0 else .8) if z > 0 else 0)
    me = bpy.data.meshes.new("slab"); bm.to_mesh(me); bm.free(); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.materials.append(mat); o = link(bpy.data.objects.new("slab", me)); o.matrix_world = M; e = o.modifiers.new("e", "EDGE_SPLIT"); e.split_angle = math.radians(38); return o
RISE = .162; TOP = -.62; DOWN = int(round((TOP - WATER - .16) / RISE)); HALF = DOWN // 2; WIDE = 2.05
# the way it takes: out from the porch, bending to the left as it goes down
way = []; px, py, turn_ = 1.42, -8.05, -1.62; nose = []
for k in range(DOWN + 1):
    run = 1.15 if k == HALF else .272; turn_ -= .0085 + (.016 if k > HALF else 0) + (.08 if k == HALF else 0); d_ = Vector((cos(turn_), sin(turn_), 0)); c_ = Vector((px, py, 0)) + d_ * run / 2; nose.append((c_, d_, run, TOP - k * RISE)); px += d_.x * run; py += d_.y * run
def face(c_, d_, z): return Matrix.Translation((c_.x, c_.y, z)) @ Matrix.Rotation(math.atan2(d_.y, d_.x) + pi / 2, 4, "Z")  # its own front looks down the stair
for k, (c_, d_, run, z) in enumerate(nose):
    F = face(c_, d_, z); cutx = rs.uniform(-.45, .45) if k % 3 else 0
    if k == HALF:
        for ix in range(3):
            for iy in range(2): slab(F @ Matrix.Translation(((ix - 1) * WIDE / 3, (iy - .5) * run / 2, -.045)), WIDE / 3 - .016, run / 2 - .016, .09, tread_m.m, .012, 900 + ix * 3 + iy)
    else:
        for a_, b_ in ((-WIDE / 2, cutx), (cutx, WIDE / 2)): slab(F @ Matrix.Translation(((a_ + b_) / 2, -.03, -.04)), b_ - a_ - .012, run + .1, .08, tread_m.m, .016, k * 2 + (a_ > -1))
    for q_ in range(4): slab(F @ Matrix.Translation(((q_ - 1.5) * WIDE / 4 + rs.uniform(-.03, .03), run / 2 - run / 2 + .02, -.08 - .19)), WIDE / 4 - .014, run - .02, .24, wall_m.m, 0, 300 + k * 4 + q_)
    box(tuple(F @ Vector((0, .02, -1.25))), (WIDE, run + .06, 2.), wall_m.m, rot=math.atan2(d_.y, d_.x) + pi / 2, bevel=0)
# down each side: a wall in courses, as high as a knee, that follows the slope; its coping; and a pier now and then
for sd in (-1, 1):
    line = [face(c_, d_, z) @ Vector((sd * (WIDE / 2 + .17), 0, 0)) for c_, d_, run, z in nose]; k = 0
    while k < len(line) - 1:
        e = min(k + 2, len(line) - 1) if k != HALF - 1 else k + 1; A, B = line[k], line[e]; seg = B - A; flat_ = Vector((seg.x, seg.y, 0)).normalized(); xa = seg.normalized(); ya = Vector((-flat_.y, flat_.x, 0)); za = xa.cross(ya); R_ = Matrix((xa, ya, za)).transposed().to_4x4(); mid = Matrix.Translation((A + B) / 2) @ R_; ln = seg.length
        for c in range(6):
            zc = .36 - c * .2; cuts = 1 if (c + k // 2) % 2 else 2
            for q_ in range(cuts): slab(mid @ Matrix.Translation(((q_ - (cuts - 1) / 2) * ln / cuts, rs.uniform(-.018, .018), zc)), ln / cuts - .02, .29 + rs.uniform(-.02, .03), .188, wall_m.m, 0, 2000 + k * 40 + c * 4 + q_ + (sd > 0) * 9000)
        slab(mid @ Matrix.Translation((0, 0, .52)), ln + .012, .42, .1, tread_m.m, 0, 5000 + k + (sd > 0) * 777); k = e
    for k in [0, HALF // 2, HALF - 1, HALF + 1, HALF + (DOWN - HALF) // 2, DOWN]:
        p_ = line[k]; c_, d_, run, z = nose[k]; F = face(c_, d_, 0); o_ = Matrix.Translation((p_.x, p_.y, p_.z)) @ F.to_3x3().to_4x4()
        for c in range(7): slab(o_ @ Matrix.Translation((0, 0, .66 - c * .24)), .5 + rs.uniform(-.015, .015), .5, .232, wall_m.m, 0, 7000 + k * 10 + c + (sd > 0) * 333)
        slab(o_ @ Matrix.Translation((0, 0, .83)), .64, .64, .11, tread_m.m, 0, 7700 + k); slab(o_ @ Matrix.Translation((0, 0, .915)), .48, .48, .08, tread_m.m, 0, 7800 + k)
        b_ = lathe([(0, 0), (.09, 0), (.1, .05)] + [(.17 * cos(a), .2 + .17 * sin(a)) for a in np.linspace(-1.1, pi / 2, 14)], tread_m.m, 28, "ball"); b_.matrix_world = o_ @ Matrix.Translation((0, 0, .95))
# the quay at its foot, and a small jetty out over the water
c_, d_, run, z = nose[-1]; F = face(c_, d_, z) @ Matrix.Translation((0, -.95, 0))
for ix in range(4):
    for iy in range(2): slab(F @ Matrix.Translation(((ix - 1.5) * .92, (iy - .5) * .8, -.06)), .9, .785, .14, tread_m.m, .008, 8000 + ix * 2 + iy)
for ix in range(5): slab(F @ Matrix.Translation(((ix - 2) * .74, -.05, -.4)), .72, 1.5, .5, wall_m.m, 0, 8100 + ix)
for k in range(15): b_ = box((0, 0, 0), (1.15 + rs.uniform(-.05, .05), .17, .05), wood.m, bevel=.008); b_.matrix_world = F @ Matrix.Translation((.5, -.95 - k * .195, .02 + rs.uniform(-.006, .006))) @ Matrix.Rotation(rs.uniform(-.02, .02), 4, "Z")
for x_ in (-.02, 1.02):
    for k in range(3): r_ = rod((0, 0, -1.3), (0, 0, .5 if k else .12), .065, wood.m, 12); r_.matrix_world = F @ Matrix.Translation((x_, -1.0 - k * 1.35, 0)) @ r_.matrix_world
# ---- pines
bark = Mat("bark", color=(.05, .032, .02), rough=.9); needle = Mat("needle", rough=.55, sss=0.); w = needle.node("TexNoise", Vector=needle.pos(), Scale=3.); needle.set("color", needle.ramp(w, [(.3, (.012, .032, .014)), (.7, (.038, .075, .028))]))
def pine(h, seed):
    r = np.random.RandomState(seed); V, F = [], []; n = 0
    for k in range(int(h * 7.5)):
        z = h * (.1 + .9 * (k / (h * 7.5)) ** .92); reach = (h - z) * .27 + .1; reach *= r.uniform(.7, 1.12)
        for b in range(r.randint(5, 8)):
            a = r.uniform(0, 2 * pi); dr = r.uniform(-.42, -.12); L_ = reach * r.uniform(.7, 1.1); m = int(26 * L_) + 7; s = np.sort(r.uniform(.08, 1, m))
            for t_ in s:
                c = np.array([cos(a) * t_ * L_, sin(a) * t_ * L_, z + dr * t_ * L_ + .16 * L_ * t_ * t_]); sd = np.array([-sin(a), cos(a), 0]) * r.choice([-1, 1]); ln = (.36 * (1 - .55 * t_) + .07) * r.uniform(.7, 1.2) * min(1., L_ + .35); tip = c + (sd * r.uniform(.5, 1) + np.array([cos(a), sin(a), 0]) * .75) * ln * .8 + np.array([0, 0, r.uniform(-.14, .06)]) * ln * 2; wv = np.array([cos(a) * .05, sin(a) * .05, .045 * r.choice([-1, 1])]) * (1 + ln)
                V += [c - wv, c + wv, tip]; F.append((n, n + 1, n + 2)); n += 3
    m = mesh("pine", np.array(V), np.array(F), needle.m); t = rod((0, 0, -.6), (0, 0, h * .97), h * .021, bark.m, 8, .01); t.parent = m; return m
kinds = [pine(h, s) for h, s in ((6.2, 1), (7.6, 2), (5.2, 3), (8.6, 4))]
spots = [(14.2, 3.6, 3), (12.6, 5.6, 1), (15.2, .4, 0), (15.6, 4.6, 1), (13.9, -2.4, 2), (-7.6, 4.2, 1), (-9.0, 2.0, 3), (-10.2, 3.8, 0), (-8.6, 6.2, 3), (-10.0, -.6, 2), (4.5, 8.2, 3), (6.8, 7.4, 1), (-5.4, 7.4, 3), (10.4, 6.8, 3), (0.5, 9., 1), (16.4, 2.2, 2), (-11.3, 1.2, 2)]
for x, y, k in spots:
    for src in (kinds[k], kinds[k].children[0]): o = link(src.copy()); o.parent = None; o.matrix_world = Matrix.Translation((x, y, ground(x, y) - .15)) @ Matrix.Rotation(rs.uniform(0, 6), 4, "Z") @ Matrix.Scale(rs.uniform(.85, 1.12), 4) @ (Matrix() if src is kinds[k] else src.matrix_basis)
for k in kinds: k.hide_render = True; k.children[0].hide_render = True
# grass along the top, and tufts in the ledges
gr = Mat("grass", rough=.7); w = gr.node("TexNoise", Vector=gr.pos(), Scale=.8); gr.set("color", gr.ramp(w, [(.3, (.03, .055, .015)), (.7, (.13, .14, .05))]))
G = np.gradient(Z, L / N); flat = np.hypot(*G); V, F = [], []; n = 0; tries = rs.uniform(-17, 19, (260000, 2)); ix = np.round((tries + L / 2) / L * (N - 1)).astype(int); ok = (flat[ix[:, 0], ix[:, 1]] < .85) & (Z[ix[:, 0], ix[:, 1]] > -4.6) & (np.hypot(tries[:, 0], tries[:, 1]) > 5.6) & (tries[:, 1] < 5)
pt = Q[ix[ok, 0], ix[ok, 1]]; m = len(pt); a = rs.uniform(0, 2 * pi, m); hh = rs.uniform(.12, .42, m) * (1 + .6 * noise(pt * .5)); sdv = np.stack([np.cos(a), np.sin(a), a * 0], 1) * .022; tip = pt + np.stack([rs.normal(0, .07, m), rs.normal(0, .07, m), hh], 1); V = np.stack([pt - sdv, pt + sdv, tip], 1).reshape(-1, 3); mesh("grass", V, np.arange(m * 3).reshape(-1, 3), gr.m)
# ---- light: a low moon from the left and front, the teal of the northern lights above; and, on its own, the lamplight
sc = cycles(2000, 1500, SPP, PCT); world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True; nt = world.node_tree; bg = next(n for n in nt.nodes if n.type == "BACKGROUND"); tc = nt.nodes.new("ShaderNodeTexCoord"); sx = nt.nodes.new("ShaderNodeSeparateXYZ"); rp = nt.nodes.new("ShaderNodeValToRGB"); nt.links.new(tc.outputs["Generated"], sx.inputs[0]); nt.links.new(sx.outputs[2], rp.inputs[0]); nt.links.new(rp.outputs[0], bg.inputs[0])
e = rp.color_ramp.elements; e[0].position = .0; e[0].color = (.02, .03, .07, 1); e[1].position = 1.; e[1].color = (.05, .12, .2, 1); x = e.new(.32); x.color = (.06, .26, .27, 1)
def lamp(kind, loc, power, color, size=.4, rot=None):
    l = bpy.data.lights.new("l", kind); l.energy = power; l.color = color
    if kind == "SUN": l.angle = size
    elif kind == "AREA": l.size = size
    else: l.shadow_soft_size = size
    o = link(bpy.data.objects.new("l", l)); o.location = loc
    if rot: o.rotation_euler = Vector(rot).to_track_quat("-Z", "Y").to_euler()
    return o
moon = [lamp("SUN", (0, 0, 30), 2.5, (.66, .79, 1.), .02, (.72, .52, -.5)), lamp("SUN", (0, 0, 30), 1.5, (.42, .75, 1.), .1, (-.75, -.62, -.42))]
warm = [lamp("POINT", DM @ Vector((0, .9, .2)), 9000, (1., .52, .2), .5), lamp("POINT", DM @ Vector((0, -1.0, 2.0)), 3200, (1., .56, .24), .3), lamp("POINT", at(0, -RD - 1.3, 3.0).translation, 90, (1., .55, .22), .12)]
for k in range(1, 12): a = -pi / 2 + .19 + k * 2 * pi / 12; warm.append(lamp("AREA", (cos(a) * 5.05, sin(a) * 5.05, 2.2), 60, (1., .5, .18), .8, (cos(a), sin(a), -.35)))
for k in range(3): p_ = HM @ Vector(((k - 1) * 2.2, -2.4, 1.6)); warm.append(lamp("AREA", p_, 45, (1., .5, .18), .7, HM.to_3x3() @ Vector((0, -1, -.35))))
cam = bpy.data.cameras.new("c"); cam.lens = 57; co = link(bpy.data.objects.new("c", cam)); co.location = (4.5, -49., -2.9); co.rotation_euler = (Vector((2.4, 0, 2.7)) - co.location).to_track_quat("-Z", "Y").to_euler(); sc.camera = co
# under the water nothing shows
wl = box((0, 0, WATER - 10), (200, 200, 20), None, bevel=0, name="water"); wl.is_holdout = True
for which in WHICH:
    on = which == "moon"
    for l in moon: l.hide_render = not on
    for l in warm: l.hide_render = on
    room.b.inputs["Emission Strength"].default_value = 0. if on else 5.5; lens.b.inputs["Emission Strength"].default_value = 0 if on else .12; bg.inputs[1].default_value = .62 if on else 0.; sc.view_settings.exposure = .55 if on else 0.
    sc.render.filepath = f"{OUT}/{which}.png"; bpy.ops.render.render(write_still=True); print("RENDERED", which)
