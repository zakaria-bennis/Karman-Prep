"""The village in deep snow: thatched farmhouses in a hollow of the snow country of Honshu, their windows lit, while it snows. Houses, firs, fences and land are made in code; public/places/snow-village/CREDITS.md names the scans and skies.

    python scripts/dev/places/assets.py 2k snow_field_aerial snow_03
    python scripts/dev/places/assets.py 4k snow_02 kloofendal_overcast_puresky; python scripts/dev/places/assets.py 2k kloofendal_48d_partly_cloudy_puresky
    for l in day night; do python scripts/dev/snow-village-scene.py $l /tmp/sv/$l.exr 1920 1200 64; done
"""
import importlib
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
kit.start()
w, t, b = (importlib.import_module(f"winter-{k}") for k in ("kit", "trees", "houses"))
bpy, rng = kit.bpy, kit.rng
EYE, PITCH, HALF = 2.0, -7.9, 18.0
fine = 1.0 if width > 1200 else 0.5
r = np.random.default_rng(31)
swell = w.relief("snow_field_aerial")
smooth = w.gaussian_filter(swell, 9, mode="wrap")
bend = lambda y, at: np.interp(y, *zip(*at))  # noqa: E731


# ---- the land: we stand high on a slope; the village lies in the hollow two hundred metres off, and the woods begin behind it
def road(y):
    return bend(y, ((0, 60), (60, 34), (110, 12), (140, 1), (158, -3.0), (180, -4.5), (205, 2.0), (235, 4.0), (280, -9), (350, -34), (450, -60), (900, -60)))


def terrain(x, y):
    y = np.asarray(y, "f8")
    z = bend(y, ((0, 0), (20, -7), (60, -23), (110, -38), (150, -45), (200, -48), (250, -48), (300, -44), (370, -33), (530, -4), (830, 38), (1230, 60), (2000, 66)))
    away = np.clip((y - 260) / 300, 0, 1)
    z = z + away * (26 * w.lay(smooth, x, y, 900, 0.3) + 0.05 * np.abs(x) - 16 * np.exp(-(((x + 90) / 150) ** 2)))
    z = z + 1.5 * w.lay(smooth, x + 40, y, 85, 0.5) + 0.13 * w.lay(smooth, x, y, 19, 1.2) + 0.05 * w.lay(swell, x, y, 5.0) * np.clip(2 - y / 60, 0, 1)
    return z + 0.004 * np.abs(x) ** 1.5 * np.exp(-(((y - 220) / 90) ** 2))


zero = float(terrain(np.array([0.0]), np.array([0.0]))[0])


def walked(x, y):
    """The ways people have dug and trodden, from every door to the road: 1 in the middle of one."""
    much = np.zeros(np.broadcast(x, y).shape)
    for a, c, turn, *_ in houses:
        hit = min(np.arange(c - 26, c + 1, 2.0), key=lambda s: abs(road(s) - a) + 0.9 * abs(s - (c - 8)))
        p0, p1 = np.array([a, c - 4.0]), np.array([float(road(hit)), hit])
        d = p1 - p0
        t_ = np.clip(((x - p0[0]) * d[0] + (y - p0[1]) * d[1]) / (d @ d), 0, 1)
        sway = 0.7 * np.sin(t_ * 5 + a)
        away = np.hypot(x - p0[0] - t_ * d[0] - sway * d[1] / np.linalg.norm(d), y - p0[1] - t_ * d[1] + sway * d[0] / np.linalg.norm(d))
        much = np.maximum(much, np.exp(-((away / 0.95) ** 4)))
    return much


def land(x, y):
    d = (x - road(y)) / 1.9
    cut = np.clip((400 - np.asarray(y)) / 40, 0, 1)
    return terrain(x, y) - zero - 0.75 * cut * np.exp(-(d**4)) + (0.42 + 0.25 * w.lay(swell, x, y, 7.0)) * cut * np.exp(-(((np.abs(d) - 1.40) / 0.36) ** 2))


# ---- the houses, set by hand: x, y, turn, kind, size
materials = [b.wood("burnt", (0.020, 0.014, 0.011), (0.105, 0.075, 0.055)), b.plaster(), b.wood("shutters", (0.030, 0.026, 0.022), (0.090, 0.075, 0.060)), b.wood("frames", (0.045, 0.035, 0.028), (0.110, 0.085, 0.065)), b.pane(*((0.9, 0.90) if light == "day" else (7.0, 0.5))), b.thick_snow(), b.straw()]
grey = [b.wood("silver", (0.050, 0.042, 0.036), (0.190, 0.165, 0.140)), *materials[1:]]
SORTS = ((11, 14), (14, 18), (8, 10), (10, 13), (7, 9), (15, 19))  # how long; no two are built alike


