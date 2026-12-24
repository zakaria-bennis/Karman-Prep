"""The turquoise steps: lakes in a green valley in Croatia's karst that fall into each other over mossy dams of their own
stone. Seen from the bank of the lowest one: clear shallows with sunken wood, a dam with many small falls, the next lake
level behind it, a second dam, and a beech wood in spring leaf. Scanned cliffs are bent into the dams (river-walls.py);
every thread of the falls follows the path water takes, faster and thinner the lower it is.

    python scripts/dev/turquoise-steps-scene.py day /tmp/day.exr 1920 1200 160

Beside the picture it writes <picture>.falls.npz, for scripts/dev/turquoise-steps-mask.py.
"""
import importlib.util
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import canyons_kit as canyon  # noqa: E402
import canyons_rock as cut  # noqa: E402
import canyons_stream as stream  # noqa: E402
import scene_kit as kit  # noqa: E402

spec = importlib.util.spec_from_file_location("river_walls", os.path.join(HERE, "river-walls.py"))
walls = importlib.util.module_from_spec(spec)
spec.loader.exec_module(walls)
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
EYE, PITCH, HALF = 10.5, -4.0, 32.0
SUN = (120.0, 46.0)
rng = kit.rng
scene = kit.start()
swell = cut.Field(4)
# the dams: how far off, from which water to which, how wide the valley is there
DAMS = [dict(y=47.0, low=0.0, high=7.0, wide=46.0, seed=5, turn=-0.36), dict(y=112.0, low=7.0, high=16.5, wide=62.0, seed=6, turn=0.42)]


def front(dam, x):
    """How far off a dam's face is at each x: it bows and has bays, as stone grown by the water itself does."""
    x = np.asarray(x, float)
    s = dam["seed"]
    return dam["y"] + dam["turn"] * x + 0.0035 * x**2 + 4.6 * np.sin(x / 13.0 + s) + 1.7 * np.sin(x / 5.1 + 2 * s) + 0.5 * np.sin(x / 2.1 + 3 * s)


class Dam(walls.Gorge):
    """One dam, along x: rounded at the lip, standing out in noses where the water runs, hollow under them."""

    def __init__(self, dam):
        super().__init__(None, None, None, rng)
        self.dam = dam

    def bend(self, side, t, h, proud):
        x, h = -np.asarray(t, float), np.asarray(h, float)
        up = np.clip((h - self.dam["low"]) / (self.dam["high"] - self.dam["low"]), 0, 1.15)
        belly = 1.1 * np.sin(up * math.pi) ** 2 * np.sin(x / 3.7 + self.dam["seed"]) - 0.9 * np.exp(-(((up - 0.05) / 0.16) ** 2)) - 2.4 * np.clip(up - 0.86, 0, 1) ** 1.5 * 6
        return np.stack([x, front(self.dam, x) + 1.2 * up - belly - np.asarray(proud), h], -1)


TONE, DEEP = ((1.0, 0.97, 0.86), 0.45, 1.05), dict(clear=(0.60, 0.125, 0.105), body=(0.005, 0.056, 0.068))


def cliff(asset, near, far):
    both = canyon.scan(asset, list(dict.fromkeys([near, far])), (1.0, 1.0, 0.66), 0.45, 0.85)  # tufa under moss
    cut.stained(both, (0.5, 5.0), 0.8, (0.34, 0.44, 0.15))
    return walls.Scan(both[0], both[-1])


scans = {
    "mossy": (cliff("rock_face_02", "rock_face_02", "rock_face_02"), (0.5, 0.85)),
    "layered": (cliff("rock_face_01", "rock_face_01", "rock_face_01"), (0.5, 0.8)),
    "jointed": (cliff("namaqualand_cliff_02", "namaqualand_cliff_02_LOD1", "namaqualand_cliff_02_LOD3"), (0.45, 0.7)),
}


def plain(name, colour, rough=0.95):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = (*colour, 1), rough
    return mat


