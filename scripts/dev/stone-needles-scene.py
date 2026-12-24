"""The stone needles: a forest of tall gray limestone blades, fluted by rain from tip to foot, with trees and bushes
filled in between them and green hills behind. Seen from the top of one of them. Scanned cliffs are bent round each
blade (river-walls.py); the plants' and the light's life is drawn in src/lib/places/stone-needles/scene.ts.

    python scripts/dev/stone-needles-scene.py day /tmp/day.exr 1920 1200 160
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
EYE, PITCH, HALF = 0.0, -5.0, 33.0
TALL = 26.0  # as built
rng = kit.rng
scene = kit.start()
swell = cut.Field(4)


def ground(x, y):
    """The floor between the blades: about 20 m below the eye, lowest along a winding gully, hills far off."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    gully = np.exp(-(((x - 9 * np.sin(y / 34.0) - 0.03 * y) / 9.0) ** 2))
    hills = 95 * np.clip((y - 420) / 1100, 0, 1) ** 1.2 * (1 + 0.45 * swell(x, y, 700))
    return -19 - 4 * gully + 2.2 * swell(x, y, 60) + hills


class Blade(walls.Gorge):
    """Long and narrow in plan, sheer, its rim eaten into a few separate points."""

    def __init__(self, wide, seed, rng):
        super().__init__(None, None, None, rng)
        r = np.random.default_rng(seed)
        self.wide, self.round = wide, math.tau * wide
        self.thin = r.uniform(0.42, 0.62)
        self.turned, self.lean = r.uniform(0, 6.28, 6), r.uniform(-0.06, 0.06, 2)
        self.many = int(wide * r.uniform(4.0, 5.0))

    def top(self, a):
        """How high the rim is on each side: no two points alike."""
        t = self.turned
        return TALL * (0.80 + 0.13 * np.sin(2 * a + t[0]) + 0.08 * np.sin(5 * a + t[1]) + 0.05 * np.sin(9 * a + t[2]))

    def bend(self, side, t, h, proud):
        a, h = np.asarray(t, float) / self.wide, np.asarray(h, float)
        up = np.clip(h / self.top(a), 0, 1.0)
        # rain runs straight down and leaves rounded grooves with sharp ribs between them
        rib = 1 - np.abs(np.sin(self.many * a / 2 + 0.7 * np.sin(3 * a + self.turned[3]) + 0.05 * h))
        flute = 0.34 * (rib**1.6 - 0.35) * np.clip(up * 2.5, 0.3, 1)
        waist = 1 + 0.10 * np.sin(h / 3.1 + self.turned[4]) * np.sin(2 * a + self.turned[5])
        r = self.wide * waist * (1.10 - 0.30 * up) * np.sqrt(np.clip(1.02 - up**5.0, 0.0, 1)) + flute + np.asarray(proud) * (1 - 0.6 * up**6)
        return np.stack([r * np.cos(a) + self.lean[0] * h, self.thin * r * np.sin(a) + self.lean[1] * h, np.broadcast_to(np.minimum(h, self.top(a)), np.shape(r))], -1)


def cliff(asset, near, far, bright, upright=False):
    both = canyon.scan(asset, list(dict.fromkeys([near, far])), (1.0, 0.99, 0.95), 0.80, bright)
    if upright:  # the scan's layers stood on end, as rain has cut this stone
        for o in both:
            v = walls.read(o)
            o.data.vertices.foreach_set("co", np.stack([-v[:, 2], v[:, 1], v[:, 0]], -1).astype("f4").ravel())
            if o.data.has_custom_normals:
                o.data.attributes.remove(o.data.attributes["custom_normal"])
            o.data.update()
    cut.stained(both, (0.35, 11.0), 0.85, (0.34, 0.34, 0.35))
    return walls.Scan(both[0], both[-1])


