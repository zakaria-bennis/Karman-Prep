"""The full test: a desk by the window at dusk, the real quiz screen on the laptop, the working beside it.
MODE=day is a silver laptop with the quiz in light mode, MODE=night a black one with the quiz in dark mode."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

MODE = os.environ.get("MODE", "day")
NIGHT = MODE == "night"

fresh()
random.seed(4)
wood = mat("wood", "#a9683a", 0.42, bump=0.12, scale=3.2, vary=0.34, coat=0.25, stretch=(0.35, 5.5, 5.5))
frame = mat("frame", "#efe3cf", 0.6, bump=0.08, scale=14)
alu = mat("aluminium", "#2b2c34" if NIGHT else "#c9ccd6", 0.32, 0.9, bump=0.01, scale=200)
keym = mat("key", "#23242e", 0.55)
black = mat("black", "#0c0d14", 0.25, coat=0.6)
glaze = mat("glaze", "#2f5fa8", 0.22, coat=0.8, vary=0.12, scale=5, bump=0.02)
clay = mat("clay", "#ead9bd", 0.7, bump=0.15, scale=60)
tea = mat("tea", "#7a3d17", 0.08, coat=1.0)
yellow = mat("pencil", "#f2b134", 0.35, coat=0.5)
cut = mat("cut wood", "#e7c08d", 0.75, bump=0.2, scale=50)
lead = mat("lead", "#2b2b31", 0.4)
ferr = mat("ferrule", "#cfd3d8", 0.3, 1.0)
pink = mat("rubber", "#e8837f", 0.8)

# the desk: boards with a gap between them
for i in range(6):
    box("board", (9, 0.86, 0.12), wood, None, (random.uniform(-0.6, 0.6), -2.2 + i * 0.87, -0.06), r=0.012)

# the laptop
LX, LY = 0.05, 0.35
T = empty((LX, LY, 0), (0, 0, math.radians(5)))
box("base", (3.0, 2.02, 0.09), alu, T, (0, 0, 0.065), r=0.022, corner=0.12)
box("well", (2.62, 0.98, 0.01), keym, T, (0, 0.36, 0.108), r=0.004, corner=0.04)
cap = mat("cap", "#1b1c23" if NIGHT else "#3a3c4a", 0.6)
rows = [(14, 0), (14, 0.0), (13, 0.1), (12, 0.2)]
for j in range(5):
    y = 0.75 - j * 0.185
    if j < 4:
        n = 14
        for i in range(n):
            box("k", (0.162, 0.15, 0.022), cap, T, (-1.21 + i * 0.186, y, 0.12), r=0.008, corner=0.02, seg=2)
    else:
        for w, x in ((0.162, -1.21), (0.162, -1.024), (0.162, -0.838), (0.2, -0.63), (1.0, -0.0), (0.2, 0.63), (0.162, 0.838), (0.162, 1.024), (0.162, 1.208)):
            box("k", (w, 0.15, 0.022), cap, T, (x, y, 0.12), r=0.008, corner=0.02, seg=2)
box("pad", (1.05, 0.6, 0.006), mat("pad", "#24252c" if NIGHT else "#b9bdc9", 0.4, 0.7), T, (0, -0.55, 0.112), r=0.002, corner=0.05)
lid = empty((0, 1.0, 0.1), (math.radians(90 - 17), 0, 0), T)
box("lid", (3.0, 1.98, 0.05), alu, lid, (0, 1.0, -0.03), r=0.015, corner=0.12)
box("glass", (2.96, 1.94, 0.012), black, lid, (0, 1.0, 0.0), r=0.004, corner=0.11)
sheet("screen", 2.8, 1.75, image_mat("screen", HERE + f"/screen-{MODE}.webp", glow=1.3), lid, (0, 1.02, 0.0075), n=1)
h = lathe("hinge", [(0, -1.1), (0.05, -1.1), (0.05, 1.1), (0, 1.1)], keym, T, 24, (0, 1.0, 0.1), (0, math.radians(90), 0))

# scratch paper: two sheets, the top one with the working on it
page = image_mat("page", HERE + "/notes.webp", rough=0.85)
plain = mat("plain", "#f3ecd9", 0.9)
sheet("under", 1.42, 1.85, plain, None, (2.3, -0.4, 0.006), (0, 0, math.radians(-19)), 0.1)
sheet("notes", 1.42, 1.85, page, None, (2.21, -0.47, 0.014), (0, 0, math.radians(-10)), 0.45)

# the pencil: six sides, a sharpened cone, the lead, a metal band and a rubber
P = empty((-0.55, -1.32, 0.05), (0, math.radians(90), math.radians(-9)))
def hexa(name, prof, m, seg=6):
    v, f = [], []
    k = len(prof)
    for s in range(seg):
        a = math.pi * 2 * s / seg
        v += [(r * math.cos(a), r * math.sin(a), z) for r, z in prof]
    for s in range(seg):
        t = (s + 1) % seg
        f += [(s * k + i, t * k + i, t * k + i + 1, s * k + i + 1) for i in range(k - 1)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(v, [], f)
    return link(name, me, m, P)
o = hexa("shaft", [(0.055, -0.62), (0.055, 0.72)], yellow)
b = o.modifiers.new("b", "BEVEL"); b.width, b.segments = 0.008, 3
lathe("cone", [(0.0545, -0.6), (0.016, -0.83)], cut, P, 48)
lathe("lead", [(0.0165, -0.828), (0.004, -0.9), (0, -0.903)], lead, P, 32)
lathe("ferrule", [(0.054, 0.7), (0.059, 0.71), (0.059, 0.74), (0.054, 0.75), (0.059, 0.76), (0.059, 0.8), (0.054, 0.81), (0.058, 0.82), (0.058, 0.87)], ferr, P, 48)
lathe("rubber", [(0.053, 0.86), (0.053, 0.97), (0.045, 0.995), (0, 1.0)], pink, P, 48)

# the mug: glazed, a bare clay foot, a handle, tea in it
G = empty((-2.2, 0.0, 0), (0, 0, math.radians(232)))
lathe("mug", [(0, 0.02), (0.33, 0.0), (0.37, 0.02), (0.4, 0.12), (0.425, 0.3), (0.43, 0.6), (0.425, 0.86), (0.435, 0.9), (0.42, 0.925), (0.395, 0.91), (0.385, 0.86), (0.385, 0.3), (0.3, 0.1), (0, 0.1)], glaze, G, 128)
lathe("foot", [(0.332, 0.0), (0.374, 0.018), (0.404, 0.12), (0.412, 0.175)], clay, G, 128)
lathe("tea", [(0, 0.76), (0.386, 0.76)], tea, G, 64)
tube("handle", [(0.4, 0, 0.76), (0.52, 0, 0.8), (0.69, 0, 0.72), (0.73, 0, 0.5), (0.65, 0, 0.3), (0.5, 0, 0.22), (0.4, 0, 0.26)], 0.055, glaze, G)

# two books under the window side, closed, with real page blocks
for i, (c, w, d, h, z, r) in enumerate((("#9c3b34", 1.35, 1.0, 0.2, 0.0, 12), ("#2f6b5b", 1.2, 0.9, 0.17, 0.2, 4))):
    e = empty((-2.55, 1.15, z), (0, 0, math.radians(r)))
    cov = mat("cover%d" % i, c, 0.65, bump=0.25, scale=70)
    box("back", (w, d, 0.02), cov, e, (0, 0, 0.012), r=0.006)
    box("front", (w, d, 0.02), cov, e, (0, 0, h - 0.012), r=0.006)
    box("spine", (w, 0.03, h), cov, e, (0, -d / 2 + 0.005, h / 2), r=0.012)
    box("pages", (w - 0.08, d - 0.06, h - 0.045), mat("pages%d" % i, "#f1e6cc", 0.9, bump=0.8, scale=5, stretch=(0.2, 0.2, 60)), e, (0, 0.01, h / 2), r=0.004)

# a plant on the sill side: a clay pot and leaves on stems
pot = empty((2.75, 1.5, 0))
lathe("pot", [(0, 0), (0.24, 0), (0.33, 0.42), (0.37, 0.42), (0.375, 0.54), (0.33, 0.54), (0.31, 0.48), (0, 0.46)], mat("terracotta", "#c06a42", 0.85, bump=0.2, scale=30, vary=0.12), pot, 96)
leafm = [mat("leaf%d" % i, c, 0.42, vary=0.15, scale=4) for i, c in enumerate(("#4f8a4a", "#6ba351", "#3b7346"))]
for i in range(26):
    a = random.uniform(0, 6.28)
    out, up = random.uniform(0.25, 0.72), random.uniform(0.75, 1.55)
    tip = (out * math.cos(a), out * math.sin(a) * 0.8, up)
    tube("s", [(0.08 * math.cos(a), 0.08 * math.sin(a), 0.45), (0.12 * math.cos(a), 0.1 * math.sin(a), 0.45 + (up - 0.45) * 0.6), (tip[0] * 0.75, tip[1] * 0.75, up * 0.97), tip], 0.011, leafm[2], pot)
    vs, fs, ln, wd = [], [], random.uniform(0.3, 0.44), random.uniform(0.1, 0.15)
    for j in range(9):
        q = j / 8
        w = wd * math.sin(math.pi * q ** 0.75) * (1 - 0.25 * q)
        droop = -0.35 * ln * q * q
        vs += [(q * ln, -w, droop + w * 0.35), (q * ln, 0, droop), (q * ln, w, droop + w * 0.35)]
    for j in range(8):
        for c in range(2):
            k = j * 3 + c
            fs.append((k, k + 1, k + 4, k + 3))
    me = bpy.data.meshes.new("leaf")
    me.from_pydata(vs, [], fs)
    o = link("leaf", me, random.choice(leafm), pot, tip, (random.uniform(-0.4, 0.4), random.uniform(-0.45, 0.2), a))
    for f in o.data.polygons:
        f.use_smooth = True

# the window: sill, side posts, one upright and one cross bar, the valley behind the glass
box("sill", (9, 0.5, 0.14), frame, None, (0, 3.2, 0.22), r=0.03)
box("wall", (9, 0.2, 0.5), frame, None, (0, 3.35, -0.05), r=0.01)
for x in (-3.55, -0.0, 3.55):
    box("post", (0.17, 0.16, 5), frame, None, (x, 3.35, 2.7), r=0.025)
box("bar", (9, 0.12, 0.13), frame, None, (0, 3.36, 2.75), r=0.02)
sheet("back", 17, 7.3, image_mat("valley", blurred("dusk", 2.6), glow=1.7), None, (1.9, 8.5, -1.25), (math.radians(90), 0, 0), n=1)

sky("#7d6bb0", 0.35)
area((-1.5, 5.5, 4.2), (0, 0, 0.3), 3.2, 420, "#ffab6b")  # the low sun through the window
area((-4.2, -2.6, 4.2), (0, 0, 0.2), 1.6, 300, "#ffd9a6")  # a lamp out of the picture
area((4.5, -4, 4), (0.5, 0, 0.3), 4, 110, "#c5c2ff")
camera((0.3, -7.5, 3.55), (0.1, 0.3, 0.86), 50, (0.05, 0.8, 0.9), 2.0)
render(OUT + f"/desk-{MODE}.png", 0.1)