fruit, lamp = w.Paint("persimmon"), w.Paint("lantern")
fruit.set(**{"Base Color": (0.42, 0.105, 0.018, 1), "Roughness": 0.45})
lamp.set(**{"Base Color": (0.75, 0.60, 0.42, 1), "Emission Color": (1.0, 0.52, 0.20, 1), "Emission Strength": 0.9 if light == "day" else 1.8})
goods = [grey[0], b.wood("split", (0.16, 0.10, 0.055), (0.42, 0.29, 0.17)), lamp.m, fruit.m, materials[4], materials[5]]


barn = [grey[0], grey[0], *grey[2:]]
woods = [[b.wood(f"wall{k}", dark, pale), *materials[1:]] for k, (dark, pale) in enumerate((((0.045, 0.020, 0.012), (0.170, 0.085, 0.050)), ((0.060, 0.045, 0.030), (0.260, 0.190, 0.120)), ((0.035, 0.034, 0.033), (0.130, 0.125, 0.120))))] + [materials, grey]
store = [b.wood("tarred", (0.030, 0.029, 0.028), (0.085, 0.082, 0.078)), *materials[1:]]
SORT = {1: "barn", 2: "store", 5: "barn", 7: "store", 8: "barn", 12: "barn", 13: "store", 16: "barn"}


def built(k, sort):
    """A farmhouse, or what stands beside one: a board barn, lower and flatter, or a tall white storehouse. Snow stays on those."""
    long, what = r.uniform(*SORTS[sort]), SORT.get(k) if k < 17 else r.choice(np.array([None, None, "barn", "barn", "store"], dtype=object))
    if what:
        long = r.uniform(7, 12) if what == "barn" else r.uniform(5.5, 7.5)
        broad, low = long * r.uniform(0.55, 0.75), r.uniform(2.4, 3.2) if what == "barn" else r.uniform(4.2, 5.2)
        house = b.thatched(f"house{k}", 100 + k, (barn if r.uniform() < 0.5 else [woods[int(r.integers(0, 3))][0]] * 2 + grey[2:]) if what == "barn" else store, long, broad, low, r.uniform(32, 42), r.uniform(0.75, 1.10), 1 if what == "barn" and broad > 6.5 else 0, 4.0)
    else:
        broad, low = np.clip(long * r.uniform(0.55, 0.75), 6.0, 11), r.uniform(2.4, 3.4)
        house = b.thatched(f"house{k}", 100 + k, woods[int(r.integers(0, 5))], long, broad, low, r.uniform(50, 61), r.uniform(0.55, 0.95), 2 if long < 10.5 else 3, r.choice((0.9, 1.6, 3.0, 3.6, 4.0, 4.0)))
    return house, long / 2, broad, not what, b.yard(f"yard{k}", 300 + k, goods, long, broad, low, not what)


houses = [(-15.0, 60, 1.25, 0, 1.0), (12.5, 66, 1.95, 3, 1.0), (-27, 80, 1.05, 2, 1.0), (-5.5, 88, 1.40, 1, 1.0), (26, 86, 2.05, 5, 1.0), (13, 106, 1.55, 0, 1.0), (-22, 108, 1.80, 3, 1.0), (40, 114, 1.75, 4, 1.0), (-43, 100, 0.55, 4, 1.0),
          (-4, 131, 1.35, 2, 1.0), (28, 137, 1.10, 1, 1.0), (-34, 138, 1.65, 0, 1.0), (-54, 132, 1.0, 2, 1.0), (10, 160, 2.10, 3, 1.0), (50, 150, 1.2, 0, 1.0), (-15, 168, 1.45, 5, 1.0), (-62, 170, 0.5, 4, 1.0)]  # fmt: skip
houses = [(x, y + 130, 1.45 + 0.4 * (turn - 1.45), *rest) for x, y, turn, *rest in houses]  # most of them look down the valley
for _ in range(4000):  # and the rest of the village, wherever there is room beside a lane
    y = r.uniform(178, 390)
    x = r.uniform(-0.30, 0.30) * y
    if len(houses) < 40 and abs(x - road(y)) > 8 and min(math.hypot(x - a, y - c) for a, c, *_ in houses) > 15.5:
        houses.append((x, y, (1.45 + r.uniform(-0.25, 0.25) if r.uniform() < 0.8 else r.uniform(-0.15, 0.15)), int(r.choice((0, 0, 1, 2, 3, 3, 4, 5))), 1.0))