soil, ledge, falls = plain("soil", (0.050, 0.066, 0.020)), [], []
for dam in DAMS:
    d = Dam(dam)
    w = dam["wide"]
    d.build(scans, 1, -w, w, dam["low"] - 1.5, lambda t, dam=dam: dam["high"] - 1.6, 0, {"mossy": 0.6, "layered": 0.25, "jointed": 0.15})
    ledge.append(np.concatenate(d.found))
    # solid within, and closed back to the lake's bed behind it
    ts = np.linspace(-w - 8, w + 8, 500)
    hs = np.linspace(dam["low"] - 3, dam["high"] - 0.12, 40)
    rows = [d.bend(1, ts, np.full(500, h), np.full(500, -0.35)) for h in hs] + [d.bend(1, ts, np.full(500, dam["high"] - 0.12), np.full(500, -k)) for k in (1.5, 3.0, 5.0)]
    grid = np.stack(rows)
    q = np.arange(len(rows) * 500).reshape(len(rows), 500)
    kit.mesh("within", grid.reshape(-1, 3), np.stack([q[:-1, :-1], q[1:, :-1], q[1:, 1:], q[:-1, 1:]], -1).reshape(-1, 4)).data.materials.append(soil)
    # where the lake goes over: many falls, a few of them broad, none alike
    r = np.random.default_rng(dam["seed"] + 40)
    x = -w * 0.72
    while x < w * 0.72:
        broad = 0.22 * 15.0 ** (r.random() ** 2.2)
        falls.append(dict(dam=dam, x=x + broad / 2, broad=broad, throw=r.uniform(0.5, 1.1), full=r.uniform(0.25, 1.0), late=r.uniform(0.0, 1.5)))
        x += broad + 0.7 * 11.0 ** r.random()

one = lambda x, y, size: abs(float(swell(np.array([x]), np.array([y]), size)[0]))
# ---- the falling water: threads and torn sheets, each on its own parabola
G = 9.81
threads = bpy.data.curves.new("falls", "CURVE")
threads.dimensions, threads.bevel_depth, threads.bevel_resolution = "3D", 1.0, 0
kept = []
for f in falls:
    dam, tall = f["dam"], f["dam"]["high"] - f["dam"]["low"]
    for _ in range(int(520 * f["full"] * (f["broad"] + 0.25))):
        # thick in its middle, a few stray threads beside it; each leaves the lip where the stone lets it
        x = f["x"] + f["broad"] * 0.40 * rng.normal()
        z = dam["high"] - 0.08 - 0.7 * one(x, 0.0, 3.0) * rng.random()
        out_, thick = 0.15 + 0.10 * rng.random(), 0.0115 * 0.35 ** rng.random()
        if f["late"] > 0.2:  # first it slides down a mossy slope, and only then drops
            k = np.linspace(0, 1, 8)
            wall = float(front(dam, x)) + 1.2
            z0, z = z, z - f["late"] * rng.uniform(0.7, 1.1)
            wide = x + (x - f["x"]) * 0.7 * k + 0.05 * np.sin(5 * k + x)
            s = threads.splines.new("POLY")
            s.points.add(7)
            s.points.foreach_set("co", np.stack([wide, wall + 1.2 - (1.5 + out_) * k, z0 + (z - z0) * k**1.6 + 0.05, np.ones(8)], -1).astype("f4").ravel())
            s.points.foreach_set("radius", np.full(8, thick, "f4"))
            x = wide[-1]
        while z > dam["low"] + 0.05:
            # down to the next nose of moss, whose height changes along the dam, or into the lake
            drop = np.clip(1.2 + 2.6 * one(x * 1.5, z * 9.0 + 40, 9.0) + rng.exponential(1.2), 0.5, 9.0)
            low = max(dam["low"], z - drop)
            if z - low > 0.35:
                start, stop = (0.0, 1.0) if rng.random() < 0.4 else np.sort(rng.random(2))
                if stop - start > 0.15:
                    k = np.linspace(start, stop, 12)
                    t = k * math.sqrt(2 * (z - low) / G)
                    wall = float(front(dam, x)) + 1.2 * np.clip((z - dam["low"]) / tall, 0, 1)
                    px = x + 0.10 * np.sin(k * rng.uniform(2, 6) + rng.uniform(0, 6)) + rng.normal(0, 0.22) * t
                    p = np.stack([px, wall - out_ - f["throw"] * t - 0.5 * abs(math.sin(x * 2.1)), z - 0.5 * G * t * t, np.ones(12)], -1)
                    s = threads.splines.new("POLY")
                    s.points.add(11)
                    s.points.foreach_set("co", p.astype("f4").ravel())
                    s.points.foreach_set("radius", (thick * (1.2 - 0.6 * k) * np.minimum(1, np.minimum(7 * (k - start), 9 * (stop - k)) + 0.15)).astype("f4"))
            z = low
            x += rng.normal(0, 0.34)  # it strikes, and runs on somewhere beside
            out_ += rng.uniform(0.1, 0.5)
    kept.append((f["x"], f["broad"], dam["y"], dam["high"], dam["low"]))
