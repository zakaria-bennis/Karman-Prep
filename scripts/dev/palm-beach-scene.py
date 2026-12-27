"""The palm beach from above: coconut palms lean out over pale sand, their shadows across it and across clear turquoise
water. The water is real, filmed from straight above (palm-beach-film.py lays it in); sand, palms and shadows are ours.

    A=scripts/dev/places/assets.py
    python $A 8k kloofendal_48d_partly_cloudy_puresky
    python $A 4k coast_sand_02 damp_beach_sand aerial_beach_01 palm_bark
    python $A 2k searsia_lucida grass_medium_01 grass_medium_02 dead_tree_trunk namaqualand_boulder_02 namaqualand_boulder_03 namaqualand_boulder_04 namaqualand_boulder_06 boulder_01
    for l in day night; do python scripts/dev/palm-beach-scene.py $l /tmp/palms/$l.exr 2560 1600 192; done
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import coasts_land as land  # noqa: E402
import scene_kit as kit  # noqa: E402

more = importlib.import_module("heights-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 62.0, -90.0, 27.0
WIDE = EYE * math.tan(math.radians(HALF))  # half the picture, in metres on the sand
HIGH = WIDE * 0.625
scene = kit.start()
rng = np.random.default_rng(7)
UP = np.array([0.0, 0.0, 1.0])


def mesh(name, quads, material, **fields):
    q = np.asarray(quads, "f4").reshape(-1, 3)
    m = bpy.data.meshes.new(name)
    m.vertices.add(len(q))
    m.vertices.foreach_set("co", q.ravel())
    m.loops.add(len(q))
    m.loops.foreach_set("vertex_index", np.arange(len(q), dtype="i4"))
    m.polygons.add(len(q) // 4)
    m.polygons.foreach_set("loop_start", np.arange(0, len(q), 4, dtype="i4"))
    for key, values in fields.items():
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.repeat(np.asarray(values, "f4"), 4))
    m.materials.append(material)
    m.update(calc_edges=True)
    return bpy.data.objects.new(name, m)


# ---- the ground: one gentle beach, the sea above in the picture. Its surface under the film is only there for shadows
SHORE = -0.42 * HIGH  # about where the highest wave ends


def ground(x, y):
    back = np.maximum(SHORE - y, 0)
    return 0.045 * back + 0.10 * land.roll(x, y, 31) * np.clip(back / 6, 0, 1) + 0.035 * land.roll(x, y, 7) * np.clip(back / 3, 0, 1) + 0.012 * land.roll(x, y, 1.7) * np.clip(back / 2, 0, 1)


X, Y = np.meshgrid(np.linspace(-WIDE * 1.5, WIDE * 1.5, 1600), np.linspace(-HIGH * 1.8, HIGH * 1.6, 1200))
beach = land.sheet("sand", X, Y, ground(X, Y) - 0.12 * np.clip((SHORE + 3.6 - Y) / 0.8, 0, 1) * ((Y > -HIGH - 1.2) & (np.abs(X) < WIDE + 1.2)), back=np.clip((SHORE - Y) / 20, 0, 1))


def trodden(x, y):
    """The dry sand as people leave it: thousands of old prints, softened by wind and thickest where one walks, and the
    trails of a few who came by this morning. In metres; the grid is 2.5 cm."""
    r = np.random.default_rng(3)
    step = x[0, 1] - x[0, 0]
    z = np.zeros(x.shape, "f4")

    def press(px, py, way, deep, soft, long=0.27):
        c, d = (px - x[0, 0]) / step, (py - y[0, 0]) / step
        n = int(0.42 / step)
        i, j = int(round(c)), int(round(d))
        if not (n < i < x.shape[1] - n and n < j < x.shape[0] - n):
            return
        v, u = np.mgrid[-n : n + 1, -n : n + 1] * step
        a, b = u * math.cos(way) + v * math.sin(way), -u * math.sin(way) + v * math.cos(way)
        q = np.sqrt((a / (long / 2)) ** 2 + (b / (0.062 + 0.022 * soft)) ** 2)  # dry sand falls in: an old print is a round hollow
        pit = -1 / (1 + np.exp((q - 1) * 5.5 / soft)) + 0.30 * np.exp(-(((q - 1.5) / (0.35 * soft)) ** 2)) * (1 - 0.6 * np.clip(a / 0.1, -1, 1))
        z[j - n : j + n + 1, i - n : i + n + 1] += (deep * pit).astype("f4")

    low_ = -HIGH
    for _ in range(5200):
        px, py = r.uniform(-WIDE - 1, WIDE + 1), low_ - 1 + (SHORE - low_ - 0.6) * r.beta(1.5, 1.9)
        busy = 0.45 + 0.9 * float(land.roll(np.array([px]), np.array([py * 2.5]), 14)[0])
        if r.uniform() < busy:
            press(px, py, r.normal(0, 0.55) + math.pi * (r.uniform() < 0.5), r.uniform(0.012, 0.050) * r.uniform(0.4, 1), r.uniform(1.1, 2.0), r.uniform(0.24, 0.34))
    walks = ((-33, SHORE - 2.4, 0.02, 0.04, 1.0), (33, SHORE - 3.3, 3.1, 0.05, 1.0), (-33, SHORE - 3.0, 0.0, 0.04, 0.72), (9, low_ - 1, 1.9, 0.07, 0.95), (-33, SHORE - 6.8, -0.03, 0.05, 1.05),
             (-12, low_ - 1, 1.1, 0.06, 1.0), (33, SHORE - 7.9, 3.25, 0.05, 1.0), (24, low_ - 1, 2.4, 0.05, 0.8), (33, SHORE - 5.2, 3.0, 0.04, 1.05))  # fmt: skip
    for px, py, way, turn, small in walks:
        side = 1
        for _ in range(120):
            way += r.normal(0, turn)
            px, py = px + math.cos(way) * 0.68 * small, py + math.sin(way) * 0.68 * small
            press(px - math.sin(way) * 0.09 * side, py + math.cos(way) * 0.09 * side, way + 0.12 * side, r.uniform(0.032, 0.052), 1.0, 0.28 * small)
            side = -side
    reach = 1.3 + 1.0 * np.abs(np.sin(x / 6.1 + 1.5 * land.roll(x, 0 * x, 19))) + 0.5 * land.roll(x, 0 * x + 4, 5)
    away = np.clip((SHORE - reach - y) / 1.8, 0, 1) ** 1.5  # the last high wash has smoothed what lay lower
    return z * away + 0.006 * land.roll(x, y, 0.55) * away


FX, FY = np.meshgrid(np.arange(-WIDE - 1.4, WIDE + 1.4, 0.025), np.arange(-HIGH - 1.4, SHORE + 4.0, 0.025))
trod = land.sheet("trodden sand", FX, FY, ground(FX, FY) + trodden(FX, FY) + 0.002, back=np.clip((SHORE - FY) / 20, 0, 1))
trod.pass_index = 1
beach.pass_index = 1
p = land.Paint("sand")
sand = p.mix(0.5, p.tone(p.scan("damp_beach_sand", "diff", 3.1, 1.0), 0.8, 1.55), p.tone(p.scan("coast_sand_02", "diff", 11, 0.4), 0.8, 1.45))
sand = p.mix(0.35, sand, (0.72, 0.60, 0.44))
marks = p.mix(0.5, p.scan("coast_sand_02", "disp", 11, 0.4), p.scan("aerial_beach_01", "disp", 23, 1.3))
sand = p.mix(1.0, sand, p.mix(p.ramp(marks, 0.25, 0.75), (0.86, 0.84, 0.81), (1.06, 1.05, 1.03)), "MULTIPLY")
p.bump(p.sum("ADD", p.scan("damp_beach_sand", "disp", 3.1, 1.0), marks), 0.05, 0.7)
done = p.finish(sand, 0.9)
beach.data.materials.append(done), trod.data.materials.append(done)


# ---- coconut palms: a ringed stem that leans to the light, and feathers of a hundred narrow leaflets
leaf, bark, nut = land.Paint("palm leaf"), land.Paint("palm stem"), land.Paint("coconut")
own, age = leaf.number("own"), leaf.number("age")
fresh = leaf.mix(own, (0.050, 0.110, 0.018), (0.135, 0.215, 0.045))
c = leaf.mix(leaf.ramp(age, 0.55, 0.85), fresh, (0.30, 0.25, 0.075))
c = leaf.mix(leaf.ramp(age, 0.90, 1.0), c, (0.20, 0.125, 0.060))
leaf.finish(c, 0.38)
N, L = leaf.t.nodes, leaf.t.links.new
through, both = N.new("ShaderNodeBsdfTranslucent"), N.new("ShaderNodeMixShader")
both.inputs[0].default_value = 0.32
end = next(n for n in N if n.type == "OUTPUT_MATERIAL")
leaf.put(leaf.mix(1.0, c, (1.5, 1.7, 0.7), "MULTIPLY"), through.inputs[0])
L(leaf.body.outputs[0], both.inputs[1])
L(through.outputs[0], both.inputs[2])
L(both.outputs[0], end.inputs[0])
bark.finish(bark.tone(bark.scan("palm_bark", "diff", 1.1, 0, True), 0.5, 1.0), 0.9)
nut.finish((0.16, 0.13, 0.045, 1), 0.6)


WIND = np.array([1.0, 0.25, 0.0])


def feather(root, way, long, rise, droop, one, old, r):
    """One leaf: its rib bends over under its own weight, its leaflets hang from both sides, shorter at both ends."""
    q, own_, age_ = [], [], []
    t = np.linspace(0, 1, 25)
    side = np.cross(way, UP)
    side /= np.linalg.norm(side)
    twist = r.normal(0, 0.22)
    rib = root + np.outer(long * (t - 0.10 * droop * t**3), way) + np.outer(long * (rise * t - droop * t**2.2), UP) + np.outer(long * twist * t**2 * 0.35, side) + np.outer(long * 0.20 * t**1.8, WIND)
    for i in range(24):
        w = 0.035 * (1 - t[i]) + 0.006
        q.append([rib[i] - side * w, rib[i] + side * w, rib[i + 1] + side * w * 0.95, rib[i + 1] - side * w * 0.95])
        own_.append(min(one + 0.35, 1)), age_.append(max(old, 0.62))
    count = 52
    gap = r.uniform(0.2, 1.1)  # where a storm has torn it
    for j in range(count):
        s = 0.13 + 0.87 * (j + r.uniform(0, 0.6)) / count
        at = np.array([np.interp(s, t, rib[:, k]) for k in range(3)])
        ahead = np.array([np.interp(min(s + 0.03, 1), t, rib[:, k]) - np.interp(s - 0.03, t, rib[:, k]) for k in range(3)])
        ahead /= np.linalg.norm(ahead)
        size = long * 0.235 * math.sin(math.pi * (0.16 + 0.80 * s)) ** 0.75
        for sign in (-1, 1):
            if r.uniform() < 0.05 + 0.25 * (old > 0.85) + 0.5 * (abs(s - gap) < 0.035):
                continue  # the wind has taken some
            out_ = side * sign * math.cos(0.75 * s) + ahead * (0.42 + 0.75 * s) + UP * r.normal(0.10, 0.13)
            out_ /= np.linalg.norm(out_)
            flat = np.cross(out_, ahead)
            flat /= np.linalg.norm(flat) + 1e-9
            across = np.cross(flat, out_) * 0.026 * r.uniform(0.8, 1.25)
            reach = size * r.uniform(0.86, 1.08)
            mid = at + out_ * reach * 0.5 - UP * reach * 0.05
            tip = at + out_ * reach * 0.96 - UP * reach * (0.24 + 0.16 * r.uniform() + 0.3 * (old > 0.85))
            q += [[at - across * 0.6, at + across * 0.6, mid + across, mid - across], [mid - across, mid + across, tip + across * 0.12, tip - across * 0.12]]
            shade = min(max(one + r.normal(0, 0.16), 0), 1)
            own_ += [shade] * 2
            tipped = old + 0.30 * (r.uniform() < 0.10)
            age_ += [old, min(tipped, 1)]
    return q, own_, age_


def palm(x, y, tall, lean, way, seed, crown=1.0, count=30, dead=0.2):
    """A palm at a place, `lean` metres from foot to head towards `way` (radians)."""
    r = np.random.default_rng(seed)
    d = np.array([math.cos(way), math.sin(way), 0.0])
    foot = np.array([x, y, float(ground(np.array([x]), np.array([y]))[0]) - 0.2])
    spine = lambda t: foot + d * lean * (1.7 * t - 0.7 * t * t) + UP * tall * (0.35 * t + 0.65 * t**1.35)  # noqa: E731
    t = np.linspace(0, 1, 40)
    wide = 0.13 + 0.17 * np.exp(-t * 13) + 0.012 * np.abs(np.sin(t * tall * 9)) - 0.035 * t
    a = np.linspace(0, math.tau, 13)
    ring = np.stack([spine(t[k])[None] + wide[k] * np.stack([np.cos(a), np.sin(a), 0 * a], -1) for k in range(len(t))])
    q = [[ring[i, j], ring[i, j + 1], ring[i + 1, j + 1], ring[i + 1, j]] for i in range(len(t) - 1) for j in range(12)]
    stem = mesh("palm stem", q, bark.m)
    scene.collection.objects.link(stem)
    head = spine(1.0)
    q, own_, age_ = [], [], []
    turn = r.uniform(0, math.tau)
    for k in range(count):
        young = k / count  # the youngest stand up in the middle, the oldest hang
        b = turn + k * 2.39996 + r.normal(0, 0.34)
        side = np.array([math.cos(b), math.sin(b), 0.0])
        old = 0.0 if young > dead else r.choice([0.3, 0.7, 0.95])
        one = np.clip(0.30 + 0.45 * young + r.normal(0, 0.10), 0, 1)
        parts = feather(head + UP * 0.1 + side * 0.10, side, crown * r.uniform(4.3, 6.0) * (1 - 0.35 * max(young - 0.75, 0) / 0.25), 0.05 + 0.85 * young**1.4, 0.42 + 0.38 * r.uniform() + 0.25 * (young < 0.2), one, old, r)
        for a_, b_ in zip((q, own_, age_), parts):
            a_ += b_
    o = mesh("palm crown", q, leaf.m, own=own_, age=age_)
    scene.collection.objects.link(o)
    for _ in range(r.integers(4, 10)):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.13, location=tuple(head + np.append(r.normal(0, 0.22, 2), -0.25 + r.normal(0, 0.08))))
        bpy.context.object.scale = (1, 1, 1.25)
        bpy.context.object.data.materials.append(nut.m)


# the palms stand outside the picture, no two of an age: those on the left throw their shadows in by day, those far on the
# right in the evening, when the sun has gone round. (Seen themselves, from above, four of four judges called them models.)
low = -HIGH
for k, (x, y, tall, lean, way, crown, count, dead) in enumerate((
    (-41.0, low - 3.0, 14.0, 5.0, 0.55, 1.0, 24, 0.28),
    (-36.0, low - 9.5, 17.0, 6.0, 0.80, 0.95, 20, 0.22),
    (-27.0, low - 11.0, 12.5, 3.5, 1.20, 1.08, 29, 0.14),
    (20.0, low - 13.5, 12.0, 4.0, 1.7, 1.0, 25, 0.2),
    (51.0, low - 15.5, 15.0, 8.5, 2.2, 0.88, 16, 0.38),
    (86.0, low - 20.0, 16.5, 5.0, 2.9, 1.1, 27, 0.18),
)):  # fmt: skip
    palm(x, y, tall, lean, way, 100 + k, crown, count, dead)

# what the sea has left: the lines of the last tides, weed and shells in bows as each wash laid them, thick here, gone there


def line(y, n, bow, thin, seed):
    r = np.random.default_rng(seed)
    x = r.uniform(-WIDE * 1.1, WIDE * 1.1, n)
    x = x[r.uniform(size=n) < np.clip(0.25 + 1.5 * land.roll(x + seed * 31, 0 * x, 9) + 0.7 * land.roll(x, 0 * x + seed, 1.6), 0.01, 1)]
    at_ = y + bow * np.abs(np.sin(x / 5.3 + 1.7 * land.roll(x, 0 * x + seed, 17))) + 0.4 * bow * land.roll(x, 0 * x + seed, 6) + r.normal(0, thin, len(x))
    return np.stack([x, at_, ground(x, at_)], -1), r


for k, (y, n) in enumerate(((SHORE - 1.9, 2600), (SHORE - 3.4, 1500))):
    v, r_ = line(y, n, 0.9, 0.13, 5 + k)
    kit.scatter(f"weed {k}", more.boulders(0.35, 0.6, (0.62, 0.50, 0.24)), v, 0.010 + 0.014 * r_.pareto(2.4, len(v)).clip(0, 5), [1] * 5, 0.8)
    v, r_ = line(y - 0.2, 260, 0.9, 0.5, 9 + k)
    kit.scatter(f"shells {k}", more.boulders(0.2, 2.2, (1.0, 0.93, 0.84)), v, 0.02 + 0.016 * r_.pareto(3, len(v)).clip(0, 3), [1] * 5, 0.8)

if light == "night":
    land.sky("belfast_sunset_puresky", -118, 4, 0.10, (1, 0.46, 0.20), 0.080, 40.0, (1.0, 0.80, 1.16), 1.12)
    land.sun(-118, 16, 1.8)  # the last of it, along the beach: every ripple of the sand has a shadow, and the palms long ones
else:
    land.sky("kloofendal_48d_partly_cloudy_puresky", 150, 50, 6.0, (1, 0.94, 0.84), 0.75, 14.0)
    land.sun(148, 44)  # from the lower left: the shadows reach up the beach towards the water
bpy.data.objects["sun"].data.angle = 0.0093  # the real one: a shadow is as sharp as the crown is near
scene.view_layers[0].use_pass_object_index = True
land.photograph(out, width, height, samples, EYE, PITCH, HALF, light == "night")