smoke, fronts = [], []
for n, (x, y, turn, k, size) in enumerate(houses):
    o, ahead, broad, lives, farm = built(n, k)
    fronts.append((ahead, broad, lives))
    z = float(land(np.array([x]), np.array([y]))[0]) - 0.25
    w.stand(o, x, y, z, size, turn)
    w.stand(farm, x, y, z, size, turn)
    if pipe := b.PIPES.get(f"yard{n}"):
        smoke.append((x + pipe[0] * math.cos(turn) - pipe[1] * math.sin(turn), y + pipe[0] * math.sin(turn) + pipe[1] * math.cos(turn), z + pipe[2]))
print("SMOKE", " ".join(f"({a:.1f},{c:.1f},{d - EYE:.1f})" for a, c, d in smoke), flush=True)


def village(x, y, more=0.0):
    """How near a house a spot is: 1 inside, 0 well away."""
    much = np.zeros_like(np.asarray(x, "f8"))
    for a, c, _, k, size in houses:
        much = np.maximum(much, np.clip((8.5 + more - np.hypot(x - a, y - c)) / 2.5, 0, 1))
    return much


y, across = np.meshgrid(np.geomspace(12, 2600, int(2600 * fine)), np.linspace(-1, 1, int(1300 * fine)), indexing="ij")
x = across * (y * 0.40 + 2.0)
z = land(x, y)
ring = np.zeros_like(x)
for a, c, _, k, size in houses:  # snow slid from the roofs lies along the walls, and it is trodden before the doors
    ring = np.maximum(ring, np.exp(-(((np.hypot(x - a, y - c) - 7.4) / 1.3) ** 2)))
ways = walked(x, y)
z = z + 0.40 * ring * (0.6 + 0.8 * w.lay(smooth, x, y, 9, 0.0)) * (1 - ways) - 0.62 * ways + 0.22 * np.exp(-(((ways - 0.35) / 0.22) ** 2)) * (ways > 0.02)
floor = w.sheet("floor", x, y, z, [("trodden", np.exp(-(((x - road(y)) / 1.5) ** 4)) * (y < 385) + ways)])
p = w.Paint("floor")
w.snow_paint(p)
where = p.node("ShaderNodeNewGeometry").outputs["Position"]
steps = p.node("ShaderNodeTexVoronoi", where, None, 2.6, feature="SMOOTH_F1").outputs[0]
crumb = p.node("ShaderNodeTexNoise", where, None, 26.0, 7.0, 0.68).outputs[0]
p.set(Normal=p.bump(p.sum("MULTIPLY", steps, p.number("trodden")), 0.34, 1.0, p.bump(crumb, 0.012, 0.8, p.bump(p.scan("snow_03", "height", 1.3, 0.7), 0.02, 0.9))))
floor.data.materials.append(p.m)

# ---- the woods: dense behind, a few old firs among the houses, two close to us
near = [t.grown_fir(211 + 7 * i, 14, load, full, 1.0 if fine == 1 else 0.6, lost=0.78 if i in (4, 8) else 1.0) for i, (load, full) in enumerate(((0.9, 1.25), (0.6, 1.5), (1.1, 1.1), (0.5, 1.35), (0.85, 1.6), (0.75, 1.0), (1.2, 0.8), (0.35, 0.7), (0.95, 1.4)))]
cedar = [t.grown_fir(401 + 7 * i, 17, load, full, 0.6 if fine == 1 else 0.35, lost=lost, green=green) for i, (load, full, lost, green) in enumerate(((0.55, 0.85, 1, (0.022, 0.030, 0.016)), (0.35, 0.70, 1, (0.030, 0.034, 0.016)), (0.75, 0.95, 1, (0.018, 0.030, 0.018)), (0.25, 0.80, 0.86, (0.034, 0.032, 0.016)), (0.60, 0.62, 1, (0.024, 0.032, 0.020)), (0.45, 1.05, 0.93, (0.020, 0.026, 0.014))))]
far = t.grown_firs(0.22, 0.45)
beech = [t.bare_tree(k, tall, 1, frost, spread, 0.12, bark, stout=0.8, foot=0.22, limb=0.8) for k, tall, frost, spread, bark in ((91, 13, 0.30, 0.75, (0.200, 0.150, 0.115)), (92, 11, 0.55, 0.9, (0.150, 0.118, 0.098)), (93, 15, 0.20, 0.65, (0.235, 0.165, 0.115)), (94, 9, 0.75, 1.0, (0.165, 0.135, 0.115)), (95, 12, 0.40, 0.85, (0.120, 0.090, 0.075)))]
patchy = w.soft((512, 512), (16, 6, 2), 4)
kinds = w.soft((512, 512), (26, 9), 17)


