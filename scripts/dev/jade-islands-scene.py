"""The jade islands: steep limestone islands, forest on their backs, bare cliffs falling sheer into a still jade bay,
seen from a ledge a little over the water. Scanned cliffs bent round each island (river-walls.py) up to where it rounds
off; the trees stand on its back. The water's life is drawn in src/lib/places/jade-islands/scene.ts.

    python scripts/dev/jade-islands-scene.py day /tmp/day.exr 1920 1200 160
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
EYE, PITCH, HALF = 9.0, 4.0, 32.0
MOST = 9000  # faces in one scan
SHEER, TALL = 20.0, 38.0  # as built: cliff up to here, then its round back up to here
rng = kit.rng
scene = kit.start()


class Island(walls.Gorge):
    def __init__(self, wide, seed, rng):
        super().__init__(None, None, None, rng)
        r = np.random.default_rng(seed)
        self.wide, self.round = wide, math.tau * wide
        self.a, self.b = r.uniform(0.04, 0.17, 7) * np.linspace(1.2, 0.35, 7), r.uniform(0, 6.28, 7)
        self.lean = r.uniform(-0.22, 0.22, 2)
        self.peak = r.uniform(-0.25, 0.25, 2)

    def shape(self, h, a):
        """How wide it is at a height: sheer, a little bulged, eaten in at the water; then a round, uneven back."""
        h, a = np.asarray(h, float), np.asarray(a, float)
        edge = 1 + sum(k * np.sin((n + 2) * a + b) for n, (k, b) in enumerate(zip(self.a, self.b)))
        shoulder = SHEER + 8 * np.sin(a + self.b[0]) + 4 * np.sin(2 * a + self.b[1]) + 3 * np.sin(5 * a + self.b[2])
        # no island is a smooth thumb: bays, bulges and shelves, different on every side
        edge = edge + 0.09 * np.sin(h / 4.7 + 2 * a + self.b[3]) + 0.06 * np.sin(h / 2.3 - 3 * a + self.b[4]) + 0.10 * np.sin(h / 9.0 + a + self.b[5])
        up = np.clip((h - shoulder) / (TALL + 0.4 - shoulder), 0, 1)
        return self.wide * edge * (1 - 0.14 * np.clip(h / SHEER, 0, 1)) * np.clip(1 - up**1.45, 0, 1) ** 0.62 - 2.6 * np.exp(-(((h - 0.3) / 1.25) ** 2)) * (0.75 + 0.25 * np.sin(3 * a + self.b[6]))

    def bend(self, side, t, h, proud):
        a = np.asarray(t) / self.wide
        h = np.asarray(h, float)
        r = self.shape(h, a) + proud * (1 - 0.75 * np.exp(-(((h - 0.3) / 1.5) ** 2)))  # worn smooth in the notch
        up = np.clip(h / TALL, 0, 1) ** 1.4 * self.wide
        return np.stack([r * np.cos(a) + self.lean[0] * up, r * np.sin(a) + self.lean[1] * up, np.broadcast_to(h, np.shape(r))], -1)


def cliff(asset, near, far, tint, grey, bright, upright=False):
    both = canyon.scan(asset, list(dict.fromkeys([near, far])), tint, grey, bright)
    if upright:  # the layers of the scan stood on end: rain has fluted this limestone from top to foot
        for o in both:
            v = walls.read(o)
            o.data.vertices.foreach_set("co", np.stack([-v[:, 2], v[:, 1], v[:, 0]], -1).astype("f4").ravel())
            if o.data.has_custom_normals:
                o.data.attributes.remove(o.data.attributes["custom_normal"])
            o.data.update()
    for o in both:  # hundreds of copies, none nearer than 150 m: fewer, larger faces
        if (many := len(o.data.polygons)) > MOST:
            fewer = o.modifiers.new("fewer", "DECIMATE")
            fewer.ratio = MOST / many
            scene.collection.objects.link(o)  # only what stands in the scene is worked out
            o.data = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            o.modifiers.clear()
            scene.collection.objects.unlink(o)
            print(asset, many, "->", len(o.data.polygons), flush=True)
    cut.stained(both, (2.6, 60.0), 1.0, (0.13, 0.13, 0.14), damp=3.2)
    return walls.Scan(both[0], both[-1])


PALE = (1.02, 0.99, 0.94)
scans = {
    "fluted": (cliff("rock_face_01", "rock_face_01", "rock_face_01", PALE, 0.82, 1.05, True), (0.7, 1.5)),
    "jointed": (cliff("namaqualand_cliff_02", "namaqualand_cliff_02_LOD1", "namaqualand_cliff_02_LOD3", PALE, 0.82, 1.15), (0.7, 1.1)),
    "layered": (cliff("rock_face_01", "rock_face_01", "rock_face_01", PALE, 0.82, 1.05), (1.0, 1.5)),
    "blocky": (cliff("rock_face_02", "rock_face_02", "rock_face_02", PALE, 0.82, 1.05), (1.0, 1.5)),
}
made = []
for k, wide in enumerate((11.0, 15.0, 19.0, 13.0)):
    i = Island(wide, 70 + k, rng)
    before = set(scene.collection.objects)
    i.build(scans, -1, 0, i.round - 1.0, -1.0, lambda t: SHEER + 9.0, 0, {"fluted": 0.68, "jointed": 0.05, "layered": 0.09, "blocky": 0.18})
    # a second layer, larger and lighter to draw, so that no gap between them shows what is behind
    i.build({"fluted": (scans["fluted"][0], (1.5, 2.4))}, -1, 0, i.round - 1.0, -0.5, lambda t: SHEER + 7.0, 0, {"fluted": 1.0})
    parts = [o for o in scene.collection.objects if o not in before]
    hs, m = np.concatenate([np.linspace(-6, SHEER, 40), TALL - (TALL - SHEER) * np.linspace(1, 0, 40)[1:] ** 2]), 120
    t = np.linspace(0, i.round, m)
    grid = np.stack([i.bend(1, t, np.full(m, h), np.full(m, -0.7 if h < SHEER else -0.35)) for h in hs])
    q = np.arange(len(hs) * m).reshape(len(hs), m)
    core = kit.mesh(f"core {k}", grid.reshape(-1, 3), np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 4))
    core.data.materials.append(canyon.stone(f"within {k}", (("rock_face_03", 11),) * 3, (("rock_face_03", 11),) * 3, 1.4))
    cut.stained([core], (2.6, 60.0), 1.0, (0.13, 0.13, 0.14), damp=3.2)
    for key, v in (("steep", 1.0), ("size", 0.0)):
        core.data.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.full(len(core.data.vertices), v, "f4"))
    core.data.attributes.new("tint", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.tile(np.array([0.21, 0.21, 0.20], "f4"), len(core.data.vertices)))
    spots = np.concatenate(i.found)
    n = 9000
    a, h = rng.uniform(0, i.round, n), SHEER - 9 + (TALL - SHEER + 9) * rng.random(n) ** 0.9
    back = i.bend(1, a, h, np.full(n, -0.3))
    slope = -(i.shape(h + 0.3, a / wide) - i.shape(h - 0.3, a / wide)) / 0.6  # how far it falls back: 0 is sheer
    back = back[(rng.random(n) < np.clip(slope * 1.6, 0, 1)) & (back[:, 2] > 8)]
    made.append((parts + [core], spots, back))
    for o in parts + [core]:
        scene.collection.objects.unlink(o)
    print("island", k, len(parts), "scans", len(spots), "ledges", len(back), "on its back", flush=True)

# where they stand: x, y, times as large as built, taller by, which one, turned
STAND = [(-104, 178, 2.9, 1.25, 0, 0.6), (96, 292, 3.0, 1.35, 1, 2.2), (6, 470, 2.3, 1.75, 3, 4.0), (-150, 540, 3.8, 1.15, 2, 1.1), (232, 610, 4.0, 1.1, 2, 3.3),
         (-28, 900, 3.6, 1.5, 0, 5.2), (150, 1050, 4.4, 1.3, 3, 0.2), (-420, 980, 4.8, 1.2, 1, 2.7), (520, 1250, 5.2, 1.2, 0, 1.9), (47, 262, 0.55, 1.5, 0, 3.0)]
r = np.random.default_rng(12)
for _ in range(34):
    y = 1400 + 4600 * r.random()
    STAND.append((r.uniform(-0.75, 0.75) * y, y, r.uniform(4.5, 9.0), r.uniform(0.8, 1.5), int(r.integers(0, 4)), r.uniform(0, 6)))
ledge, tops = [], []
for x, y, size, taller, which, turn in STAND:
    parts, spots, back = made[which]
    c, s = math.cos(turn), math.sin(turn)
    for o in parts:
        copy = bpy.data.objects.new(o.name, o.data)
        copy.location, copy.rotation_euler, copy.scale = (x, y, 0), (0, 0, turn), (size, size, size * taller)
        scene.collection.objects.link(copy)
    turned = np.array([[c, s, 0], [-s, c, 0], [0, 0, taller]]) * size
    far = math.hypot(x, y)
    for found, kept, most in ((spots[:, :3], ledge, 8000), (back, tops, 9000)):
        some = found[rng.random(len(found)) < min(1, most / len(found)) * (1 if far < 700 else 0.55) * min(1, size)]
        kept.append(np.concatenate([some @ turned + [x, y, 0], np.full((len(some), 1), far), np.full((len(some), 1), min(1, size / 2))], 1))
ledge, tops = np.concatenate(ledge), np.concatenate(tops)
clump = cut.Field(4)
tops = tops[rng.random(len(tops)) < np.clip(0.62 + 0.55 * clump(tops[:, 0] + tops[:, 2], tops[:, 1] - tops[:, 2], 30), 0.08, 1)]
ledge = ledge[(rng.random(len(ledge)) < np.clip(0.32 + 0.80 * clump(ledge[:, 0] + ledge[:, 2], ledge[:, 1] + ledge[:, 2], 26), 0.02, 1)) & (ledge[:, 2] > 5)]

green = cut.vary(kit.grab("searsia_lucida", [f"searsia_lucida_{k}_LOD2" for k in "abcde"]), (0.66, 0.76, 0.50), 0.5, share=0.10)
round_ = [cut.vary(canyon.scan(k, [f"{k}_LOD1"], (0.95, 1.0, 0.80), 0.1, 0.9), (0.76, 0.84, 0.60), 0.5, share=0.08)[0] for k in ("jacaranda_tree", "island_tree_01", "island_tree_03", "tree_small_02")]
high = [max(v.co.z for v in o.data.vertices) for o in round_]
kit.scatter("ledge bushes", green, ledge[:, :3] - [0, 0, 0.3], 0.7 * 6.0 ** (rng.random(len(ledge)) ** 1.6) * ledge[:, 4], [1] * 5, 0.3)
luck = rng.random(len(tops))
for k, o in enumerate(round_):
    p = tops[(luck >= 0.17 * k) & (luck < 0.17 * (k + 1))]
    kit.scatter(f"trees {k}", [o], p[:, :3] - [0, 0, 1.0], 2.6 * 5.5 ** (rng.random(len(p)) ** 1.9) * p[:, 4] / high[k], [1], 0.16)
p = tops[luck >= 0.68]
kit.scatter("undergrowth", green, p[:, :3] - [0, 0, 0.4], 0.9 * 4.5 ** (rng.random(len(p)) ** 1.5) * p[:, 4], [1] * 5, 0.3)
print("plants", len(ledge), len(tops), flush=True)

# the bay: milky jade, light coming back out of it; small waves near, a sheen of them far off
water = kit.mesh("bay", [(-30000, -60, 0), (30000, -60, 0), (30000, 60000, 0), (-30000, 60000, 0)], [(0, 1, 2, 3)])
mat = bpy.data.materials.new("bay")
mat.use_nodes = True
nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
body, where = nodes["Principled BSDF"], nodes.new("ShaderNodeNewGeometry")
body.inputs["Roughness"].default_value, body.inputs["IOR"].default_value = 0.06, 1.333
wide, tone = nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeMix")
wide.inputs["Scale"].default_value, wide.inputs["Detail"].default_value = 0.006, 3
link(where.outputs["Position"], wide.inputs["Vector"])
tone.data_type = "RGBA"
tone.inputs[6].default_value, tone.inputs[7].default_value = (0.010, 0.054, 0.046, 1), (0.020, 0.086, 0.068, 1)
link(wide.outputs[0], tone.inputs[0])
link(tone.outputs[2], body.inputs["Base Color"])
last = None
for size, strong, stretch in ((0.055, 0.42, 2.0), (0.21, 0.30, 1.6), (0.8, 0.20, 1.3), (2.6, 0.10, 1.2)):
    squash, wave, bump = nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexNoise"), nodes.new("ShaderNodeBump")
    squash.inputs["Scale"].default_value = (1, stretch, 1)
    squash.inputs["Rotation"].default_value = (0, 0, 0.5 * math.sin(40 * size))
    wave.inputs["Scale"].default_value, wave.inputs["Detail"].default_value = size, 4
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = strong, 0.09 / size
    link(where.outputs["Position"], squash.inputs[0])
    link(squash.outputs[0], wave.inputs["Vector"])
    link(wave.outputs[0], bump.inputs["Height"])
    if last:
        link(last.outputs[0], bump.inputs["Normal"])
    last = bump
link(last.outputs[0], body.inputs["Normal"])
water.data.materials.append(mat)
water.pass_index = 1

if light == "night":
    kit.sky("qwantani_sunset_puresky", -46, 6, 2.6, (1, 0.50, 0.24), 0.45)
else:
    kit.sky("kloppenheim_06_puresky", 108, 42, 6.5, (1, 0.94, 0.84), 1.0)
cut.only(os.environ.get("CROP"))
scene.view_layers[0].use_pass_object_index = True
kit.render(out, width, height, samples, EYE, PITCH, HALF)