np.savez(out + ".falls.npz", falls=np.array(kept, "f4"))
o = bpy.data.objects.new("falls", threads)
scene.collection.objects.link(o)
o.pass_index = 2
mat = plain("white water", (0.86, 0.90, 0.91), 0.35)
t = mat.node_tree
thin, mix = t.nodes.new("ShaderNodeBsdfTransparent"), t.nodes.new("ShaderNodeMixShader")
mix.inputs[0].default_value = 0.50  # part air
t.links.new(t.nodes["Principled BSDF"].outputs[0], mix.inputs[1])
t.links.new(thin.outputs[0], mix.inputs[2])
t.links.new(mix.outputs[0], t.nodes["Material Output"].inputs["Surface"])
threads.materials.append(mat)

# ---- the lowest lake: shallow and clear at our feet, deeper and bluer toward the dam
pool = stream.Stream(lambda y: 0 * np.asarray(y, float), lambda y: 44.0 + 0 * np.asarray(y, float),
                     lambda y: 0.5 + 5.0 * np.clip((np.asarray(y, float) - 12) / 26, 0, 1) ** 1.3, 0.0, 60, (4.0, 62.0), (TONE, DEEP))
pool.floor("ganges_river_pebbles", 3.6, 28, (int(1100 / fine), int(400 / fine), int(1500 / fine)), 0.10)
face = pool.water(rng, 60, 28, (int(900 / fine), int(400 / fine), int(1200 / fine)), strong=0.35, spread=1.6)
t = face.data.materials[0].node_tree  # no shine: the page itself mirrors the valley in it, with waves that move
bent = t.nodes.new("ShaderNodeBsdfRefraction")
bent.inputs["Roughness"].default_value, bent.inputs["IOR"].default_value = 0.0, 1.33
t.links.new(bent.outputs[0], next(k for k in t.nodes if k.type == "MIX_SHADER").inputs[1])
rocks = [stream.scan(f"namaqualand_boulder_0{k}", [f"namaqualand_boulder_0{k}_LOD1"], *TONE, **DEEP)[0] for k in (2, 3, 4, 5, 6)]
n = 420
x, y = rng.uniform(-34, 34, n), 11 + 34 * rng.random(n) ** 0.8
kit.scatter("sunk stones", rocks, np.stack([x, y, pool.bed(x, y) - 0.1], -1), 0.25 * 5.0 ** (rng.random(n) ** 1.8), [1] * 5, 0.4)
for asset, at, turn, size in (("dead_tree_trunk", (-5.0, 23.0, -1.5), (4, 3, 62), 1.6), ("dead_tree_trunk_02", (9.0, 28.0, -2.2), (-3, 5, -35), 1.9), ("dead_tree_trunk", (3.5, 18.5, -1.0), (0, -4, 118), 1.2)):
    for log in stream.scan(asset, [asset if asset == "dead_tree_trunk" else asset + "_LOD1"], (1, 0.95, 0.8), 0.4, 1.3, **DEEP):
        canyon.put(log, at, turn, size)  # sunken wood, white with lime

