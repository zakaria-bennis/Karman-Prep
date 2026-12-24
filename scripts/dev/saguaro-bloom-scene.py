"""A forest of saguaros in April, when the brittlebush is in flower: on the long gravel slope west of the Tucson Mountains,
Arizona, looking out over the Avra Valley. By day white clouds, in the evening a slate blue thunderstorm with a band of orange light below it. The land is
measured (USGS); the plants are grown here (deserts-saguaro.py, deserts-brush.py); the soil is scanned (Poly Haven, CC0).
public/places/saguaro-bloom/CREDITS.md names what it is made of.

    python scripts/dev/deserts-kit.py land saguaro-bloom
    python scripts/dev/places/assets.py 2k kloofendal_48d_partly_cloudy_puresky belfast_sunset_puresky grass_medium_01
    for l in day night; do python scripts/dev/saguaro-bloom-scene.py $l /tmp/saguaro/saguaro-bloom-$l.exr 2560 1600 192; done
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
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "2.3:5:26").split(":"))
SPOT = tuple(map(float, os.environ.get("SPOT", "480300:3572900:285").split(":")))
kit.start()
r = np.random.default_rng(44)


by_hand = [(-7.6, 17, 0, 1.0), (8.6, 26, 1, 1.0), (-15.5, 38, 2, 1.0), (3.2, 45, 3, 1.0), (19, 41, 4, 0.9), (-3.5, 66, 0, 0.85), (27, 63, 2, 1.05), (-27, 58, 1, 0.9), (13, 84, 0, 1.05), (-13, 97, 3, 1.1)]


class Slope(desert.Land):
    """The survey sees nothing smaller than ten metres: here are the swells below that, and the small dry washes."""

    def __init__(self, *spot):
        self.swell = desert.soft((512, 512), 9, 4)
        super().__init__(*spot)

    def own(self, x, y):
        take = lambda m, k: desert.map_coordinates(self.swell, [np.asarray(y) / m % 512 + k, np.asarray(x) / m % 512], order=1, mode="grid-wrap")
        wash = np.exp(-((take(3.4, 40) / 0.16) ** 2))
        return 0.32 * take(1.6, 0) + 0.10 * take(0.45, 90), wash

    def at(self, x, y):
        far = np.hypot(x, y)
        low, wash = self.own(x, y)
        near = np.clip(far / 12, 0.1, 1) * np.clip((2500 - far) / 1500, 0, 1)
        for tx, ty, *_ in by_hand[:6]:
            low = low + 0.20 * np.exp(-np.maximum(np.hypot(np.asarray(x) - tx, np.asarray(y) - ty) - 0.3, 0) / 0.7)
        return super().at(x, y) + (low - 0.55 * wash) * near


land = Slope("saguaro-bloom", *SPOT)
fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(2.4, 400, int(1600 * fine)), np.geomspace(402, 60000, int(900 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1800 * fine)), indexing="ij")
x = across * (y * 0.54 + 3)
z = land.at(x, y)
gully = desert.relief("marble_cliff_02", 1024)  # the runnels the ten metre survey leaves out
steep = np.clip((land.slope(x, y, 60) - 5) / 12, 0, 1) * np.clip((y - 1500) / 2000, 0, 1)
for metres, deep in ((1900, 70), (600, 26)):
    z = z + steep * deep * desert.map_coordinates(gully, [(y * 0.6 + z * 3) / metres * 1024 % 1024, x / metres * 1024 % 1024], order=1, mode="grid-wrap")
z = z - (y / 1000) ** 2 * 0.067
slow = desert.soft((1024, 1024), 11, 3)
flow = lambda seed, metres: lambda x, y: desert.map_coordinates(slow, [(np.asarray(y) / metres * 22 + seed * 137) % 1024, (np.asarray(x) / metres * 22 + seed * 71) % 1024], order=1, mode="grid-wrap")
wide, middle, small = flow(1, 160), flow(2, 26), flow(3, 4.0)
wash = lambda x, y: land.own(x, y)[1]
ground = desert.sheet("ground", x, y, z, [("wash", wash(x, y) * np.clip((900 - y) / 500, 0, 1)), ("far", np.clip((y - 60) / 500, 0, 1)), ("dry", np.clip(0.5 + 0.4 * middle(x, y) + 0.2 * small(x, y), 0, 1))])
p = desert.Paint("ground")
soil = p.mix(p.number("dry"), p.shade(p.scan("sandy_gravel_02", "diff", 1.6, 0.8), 0.505, 0.62, 0.92), p.shade(p.scan("dry_ground_rocks", "diff", 2.3), 0.505, 0.62, 0.95))
soil = p.mix(1.0, soil, (0.86, 0.86, 0.76), "MULTIPLY")
sand = p.mix(1.0, p.shade(p.scan("sandy_gravel_02", "diff", 2.6, 0.3), 0.495, 0.7, 1.15), (0.88, 0.875, 0.80), "MULTIPLY")
speck = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value, speck.inputs["Roughness"].default_value = 0.35, 10.0, 0.80
broad = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
broad.inputs["Scale"].default_value, broad.inputs["Detail"].default_value = 0.0022, 8.0
bushes = p.ramp(speck.outputs[0], (0.40, (0.40, 0.33, 0.25)), (0.48, (0.20, 0.185, 0.115)), (0.58, (0.085, 0.092, 0.048)))
bushes = p.mix(1.0, bushes, p.ramp(broad.outputs[0], (0.36, 0.62), (0.52, 0.95), (0.66, 1.35)), "MULTIPLY")
base = p.mix(p.ramp(p.number("wash"), (0.3, 0.0), (0.7, 1.0)), soil, sand)
p.put(p.mix(p.number("far"), base, p.mix(1.0, bushes, (0.85, 0.85, 0.85), "MULTIPLY")), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
p.put(p.bump(p.scan("dry_ground_rocks", "disp", 2.3), 0.05), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

grow = importlib.import_module("deserts-saguaro")
near = width > 1000
giants = [grow.saguaro(3, 8.6, 5, near), grow.saguaro(12, 7.2, 3, near), grow.saguaro(7, 10.4, 7, near), grow.saguaro(19, 5.6, 0, near), grow.saguaro(23, 7.8, 2, near)]
others = [grow.saguaro(40 + k, tall, arms, False, lean) for k, (tall, arms, lean) in enumerate((
    (9.5, 6, 0.02), (7.0, 2, 0.05), (3.2, 0, 0.03), (5.0, 0, 0.06), (8.2, 4, 0.02), (11.0, 9, 0.03), (1.4, 0, 0.02), (6.4, 1, 0.04), (7.6, 5, 0.07), (4.2, 1, 0.03), (10.2, 3, 0.05), (2.2, 0, 0.08), (8.8, 7, 0.02), (6.0, 3, 0.10)))] + [grow.ribs_of_wood(k) for k in (3, 4)]
at = np.array([q[:2] for q in by_hand], float)
for k in range(5):
    these = np.array([q[2] == k for q in by_hand])
    kit.scatter(f"giant {k}", [giants[k]], np.c_[at[these], land.at(*at[these].T) - 0.05], np.array([q[3] for q in by_hand])[these], [1], 0.02)
ty = np.sqrt(r.uniform(55**2, 2600**2, 42000))
tx = r.uniform(-1, 1, len(ty)) * (ty * 0.54 + 3)
ok = r.uniform(size=len(ty)) < np.clip(0.02 + 0.55 * middle(tx, ty) + 0.55 * wide(tx, ty), 0.004, 1) * 0.42 * np.clip(500 / ty, 0, 1) ** 0.8
kit.scatter("saguaros", others, np.stack([tx, ty, land.at(tx, ty) - 0.05], -1)[ok], r.uniform(0.7, 1.15, ok.sum()), [1, 1, 0.8, 1, 1, 0.5, 0.9, 0.9, 1, 0.8, 0.6, 0.7, 0.8, 0.7, 0.25, 0.25], 0.05)

brush = importlib.import_module("deserts-brush")
dry = lambda x, y: 1 - 0.92 * np.clip(wash(x, y) * 1.4, 0, 1)
flowery = lambda x, y: np.clip(0.42 + 0.55 * middle(x, y) + 0.30 * small(x, y), 0.02, 1) * dry(x, y)
scrub = lambda x, y: np.clip(0.45 - 0.35 * middle(x, y) + 0.35 * small(x, y), 0.03, 1) * dry(x, y)
gold = [grow.brittlebush(60 + k) for k in range(12)]
desert.strew("brittlebush", gold, land, 21, 4.5, 60, 0.54, 0.35, 1.7, 1.2, where=flowery, seed=1)
desert.strew("brittlebush far", gold, land, 8, 60, 420, 0.54, 0.8, 1.9, 1.2, where=flowery, seed=2)
desert.strew("creosote", brush.grow("creosote", 5, seed=1), land, 5.0, 11, 260, 0.54, 0.5, 1.3, where=scrub, seed=3)
desert.strew("creosote far", brush.grow("creosote", 5, seed=1), land, 2.2, 260, 4200, 0.54, 0.8, 2.2, where=scrub, seed=4)
desert.strew("palo verde", brush.grow("paloverde", 5, seed=2), land, 1.6, 20, 1600, 0.54, 0.55, 1.45, where=lambda x, y: np.clip(0.30 + 0.3 * middle(x, y) + wash(x, y), 0.02, 1), seed=5)
desert.strew("ocotillo", [grow.ocotillo(80 + k) for k in range(3)], land, 0.22, 20, 300, 0.54, 0.7, 1.1, where=scrub, seed=6)
desert.strew("cholla", [grow.cholla(90 + k) for k in range(4)], land, 1.5, 7, 220, 0.54, 0.7, 1.4, where=scrub, seed=7)
desert.strew("bursage", brush.grow("sage", 5, seed=3), land, 70, 3, 110, 0.54, 0.25, 0.8, where=scrub, seed=8)
desert.strew("dry grass", brush.grow("ricegrass", 5, seed=8), land, 60, 3, 70, 0.54, 0.25, 0.8, where=lambda x, y: scrub(x, y) * 0.7, seed=9)
desert.strew("dead wood", brush.grow("skeleton", 4, seed=6) + brush.grow("litter", 4, seed=7), land, 150, 3, 50, 0.54, 0.25, 1.1, where=lambda x, y: np.clip(0.5 + 0.4 * small(x, y), 0.1, 1), seed=10, lean=0.3)
desert.feet("at their feet", brush.grow("sage", 4, seed=31) + brush.grow("skeleton", 4, seed=32) + brush.grow("ricegrass", 3, seed=33) + brush.grow("litter", 4, seed=34), at, land, 46, 1.1, 0.25, 0.95, 0.28, seed=21)
pale, dark_ = desert.pebble("granite", (0.62, 0.55, 0.47)), desert.pebble("basalt", (0.24, 0.20, 0.175))
gravel = [desert.clod(30 + k, m, 0.65) for k, m in enumerate((pale, dark_, pale, dark_, pale, dark_))]
desert.strew("gravel", gravel, land, 4200, 2.6, 55, 0.54, 0.014, 0.17, 3.0, 0.2, where=lambda x, y: np.clip(0.42 + 0.5 * small(x, y) + 0.3 * middle(x, y + 77), 0.03, 1), seed=22, lean=0.4)
stones = [desert.clod(k, pale, 0.6) for k in range(4)] + [desert.clod(k, dark_, 0.6) for k in range(4)]
desert.strew("stones", stones, land, 240, 2.8, 90, 0.54, 0.05, 0.42, 5.0, 0.25, where=lambda x, y: np.clip(0.45 + 0.4 * small(x, y), 0.05, 1), seed=11, lean=0.3)

if light == "night":
    # the storm stands over the valley, and under its edge the last light comes through, low and orange
    desert.sky("belfast_sunset_puresky", -24, 4, 0.55, (1, 0.55, 0.28), 0.55, soft=0.30, turn=-24, tint=(0.86, 0.97, 1.16))
else:
    desert.sky("kloofendal_48d_partly_cloudy_puresky", 146, 36, 8.5, (1, 0.90, 0.76), 0.75, soft=0.0093, turn=161, tint=(0.92, 1.0, 1.08))
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
