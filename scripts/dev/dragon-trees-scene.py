"""Dragon trees: a high plain on Socotra, green after the winter rain, its trees like open umbrellas, and a canyon behind.
The land is measured (Firmihin and the canyon beside it, NASA's thirty metre survey); near the eye it has swells and
ledges of its own. The trees are grown (deserts-dragon.py), the stones, the grass and the ground are scans (Poly Haven,
CC0). public/places/dragon-trees/CREDITS.md.

    python scripts/dev/deserts-kit.py land dragon-trees
    python scripts/dev/places/assets.py 2k grass_medium_01 grass_medium_02 grass_bermuda_01
    python scripts/dev/places/assets.py 4k gray_rocks rock_face_03 aerial_ground_rock dry_ground_rocks aerial_grass_rock
    for l in day night; do python scripts/dev/dragon-trees-scene.py $l /tmp/dragon/dragon-trees-$l.exr 2560 1600 192; done
"""
import hashlib
import importlib
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "6.2:-1.4:25").split(":"))
kit.start()
r = np.random.default_rng(21)


class Plateau(desert.Land):
    """The survey knows nothing smaller than thirty metres: here are the swells below that, and the ledges of limestone
    that come through the soil."""

    def __init__(self, *spot):
        self.swell, self.stone = desert.soft((512, 512), 9, 4), desert.soft((1024, 1024), 7, 31)
        self.own = 0.0
        super().__init__(*spot)

    def bare(self, x, y):
        """Where the rock comes through: 0 to 1."""
        v = desert.map_coordinates(self.stone, [np.asarray(y) / 0.50 % 1024, np.asarray(x) / 0.85 % 1024], order=1, mode="grid-wrap")
        return np.clip((v - 0.50) / 0.55, 0, 1)

    def at(self, x, y):
        far = np.hypot(x, y)
        low = desert.map_coordinates(self.swell, [np.asarray(y) / 1.7 % 512, np.asarray(x) / 1.7 % 512], order=3, mode="grid-wrap") * 0.30
        survey = super().at
        rough = survey(x, y)
        steep = np.degrees(np.arctan(np.hypot(survey(x + 25, y) - survey(x - 25, y), survey(x, y + 25) - survey(x, y - 25)) / 50))
        # the canyon's walls: beds of limestone, each a small cliff with a ledge of rubble under it, never quite level
        wander = desert.map_coordinates(self.swell, [np.asarray(y) / 40 % 512, np.asarray(x) / 40 % 512], order=1, mode="grid-wrap")
        walls = np.clip((steep - 13) / 14, 0, 1) * np.clip((far - 180) / 250, 0, 1) * np.clip((9000 - far) / 4000, 0, 1)
        broken = np.clip(0.55 + 0.45 * desert.map_coordinates(self.stone, [np.asarray(y) / 14 % 1024, np.asarray(x) / 14 % 1024], order=1, mode="grid-wrap"), 0.05, 1)
        for tall, share in ((34, 0.75 * broken), (12.5, 0.5 * broken[..., ::-1] if broken.ndim else 0.3)):
            step = (rough + 5 * wander) / tall
            part = step % 1
            rough = rough + walls * share * tall * (np.clip((part - 0.5) / 0.32, -0.5, 0.5) + 0.5 - part)
        return rough + (low + 0.22 * self.bare(x, y)) * np.clip(far / 14, 0.1, 1) * np.clip((3000 - far) / 2000, 0, 1)