# ---- the lakes above: level, seen at a slant, mostly mirror
for dam, next_ in zip(DAMS, (DAMS[1]["y"] + 9, 260.0)):
    xs = np.linspace(-dam["wide"] - 14, dam["wide"] + 14, 300)
    near = front(dam, xs) + 1.6
    lake = kit.mesh("lake", np.concatenate([np.stack([xs, near, 0 * xs + dam["high"]], -1), np.stack([xs, 0 * xs + next_, 0 * xs + dam["high"]], -1)]),
                    np.stack([np.arange(299), np.arange(1, 300), np.arange(301, 600), np.arange(300, 599)], -1))
    m = plain("lake", (0.010, 0.100, 0.095), 0.05)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["IOR"].default_value = 1.333
    wave, bump, where = (m.node_tree.nodes.new(k) for k in ("ShaderNodeTexNoise", "ShaderNodeBump", "ShaderNodeNewGeometry"))
    wave.inputs["Scale"].default_value, wave.inputs["Detail"].default_value = 1.3, 4
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.10, 0.10
    m.node_tree.links.new(where.outputs["Position"], wave.inputs["Vector"])
    m.node_tree.links.new(wave.outputs[0], bump.inputs["Height"])
    m.node_tree.links.new(bump.outputs[0], b.inputs["Normal"])
    lake.data.materials.append(m)
    lake.pass_index = 1


# ---- the valley: banks close in on both sides, a wooded slope behind
def land(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    level = np.where(y < front(DAMS[0], x) + 5, 0.0, np.where(y < front(DAMS[1], x) + 5, 7.0, 16.5))
    half = 36 + 0.10 * y + 6 * np.sin(y / 21.0) + 3 * swell(y, 0 * y, 30)
    side = np.clip(np.abs(x + 4 * np.sin(y / 30.0)) - half, 0, None)
    back = np.clip(y - 175 - 0.1 * np.abs(x), 0, None)
    return level - 1.0 + np.minimum(1.0, side * 0.5) * 1.8 + 0.52 * side + 0.20 * back + 1.2 * swell(x, y, 40) * np.clip((side + back) / 8, 0, 1)


v, u = np.meshgrid(np.concatenate([np.linspace(-20, 130, 260), np.geomspace(131, 900, 120)]), np.linspace(-1, 1, 400), indexing="ij")
x = u * (90 + 0.8 * np.maximum(v, 0))
q = np.arange(v.size).reshape(v.shape)
z = land(x, v)
z = np.where((np.abs(x) < 34) & (v < front(DAMS[0], x) + 3), -9, z)  # the lowest lake has its own bed
kit.mesh("valley", np.stack([x, v, z], -1).reshape(-1, 3), np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4)).data.materials.append(soil)

