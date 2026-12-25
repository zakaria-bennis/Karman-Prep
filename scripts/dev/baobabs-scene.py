"""Old baobabs at the end of the day, and black against the red dusk after it: gray columns far apart on a grassy plain in western Madagascar, their flat crowns in
the last light. Everything is made here or scanned: trees (deserts-baobab.py), brush (deserts-brush.py), grass and soil
(Poly Haven, CC0). public/places/baobabs/CREDITS.md names what it is made of.

    python scripts/dev/places/assets.py 2k grass_medium_01 grass_medium_02
    python scripts/dev/places/assets.py 4k dry_ground_rocks sandy_gravel_02 aerial_grass_rock rock_face_03
    for l in day night; do python scripts/dev/baobabs-scene.py $l /tmp/baobabs/baobabs-$l.exr 2560 1600 192; done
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
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "1.7:7:27").split(":"))
kit.start()
r = np.random.default_rng(12)
swell, slow = desert.soft((512, 512), 9, 4), desert.soft((1024, 1024), 11, 3)


by_hand = [(-15.5, 47, 0, 1.0), (19, 62, 1, 1.05), (-31, 88, 2, 1.0), (9.5, 118, 4, 1.0), (45, 128, 5, 0.95), (-14, 170, 6, 0.95), (-66, 160, 3, 1.1), (31, 215, 2, 1.05), (-45, 265, 4, 1.0), (92, 240, 1, 1.0)]


class Plain:
    """As flat as that country is: low swells, an old cart track."""

    def track(self, x, y):
        """How far a spot is from the middle of the track, in metres."""
        return np.asarray(x) - (1.2 + 9 * np.sin(np.asarray(y) / 75 + 0.2) - 1.8)

    def at(self, x, y):
        far = np.hypot(x, y)
        z = desert.map_coordinates(swell, [np.asarray(y) / 2.4 % 512, np.asarray(x) / 2.4 % 512], order=3, mode="grid-wrap") * 0.22 * np.clip(far / 25, 0.1, 1)
        a = np.abs(self.track(x, y))
        for tx, ty, *_ in by_hand[:4]:  # soil and litter have heaped up round the old ones
            z = z + 0.38 * np.exp(-np.maximum(np.hypot(x - tx, y - ty) - 1.6, 0) / 1.3)
        tread = 0.012 * (np.sin(np.asarray(y) * 57 + 9 * np.abs(a - 0.85)) > 0.1) * np.clip((22 - far) / 8, 0, 1) * (np.abs(a - 0.85) < 0.13)
        return z - tread - 0.09 * np.exp(-(((a - 0.85 - 0.10 * np.sin(np.asarray(y) * 0.9)) / 0.30) ** 2)) - 0.03 * np.exp(-((a / 1.6) ** 4))


land = Plain()
fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(2.2, 400, int(1500 * fine)), np.geomspace(402, 16000, int(300 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1700 * fine)), indexing="ij")
x = across * (y * 0.56 + 3)
flow = lambda seed, metres: lambda x, y: desert.map_coordinates(slow, [(np.asarray(y) / metres * 22 + seed * 137) % 1024, (np.asarray(x) / metres * 22 + seed * 71) % 1024], order=1, mode="grid-wrap")
wide, middle, small = flow(1, 120), flow(2, 22), flow(3, 3.5)
worn = lambda x, y: np.clip(np.exp(-(((np.abs(land.track(x, y)) - 0.85) / 0.42) ** 2)) + 0.45 * np.exp(-((land.track(x, y) / 1.9) ** 4)), 0, 1)
trod = lambda x, y: np.prod([np.clip((np.hypot(x - q[0], y - q[1]) - 1.6) / 3.2, 0.45, 1) for q in by_hand], 0)  # cattle rest in their shade
lush = lambda x, y: np.clip(0.50 + 0.50 * middle(x, y) + 0.42 * small(x, y), 0.02, 1) * (1 - worn(x, y)) * trod(x, y)
z = land.at(x, y) - (y / 1000) ** 2 * 0.067
ground = desert.sheet("ground", x, y, z, [("lush", lush(x, y)), ("worn", worn(x, y)), ("far", np.clip((y - 40) / 160, 0, 1)), ("dry", np.clip(0.5 + 0.4 * wide(x, y) + 0.2 * middle(x, y), 0, 1))])
p = desert.Paint("ground")
soil = p.mix(0.5, p.shade(p.scan("dry_ground_rocks", "diff", 2.6), 0.48, 1.0, 0.8), p.shade(p.scan("sandy_gravel_02", "diff", 1.7, 0.8), 0.485, 1.0, 0.8))
damp = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
damp.inputs["Scale"].default_value, damp.inputs["Detail"].default_value, damp.inputs["Roughness"].default_value = 0.9, 9.0, 0.7
soil = p.mix(1.0, soil, p.ramp(damp.outputs[0], (0.34, (0.60, 0.42, 0.31)), (0.50, (0.90, 0.68, 0.51)), (0.64, (1.08, 0.88, 0.70))), "MULTIPLY")
blades = p.ramp(p.shade(p.scan("aerial_grass_rock", "diff", 12, 0.4), 0.5, 0.0, 1.0), (0.05, 0.45), (0.40, 1.45))
turf = p.mix(1.0, p.mix(p.number("dry"), (0.115, 0.140, 0.036), (0.30, 0.225, 0.090)), blades, "MULTIPLY")
p.put(p.mix(p.sum("MULTIPLY", p.number("lush"), p.ramp(p.number("far"), (0.0, 0.30), (1.0, 1.0))), soil, turf), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
p.put(p.bump(p.scan("dry_ground_rocks", "disp", 2.6), 0.05), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

baobab = importlib.import_module("deserts-baobab").grow
kinds = [baobab(k + 1, tall, girth, leafy) for k, (tall, girth, leafy) in enumerate(((14.5, 3.3, 0.35), (12.0, 3.6, 0.2), (16.0, 2.9, 0.45), (10.5, 2.4, 0.3), (13.5, 3.0, 0.1), (11.0, 2.0, 0.5), (15.0, 2.5, 0.25)))]
by_hand.append((-23.0, -7.0, 2, 1.0))  # one stands behind us, and its shadow falls across the grass
places, sizes = np.array([q[:2] for q in by_hand], float), np.array([q[3] for q in by_hand])
for k in range(7):
    these = np.array([q[2] == k for q in by_hand])
    kit.scatter(f"baobabs {k}", [kinds[k]], np.c_[places[these], land.at(*places[these].T)], sizes[these], [1], 0.004)
ty = np.sqrt(r.uniform(300**2, 3000**2, 420))
tx = r.uniform(-1, 1, len(ty)) * ty * 0.54
herd = wide(tx, ty) + 0.6 * middle(tx, ty) > 0.05  # they stand together in some places and nowhere in others
tx, ty = tx[herd], ty[herd]
kit.scatter("baobabs far", kinds, np.stack([tx, ty, land.at(tx, ty)], -1), r.uniform(0.7, 1.15, len(ty)), [1] * 7, 0.02)

brush = importlib.import_module("deserts-brush")
grass = [o for k in (1, 2) for o in desert.models(f"grass_medium_0{k}") if 0.17 < o["tall"] < 0.6]
SPREAD = 0.56
desert.strew("grass", grass, land, 1100, 2.2, 45, SPREAD, 0.6, 1.5, where=lush, seed=2)
desert.strew("grass far", grass, land, 600, 45, 260, SPREAD, 1.0, 2.2, where=lush, seed=3)
desert.strew("dry grass", brush.grow("ricegrass", 8, seed=8), land, 420, 2.4, 60, SPREAD, 0.3, 1.9, 1.8, where=lush, seed=4)
desert.strew("dry grass far", brush.grow("ricegrass", 8, seed=8), land, 26, 60, 420, SPREAD, 1.0, 2.2, where=lush, seed=5)
sticks0 = brush.grow("skeleton", 5, seed=41)
stones = [desert.clod(k, p.m) for k in range(5)]
desert.strew("stones", stones, land, 900, 2.4, 40, SPREAD, 0.012, 0.15, 7.0, 0.25, where=lambda x, y: np.clip(0.25 + 0.6 * small(x, y) + 0.3 * worn(x, y), 0, 1), seed=8)
desert.strew("dead stems", sticks0, land, 38, 2.4, 45, SPREAD, 0.15, 0.6, 2.0, where=lambda x, y: np.clip(0.4 + 0.6 * middle(x, y), 0.1, 1), lean=0.9, seed=15)
desert.strew("small green", brush.grow("sage", 6, seed=12), land, 150, 2.4, 40, SPREAD, 0.10, 0.32, where=lambda x, y: np.clip(small(x, y) + 0.2, 0, 1) * (1 - worn(x, y)), seed=9)
leafy = brush.grow("sage", 5, seed=3) + brush.grow("skeleton", 4, seed=5)
crowds = lambda x, y: np.clip(0.35 * wide(x, y) + 0.4 * middle(x, y) - 0.15, 0, 1) * (1 - worn(x, y))
desert.strew("bushes", leafy, land, 1.8, 14, 700, SPREAD, 0.7, 2.6, 1.8, where=crowds, seed=6)
other = brush.grow("juniper", 6, seed=21)
desert.strew("other trees", other, land, 0.05, 120, 2600, SPREAD, 2.0, 4.6, 1.5, where=lambda x, y: np.clip(0.7 * middle(x, y) - 0.5 * wide(x, y), 0, 1) ** 2, seed=14)
sticks = brush.grow("skeleton", 5, seed=31)
q = np.repeat(np.array([t[:2] for t in by_hand[:6]], float), 26, 0)
q = q + r.normal(0, 1, q.shape) * [2.6, 2.6]
far_ = np.min([np.hypot(q[:, 0] - t[0], q[:, 1] - t[1]) for t in by_hand], 0)
q = q[far_ > 1.9]
kit.scatter("at their feet", sticks + brush.grow("sage", 3, seed=33), np.c_[q, land.at(*q.T) - 0.03], r.uniform(0.25, 0.9, len(q)), [1] * 8, 0.35)
desert.strew("scrub", brush.grow("juniper", 6, seed=9), land, 0.9, 260, 4500, SPREAD, 0.8, 1.9, where=lambda x, y: np.clip(crowds(x, y) + (y > 900), 0, 1), seed=7)

if light == "night":
    # the sun is down; what light there is comes from the red west behind the trees
    desert.sky("qwantani_dusk_2_puresky", 9, 2.5, 0.35, (1, 0.42, 0.25), 0.9, soft=0.35, tint=(1.15, 0.85, 0.80))
else:
    desert.sky("evening_road_01_puresky", 141, 17, 9.0, (1, 0.76, 0.52), 0.62, soft=0.0093, tint=(0.80, 0.97, 1.22))
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