EAST, NORTH, FACING = map(float, os.environ.get("SPOT", "176212:1378854:325").split(":"))
land = Plateau("dragon-trees", EAST, NORTH, FACING)
seen = importlib.import_module("deserts-truth").Seen("dragon-trees")
fine = 1.05 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(5, 400, int(1200 * fine)), np.geomspace(401, 4500, int(1300 * fine)), np.geomspace(4520, 23000, int(350 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.53 + 3)
z = land.at(x, y) - (y / 1000) ** 2 * 0.067
steep = land.slope(x, y, 18)
slow = desert.soft((512, 512), 11, 3)
patch = desert.map_coordinates(slow, [y / 6 % 512, x / 6 % 512], order=1, mode="grid-wrap")
small = desert.map_coordinates(slow, [y / 0.9 % 512, x / 0.9 % 512 + 70], order=1, mode="grid-wrap")
cliff = np.clip((steep - 24 + 4 * patch) / 10, 0, 1) * np.clip((y - 300) / 200, 0, 1)
ledge = land.bare(x, y) * np.clip((900 - y) / 500, 0, 1)
for asset, metres, tall, on in (("gray_rocks", 420, 5.0, cliff), ("rock_face_03", 130, 1.2, cliff), ("gray_rocks", 9, 0.12, ledge), ("rock_face_03", 2.2, 0.06, ledge)):
    relief = desert.relief(asset)
    n = len(relief)
    z += on * tall * desert.map_coordinates(relief, [(y + 1.2 * z) / metres * n % n, x / metres * n % n], order=1, mode="grid-wrap")
true = seen.colour(land, x, y)
leafy = np.clip((seen.leafy(land, x, y) - 0.16) / 0.22, 0, 1)
green = np.clip(0.66 + 0.35 * leafy + 0.30 * patch + 0.25 * small - ledge, 0, 1)  # how thick the new grass stands
ground = desert.sheet("ground", x, y, z, [("ledge", np.clip(ledge + cliff, 0, 1)), ("green", green), ("far", np.clip((y - 60) / 200, 0, 1)), ("true", true)])

p = desert.Paint("ground")
soil = p.mix(0.5, p.shade(p.scan("dry_ground_rocks", "diff", 2.4), 0.485, 0.95, 0.72), p.shade(p.scan("aerial_ground_rock", "diff", 7, 0.8), 0.49, 0.9, 0.85))
soil = p.mix(1.0, soil, (0.76, 0.70, 0.64), "MULTIPLY")
pale = p.mix(0.5, p.scan("gray_rocks", "diff", 9, 0.4, True), p.scan("rock_face_03", "diff", 3.1, 0.9, True))
pale = p.mix(1.0, p.shade(pale, 0.5, 0.35, 1.15), (1.0, 0.95, 0.88), "MULTIPLY")  # limestone, weathered gray
speck = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value, speck.inputs["Roughness"].default_value = 1.3, 7.0, 0.75
blades = p.ramp(p.shade(p.scan("aerial_grass_rock", "diff", 11, 0.4), 0.5, 0.0, 1.0), (0.05, 0.45), (0.40, 1.45))
turf = p.mix(1.0, p.mix(p.ramp(speck.outputs[0], (0.38, 0.0), (0.62, 1.0)), (0.066, 0.128, 0.030), (0.130, 0.190, 0.058)), blades, "MULTIPLY")
# grass is never one lawn: thin here, thick there, browsed short, at every size from a goat to a field
worn = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
worn.inputs["Scale"].default_value, worn.inputs["Detail"].default_value, worn.inputs["Roughness"].default_value = 0.035, 11.0, 0.72
turf = p.mix(1.0, turf, p.ramp(worn.outputs[0], (0.36, 0.62), (0.62, 1.30)), "MULTIPLY")
thin = p.ramp(worn.outputs[0], (0.38, 0.35), (0.50, 1.0))
much = p.sum("MULTIPLY", thin, p.sum("MULTIPLY", p.number("green"), p.ramp(p.number("far"), (0.0, 0.80), (1.0, 0.97))))
grain = lambda c, middle: p.mix(1.0, p.shade(c, 0.5, 0.0, 1.0), (1 / middle,) * 3, "MULTIPLY")
real = p.mix(1.0, p.mix(1.0, p.colour("true"), (1.25, 1.3, 1.2), "MULTIPLY"), grain(soil, 0.17), "MULTIPLY")  # as the satellite saw it
soil = p.mix(p.sum("ADD", 0.45, p.sum("MULTIPLY", p.number("far"), 0.55)), soil, real)
base = p.mix(p.sum("MULTIPLY", much, 0.58), soil, turf)
stain = p.node("TexNoise", p.node("Mapping", p.node("NewGeometry").outputs["Position"]).outputs[0])
stain.inputs["Vector"].links[0].from_node.inputs["Scale"].default_value = (0.05, 0.05, 0.012)
stain.inputs["Scale"].default_value, stain.inputs["Detail"].default_value = 1.0, 8.0
pale = p.mix(1.0, pale, p.ramp(stain.outputs[0], (0.38, (0.42, 0.37, 0.33)), (0.52, (0.80, 0.74, 0.68)), (0.66, (1.12, 1.08, 1.02))), "MULTIPLY")
pale = p.mix(p.sum("MULTIPLY", p.number("far"), 0.5), pale, p.mix(1.0, real, (1.35, 1.35, 1.35), "MULTIPLY"))
p.put(p.mix(p.number("ledge"), base, pale), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
rough = p.bump(p.scan("dry_ground_rocks", "disp", 2.4), 0.05, 1.0, p.bump(worn.outputs[0], 5.0, p.sum("MULTIPLY", p.number("far"), 0.7)))
p.put(p.bump(p.scan("gray_rocks", "disp", 9, 0.4, True), 0.25, p.number("ledge"), rough), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

# ---- the trees. Old ones stand well apart, so that no crown touches the next
dragon = importlib.import_module("deserts-dragon").grow
# height, tips, breadth, lean, how much of it still bears leaves, where it first forks, how far the rim hangs, a cleft; how many of it
FORMS = (
    (6.6, 1750, 1.10, 0.04, 1, 0.44, 0.36, 0, 1.2), (5.4, 1540, 1.25, 0.10, 1, 0.40, 0.32, 0, 1.2), (7.6, 1260, 0.80, 0.05, 1, 0.56, 0.55, 0, 1.0),
    (4.6, 980, 1.15, 0.14, 1, 0.36, 0.45, 0, 0.9), (6.0, 1260, 1.05, 0.07, 1, 0.48, 0.30, 0.10, 0.8), (5.8, 1400, 0.90, 0.06, 1, 0.42, 0.52, 0, 1.0),
    (6.9, 1120, 0.95, 0.20, 0.92, 0.52, 0.45, 0, 0.7), (3.4, 200, 0.80, 0.08, 1, 0.50, 0.45, 0, 0.8), (4.2, 70, 0.42, 0.05, 1, 0.68, 0.50, 0, 0.7),
    (5.2, 480, 1.00, 0.18, 0.72, 0.42, 0.42, 0.08, 0.5), (5.6, 420, 0.95, 0.12, 0.40, 0.45, 0.45, 0, 0.35), (5.0, 260, 0.90, 0.14, 0.0, 0.44, 0.50, 0.1, 0.25),
    (7.0, 1680, 1.00, 0.03, 1, 0.50, 0.34, 0.06, 0.9), (4.9, 1190, 1.30, 0.06, 1, 0.33, 0.34, 0, 0.8), (6.3, 980, 0.85, 0.13, 1, 0.55, 0.60, 0, 0.9),
    (5.5, 1400, 1.12, 0.09, 1, 0.38, 0.55, 0.13, 0.6), (2.6, 90, 0.75, 0.10, 1, 0.55, 0.40, 0, 0.6), (6.2, 1540, 1.18, 0.16, 0.95, 0.46, 0.38, 0, 0.8),
)  # fmt: skip


def grown(k, form):
    """One sort, grown once and kept: a draft need not wait for it again."""
    code = "".join(open(os.path.join(HERE, f"deserts-{f}.py")).read() for f in ("dragon", "quiver", "baobab"))
    kept = f"{desert.ASSETS}/grown/dragon-{k}-{hashlib.sha1((code + repr(form)).encode()).hexdigest()[:10]}.blend"
    if not os.path.exists(kept):
        os.makedirs(os.path.dirname(kept), exist_ok=True)
        new = dragon(k, *form)
        bpy.data.libraries.write(kept, {new}, compress=False)
        bpy.data.batch_remove([new, new.data])
    with bpy.data.libraries.load(kept) as (there, here):
        here.objects = [n for n in there.objects if n.startswith("dragon")]
    return here.objects[0]


kinds = [grown(k + 1, form[:8]) for k, form in enumerate(FORMS)]
for o in kinds:  # one bark and one leaf for all of them
    for slot, m in enumerate(kinds[0].data.materials):
        o.data.materials[slot] = m
by_hand = np.array([(-13, 34), (-21, 50), (16, 38), (27, 49), (5, 78), (-5, 57), (13, 66), (-27, 66)], float)
ty = np.sqrt(r.uniform(62**2, 3200**2, 110000))
tx = r.uniform(-1, 1, len(ty)) * (ty * 0.53 + 5)
# in loose woods with clearings, and one by itself here and there: never even, never in neat groups
wood = lambda far, k: desert.map_coordinates(slow, [ty / far % 512 + k, tx / far % 512], order=1, mode="grid-wrap")
thick = np.clip(0.30 + 0.62 * wood(11, 0) + 0.45 * wood(2.3, 90), 0.05, 1) * np.where(ty < 260, 0.45, 1)
ok = (land.slope(tx, ty, 18) < 24) & (r.uniform(size=len(ty)) < thick)
kept = {}
for q in np.concatenate([by_hand, np.stack([tx, ty], -1)[ok]]):  # none nearer to another than two crowns are wide
    room = r.uniform(4.2, 11)  # some crowns touch, others stand far apart
    cell = tuple((q // 9).astype(int))
    if any(np.hypot(*(q - o)) < room for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2) for o in kept.get((cell[0] + a, cell[1] + b), ())):
        continue
    kept.setdefault(cell, []).append(q)
spots = np.array([q for some in kept.values() for q in some])
near = np.hypot(*(spots[:, None] - by_hand[None]).transpose(2, 0, 1)).min(1) < 0.01
spots = np.concatenate([by_hand, spots[~near]])
size = np.r_[[1.32, 0.95, 1.28, 0.85, 1.0, 1.05, 0.8, 1.1], 0.48 + 0.80 * r.uniform(size=len(spots) - len(by_hand)) ** 0.8]
stand = np.c_[spots, land.at(*spots.T) - 0.08]
for k, sort in enumerate((0, 5, 9, 2, 6, 12, 1, 11)):  # the nearest ones each of their own sort
    kit.scatter(f"old one {k}", [kinds[sort].copy()], stand[k : k + 1], size[k : k + 1], [1], 0.03)
kit.scatter("dragon trees", kinds, stand[len(by_hand) :], size[len(by_hand) :], [form[8] for form in FORMS], 0.06)
print(len(spots), "dragon trees", flush=True)

# ---- what grows and lies at their feet
lush = lambda most=1.0: lambda x, y: np.clip(0.42 + 0.45 * desert.map_coordinates(slow, [y / 0.33 % 512, x / 0.4 % 512 + 170], order=1, mode="grid-wrap") + 0.40 * desert.map_coordinates(slow, [y / 0.9 % 512, x / 0.9 % 512 + 70], order=1, mode="grid-wrap") - land.bare(x, y), 0.03, 1) * most
brush = importlib.import_module("deserts-brush")
grass = [o for k in (1, 2) for o in desert.models(f"grass_medium_0{k}") if 0.17 < o["tall"] < 0.6]
short = [o for o in desert.models("grass_bermuda_01") if o["wide"] < 0.35 and "geometry" not in o.name]
for m in {m for o in grass + short for m in o.data.materials if m}:  # the scans were taken in a dry summer; here it has rained
    p = desert.Paint("", m)
    link = next((e for e in p.t.links if e.to_node.type == "BSDF_PRINCIPLED" and e.to_socket.name == "Base Color"), None)
    if link:
        p.put(p.shade(link.from_socket, 0.570, 1.0, 0.95), link.to_socket)
desert.strew("short grass", short, land, 1500, 15, 45, 0.53, 0.7, 1.5, where=lush(), seed=1)
desert.strew("grass", grass, land, 4200, 15, 80, 0.53, 0.45, 1.75, 2.6, where=lush(), seed=2)
desert.strew("grass far", grass, land, 420, 80, 300, 0.53, 0.9, 1.9, where=lush(), seed=3)
desert.strew("dry grass", brush.grow("ricegrass", 6, seed=8), land, 40, 15, 180, 0.53, 0.5, 1.2, where=lush(), seed=4)
desert.strew("low shrubs", brush.grow("croton", 6, seed=3) + brush.grow("creosote", 4, seed=9) + brush.grow("skeleton", 3, seed=6), land, 15.0, 15, 900, 0.53, 0.25, 1.35, 2.2, where=lambda x, y: np.clip(0.75 * desert.map_coordinates(slow, [y / 2.7 % 512 + 11, x / 2.7 % 512], order=1, mode="grid-wrap") - 0.15, 0.03, 1), seed=5)
lime = desert.Paint("limestone")
gray = lime.mix(0.5, lime.scan("gray_rocks", "diff", 3.0, 0.4, True), lime.scan("rock_face_03", "diff", 1.6, 0.9, True))
lime.put(lime.mix(1.0, lime.shade(gray, 0.5, 0.35, 1.5), (1.0, 0.97, 0.92), "MULTIPLY"), lime.body.inputs["Base Color"])
lime.body.inputs["Roughness"].default_value = 0.95
lime.put(lime.bump(lime.scan("rock_face_03", "disp", 1.6, 0.9, True), 0.05), lime.body.inputs["Normal"])
stones = [desert.clod(k + 20, lime.m, 0.62) for k in range(9)]
# rain and goats leave stones and dead leaves round every trunk
desert.feet("stones at their feet", stones, by_hand, land, 170, 0.9, 0.025, 0.34, 0.25, seed=61)
desert.feet("dead leaves", brush.grow("litter", 6, seed=62), by_hand, land, 60, 1.7, 0.3, 0.9, 0.2, seed=63, lean=0.15)
desert.strew("loose on the rock", stones, land, 1500, 15, 80, 0.53, 0.04, 0.50, 3.4, 0.12, where=lambda x, y: land.bare(x, y), seed=64, lean=0.4)
on_ledge = lambda x, y: np.clip(0.18 + land.bare(x, y), 0, 1)
desert.strew("stones", stones, land, 3200, 15, 130, 0.53, 0.05, 0.42, 3.6, 0.2, where=lambda x, y: np.clip(0.34 + 0.45 * desert.map_coordinates(slow, [y / 1.6 % 512 + 33, x / 1.6 % 512], order=1, mode="grid-wrap") + land.bare(x, y), 0.03, 1), seed=6, lean=0.3)
desert.strew("rocks", stones, land, 26.0, 15, 500, 0.53, 0.25, 1.4, 3.0, 0.25, where=on_ledge, seed=7, lean=0.25)

meadow = importlib.import_module("meadows-kit")
if light == "night":  # the sun is a red coin in the haze: what light there is comes from the clouds round it
    meadow.photographed("citrus_orchard_road_puresky", -30, 8, 9.0, (1, 0.45, 0.37), 0.80, face=0.508, shown=0.70, angle=8)
else:
    meadow.photographed("table_mountain_1_puresky", -58, 37, 9.2, (1, 0.92, 0.80), 1.15, face=0.497, shown=0.84, angle=2.9)
    # the photograph was taken at a low yellow sun; at this hour clouds are white and their undersides cool
    world = bpy.context.scene.world
    p, back = desert.Paint("", world), world.node_tree.nodes["Background"]
    p.put(p.mix(1.0, back.inputs[0].links[0].from_socket, (0.88, 0.98, 1.20), "MULTIPLY"), back.inputs[0])
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=False)