SPRING = (0.70, 0.94, 0.44)
near = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcde"]), (0.56, 0.78, 0.38), 0.5, share=0.02)
bush = cut.vary(kit.grab("shrub_02", [f"shrub_02_{k}_LOD2" for k in "abcd"]), (0.66, 0.90, 0.42), 0.5, share=0.02)
broad_ = cut.vary(kit.grab("searsia_burchellii", ["searsia_burchellii_small_LOD2"]), (0.56, 0.80, 0.40), 0.4, share=0.0)
herbs = cut.vary(kit.grab("nettle_plant", [f"nettle_plant_{k}_LOD1" for k in ("tall_a", "tall_b")]), (0.70, 0.95, 0.45), 0.5, share=0.0)
fern = cut.vary(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), (0.86, 0.95, 0.52), 0.4, share=0.05)
grass = cut.vary(kit.grab("grass_medium_01", [k for k in ("grass_medium_01_tall_a_LOD0", "grass_medium_01_tall_b_LOD0")]), (0.85, 0.95, 0.50), 0.4, share=0.1)
trees = [cut.vary(canyon.scan(k, [f"{k}_LOD1"], SPRING, 0.05, 1.0), (0.76, 0.97, 0.52), 0.42, share=0.0)[0] for k in ("jacaranda_tree", "island_tree_01", "island_tree_03", "tree_small_02")]
firs = cut.vary(kit.grab("fir_tree_01", ["fir_tree_01_a_LOD1", "fir_tree_01_b_LOD1"]), (0.62, 0.72, 0.52), 0.3, share=0.0)
high = [max(p.co.z for p in o.data.vertices) for o in trees]
firhigh = max(p.co.z for p in firs[0].data.vertices)

mossy = [canyon.scan(f"namaqualand_boulder_0{k}", [f"namaqualand_boulder_0{k}_LOD1"], (0.46, 0.56, 0.26), 0.7, 0.42)[0] for k in (2, 3, 4, 5, 6)]
mossy += [canyon.scan("rock_moss_set_01", [f"rock_moss_set_01_rock0{k}"], (0.72, 0.86, 0.50), 0.4, 0.75)[0] for k in (1, 3, 4, 6)]
spots = np.concatenate(ledge)[:, :3]
at = np.array([[f["x"], f["broad"], f["dam"]["y"]] for f in falls])
wet = np.zeros(len(spots), bool)
for fx, broad, fy in at:
    wet |= (np.abs(spots[:, 0] - fx) < broad * 0.6 + 0.2) & (np.abs(spots[:, 1] - fy) < 40)
spots = spots[~wet]
spots = spots[rng.random(len(spots)) < min(1, 9000 / len(spots))]
luck = rng.random(len(spots))
for name, kind, low, high_, small, big in (("dam bushes", near, 0, 0.14, 0.5, 1.9), ("dam shrubs", bush, 0.14, 0.28, 0.6, 1.9), ("dam ferns", fern, 0.28, 0.60, 0.7, 1.9), ("dam herbs", herbs, 0.60, 0.72, 1.6, 3.2), ("dam grass", grass, 0.72, 1, 0.8, 1.9)):
    some = (luck >= low) & (luck < high_)
    kit.scatter(name, kind, spots[some], rng.uniform(small, big, some.sum()), [1] * len(kind), 0.5)
