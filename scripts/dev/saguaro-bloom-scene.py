"""A forest of saguaros in April, when the brittlebush is in flower: on the long gravel slope west of the Tucson Mountains,
Arizona, looking out over the Avra Valley. By day white clouds, in the evening a slate blue thunderstorm with a band of orange light below it. The land is
measured (USGS); the plants are grown here (deserts-saguaro.py, deserts-brush.py); the soil is scanned (Poly Haven, CC0).
public/places/saguaro-bloom/CREDITS.md names what it is made of.

    python scripts/dev/deserts-kit.py land saguaro-bloom
    python scripts/dev/places/assets.py 2k sandy_gravel_02 dry_ground_rocks marble_cliff_02 gray_rocks      (and both skies: 8k to draw, 16k to pack)
    for l in day night; do python scripts/dev/saguaro-bloom-scene.py $l /tmp/saguaro/saguaro-bloom-$l.exr 2560 1600 192; done
    MAP=1 python scripts/dev/saguaro-bloom-scene.py day /tmp/saguaro/map.exr 1920 1200 1
    python scripts/dev/saguaro-bloom-mask.py /tmp/saguaro/map.exr /tmp/saguaro/mask.png
    PLACE_MASK=/tmp/saguaro/mask.png PLACE_CALM=0.88:0.72:0.75:0.8 PLACE_SKY=<16k kloofendal_48d_partly_cloudy_puresky.hdr>:168:0:0.42 \\
        PLACE_DUSK_SKY=<16k belfast_sunset_puresky.hdr>:28:0:0.14:0.74,0.98,1.12 \\
        python scripts/dev/deserts-plate.py saguaro-bloom /tmp/saguaro 2.3 1.2 26 1.2 1.1
    python scripts/dev/places/sky.py saguaro-bloom kloofendal_48d_partly_cloudy_puresky day --fine --span 150 --way right
    python scripts/dev/places/sky.py saguaro-bloom belfast_sunset_puresky night --fine --span 112 --glare 5 --way right
    python scripts/dev/saguaro-bloom-mask.py sky public/places/saguaro-bloom /tmp/saguaro/saguaro-bloom-day.exr /tmp/saguaro/saguaro-bloom-night.exr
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
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "2.3:1.2:26").split(":"))
SPOT = tuple(map(float, os.environ.get("SPOT", "483000:3569300:255").split(":")))
kit.start()
r = np.random.default_rng(44)


# where the large ones near us stand: x, y, how tall, how many arms, its own dice, how much it leans
by_hand = [
    (-7.9, 20.5, 9.6, 6, 322, 0.015), (10.4, 27, 9.6, 5, 326, 0.015), (-13.8, 34, 7.6, 4, 311, 0.015), (16.2, 40, 8.8, 6, 304, 0.015), (13.4, 45, 4.4, 0, 19, 0.03),
    (-21, 50, 7.6, 7, 314, 0.015), (-9, 60, 8.8, 3, 301, 0.015), (3.4, 70, 9.6, 4, 320, 0.015), (6, 75, 5.2, 0, 59, 0.05), (27, 62, 7.6, 6, 313, 0.015),
    (-31, 72, 8.8, 5, 303, 0.015), (-2, 104, 7.6, 3, 315, 0.015), (19, 92, 9.6, 3, 324, 0.015), (-19, 101, 8.8, 7, 305, 0.015),
]


class Slope(desert.Land):
    """The survey sees nothing smaller than ten metres: here are the swells below that, and the small dry washes."""

    def __init__(self, *spot):
        self.swell = desert.soft((512, 512), 9, 4)
        super().__init__(*spot)
        # out in the valley people have dug canals and ponds with square corners: the flat land there is smoothed over
        field, inside, west, top, step = self.layers[0]
        even = desert.gaussian_filter(field, 260 / step)
        steep = np.hypot(*np.gradient(desert.gaussian_filter(field, 120 / step), step))
        dug = desert.gaussian_filter((steep < 0.022).astype("f4"), 60 / step)
        self.layers[0] = (field + (even - field) * np.clip(dug * 1.6 - 0.5, 0, 1), inside, west, top, step)

    def own(self, x, y):
        take = lambda m, k: desert.map_coordinates(self.swell, [np.asarray(y) / m % 512 + k, np.asarray(x) / m % 512], order=1, mode="grid-wrap")
        wash = np.exp(-((take(3.4, 40) / 0.16) ** 2))
        return 0.32 * take(1.6, 0) + 0.10 * take(0.45, 90), wash

    def at(self, x, y):
        far = np.hypot(x, y)
        low, wash = self.own(x, y)
        near = np.clip(far / 12, 0.1, 1) * np.clip((2500 - far) / 1500, 0, 1)
        for tx, ty, *_ in by_hand[:5]:
            low = low + 0.20 * np.exp(-np.maximum(np.hypot(np.asarray(x) - tx, np.asarray(y) - ty) - 0.3, 0) / 0.7)
        return super().at(x, y) + (low - 0.55 * wash) * near


land = Slope("saguaro-bloom", *SPOT)
fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(2.4, 400, int(1450 * fine)), np.geomspace(402, 60000, int(1150 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1800 * fine)), indexing="ij")
x = across * (y * 0.54 + 3)
z = land.at(x, y)
gully = desert.relief("marble_cliff_02", 1024)  # the runnels the ten metre survey leaves out
steep = np.clip((land.slope(x, y, 60) - 5) / 12, 0, 1) * np.clip((y - 1500) / 2000, 0, 1)
for metres, deep in ((1900, 36), (600, 11)):
    z = z + steep * deep * desert.map_coordinates(gully, [(y * 0.6 + z * 3) / metres * 1024 % 1024, x / metres * 1024 % 1024], order=1, mode="grid-wrap")
z = z - (y / 1000) ** 2 * 0.067
slow = desert.soft((1024, 1024), 11, 3)
flow = lambda seed, metres: lambda x, y: desert.map_coordinates(slow, [(np.asarray(y) / metres * 22 + seed * 137) % 1024, (np.asarray(x) / metres * 22 + seed * 71) % 1024], order=1, mode="grid-wrap")
wide, middle, small = flow(1, 160), flow(2, 26), flow(3, 4.0)
wash = lambda x, y: land.own(x, y)[1]
ground = desert.sheet("ground", x, y, z, [("wash", wash(x, y) * np.clip((900 - y) / 500, 0, 1)), ("far", np.clip((y - 60) / 500, 0, 1)), ("dry", np.clip(0.5 + 0.4 * middle(x, y) + 0.2 * small(x, y), 0, 1))])
p = desert.Paint("ground")
soil = p.mix(p.number("dry"), p.shade(p.scan("sandy_gravel_02", "diff", 1.6, 0.8), 0.505, 0.44, 0.92), p.shade(p.scan("dry_ground_rocks", "diff", 2.3), 0.505, 0.44, 0.95))
soil = p.mix(1.0, soil, (0.60, 0.565, 0.505), "MULTIPLY")
stain = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])  # crusts of small dark stones, and paler places washed clean
stain.inputs["Scale"].default_value, stain.inputs["Detail"].default_value, stain.inputs["Roughness"].default_value = 0.42, 9.0, 0.72
soil = p.mix(1.0, soil, p.ramp(stain.outputs[0], (0.36, (0.50, 0.48, 0.47)), (0.50, (0.92, 0.91, 0.90)), (0.62, (1.18, 1.14, 1.08))), "MULTIPLY")
sand = p.mix(1.0, p.shade(p.scan("sandy_gravel_02", "diff", 2.6, 0.3), 0.505, 0.38, 1.05), (0.76, 0.73, 0.66), "MULTIPLY")
speck = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value, speck.inputs["Roughness"].default_value = 0.35, 10.0, 0.80
broad = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
broad.inputs["Scale"].default_value, broad.inputs["Detail"].default_value = 0.0022, 8.0
bushes = p.ramp(speck.outputs[0], (0.38, (0.27, 0.225, 0.165)), (0.47, (0.15, 0.145, 0.090)), (0.58, (0.085, 0.092, 0.048)))
bushes = p.mix(1.0, bushes, p.ramp(broad.outputs[0], (0.34, 0.42), (0.50, 0.90), (0.66, 1.45)), "MULTIPLY")
base = p.mix(p.ramp(p.number("wash"), (0.3, 0.0), (0.7, 1.0)), soil, sand)
p.put(p.mix(p.number("far"), base, p.mix(1.0, bushes, (0.40, 0.42, 0.40), "MULTIPLY")), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
p.put(p.bump(p.scan("dry_ground_rocks", "disp", 2.3), 0.05), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

grow = importlib.import_module("deserts-saguaro")
fine_ = width > 1000
shut = light == "night"
at = np.array([q[:2] for q in by_hand], float)
for k, (_, far, tall, arms, seed, lean) in enumerate(by_hand):  # each is grown for its own spot: no two alike
    giant = grow.saguaro(seed, tall, arms, fine_ and far < 45, lean, shut)
    giant.location = (*at[k], float(land.at(*at[k : k + 1].T)[0]) - 0.05)
    kit.bpy.context.scene.collection.objects.link(giant)
kinds = np.random.default_rng(8)
others = [grow.saguaro(140 + k, tall, arms, False, kinds.choice([0.02, 0.03, 0.06, 0.09]), shut) for k, (tall, arms) in enumerate((
    (9.5, 6), (7.0, 2), (3.2, 0), (5.0, 0), (8.2, 4), (11.0, 9), (1.4, 0), (6.4, 1), (7.6, 5), (4.2, 1), (10.2, 3), (2.2, 0), (8.8, 7), (6.0, 3),
    (9.0, 2), (7.4, 0), (5.6, 2), (8.0, 1), (10.6, 5), (6.8, 4), (3.8, 0), (9.9, 1), (7.9, 3), (5.3, 1), (11.6, 4), (2.9, 0)))] + [grow.ribs_of_wood(k) for k in (3, 4)]
often = [0.5 if tall > 10 else 1.0 for tall in (9.5, 7, 3.2, 5, 8.2, 11, 1.4, 6.4, 7.6, 4.2, 10.2, 2.2, 8.8, 6, 9, 7.4, 5.6, 8, 10.6, 6.8, 3.8, 9.9, 7.9, 5.3, 11.6, 2.9)] + [0.3, 0.3]
ty = np.sqrt(r.uniform(55**2, 2600**2, 60000))
tx = r.uniform(-1, 1, len(ty)) * (ty * 0.54 + 3)
ok = r.uniform(size=len(ty)) < np.clip(-0.10 + 0.62 * middle(tx, ty) + 0.55 * wide(tx, ty) + 0.25 * small(tx, ty), 0.006, 1) * 0.30 * np.clip(500 / ty, 0, 1) ** 0.6
ok &= np.min(np.hypot(tx[:, None] - at[:, 0], ty[:, None] - at[:, 1]), 1) > 6
kit.scatter("saguaros", others, np.stack([tx, ty, land.at(tx, ty) - 0.05], -1)[ok], r.uniform(0.75, 1.12, ok.sum()), often, 0.03)

brush = importlib.import_module("deserts-brush")
dry = lambda x, y: 1 - 0.92 * np.clip(wash(x, y) * 1.4, 0, 1)
flowery = lambda x, y: np.clip(0.30 + 0.30 * np.clip(1 - y / 30, 0, 1) + 0.75 * middle(x, y) + 0.45 * small(x, y), 0.015, 1) * dry(x, y)
scrub = lambda x, y: np.clip(0.45 - 0.35 * middle(x, y) + 0.35 * small(x, y), 0.03, 1) * dry(x, y)
gold = [grow.brittlebush(60 + k) for k in range(16)]
desert.strew("brittlebush", gold, land, 34, 3.6, 60, 0.54, 0.35, 1.7, 1.3, where=flowery, seed=1)
desert.strew("brittlebush far", gold, land, 15, 60, 600, 0.54, 0.6, 1.9, 1.4, where=flowery, seed=2)
desert.strew("creosote", brush.grow("creosote", 8, seed=1), land, 4.0, 11, 260, 0.54, 0.5, 1.3, where=scrub, seed=3)
desert.strew("creosote far", brush.grow("creosote", 5, seed=1), land, 3.6, 260, 4200, 0.54, 0.8, 2.2, where=lambda x, y: scrub(x, y) * np.clip((4200 - y) / 3000, 0, 1), seed=4)
desert.strew("palo verde", brush.grow("paloverde in flower", 7, seed=2) + brush.grow("paloverde", 3, seed=5), land, 1.2, 26, 2200, 0.54, 0.8, 1.75, where=lambda x, y: np.clip(0.30 + 0.3 * middle(x, y) + wash(x, y), 0.02, 1), seed=5)
desert.strew("ocotillo", [grow.ocotillo(80 + k) for k in range(3)], land, 0.22, 20, 300, 0.54, 0.7, 1.1, where=scrub, seed=6)
desert.strew("cholla", [grow.cholla(90 + k) for k in range(6)], land, 1.5, 24, 220, 0.54, 0.7, 1.4, where=scrub, seed=7)
desert.strew("prickly pear", [grow.prickly_pear(110 + k) for k in range(6)], land, 1.6, 7, 160, 0.54, 0.7, 1.5, where=scrub, seed=12)
desert.strew("bursage", brush.grow("sage", 8, seed=3), land, 90, 3, 110, 0.54, 0.25, 1.05, where=scrub, seed=8)
desert.strew("bursage far", brush.grow("sage", 8, seed=3), land, 22, 110, 1500, 0.54, 0.45, 1.3, where=scrub, seed=13)
desert.strew("dry grass", brush.grow("ricegrass", 5, seed=8), land, 110, 3, 80, 0.54, 0.25, 0.8, where=lambda x, y: scrub(x, y) * 0.7, seed=9)
desert.strew("dead wood", brush.grow("skeleton", 4, seed=6) + brush.grow("litter", 4, seed=7), land, 150, 3, 50, 0.54, 0.25, 1.1, where=lambda x, y: np.clip(0.5 + 0.4 * small(x, y), 0.1, 1), seed=10, lean=0.3)
desert.feet("at their feet", brush.grow("sage", 4, seed=31) + brush.grow("skeleton", 4, seed=32) + brush.grow("ricegrass", 3, seed=33) + brush.grow("litter", 4, seed=34), at, land, 46, 1.1, 0.25, 0.95, 0.28, seed=21)
pale, dark_ = desert.pebble("granite", (0.62, 0.55, 0.47)), desert.pebble("basalt", (0.24, 0.20, 0.175))
gravel = [desert.clod(30 + k, m, 0.65) for k, m in enumerate((pale, dark_, pale, dark_, pale, dark_))]
desert.strew("gravel", gravel, land, 4200, 2.6, 55, 0.54, 0.018, 0.20, 2.6, 0.2, where=lambda x, y: np.clip(0.42 + 0.5 * small(x, y) + 0.3 * middle(x, y + 77), 0.03, 1), seed=22, lean=0.4)
desert.strew("gravel far", gravel, land, 420, 50, 170, 0.54, 0.07, 0.40, 3.0, 0.2, where=lambda x, y: np.clip(0.42 + 0.5 * small(x, y) + 0.3 * middle(x, y + 77), 0.03, 1), seed=23, lean=0.4)
stones = [desert.clod(k, pale, 0.6) for k in range(4)] + [desert.clod(k, dark_, 0.6) for k in range(4)]
desert.strew("stones", stones, land, 240, 2.8, 90, 0.54, 0.05, 0.42, 5.0, 0.25, where=lambda x, y: np.clip(0.45 + 0.4 * small(x, y), 0.05, 1), seed=11, lean=0.3)

if light == "night":
    # the storm stands over the valley, and under its edge the last light comes through, low and orange
    desert.sky("belfast_sunset_puresky", -34, 5.5, 6.5, (1, 0.50, 0.22), 0.36, soft=0.08, turn=-42, tint=(1.02, 0.97, 0.82))
else:
    desert.sky("kloofendal_48d_partly_cloudy_puresky", 128, 47, 8.5, (1, 0.92, 0.80), 0.75, soft=0.0093, turn=128, tint=(0.92, 1.0, 1.08))
if os.environ.get("MAP"):  # not a picture but a map of what the wind moves (1), for the page: python <this> day map.exr 1920 1200 1
    kit.bpy.context.scene.view_layers[0].use_pass_material_index = True
    for m in kit.bpy.data.materials:
        m.pass_index = 1 if m.name in ("petal", "brush") else 2 if m.name.startswith(("petal still", "saguaro")) else 0
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