def wood(x, y, z):
    clump = w.map_coordinates(patchy, [y / 9 % 512, x / 9 % 512], order=1, mode="grid-wrap")
    edge = 372 + 50 * w.map_coordinates(patchy, [x / 3.1 % 512, 0 * x + 9], order=1, mode="grid-wrap")
    clearing = np.exp(-(((x + 75) / 50) ** 2) - ((y - 470) / 80) ** 2)
    return np.clip(np.where((y > edge) | (np.abs(x) > 34 + 0.17 * y), 0.95 + 0.25 * clump - 1.3 * clearing, 0), 0, 0.97) * (1 - village(x, y, 3.0))


def dark(x, y):
    """Where cedars were planted, in blocks with quite a hard edge, most of them low on the hill; 0 where the old bare wood is."""
    v = w.map_coordinates(kinds, [y / 7 % 512, x / 4.5 % 512], order=1, mode="grid-wrap") + 0.55 - np.clip((y - 420) / 700, 0, 1) * 0.9
    return np.clip(v * 7, 0.03, 0.97)


t.grow("wood", [*cedar, *near[:3]], [3, 3, 3, 2, 2, 2, 1, 1, 1], land, EYE, 150, 460, 4.6, 0.55, 1.7, lambda x, y, z: wood(x, y, z) * dark(x, y), HALF)
t.grow("beyond", [*cedar, *far], [2] * 6 + [1] * 6, land, EYE, 460, 2300, 6.0, 0.6, 1.7, lambda x, y, z: np.clip(wood(x, y, z) * 1.1, 0, 0.95) * dark(x, y), HALF)
t.grow("beech", beech, [1] * 5, land, EYE, 150, 2300, 6.4, 0.6, 1.4, lambda x, y, z: 0.85 * wood(x, y, z) * (1 - dark(x, y)), HALF)
# down the slope before us: thickets at both sides, young firs here and there between
t.grow("slope", [*near, *beech], [1] * 9 + [2] * 5, land, EYE, 122, 178, 4.2, 0.35, 1.2, lambda x, y, z: np.where(np.abs(x) > 0.17 * y + 4, np.clip(0.35 + w.map_coordinates(patchy, [y / 5 % 512, x / 5 % 512], order=1, mode="grid-wrap"), 0, 0.8), 0.0), HALF)
t.grow("young", near, [1] * 9, land, EYE, 90, 175, 5.0, 0.10, 0.35, lambda x, y, z: np.clip(0.8 * w.map_coordinates(patchy, [y / 4 % 512 + 90, x / 4 % 512], order=1, mode="grid-wrap") - 0.25, 0, 0.5), HALF)
for x, y, k, size in ((-31, 60, 2, 1.0), (31, 72, 0, 1.25), (2.5, 82, 5, 0.8), (-15, 101, 2, 1.3), (30, 104, 3, 1.1), (4, 120, 0, 1.3), (-37, 122, 3, 1.4), (19, 128, 2, 1.0)):
    y += 130
    w.stand((cedar[k] if k < 6 and (x * 7 + y) % 3 > 1 else near[k]), x, y, float(land(np.array([x]), np.array([y]))[0]) - 0.3, size, r.uniform(0, 6.3))
bare = [t.bare_tree(k, tall, 1, 0.8, 0.9, 0.3, stout=0.8) for k, tall in ((5, 9), (8, 11), (14, 7))]
for x, y, k, size in ((-3.2, 66, 0, 1.0), (17.5, 82, 1, 0.9), (-33.5, 92, 2, 1.1), (3.5, 103, 1, 0.9), (-13, 124, 0, 1.0), (37, 102, 2, 1.1), (19, 60, 2, 0.8)):
    y += 130
    w.stand(bare[k], x, y, float(land(np.array([x]), np.array([y]))[0]), size, r.uniform(0, 6.3))


