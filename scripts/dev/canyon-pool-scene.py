"""The canyon pool: still turquoise water at the foot of a curved, overhanging wall, with ferns in its seeps. Scanned
cliffs bent round the pool (river-walls.py), a real pebble bed under glass (canyons_stream.py).

    python scripts/dev/canyon-pool-scene.py day /tmp/day.exr 1920 1200 56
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
EYE, PITCH, HALF = 3.2, 6.5, 35.0
CX, CY, RX, RY = -1.0, 18.0, 15.5, 17.5  # the wall's foot goes round this
ROUND = 86.0  # metres from the right end of the wall, round the back, to the left end
rng = kit.rng
scene = kit.start()


def turn(t):
    return np.radians(-42 + 268 * np.asarray(t) / ROUND)


class Bowl(walls.Gorge):
    """One wall that goes round: t runs along its foot, from the right of the picture to the left."""

    def bend(self, side, t, h, proud):
        a = turn(t)
        off = self.back(h, t, side) - proud + 1.1 * np.sin(t / 7.3 + 1) + 0.7 * np.sin(t / 3.4)
        nx, ny = np.cos(a) / RX, np.sin(a) / RY
        k = 1 / np.hypot(nx, ny)
        return np.stack([CX + RX * np.cos(a) + off * nx * k, CY + RY * np.sin(a) + off * ny * k, h], -1)


def back(h, t, side):
    """Hollow at the foot, leaning out over the pool higher up, then stepping away in ledges to the rim."""
    hollow = 2.6 * np.exp(-(((h - 0.8) / 2.6) ** 2))
    over = -2.3 * np.exp(-(((h - 9.5) / 4.2) ** 2))
    q = np.maximum(0, h - 12) / 5.5 + 0.3 * np.sin(t / 9.0)
    f = np.clip((q - np.floor(q) - 0.7) / 0.3, 0, 1)
    return hollow + over + 1.7 * np.maximum(0, np.floor(q) + f * f * (3 - 2 * f))


TONE = ((1.00, 0.88, 0.76), 0.35, 0.78)
DEEP = dict(clear=(1.15, 0.30, 0.36), body=(0.012, 0.115, 0.108))
wet = lambda asset, names, tone=TONE: stream.scan(asset, names, *tone, **DEEP)


WARM = np.array([1.24, 0.88, 0.62])  # red sandstone: these scans are of grayer rock


def cliff(asset, near, far, tint, grey, bright):
    both = wet(asset, list(dict.fromkeys([near, far])), (tuple(np.array(tint) * WARM), grey + 0.12, bright * 1.06))
    cut.stained(both, damp=0.35)
    return walls.Scan(both[0], both[-1])


scans = {
    "jointed": (cliff("namaqualand_cliff_02", "namaqualand_cliff_02_LOD1", "namaqualand_cliff_02_LOD3", (1.06, 0.90, 0.78), 0.20, 0.84), (0.9, 1.3)),
    "layered": (cliff("rock_face_01", "rock_face_01", "rock_face_01", (1.08, 0.88, 0.74), 0.3, 0.80), (1.3, 1.9)),
    "mossy": (cliff("rock_face_02", "rock_face_02", "rock_face_02", (1.04, 0.90, 0.77), 0.3, 0.80), (1.4, 2.0)),
    "slaty": (cliff("mountainside", "mountainside_LOD1", "mountainside_LOD3", (1.06, 0.90, 0.79), 0.25, 1.0), (0.9, 1.3)),
}
bowl = Bowl(None, None, back, rng)
top = lambda t: 19 + 3.0 * np.sin(t / 8.0) - 9.5 * np.exp(-(((t - 52) / 12) ** 2))  # a notch where the light comes in
bowl.build(scans, 1, 0, ROUND, -2.6, lambda t: top(t) - 3.0, 200, {"jointed": 0.42, "layered": 0.06, "mossy": 0.30, "slaty": 0.22})

# solid rock behind, and the land above
ts, m = np.linspace(-3, ROUND + 3, 140), 40
rows = []
for t in ts:
    high = float(top(t)) - 0.5
    h = np.concatenate([np.linspace(-3, high, 26), np.full(14, high)])
    rows.append(bowl.bend(1, np.full(m, t), h, -np.concatenate([np.full(26, 1.6), np.linspace(1.8, 22, 14)])))
q = np.arange(len(ts) * m).reshape(len(ts), m)
core = kit.mesh("core", np.concatenate(rows), np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4))
core.data.materials.append(canyon.stone("behind", (("marble_cliff_03", 5),) * 3, (("marble_cliff_03", 5),) * 3, 0.9))
for key, kind, v in (("steep", "FLOAT", 1.0), ("size", "FLOAT", 0.0)):
    core.data.attributes.new(key, kind, "POINT").data.foreach_set("value", np.full(len(core.data.vertices), v, "f4"))
core.data.attributes.new("tint", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.tile(np.array([0.24, 0.155, 0.10], "f4"), len(core.data.vertices)))


# the pool
def half(y):
    return np.maximum(0.9, 14.2 * np.sqrt(np.clip(1 - ((np.asarray(y, float) - 19.0) / 16.6) ** 2, 0, 1)))


pool = stream.Stream(lambda y: CX + 0 * np.asarray(y, float), half, lambda y: 0.5 + 2.4 * np.exp(-(((np.asarray(y) - 21) / 9) ** 2)), 0.0, 18, (0.4, 38), (TONE, DEEP))
pool.floor("ganges_river_pebbles", 2.9, 20, (int(1300 / fine), int(300 / fine), int(900 / fine)))
pool.water(rng, 17.5, 20, (int(1300 / fine), int(300 / fine), int(900 / fine)), strong=0.42, spread=1.6)
big = [wet(f"namaqualand_boulder_0{k}", [f"namaqualand_boulder_0{k}_LOD1"])[0] for k in (2, 3, 4, 5, 6)] + wet("boulder_01", ["boulder_01_LOD1"])
small = wet("namaqualand_rocks_01", [f"namaqualand_rocks_01_{k}_LOD3" for k in "abcd"]) + wet("namaqualand_boulders_01", [f"namaqualand_boulders_01_{k}_LOD0" for k in "ab"])


def round_the_edge(name, objects, count, low, high, wide, sink):
    a = rng.uniform(0, math.tau, count)
    r = 1.03 + wide * rng.normal(0, 1, count)
    x, y = CX + 14.2 * r * np.cos(a), 19.0 + 16.6 * r * np.sin(a)
    size = low * (high / low) ** (rng.random(count) ** 1.8)
    ok = (np.hypot(x, y) > 3.2) & (y > 1.0)
    z = pool.bed(x - CX, y)
    kit.scatter(name, objects, np.stack([x, y, z - sink * size], -1)[ok], size[ok], [1] * len(objects), 0.22)


round_the_edge("boulders", big, 70, 0.4, 1.7, 0.06, 0.25)
round_the_edge("stones", small, 1500, 0.6, 2.6, 0.13, 0.05)

# ferns hang wherever the rock holds a little water; grass, willow and a tree stand on the banks
spots = np.concatenate(bowl.found)
spots = spots[rng.random(len(spots)) < min(1, 20000 / len(spots))]
clump = pool.rough(spots[:, 0] + spots[:, 2] * 0.6, spots[:, 1], 7)
spots = spots[rng.random(len(spots)) < np.clip(0.62 + 0.5 * clump, 0.04, 1)]
luck, low = rng.random(len(spots)), spots[:, 2] < 13
ferns = cut.vary(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), (0.95, 0.95, 0.78), 0.40, share=0.12)
tufts = kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("large_a", "large_b", "large_c", "tall_a", "tall_b")])
bush = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcdef"]), (0.72, 0.68, 0.58), 0.4)
for name, objects, use, a, b in (
    ("ferns", ferns, low & (luck < 0.68), 0.9, 2.3),
    ("tufts", tufts, luck >= 0.70, 1.6, 3.6),
    ("bushes", bush, ~low & (luck < 0.22), 0.7, 1.5),
):
    kit.scatter(name, objects, spots[use, :3] - [0, 0, 0.04], rng.uniform(a, b, use.sum()), [1] * len(objects), 0.15)
n = 9000
a, r = rng.uniform(0, math.tau, n), 1.10 + 0.22 * rng.random(n) ** 1.3
x, y = CX + 14.2 * r * np.cos(a), 19.0 + 16.6 * r * np.sin(a)
z = pool.bed(x - CX, y)
ok = (z > 0.2) & (np.hypot(x, y) > 3.4) & (y > 1.5) & (rng.random(n) < np.clip(0.55 + 0.5 * pool.rough(x, y, 6), 0.03, 1))
at, luck = np.stack([x, y, z - 0.03], -1)[ok], rng.random(ok.sum())
kit.scatter("sedge", tufts, at[luck < 0.78], rng.uniform(1.8, 4.0, (luck < 0.78).sum()), [1] * 5, 0.12)
kit.scatter("bank ferns", ferns, at[(luck >= 0.78) & (luck < 0.95)], rng.uniform(0.9, 1.9, ((luck >= 0.78) & (luck < 0.95)).sum()), [1] * 4, 0.12)
kit.scatter("willow", bush, at[luck >= 0.95], rng.uniform(0.7, 1.4, (luck >= 0.95).sum()), [1] * 6, 0.12)
tree = canyon.scan("tree_small_02", ["tree_small_02_LOD1"], (1.02, 0.94, 0.80), 0.25, 0.85)[0]
canyon.put(tree, (-11.6, 10.6, float(pool.bed(np.array([-10.6]), np.array([10.6]))[0]) - 0.1), (4, 16, 120), 1.7)
ta = rng.uniform(-2, ROUND, 90)
crown = np.array([bowl.bend(1, np.array([t]), np.array([float(top(t)) - 0.4]), np.array([-b]))[0] for t, b in zip(ta, 1.5 + 9 * rng.random(90))])
woods = kit.grab("fir_sapling_medium", [f"fir_sapling_medium_{k}_LOD1" for k in "abc"]) + [tree]
kit.scatter("woods", woods, crown, rng.uniform(0.6, 1.3, 90), [1, 1, 1, 1.5], 0.06)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", -132, 52, 1.5, (0.94, 0.97, 1), 0.10)
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -148, 58, 7.5, (1, 0.90, 0.72), 1.55)
cut.only(os.environ.get("CROP"))
scene.view_layers[0].use_pass_object_index = True
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
