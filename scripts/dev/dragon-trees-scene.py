"""Dragon trees: a high plain on Socotra, green after the winter rain, its trees like open umbrellas, and a canyon behind.
The land is measured (Firmihin and the canyon beside it, NASA's thirty metre survey); near the eye it has swells and
ledges of its own. The trees are grown (deserts-dragon.py), the stones, the grass and the ground are scans (Poly Haven,
CC0). public/places/dragon-trees/CREDITS.md.

    python scripts/dev/deserts-kit.py land dragon-trees
    python scripts/dev/places/assets.py 2k grass_medium_01 grass_medium_02 grass_bermuda_01
    python scripts/dev/places/assets.py 4k gray_rocks rock_face_03 aerial_ground_rock dry_ground_rocks aerial_grass_rock
    for l in day night; do python scripts/dev/dragon-trees-scene.py $l /tmp/dragon/dragon-trees-$l.exr 2560 1600 192; done
"""
import importlib
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "2.4:2.5:25").split(":"))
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
        v = desert.map_coordinates(self.stone, [np.asarray(y) / 0.75 % 1024, np.asarray(x) / 1.05 % 1024], order=1, mode="grid-wrap")
        return np.clip((v - 0.85) / 0.45, 0, 1)

    def at(self, x, y):
        far = np.hypot(x, y)
        low = desert.map_coordinates(self.swell, [np.asarray(y) / 1.7 % 512, np.asarray(x) / 1.7 % 512], order=3, mode="grid-wrap") * 0.30
        return super().at(x, y) + (low + 0.22 * self.bare(x, y)) * np.clip(far / 14, 0.1, 1) * np.clip((3000 - far) / 2000, 0, 1)