# ---- what the lamps do to the snow: a lantern at some doors, and the glow that falls out of the windows; no two alike
def bulb(kind, at, watts, colour, size, turn=None, seen=0.0, kind_of="post"):
    data = bpy.data.lights.new("lamp", kind)
    data.energy, data.color = watts, colour
    if kind == "POINT":
        data.shadow_soft_size = size
    else:
        data.shape, data.size, data.size_y, data.spread = "RECTANGLE", size, 1.3, math.radians(150)
    o = bpy.data.objects.new("lamp", data)
    o.location = (at[0], at[1], at[2] - (0.36 if seen else 0))
    o.visible_camera = False
    if turn is not None:  # it looks out of the gable, a little down
        o.rotation_euler = (math.radians(62), 0, turn + math.pi / 2)
    bpy.context.scene.collection.objects.link(o)
    if seen:  # the lantern itself, under its hat of snow
        lantern = b.House(1)
        lantern.box((-0.12, -0.12, -0.17), (0.12, 0.12, 0.17), 2)
        lantern.box((-0.18, -0.18, 0.17), (0.18, 0.18, 0.21), 0)
        lantern.box((-0.17, -0.17, 0.21), (0.17, 0.17, 0.32), 5)
        if kind_of == "post":
            lantern.box((-0.05, -0.05, -3.0), (0.05, 0.05, -0.17), 0)
        else:  # an arm from the pole
            lantern.box((-0.03, -0.03, 0.28), (0.95, 0.03, 0.34), 0)
        w.stand(lantern.object("lantern", goods), *at)


if light == "night":
    for (x, y, turn, *_), (ahead, broad, lives) in zip(houses, fronts):
        much, warm = r.uniform(), (1.0, r.uniform(0.46, 0.62), r.uniform(0.15, 0.30))
        out_ = np.array([-math.cos(turn), -math.sin(turn)])
        side = np.array([-out_[1], out_[0]])
        ground = lambda q: float(land(np.array([q[0]]), np.array([q[1]]))[0])  # noqa: E731
        if lives:
            q = np.array([x, y]) + out_ * (ahead + 0.8)
            bulb("AREA", (*q, ground(q) + 3.1), 40 + 520 * much**2, warm, 0.7 * broad, turn)
        if lives and r.uniform() < 0.5:
            q = np.array([x, y]) + out_ * (ahead + 0.8) + side * r.choice((-1.2, 1.2))
            bulb("POINT", (*q, ground(q) + 2.1), 25 + 90 * r.uniform() ** 2, warm, 0.1, None, 1.0)


# ---- a rail fence along the road, half buried, every rail with its own snow
h = b.House(77)
y = 145.0
while y < 188:
    x, xx = road(y) - 2.7, road(y + 2.5) - 2.7
    z, zz = (float(land(np.array([q]), np.array([s]))[0]) for q, s in ((x, y), (xx, y + 2.5)))
    tall = r.uniform(0.75, 1.0)
    h.box((x - 0.06, y - 0.06, z - 0.5), (x + 0.06, y + 0.06, z + tall), 0)
    h.box((x - 0.075, y - 0.075, z + tall), (x + 0.075, y + 0.075, z + tall + 0.12), 5)
    for up in (0.32, 0.66):
        if r.uniform() < 0.93:
            for lift, thick, m in ((0.0, 0.05, 0), (0.05, 0.035, 5)):
                c = np.array([[x, y, z + up + lift], [xx, y + 2.5, zz + up + lift + r.normal(0, 0.03)]])
                v = np.concatenate([c + [a, 0, d] for a, d in ((-0.04, -thick), (0.04, -thick), (0.04, thick), (-0.04, thick))])
                h.quads(v, [(0, 1, 3, 2), (2, 3, 5, 4), (4, 5, 7, 6), (6, 7, 1, 0)], m)
    y += 2.5
bpy.context.scene.collection.objects.link(h.object("fence", grey))

# ---- what lies about a farm, under the snow: carts, barrels, bushes, a heap of straw, and racks where rice hung in autumn
u, v = np.meshgrid(np.linspace(0, math.tau, 26), np.linspace(0, 1, 12), indexing="ij")
lumps = []
for k in range(6):
    a = r.uniform(0.6, 1.7, 2)
    wave = 1 + 0.16 * np.sin(u * 2 + k) + 0.10 * np.sin(u * 3 + 2 * k)
    o = w.sheet(f"lump{k}", a[0] * v * wave * np.cos(u), a[1] * v * wave * np.sin(u), r.uniform(0.5, 1.1) * (1 - v**2.6) ** 0.8 - 0.1)
    o.data.materials.append(materials[5])
    bpy.context.scene.collection.objects.unlink(o)
    lumps.append(o)