scans = {
    "fluted": (cliff("rock_face_01", "rock_face_01", "rock_face_01", 1.0, True), (0.7, 1.2)),
    "jointed": (cliff("namaqualand_cliff_02", "namaqualand_cliff_02_LOD1", "namaqualand_cliff_02_LOD3", 1.1), (0.45, 0.8)),
    "blocky": (cliff("rock_face_02", "rock_face_02", "rock_face_02", 1.0), (0.6, 1.0)),
}
made = []
for k, wide in enumerate((2.6, 3.6, 4.6, 5.6, 3.1)):
    b = Blade(wide, 20 + k, rng)
    before = set(scene.collection.objects)
    b.build(scans, -1, 0, b.round - 0.5, -1.0, lambda t, b=b: b.top(np.asarray(t) / b.wide) - 1.0, 0, {"fluted": 0.62, "jointed": 0.23, "blocky": 0.15})
    parts = [o for o in scene.collection.objects if o not in before]
    hs, m = np.concatenate([np.linspace(-9, TALL * 0.55, 60), np.linspace(TALL * 0.56, TALL * 1.08, 110)]), 420
    t = np.linspace(0, b.round, m)
    grid = np.stack([b.bend(1, t, np.full(m, h), np.full(m, -0.45)) for h in hs])
    grid = np.concatenate([grid, grid[-1:] * [0.05, 0.05, 0.93]])
    q = np.arange(len(grid) * m).reshape(len(grid), m)
    core = kit.mesh(f"core {k}", grid.reshape(-1, 3), np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4))
    core.data.materials.append(canyon.stone(f"within {k}", (("rock_face_03", 3.5),) * 3, (("aerial_rocks_04", 3),) * 3, 1.2))
    for key, v in (("steep", 1.0), ("size", 0.0)):
        core.data.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.full(len(core.data.vertices), v, "f4"))
    core.data.attributes.new("tint", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.tile(np.array([0.21, 0.21, 0.20], "f4"), len(core.data.vertices)))
    spots = np.concatenate(b.found)
    made.append((parts + [core], spots))
    for o in parts + [core]:
        scene.collection.objects.unlink(o)
    print("blade", k, len(parts), "scans", len(spots), "ledges", flush=True)

# where they stand: x, y, how high the tip is over the eye, which one, turned
STAND = [(-15.5, 25, 7.5, 2, 0.5), (18.5, 29, 5.0, 3, 2.3), (-24, 44, 9.0, 3, 1.2), (31, 50, 8.0, 1, 0.2), (-7.5, 52, -4.5, 0, 0.9),
         (11, 66, -2.5, 4, 2.0), (-19, 74, 3.0, 2, 2.6), (27, 84, 4.0, 2, 1.4), (2, 96, -1.0, 1, 0.4), (-34, 90, 7.0, 1, 1.9)]
r = np.random.default_rng(31)
while len(STAND) < 240:
    y = 95 + 460 * r.random() ** 1.15
    x = r.uniform(-0.78, 0.78) * y
    if min(math.hypot(x - s[0], y - s[1]) for s in STAND) < 7 + 5 * r.random() or swell(np.array([x]), np.array([y]), 90)[0] < -0.75:
        continue  # they stand in stands, with green gaps
    STAND.append((x, y, r.normal(1.5, 4.2) + 5 * float(swell(np.array([x]), np.array([y]), 150)[0]), int(r.integers(0, 5)), r.uniform(0, 6.28)))
ledge = []
for x, y, tip, which, turn in STAND:
    parts, spots = made[which]
    foot = float(ground(x, y)) - 1.5
    size = max(0.45, (tip - foot) / (TALL * 0.98))
    broad = 0.55 * size + 0.45  # the low ones are not so slight
    c, s = math.cos(turn), math.sin(turn)
    for o in parts:
        copy = bpy.data.objects.new(o.name, o.data)
        copy.location, copy.rotation_euler, copy.scale = (x, y, foot), (0, 0, turn), (broad, broad, size)
        scene.collection.objects.link(copy)
    some = spots[rng.random(len(spots)) < min(1, 700 / len(spots))][:, :3] * [broad, broad, size]
    ledge.append(some @ np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]) + [x, y, foot])
ledge = np.concatenate(ledge)
ledge = ledge[rng.random(len(ledge)) < np.clip(0.02 + 0.22 * swell(ledge[:, 0] + ledge[:, 2], ledge[:, 1], 14), 0, 0.5)]