for dam in DAMS:  # the lip itself is a hedge, open only where the water goes over
    n = 1500
    x = rng.uniform(-dam["wide"], dam["wide"], n)
    free = np.ones(n, bool)
    for fx, broad, fy in at[at[:, 2] == dam["y"]]:
        free &= np.abs(x - fx) > broad * 0.5 + 0.15
    x = x[free]
    y = front(dam, x) + rng.uniform(0.6, 2.6, len(x))
    p = np.stack([x, y, 0 * x + dam["high"] - 0.1], -1)
    luck = rng.random(len(x))
    kit.scatter("lip grass", grass, p[luck < 0.5], rng.uniform(0.7, 1.6, (luck < 0.5).sum()), [1, 1], 0.2)
    for name, kind, low, high_, small, big in (("lip bushes", near, 0.5, 0.60, 0.5, 1.7), ("lip shrubs", bush, 0.60, 0.74, 0.6, 2.0), ("lip ferns", fern, 0.74, 0.94, 0.8, 1.8), ("lip broad", broad_, 0.94, 1.0, 0.5, 1.2)):
        some = (luck >= low) & (luck < high_)
        kit.scatter(name, kind, p[some], rng.uniform(small, big, some.sum()), [1] * len(kind), 0.3)
    # and it hangs over the edge, before the water too, so that no fall begins with a clean line
    n = 1100
    x = rng.uniform(-dam["wide"], dam["wide"], n)
    q = np.stack([x, front(dam, x) + rng.uniform(-0.3, 0.8, n), np.full(n, dam["high"] - 0.25)], -1)
    open_ = np.ones(n, bool)
    for fx, broad, fy in at[at[:, 2] == dam["y"]]:
        open_ &= (np.abs(x - fx) > broad * 0.4) | (rng.random(n) < 0.12)
    q = q[open_]
    kit.scatter("hanging grass", grass + herbs, q, rng.uniform(1.0, 2.8, len(q)), [1] * (len(grass) + len(herbs)), 1.0)
    # mossy stones and stumps stand on the lip and before its foot: no two metres of it are level
    n = 190
    x = rng.uniform(-dam["wide"], dam["wide"], n)
    foot = rng.random(n) < 0.45
    y = front(dam, x) + np.where(foot, rng.uniform(-3.2, -0.6, n), rng.uniform(0.4, 1.8, n))
    q = np.stack([x, y, np.where(foot, dam["low"] - 0.35, dam["high"] - 0.35)], -1)
    big = 0.35 * 4.5 ** (rng.random(n) ** 1.4)
    for kind, some in ((mossy[:5], np.arange(n) % 2 == 0), (mossy[5:], np.arange(n) % 2 == 1)):
        kit.scatter("lip stones", kind, q[some], big[some] * (1 if kind[0] is mossy[0] else 0.6), [1] * len(kind), 0.5)
    some = rng.random(n) < 0.6
    kit.scatter("stone ferns", fern, q[some] + np.stack([0 * x, 0 * x, 0.55 * big], -1)[some], rng.uniform(0.5, 1.1, some.sum()), [1] * 4, 0.4)
    p = p[(luck > 0.90) & (np.abs(p[:, 0]) > 5)]
    kit.scatter("lip trees", trees, p, 2.2 * 4.0 ** rng.random(len(p)) / np.mean(high), [1] * 4, 0.2)

n = 34000
y = 8 + 880 * rng.random(n) ** 1.3
x = rng.uniform(-1, 1, n) * (70 + 0.75 * y)
z = land(x, y)
level = np.where(y < front(DAMS[0], x) + 5, 0.0, np.where(y < front(DAMS[1], x) + 5, 7.0, 16.5))
ok = z > level + 0.7
p, far = np.stack([x, y, z], -1)[ok], np.hypot(x, y)[ok]
luck = rng.random(len(p))
some = luck < 0.42
half = rng.random(len(p)) < 0.5
for kind, which in ((near, some & half), (bush, some & ~half)):
    kit.scatter("undergrowth", kind, p[which] - [0, 0, 0.2], rng.uniform(1.0, 2.8, which.sum()), [1] * len(kind), 0.25)
for k, tree in enumerate(trees):
    some = (luck >= 0.42 + 0.12 * k) & (luck < 0.54 + 0.12 * k) & (far > 24)
    kit.scatter(f"beeches {k}", [tree], p[some] - [0, 0, 0.3], 5.0 * 3.8 ** rng.random(some.sum()) / high[k], [1], 0.06)
some = (luck >= 0.93) & (far > 60)
kit.scatter("firs", firs, p[some] - [0, 0, 0.3], rng.uniform(12, 22, some.sum()) / firhigh, [1, 1], 0.03)
print("falls", len(falls), "threads", len(threads.splines), "plants", len(spots), len(p), flush=True)

if light == "night":
    # first light, before any sun: gray-green, shadowless
    kit.sky("qwantani_dawn_puresky", 150, 8, 0.0, (1, 1, 1), 0.55)
    canyon.tinted_sky((0.86, 1.04, 0.92))
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", *SUN, 7.0, (1, 0.93, 0.80), 1.1)
cut.only(os.environ.get("CROP"))
scene.view_layers[0].use_pass_object_index = True
kit.render(out, width, height, samples, EYE, PITCH, HALF)