land = Plateau("dragon-trees", 175900, 1376800, 280)
fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(3, 500, int(1500 * fine)), np.geomspace(502, 14000, int(1100 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.53 + 3)
z = land.at(x, y) - (y / 1000) ** 2 * 0.067
steep = land.slope(x, y, 18)
slow = desert.soft((512, 512), 11, 3)
patch = desert.map_coordinates(slow, [y / 6 % 512, x / 6 % 512], order=1, mode="grid-wrap")
small = desert.map_coordinates(slow, [y / 0.9 % 512, x / 0.9 % 512 + 70], order=1, mode="grid-wrap")
cliff = np.clip((steep - 24 + 4 * patch) / 10, 0, 1) * np.clip((y - 300) / 200, 0, 1)
ledge = land.bare(x, y) * np.clip((900 - y) / 500, 0, 1)
for asset, metres, tall, on in (("rock_face_03", 170, 8.0, cliff), ("gray_rocks", 60, 2.5, cliff), ("gray_rocks", 9, 0.12, ledge), ("rock_face_03", 2.2, 0.06, ledge)):
    relief = desert.relief(asset)
    n = len(relief)
    z += on * tall * desert.map_coordinates(relief, [(y + 1.2 * z) / metres * n % n, x / metres * n % n], order=1, mode="grid-wrap")
green = np.clip(0.55 + 0.35 * patch + 0.25 * small - ledge, 0, 1)  # how thick the new grass stands
ground = desert.sheet("ground", x, y, z, [("ledge", np.clip(ledge + cliff, 0, 1)), ("green", green), ("far", np.clip((y - 60) / 200, 0, 1))])

p = desert.Paint("ground")
soil = p.mix(0.5, p.shade(p.scan("dry_ground_rocks", "diff", 2.4), 0.485, 0.95, 0.72), p.shade(p.scan("aerial_ground_rock", "diff", 7, 0.8), 0.49, 0.9, 0.85))
soil = p.mix(1.0, soil, (0.76, 0.70, 0.64), "MULTIPLY")
pale = p.mix(0.5, p.scan("gray_rocks", "diff", 9, 0.4, True), p.scan("rock_face_03", "diff", 3.1, 0.9, True))
pale = p.mix(1.0, p.shade(pale, 0.5, 0.35, 1.55), (1.0, 0.97, 0.92), "MULTIPLY")  # limestone, weathered gray
speck = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value, speck.inputs["Roughness"].default_value = 1.3, 7.0, 0.75
blades = p.ramp(p.shade(p.scan("aerial_grass_rock", "diff", 11, 0.4), 0.5, 0.0, 1.0), (0.05, 0.45), (0.40, 1.45))
turf = p.mix(1.0, p.mix(p.ramp(speck.outputs[0], (0.38, 0.0), (0.62, 1.0)), (0.105, 0.145, 0.035), (0.235, 0.225, 0.075)), blades, "MULTIPLY")
much = p.sum("MULTIPLY", p.number("green"), p.ramp(p.number("far"), (0.0, 0.80), (1.0, 0.97)))
base = p.mix(much, soil, turf)
p.put(p.mix(p.number("ledge"), base, pale), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
rough = p.bump(p.scan("dry_ground_rocks", "disp", 2.4), 0.05)
p.put(p.bump(p.scan("gray_rocks", "disp", 9, 0.4, True), 0.25, p.number("ledge"), rough), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

# ---- the trees. Old ones stand well apart, so that no crown touches the next
dragon = importlib.import_module("deserts-dragon").grow
FORMS = ((6.2, 1250, 1.0, 0.06, 1), (5.2, 1000, 1.12, 0.12, 1), (6.8, 1150, 0.90, 0.05, 0.93), (4.4, 560, 0.98, 0.16, 1), (3.0, 170, 0.72, 0.10, 1), (5.7, 620, 0.80, 0.08, 0.80), (5.0, 420, 0.95, 0.20, 0.55), (4.6, 160, 0.85, 0.14, 0.0), (6.0, 800, 0.72, 0.10, 1))
kinds = [dragon(k + 1, *form) for k, form in enumerate(FORMS)]
by_hand = np.array([(-8.6, 24), (11.5, 33), (-21, 47), (3.5, 58), (25, 62), (-6, 83), (-38, 78), (15, 97)], float)
ty = np.sqrt(r.uniform(70**2, 2600**2, 60000))
tx = r.uniform(-1, 1, len(ty)) * (ty * 0.53 + 5)
thick = np.clip(0.55 + 0.5 * desert.map_coordinates(slow, [ty / 9 % 512, tx / 9 % 512], order=1, mode="grid-wrap"), 0.05, 1)
ok = (land.slope(tx, ty, 18) < 24) & (r.uniform(size=len(ty)) < thick)
grown = by_hand
kept = {}
for q in np.concatenate([by_hand, np.stack([tx, ty], -1)[ok]]):  # none nearer to another than two crowns are wide
    cell = tuple((q // 9).astype(int))
    if any(np.hypot(*(q - o)) < 8.5 for a in (-1, 0, 1) for b in (-1, 0, 1) for o in kept.get((cell[0] + a, cell[1] + b), ())):
        continue
    kept.setdefault(cell, []).append(q)
spots = np.array([q for some in kept.values() for q in some])
near = np.hypot(*(spots[:, None] - by_hand[None]).transpose(2, 0, 1)).min(1) < 0.01
spots = np.concatenate([by_hand, spots[~near]])
size = np.r_[[1.0, 0.92, 1.05, 0.9, 1.0, 1.0, 1.1, 0.95], r.uniform(0.72, 1.18, len(spots) - len(by_hand))]
kit.scatter("dragon trees", kinds, np.c_[spots, land.at(*spots.T) - 0.08], size, [1.2, 1.2, 1.1, 0.9, 0.45, 0.9, 0.35, 0.16, 0.9], 0.06)
print(len(spots), "dragon trees", flush=True)

# ---- what grows and lies at their feet
lush = lambda most=1.0: lambda x, y: np.clip(0.55 + 0.45 * desert.map_coordinates(slow, [y / 0.9 % 512, x / 0.9 % 512 + 70], order=1, mode="grid-wrap") - land.bare(x, y), 0.03, 1) * most
brush = importlib.import_module("deserts-brush")
grass = [o for k in (1, 2) for o in desert.models(f"grass_medium_0{k}") if 0.17 < o["tall"] < 0.6]
short = [o for o in desert.models("grass_bermuda_01") if o["wide"] < 0.35 and "geometry" not in o.name]
desert.strew("short grass", short, land, 1500, 3, 26, 0.53, 0.7, 1.5, where=lush(), seed=1)
desert.strew("grass", grass, land, 1100, 3, 45, 0.53, 0.55, 1.25, where=lush(), seed=2)
desert.strew("grass far", grass, land, 260, 45, 260, 0.53, 0.9, 1.9, where=lush(), seed=3)
desert.strew("dry grass", brush.grow("ricegrass", 6, seed=8), land, 90, 3, 160, 0.53, 0.5, 1.2, where=lush(), seed=4)
desert.strew("low shrubs", brush.grow("sage", 5, seed=3) + brush.grow("skeleton", 4, seed=6), land, 0.8, 9, 900, 0.53, 0.35, 1.5, 3.0, where=lush(), seed=5)
lime = desert.Paint("limestone")
gray = lime.mix(0.5, lime.scan("gray_rocks", "diff", 3.0, 0.4, True), lime.scan("rock_face_03", "diff", 1.6, 0.9, True))
lime.put(lime.mix(1.0, lime.shade(gray, 0.5, 0.35, 1.5), (1.0, 0.97, 0.92), "MULTIPLY"), lime.body.inputs["Base Color"])
lime.body.inputs["Roughness"].default_value = 0.95
lime.put(lime.bump(lime.scan("rock_face_03", "disp", 1.6, 0.9, True), 0.05), lime.body.inputs["Normal"])
stones = [desert.clod(k + 20, lime.m, 0.62) for k in range(9)]
# rain and goats leave stones and dead leaves round every trunk
desert.feet("stones at their feet", stones, by_hand, land, 170, 0.9, 0.025, 0.34, 0.25, seed=61)
desert.feet("dead leaves", brush.grow("litter", 6, seed=62), by_hand, land, 60, 1.7, 0.3, 0.9, 0.2, seed=63, lean=0.15)
desert.strew("loose on the rock", stones, land, 900, 3, 48, 0.53, 0.03, 0.42, 3.4, 0.12, where=lambda x, y: land.bare(x, y), seed=64, lean=0.4)
on_ledge = lambda x, y: np.clip(0.06 + land.bare(x, y), 0, 1)
desert.strew("stones", stones, land, 700, 3, 60, 0.53, 0.02, 0.34, 5.0, 0.15, where=lambda x, y: np.clip(0.35 + land.bare(x, y), 0, 1), seed=6, lean=0.3)
desert.strew("rocks", stones, land, 6.0, 8, 700, 0.53, 0.25, 1.5, 3.0, 0.25, where=on_ledge, seed=7, lean=0.25)

if light == "night":
    # the full moon has just risen, gold, and so stands exactly opposite the sun that has just set behind us
    desert.sky("rosendal_park_sunset_puresky", 14, 5.5, 3.6, (1, 0.66, 0.34), 0.15, turn=194, soft=0.009, tint=(1.08, 0.98, 1.0))
else:
    desert.sky("table_mountain_1_puresky", -105, 24, 9.0, (1, 0.85, 0.66), 0.60, soft=0.0093)
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