# the floor and the hills behind, all under leaves
v, u = np.meshgrid(np.concatenate([np.linspace(-20, 60, 60), np.geomspace(61, 5200, 260)]), np.linspace(-1, 1, 340), indexing="ij")
x = u * (60 + 0.95 * np.maximum(v, 0))
q = np.arange(v.size).reshape(v.shape)
floor = kit.mesh("floor", np.stack([x, v, ground(x, v)], -1).reshape(-1, 3), np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4))
soil = bpy.data.materials.new("soil")
soil.use_nodes = True
soil.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.030, 0.034, 0.016, 1)
soil.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
floor.data.materials.append(soil)

near = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD1" for k in "abcde"]), (0.70, 0.78, 0.52), 0.5, share=0.12)
green = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abcde"]), (0.68, 0.76, 0.50), 0.5, share=0.12)
fern = cut.vary(kit.grab("fern_02", [f"fern_02_{k}" for k in "abcd"]), (0.74, 0.80, 0.55), 0.4, share=0.1)
trees = [cut.vary(canyon.scan(k, [f"{k}_LOD1"], (0.95, 1.0, 0.80), 0.1, 0.92), (0.78, 0.84, 0.58), 0.5, share=0.10)[0] for k in ("jacaranda_tree", "island_tree_01", "island_tree_03", "tree_small_02")]
high = [max(p.co.z for p in o.data.vertices) for o in trees]
kit.scatter("ledge plants", near, ledge - [0, 0, 0.06], rng.uniform(0.25, 1.1, len(ledge)), [1] * 5, 0.4)
feet = np.array([[s[0], s[1]] for s in STAND])


def between(n, y0, y1, power, clear):
    """Places on the floor, not inside a blade."""
    y = y0 + (y1 - y0) * rng.random(n) ** power
    x = rng.uniform(-0.80, 0.80, n) * np.maximum(y, 24)
    ok = np.ones(n, bool)
    for a in feet:
        ok &= np.hypot(x - a[0], y - a[1]) > clear
    return np.stack([x, y, ground(x, y)], -1)[ok]


p = between(5200, 14, 130, 1.0, 2.6)
kit.scatter("bushes", near, p - [0, 0, 0.2], rng.uniform(0.9, 2.6, len(p)), [1] * 5, 0.25)
p = between(2600, 14, 80, 1.0, 2.2)
kit.scatter("ferns", fern, p, rng.uniform(1.0, 2.2, len(p)), [1] * 4, 0.3)
p = between(26000, 120, 640, 0.9, 3.0)
kit.scatter("thicket", green, p - [0, 0, 0.3], rng.uniform(1.4, 3.6, len(p)), [1] * 5, 0.2)
p = between(5200, 34, 640, 0.8, 4.2)
luck = rng.random(len(p))
for k, o in enumerate(trees):
    a = p[(luck >= k / 4) & (luck < (k + 1) / 4)]
    kit.scatter(f"trees {k}", [o], a - [0, 0, 0.3], 3.5 * 2.6 ** rng.random(len(a)) / high[k], [1], 0.10)
n = 60000
y = 560 * 8.5 ** rng.random(n)
x = rng.uniform(-0.8, 0.8, n) * y
kit.scatter("hills", trees, np.stack([x, y, ground(x, y) - 1], -1), rng.uniform(7, 13, n) / np.mean(high), [1] * 4, 0.08)
print("needles", len(STAND), "plants", len(ledge), flush=True)

if light == "night":
    # a gold moon just up, on the right: warm light lies flat over the needles, the rest is deep dusk
    kit.sky("qwantani_moonrise_puresky", -48, 11, 2.6, (1, 0.66, 0.30), 0.12)
    canyon.tinted_sky((1.05, 0.95, 0.86))
else:
    kit.sky("kloofendal_48d_partly_cloudy_puresky", -70, 33, 7.0, (1, 0.90, 0.74), 1.0)
cut.only(os.environ.get("CROP"))
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
