"""The level check: a brass stopwatch leaning on a mossy stone, thirty minutes marked on its dial."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

fresh()
random.seed(11)
brass = mat("brass", "#f0b552", 0.26, 1.0, bump=0.04, scale=180, vary=0.08)
brass_dark = mat("brass dark", "#c98a35", 0.34, 1.0, bump=0.05, scale=160)
face = mat("face", "#fffaf0", 0.5, bump=0.03, scale=120)
inkm = mat("ink", "#2b2a3d", 0.5)
red = mat("red", "#d2402f", 0.35, coat=0.4)
wedge = mat("wedge", "#ffa92e", 0.5)
cordm = mat("cord", "#8c3b34", 0.85, bump=0.5, scale=90, sheen=0.4)
stone = mat("stone", "#8f93a3", 0.92, bump=1.0, scale=9, vary=0.45)
# moss on every part of the stone that faces up
nt = stone.node_tree
geo, sep, ramp, mix, nz, add = (nt.nodes.new("ShaderNode" + k) for k in ("NewGeometry", "SeparateXYZ", "ValToRGB", "MixRGB", "TexNoise", "Math"))
nz.inputs["Scale"].default_value, nz.inputs["Detail"].default_value = 9, 12
add.operation = "MULTIPLY_ADD"
add.inputs[1].default_value = 0.9
nt.links.new(geo.outputs["Normal"], sep.inputs[0])
nt.links.new(nz.outputs["Fac"], add.inputs[0])
nt.links.new(sep.outputs["Z"], add.inputs[2])
ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.85, 1.55
nt.links.new(add.outputs[0], ramp.inputs[0])
bs = nt.nodes["Principled BSDF"]
was = bs.inputs["Base Color"].links[0].from_socket
nt.links.new(was, mix.inputs[1])
mix.inputs[2].default_value = rgb("#7f9450")
nt.links.new(ramp.outputs[0], mix.inputs[0])
nt.links.new(mix.outputs[0], bs.inputs["Base Color"])
FONT = os.environ.get("NUM_FONT")  # Young Serif as a .ttf; see README.md

W = empty((0, 0, 1.02), (math.radians(76), 0, math.radians(-9)))  # stands up, leaning back
R = 1.0
# the case, turned in one piece: a rounded back, a flat flank, a stepped bezel
lathe("case", [(0, -0.2), (0.6, -0.2), (0.84, -0.17), (0.96, -0.1), (1.0, 0.0), (1.0, 0.06), (0.985, 0.085), (0.955, 0.1), (0.95, 0.125), (0.935, 0.15), (0.9, 0.158), (0.872, 0.145), (0.862, 0.118), (0.86, 0.06), (0, 0.06)], brass, W, 192)
lathe("groove", [(1.004, 0.012), (1.012, 0.02), (1.012, 0.04), (1.004, 0.048)], brass_dark, W, 192)
lathe("dial", [(0, 0.075), (0.862, 0.075)], face, W, 128)
# half an hour, painted on the dial from 12 round to 6
seg = 90
v = [(0, 0, 0.0785)] + [(0.6 * math.sin(math.pi * i / seg), 0.6 * math.cos(math.pi * i / seg), 0.0785) for i in range(seg + 1)]
me = bpy.data.meshes.new("wedge")
me.from_pydata(v, [], [(0, i + 1, i) for i in range(1, seg + 1)])
link("wedge", me, wedge, W)
for i in range(60):
    a = math.pi * 2 * i / 60
    big = i % 5 == 0
    ln, wd = (0.085, 0.017) if big else (0.045, 0.007)
    r = 0.825 - ln / 2
    box("tick", (wd, ln, 0.004), inkm, W, (r * math.sin(a), r * math.cos(a), 0.081), (0, 0, -a), r=0)
for i in range(1, 13):
    a = math.pi * 2 * i / 12
    text(str(i * 5), 0.125, inkm, W, (0.675 * math.sin(a), 0.675 * math.cos(a), 0.08), font=FONT)


def hand(name, pts, m, z, a):
    k = len(pts)
    v = [(x, y, z) for x, y in pts] + [(x, y, z + 0.012) for x, y in pts]
    f = [tuple(range(k - 1, -1, -1)), tuple(range(k, 2 * k))] + [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    link(name, me, m, W, rot=(0, 0, -a))


hand("hand", [(-0.028, -0.2), (0.028, -0.2), (0.02, 0.0), (0.009, 0.53), (0, 0.585), (-0.009, 0.53), (-0.02, 0.0)], red, 0.1, math.pi * 2 * 30 / 60)
lathe("hub", [(0, 0.132), (0.03, 0.13), (0.052, 0.12), (0.055, 0.095), (0.055, 0.08)], brass, W, 64)
lathe("crystal", [(0, 0.2), (0.3, 0.194), (0.6, 0.174), (0.8, 0.15), (0.868, 0.13)], glass(), W, 128)
# the crown on its neck, with its bow, and a button either side
lathe("neck", [(0.13, 0), (0.13, 0.07), (0.1, 0.09), (0.1, 0.17), (0.12, 0.18)], brass_dark, W, 64, (0, 0.96, -0.02), (math.radians(-90), 0, 0))
lathe("crown", [(0, 0.23), (0.12, 0.23), (0.158, 0.215), (0.172, 0.19), (0.172, 0.03), (0.155, 0.005), (0, 0)], brass, W, 216, (0, 1.12, -0.02), (math.radians(-90), 0, 0), flute=(36, 0.014, 0.165))
for s in (-1, 1):
    a = s * math.radians(38)
    p = empty((0.97 * math.sin(a), 0.97 * math.cos(a), -0.02), (math.radians(-90), 0, 0), W)
    p.rotation_euler = (Vector((math.sin(a), math.cos(a), 0))).to_track_quat("Z", "Y").to_euler()
    lathe("stem", [(0.05, 0), (0.05, 0.13)], brass_dark, p, 48)
    lathe("push", [(0, 0.2), (0.07, 0.2), (0.092, 0.188), (0.098, 0.165), (0.098, 0.115), (0.085, 0.1), (0, 0.1)], brass, p, 64)
bow = [(0.27 * math.sin(math.pi * 2 * i / 28), 1.36 + 0.25 * math.cos(math.pi * 2 * i / 28), -0.02) for i in range(28)]
tube("bow", bow, 0.034, brass, W, True)

def rock(loc, size, seed):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1, location=loc)
    o = bpy.context.object
    o.scale = size
    for k, (sc, st) in enumerate(((1.1, 0.5), (0.4, 0.2), (0.12, 0.05))):
        t = bpy.data.textures.new("r%d%d" % (seed, k), "CLOUDS")
        t.noise_scale = sc
        d = o.modifiers.new("d", "DISPLACE")
        d.texture, d.strength, d.texture_coords = t, st, "LOCAL"
    o.data.materials.append(stone)
    smooth(o, 60)
    return o


big = rock((0.7, 1.2, 0.5), (1.75, 0.95, 1.55), 1)
rock((-2.3, 0.9, 0.05), (0.75, 0.6, 0.5), 2)

# the cord: a loop through the bow that falls on the stone, lies along it and drops into the grass
bpy.context.view_layer.update()
deps = bpy.context.evaluated_depsgraph_get()
ev, inv = big.evaluated_get(deps), big.matrix_world.inverted()


def on_stone(x, z, off=0.035):
    a, b = inv @ Vector((x, -6, z)), inv @ Vector((x, 6, z))
    ok, at, _, _ = ev.ray_cast(a, (b - a).normalized())
    return (x, (big.matrix_world @ at).y - off, z) if ok else None


M = W.matrix_world


def lay(path, off):
    """Follow a line over the front of the stone closely enough that it never sinks in."""
    out = []
    for (x0, z0), (x1, z1) in zip(path, path[1:]):
        for k in range(5):
            q = on_stone(x0 + (x1 - x0) * k / 5, z0 + (z1 - z0) * k / 5, off)
            if q:
                out.append(q)
    return out


one = lay([(0.92, 1.78), (1.2, 1.62), (1.4, 1.35), (1.46, 1.05), (1.52, 0.75), (1.62, 0.5)], 0.045)
two = lay([(1.02, 1.86), (1.34, 1.7), (1.58, 1.42), (1.66, 1.1), (1.76, 0.8), (1.9, 0.5)], 0.045)
fall = [(1.68, -0.3, 0.24), (1.55, -0.75, 0.15), (1.72, -1.1, 0.13), (2.1, -1.05, 0.13), (2.22, -0.65, 0.18), (2.06, -0.15, 0.32)]
at = lambda *q: tuple(M @ Vector(q))
loop = [at(0.1, 1.44, 0.16), at(0.07, 1.53, 0.07), at(0.06, 1.55, -0.03), at(0.1, 1.5, -0.16)]
tube("cord", [at(0.3, 1.26, 0.18)] + [(0.62, 0.2, 1.93)] + one + fall + two[::-1] + [(0.72, 0.62, 2.0), at(0.32, 1.36, -0.22)] + loop[::-1], 0.03, cordm, None, True)

# the ground, and the grass on it blade by blade
bpy.ops.mesh.primitive_grid_add(x_subdivisions=80, y_subdivisions=80, size=16, location=(0, 1.5, 0))
g = bpy.context.object
t = bpy.data.textures.new("g", "CLOUDS")
t.noise_scale = 1.6
d = g.modifiers.new("d", "DISPLACE")
d.texture, d.strength, d.mid_level = t, 0.25, 0.6
g.data.materials.append(mat("earth", "#3d5a30", 0.95, bump=0.6, scale=20, vary=0.3))
greens = [mat("grass%d" % i, c, 0.6, vary=0.15, scale=3) for i, c in enumerate(["#5f8f3e", "#7aa84a", "#4b7a3a", "#94b85a"])]
batches = [([], []) for _ in greens]
for _ in range(15000):
    x, y = random.uniform(-4.6, 4.6), random.uniform(-2.4, 6)
    front = y < -0.35
    near = abs(x) < 1.15 and -0.5 < y < 0.5
    h = random.uniform(0.18, 0.5) * (0.62 if front and abs(x) < 1.3 else 1.0)
    if near:
        h *= 0.55
    if y < -1.4:
        h *= 0.7
    a, lean, w = random.uniform(0, 6.28), random.uniform(0.05, 0.28), random.uniform(0.012, 0.022)
    vs, fs = random.choice(batches)
    k = len(vs)
    dx, dy = math.cos(a), math.sin(a)
    for i in range(5):
        q = i / 4
        cx, cy, cz = x + dx * lean * q * q, y + dy * lean * q * q, h * q * (1 - 0.18 * q) - 0.03
        ww = w * (1 - q) ** 0.7
        vs.append((cx - dy * ww, cy + dx * ww, cz))
        vs.append((cx + dy * ww, cy - dx * ww, cz))
    for i in range(4):
        fs.append((k + 2 * i, k + 2 * i + 1, k + 2 * i + 3, k + 2 * i + 2))
for (vs, fs), m in zip(batches, greens):
    me = bpy.data.meshes.new("grass")
    me.from_pydata(vs, [], fs)
    o = link("grass", me, m)
    for f in o.data.polygons:
        f.use_smooth = True

# daisies: a stem, a domed yellow middle, a ring of petals each bent a little
white, yellow, stemm = mat("petal", "#fffaf0", 0.6), mat("mid", "#f2bf3d", 0.7, bump=0.6, scale=60), mat("stem", "#5b8a3c", 0.6)
for x, y, h, s in ((-1.5, -0.55, 0.55, 1.0), (-1.95, -0.2, 0.75, 0.9), (-1.25, -1.0, 0.34, 0.85), (2.35, 0.1, 0.7, 0.95), (1.55, -0.45, 0.42, 0.8), (-2.7, -0.4, 0.5, 0.9), (2.75, -0.5, 0.45, 0.9)):
    tilt = (random.uniform(0.35, 0.75), random.uniform(-0.3, 0.3), random.uniform(-0.4, 0.4))
    tube("st", [(x, y + 0.1, 0), (x + 0.02, y + 0.09, h * 0.5), (x, y + 0.02, h * 0.9), (x, y, h)], 0.011, stemm)
    e = empty((x, y, h), tilt)
    e.scale = (s, s, s)
    lathe("mid", [(0, 0.045), (0.03, 0.04), (0.055, 0.02), (0.06, 0)], yellow, e, 32)
    for i in range(14):
        a = 2 * math.pi * i / 14 + random.uniform(-0.06, 0.06)
        up = random.uniform(0.0, 0.05)
        vs, fs = [], []
        for j in range(6):
            q = j / 5
            r = 0.045 + 0.15 * q
            w = 0.03 * math.sin(math.pi * min(1, 0.18 + q * 0.78)) ** 0.7
            z = 0.012 + up * math.sin(q * 2.4)
            vs += [(r, -w, z), (r, 0, z - 0.006), (r, w, z)]
        for j in range(5):
            for c in range(2):
                b0 = j * 3 + c
                fs.append((b0, b0 + 1, b0 + 4, b0 + 3))
        me = bpy.data.meshes.new("p")
        me.from_pydata(vs, [], fs)
        o = link("p", me, white, e, rot=(0, 0, a))
        for f in o.data.polygons:
            f.use_smooth = True

# the valley, far off and out of focus
back = image_mat("valley", blurred("day", 2.2), glow=1.0)
sheet("back", 24, 10.3, back, None, (1.6, 13, -0.6), (math.radians(90), 0, 0), n=1)

sky("#bcd4f2", 0.55)
area((-5, -4, 6.5), (0, 0, 1), 2.2, 900, "#ffe2b8")
area((4, -5, 3), (0, 0, 1), 4, 120, "#cfe0ff")
area((2, 5, 5), (0, 0.5, 1.4), 2.5, 260, "#ffd9a0")
camera((-0.35, -8.0, 2.05), (0.2, 0, 1.36), 60, (0, -0.1, 1.1), 0.5)
render(OUT + "/stopwatch.png", 0.1)