for a, c, turn, k, _ in houses:
    for _ in range(int(r.integers(2, 6))):
        q, far_ = r.uniform(0, 6.3), r.uniform(6.8, 11)
        x, y = a + far_ * math.cos(q), c + 0.8 * far_ * math.sin(q)
        if abs(x - road(y)) > 2.6 and walked(np.array([x]), np.array([y]))[0] < 0.05:
            w.stand(lumps[int(r.integers(0, 6))], x, y, float(land(np.array([x]), np.array([y]))[0]) - 0.05, r.uniform(0.5, 1.25), q)
for x0, y0, turn in ((-4.5, 177, 0.5), (19, 183, -0.4), (-32, 200, 0.9), (30, 262, 0.3), (-20, 288, 1.1)):
    rack = b.House(int(y0))
    for k in range(5):
        rack.box((k * 1.8 - 0.05, -0.05, -0.6), (k * 1.8 + 0.05, 0.05, 2.3), 0)
    for z_ in (0.7, 1.4, 2.1):
        rack.box((-0.3, -0.045, z_), (7.6, 0.045, z_ + 0.08), 0)
        rack.box((-0.3, -0.05, z_ + 0.08), (7.6, 0.05, z_ + 0.08 + r.uniform(0.04, 0.12)), 5)
    w.stand(rack.object("rack", grey), x0, y0, float(land(np.array([x0]), np.array([y0]))[0]), 1.0, turn)

# ---- the wire that brings the light: crooked poles along the road, and what hangs between them
tops = []
for y in (152.0, 177.0, 203.0, 229.0, 256.0, 282.0, 310.0, 338.0):
    x = road(y) + 3.4
    z = float(land(np.array([x]), np.array([y]))[0])
    pole = b.House(int(y))
    pole.box((-0.11, -0.11, -1), (0.11, 0.11, 7.6), 0)
    pole.box((-0.75, -0.06, 6.9), (0.75, 0.06, 7.02), 0)
    pole.box((-0.75, -0.07, 7.02), (0.75, 0.07, 7.09), 5)
    w.stand(pole.object("pole", grey), x, y, z, 1.0, r.normal(0.1, 0.1), tuple(r.normal(0, 0.03, 2)))
    if light == "night":  # under every second one a lamp, and its circle on the snow
        bulb("POINT", (x - 0.9, y, z + 5.6), 190 + 420 * r.uniform(), (1.0, r.uniform(0.52, 0.66), 0.28), 0.16, None, 1.0, "arm")
    tops.append(np.array([x, y, z + 7.05]))
wires = []
for p0, p1 in zip(tops, tops[1:]):
    for side in (-0.68, 0.0, 0.68):
        q = np.linspace(0, 1, 24)[:, None]
        wires.append(p0 * (1 - q) + p1 * q + [side, 0, 0] - np.array([0, 0, 1]) * 2.6 * q * (1 - q))
data = bpy.data.hair_curves.new("wires")
data.add_curves([24] * len(wires))
data.attributes["position"].data.foreach_set("vector", np.concatenate(wires).astype("f4").ravel())
data.attributes.new("radius", "FLOAT", "POINT").data.foreach_set("value", np.full(24 * len(wires), 0.022, "f4"))
data.materials.append(grey[0])
bpy.context.scene.collection.objects.link(bpy.data.objects.new("wires", data))

# the evening: it snows, the clouds hold the last blue of the day. The morning after: sun low from the left through a broken sky
if light == "night":
    kit.sky("kloofendal_overcast_puresky", 40, 40, 0.10, (0.75, 0.88, 1.0), 0.150)
    w.one_sun(1.5)
    w.deepen_sky(1.0, 1.0, (0.60, 0.74, 1.08))
    last = bpy.data.lights.new("afterglow", "SUN")  # where the sun went the cloud is a little lighter still
    last.energy, last.angle, last.color = 0.055, math.radians(70), (0.80, 0.72, 1.0)
    o = bpy.data.objects.new("afterglow", last)
    o.rotation_euler = (math.radians(62), 0, math.radians(75) + math.pi)
    bpy.context.scene.collection.objects.link(o)
    w.air(5200, (0.040, 0.059, 0.092))
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", 66, 19, 3.4, (1, 0.80, 0.56), 0.42)
    w.one_sun(2.0)
    w.deepen_sky(0.75, 1.15, (0.95, 0.99, 1.06))
    w.air(14000, (0.42, 0.52, 0.70), (0.95, 0.80, 0.62), 60)
bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
