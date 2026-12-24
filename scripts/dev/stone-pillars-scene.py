"""The stone pillars: tall columns of rock, green on every ledge, standing in morning mist, seen from a ledge half way up
one of them. Scanned cliffs bent round columns (river-walls.py), four columns turned, sized and set again and again; the
mist between them is drawn, and drifts, in src/lib/places/stone-pillars/scene.ts.

    python scripts/dev/stone-pillars-scene.py day /tmp/day.exr 1920 1200 160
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
import scene_kit as kit  # noqa: E402

spec = importlib.util.spec_from_file_location("river_walls", os.path.join(HERE, "river-walls.py"))
walls = importlib.util.module_from_spec(spec)
spec.loader.exec_module(walls)
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = 0.0, 1.0, 32.0
rng = kit.rng
scene = kit.start()


class Pillar(walls.Gorge):
    """A column 40 high as built: its faces are flat between a few corners, and it steps in and out on its way up."""

    def __init__(self, wide, seed, rng):
        super().__init__(None, None, None, rng)
        r = np.random.default_rng(seed)
        self.wide, self.round = wide, math.tau * wide
        self.corners, self.turned = r.integers(4, 7), r.uniform(0, 6)
        self.steps = np.cumsum(r.uniform(2.5, 8, 14)), r.uniform(-0.12, 0.12, 15)
        self.sway = r.uniform(-1, 1, 4)

    def radius(self, h, a):
        k = math.tau / self.corners
        flat = 1 / np.cos(((a + self.turned) % k) - k / 2) * math.cos(k / 2) ** 0.5
        step = self.steps[1][np.searchsorted(self.steps[0], h)]
        foot = 1 + 0.35 * np.clip(1 - np.asarray(h) / 16, 0, 1) ** 1.6
        return self.wide * (0.86 * np.clip(flat, 0.8, 1.25) + step) * foot * (1 - 0.16 * np.clip(np.asarray(h) / 40, 0, 1) - 0.42 * np.clip((np.asarray(h) - 30) / 10, 0, 1) ** 1.5 * (0.6 + 0.6 * np.sin(np.asarray(a) * 2 + self.turned)))

    def bend(self, side, t, h, proud):
        a = np.asarray(t) / self.wide
        h = np.asarray(h, float)
        r = self.radius(h, a) + proud
        lean = 1.1 * np.sin(h / 13 + self.sway[0] * 3), 1.1 * np.sin(h / 11 + self.sway[1] * 3)
        return np.stack([r * np.cos(a) + lean[0], r * np.sin(a) + lean[1], np.broadcast_to(h, np.shape(r))], -1)


def cliff(asset, near, far, tint, grey, bright, upright=False):
    both = canyon.scan(asset, list(dict.fromkeys([near, far])), tint, grey, bright)
    if upright:  # split from top to foot
        cut.upright(both)
    cut.fewer(both, 9000)
    cut.stained(both, (2.2, 70.0), 0.9, (0.20, 0.19, 0.18))
    return walls.Scan(both[0], both[-1])


scans = {
    "fluted": (cliff("rock_face_01", "rock_face_01", "rock_face_01", (1.04, 0.95, 0.80), 0.40, 1.0, True), (0.8, 1.5)),
    "jointed": (cliff("namaqualand_cliff_02", "namaqualand_cliff_02_LOD1", "namaqualand_cliff_02_LOD3", (1.04, 0.95, 0.80), 0.40, 1.05), (0.7, 1.0)),
    "layered": (cliff("rock_face_01", "rock_face_01", "rock_face_01", (1.04, 0.95, 0.80), 0.40, 1.0), (1.0, 1.4)),
    "blocky": (cliff("rock_face_02", "rock_face_02", "rock_face_02", (1.03, 0.95, 0.80), 0.40, 1.0), (1.0, 1.5)),
    "slaty": (cliff("mountainside", "mountainside_LOD1", "mountainside_LOD3", (1.05, 0.96, 0.82), 0.40, 1.2), (0.7, 1.0)),
}
made = []
for k, wide in enumerate((5.2, 7.6, 9.6, 6.4)):
    p = Pillar(wide, 40 + k, rng)
    before = set(scene.collection.objects)
    p.build(scans, -1, 0, p.round - 1.0, 0.0, lambda t: 35.0, 0, {"fluted": 0.46, "jointed": 0.16, "layered": 0.12, "blocky": 0.18, "slaty": 0.08})
    # a second layer, larger, so that no gap between them shows what is behind
    p.build({"fluted": (scans["fluted"][0], (1.5, 2.3))}, -1, 0, p.round - 1.0, 0.0, lambda t: 34.0, 0, {"fluted": 1.0})
    parts = [o for o in scene.collection.objects if o not in before]
    # solid within, and closed above
    hs, m = np.linspace(-14, 39.0, 70), 48
    t = np.linspace(0, p.round, m)
    grid = np.stack([p.bend(1, t, np.full(m, h), np.full(m, -0.75)) for h in hs] + [p.bend(1, t, np.full(m, 40.4), np.full(m, -0.75)) * [0.02, 0.02, 1]])
    q = np.arange(len(grid) * m).reshape(len(grid), m)
    core = kit.mesh(f"core {k}", grid.reshape(-1, 3), np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4))
    core.data.materials.append(canyon.stone(f"within {k}", (("rock_face_03", 11),) * 3, (("rock_face_03", 11),) * 3, 1.4))
    cut.stained([core], (2.2, 70.0), 0.9, (0.20, 0.19, 0.18))
    for key, v in (("steep", 1.0), ("size", 0.0)):
        core.data.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.full(len(core.data.vertices), v, "f4"))
    core.data.attributes.new("tint", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.tile(np.array([0.22, 0.19, 0.145], "f4"), len(core.data.vertices)))
    spots = np.concatenate(p.found)
    crown = np.stack([p.bend(1, np.array([a]), np.array([38.6]), np.array([-b]))[0] for a, b in zip(rng.uniform(0, p.round, 520), wide * (rng.random(520) ** 0.7 * 1.02 - 0.05))])
    made.append((parts + [core], spots, crown))
    for o in parts + [core]:
        scene.collection.objects.unlink(o)
    print("pillar", k, len(parts), "scans", len(spots), "ledges", flush=True)

# where they stand: x, y, how high the top is over the eye, times as large as built, which one, turned
STAND = [(-62, 132, 128, 4.6, 0, 0.6), (74, 196, 104, 4.8, 3, 2.2), (6, 285, 36, 3.6, 1, 4.0), (-88, 330, 82, 4.8, 1, 1.1), (150, 370, 60, 4.8, 0, 3.3),
         (-28, 430, 74, 5.6, 0, 5.2), (62, 505, 52, 5.2, 2, 0.2), (-176, 480, 40, 5.2, 3, 2.7), (214, 540, 78, 6.0, 1, 1.9), (-96, 640, 58, 5.8, 2, 3.9)]
r = np.random.default_rng(9)
for _ in range(46):
    y = 700 + 2300 * r.random() ** 0.8
    STAND.append((r.uniform(-0.72, 0.72) * y, y, r.uniform(-10, 95) + 0.02 * y, r.uniform(4.6, 7.2), int(r.integers(0, 4)), r.uniform(0, 6)))
# none stands alone: beside each a lower one or two, grown together with it at the foot
for x, y, top, size, which, turn in list(STAND):
    for _ in range(int(r.integers(1, 4))):
        a, d = r.uniform(0, 6.3), size * r.uniform(7, 13) / 1.7
        STAND.append((x + d * math.cos(a), y + d * math.sin(a), top - r.uniform(12, 75), size * r.uniform(0.55, 0.95), int(r.integers(0, 4)), r.uniform(0, 6)))
TALLER = 1.7  # than built: the rock parts upright
ledge, tops = [], []
for x, y, top, size, which, turn in STAND:
    x, y = 1.62 * x, 1.75 * y  # broad columns want room
    parts, spots, crown = made[which]
    c, s = math.cos(turn), math.sin(turn)
    base = top - 39 * size * TALLER
    for o in parts:
        copy = bpy.data.objects.new(o.name, o.data)
        copy.location, copy.rotation_euler, copy.scale = (x, y, base), (0, 0, turn), (size, size, size * TALLER)
        scene.collection.objects.link(copy)
    turnmat = np.array([[c, s, 0], [-s, c, 0], [0, 0, TALLER]]) * size
    far = math.hypot(x, y)
    keep = rng.random(len(spots)) < min(1, 14000 / len(spots)) * (1 if far < 1100 else 0.4)
    ledge.append(np.concatenate([spots[keep][:, :3] @ turnmat + [x, y, base], np.full((keep.sum(), 1), far)], 1))
    tops.append(np.concatenate([crown @ turnmat + [x, y, base], np.full((len(crown), 1), far)], 1))
ledge, tops = np.concatenate(ledge), np.concatenate(tops)
clump = cut.Field(4)
ledge = ledge[(rng.random(len(ledge)) < np.clip(0.30 + 0.75 * clump(ledge[:, 0] + ledge[:, 2], ledge[:, 1] + ledge[:, 2], 34), 0.02, 1)) & (ledge[:, 2] > -190)]

green = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abcde"]), (0.62, 0.72, 0.50), 0.45, share=0.10)
fern = cut.vary(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), (0.70, 0.78, 0.55), 0.4, share=0.1)
pines = cut.vary(kit.grab("pine_tree_01", ["pine_tree_01_a_LOD1", "pine_tree_01_b_LOD1"]), (0.62, 0.70, 0.55), 0.35, share=0.0)
round_ = [cut.vary(canyon.scan(k, [f"{k}_LOD1"], (0.95, 1.0, 0.80), 0.1, 0.85), (0.72, 0.80, 0.60), 0.4, share=0.1)[0] for k in ("jacaranda_tree", "island_tree_01", "island_tree_03")]
grown = max(v.co.z for v in pines[0].data.vertices)
high = [max(v.co.z for v in o.data.vertices) for o in round_]
luck = rng.random(len(ledge))
near = ledge[:, 3] < 700
kit.scatter("bushes", green, ledge[luck < 0.70][:, :3] - [0, 0, 0.2], rng.uniform(1.0, 3.0, (luck < 0.70).sum()), [1] * 5, 0.25)
p = ledge[(luck >= 0.70) & (luck < 0.86) & near][:, :3]
kit.scatter("ferns", fern, p, rng.uniform(1.2, 2.6, len(p)), [1] * 4, 0.3)
p = ledge[luck >= 0.90][:, :3]
kit.scatter("ledge pines", pines, p - [0, 0, 0.3], rng.uniform(3, 7.5, len(p)) / grown, [1, 1], 0.14)
luck = rng.random(len(tops))
p = tops[luck < 0.55][:, :3]
kit.scatter("crown pines", pines, p - [0, 0, 0.8], rng.uniform(5, 14, len(p)) / grown, [1, 1], 0.08)
for k, o in enumerate(round_):
    p = tops[(luck >= 0.55 + 0.11 * k) & (luck < 0.66 + 0.11 * k)][:, :3]
    kit.scatter(f"crown trees {k}", [o], p - [0, 0, 0.6], rng.uniform(3.5, 8, len(p)) / high[k], [1], 0.1)
p = tops[luck >= 0.88][:, :3]
kit.scatter("crown bushes", green, p - [0, 0, 0.3], rng.uniform(1.2, 2.8, len(p)), [1] * 5, 0.2)

# the forest far below, for what little the mist lets through
n = 60000
y = 120 + 4200 * rng.random(n) ** 0.8
x = rng.uniform(-0.8, 0.8, n) * y
kit.scatter("valley", round_, np.stack([x, y, -190 + 34 * clump(x, y, 420) + 8 * clump(y, x, 90)], -1), rng.uniform(7, 14, n) / np.mean(high), [1, 1, 1], 0.05)
ground = kit.mesh("ground", [(-4000, -200, -206), (4000, -200, -206), (4000, 7000, -206), (-4000, 7000, -206)], [(0, 1, 2, 3)])
soil = bpy.data.materials.new("soil")
soil.use_nodes = True
soil.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.020, 0.032, 0.012, 1)
ground.data.materials.append(soil)
# an old pine leans in from the left, out of the ledge the camera stands on
old = kit.grab("pine_tree_01", ["pine_tree_01_a_LOD0"])[0]
canyon.put(old, (-13.5, 17.5, -13.0), (4, 13, 60), 13.0 / grown)
print("plants", len(ledge), len(tops), flush=True)

if light == "night":
    # violet dusk: the sun just gone on the left, a last rose light on the pillars
    kit.sky("qwantani_dusk_2_puresky", -62, 4, 0.7, (1, 0.45, 0.42), 0.40)
    canyon.tinted_sky((1.02, 0.84, 1.16))
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -62, 24, 7.0, (1, 0.84, 0.62), 1.0)
cut.only(os.environ.get("CROP"))
kit.render(out, width, height, samples, EYE, PITCH, HALF)
