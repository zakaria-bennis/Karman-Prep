"""The white desert of western Egypt: chalk that was the floor of a sea, carved by flying sand into mushrooms, anvils and
tents, standing on a pavement as white as they are, with ochre sand blown between. Day: a low sun. Dark: the lilac light
before sunrise. The rocks are sculpted here (deserts-chalk.py); the sand is scanned (Poly Haven and ambientCG, CC0).
public/places/chalk-desert/CREDITS.md names what it is made of.

    python scripts/dev/places/assets.py 2k evening_road_01_puresky qwantani_dusk_2_puresky
    for l in day night; do python scripts/dev/chalk-desert-scene.py $l /tmp/chalk/chalk-desert-$l.exr 2560 1600 192; done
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
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "1.8:5:27").split(":"))
kit.start()
r = np.random.default_rng(71)
swell, slow = desert.soft((512, 512), 9, 4), desert.soft((1024, 1024), 11, 3)
take = lambda f, m, x, y, k=0: desert.map_coordinates(f, [np.asarray(y) / m % len(f) + k, np.asarray(x) / m % len(f)], order=1, mode="grid-wrap")
WIND = 0.5  # radians: where the sand goes, from the right
by_hand = [(-10.5, 27, 0, 1.0, 2.4), (13.0, 38, 1, 1.0, 0.5), (2.5, 62, 2, 1.0, 1.0), (-24, 60, 3, 1.0, 4.0), (27, 72, 0, 1.15, 2.0), (-8, 98, 4, 1.0, 0.0), (41, 118, 2, 1.2, 3.0), (-43, 112, 0, 0.95, 5.0), (15, 140, 5, 1.0, 1.0), (-22, 165, 1, 1.1, 0.4), (64, 170, 5, 1.0, 2.0), (-75, 180, 4, 1.2, 1.0)]


class Floor:
    """Flat ledges of chalk with a hand's breadth between them, and long tongues of sand lying over them."""

    def sand(self, x, y):
        c, s = np.cos(WIND), np.sin(WIND)
        u, v = np.asarray(x) * c + np.asarray(y) * s, np.asarray(y) * c - np.asarray(x) * s
        lie = desert.map_coordinates(slow, [v / 0.42 % 1024, u / 1.5 % 1024], order=1, mode="grid-wrap")
        fill = 0.16 * lie + 0.05 * take(slow, 0.10, x, y, 300)
        for tx, ty, k, size, _ in by_hand[:8]:  # it is scoured away before a rock and lies in a tail behind it
            du, dv = (np.asarray(x) - tx) * c + (np.asarray(y) - ty) * s, (np.asarray(y) - ty) * c - (np.asarray(x) - tx) * s
            fill = fill + 0.42 * np.exp(-((dv / 1.8) ** 2)) * np.exp(-np.maximum(du - 1.0, 0) / 6) * np.clip(0.5 + du / 3.0, 0, 1) ** 2 - 0.18 * np.exp(-(((du + 2.2) / 1.6) ** 2) - (dv / 2.4) ** 2)
        return fill

    def chalk(self, x, y):
        # thin beds broken off at crooked edges, never one above the other all the way round
        a = 0.75 * take(slow, 0.30, x, y, 90) + 0.42 * take(slow, 0.055, x, y, 400) + 0.16 * take(slow, 0.016, x, y, 210)
        b = 0.8 * take(slow, 0.21, x, y, 610) + 0.40 * take(slow, 0.040, x, y, 30)
        ledge = lambda q, wide: np.clip(q / wide, 0, 1) ** 0.6
        return 0.055 * ledge(a - 0.25, 0.10) + 0.035 * ledge(b - 0.55, 0.08) + 0.045 * ledge(a - 1.15, 0.12) + 0.020 * take(swell, 0.05, x, y) + 0.006 * take(swell, 0.012, x, y) + 0.35 * take(swell, 3.6, x, y, 200) * np.clip(np.hypot(x, y) / 40, 0.05, 1)

    def at(self, x, y):
        base = 0.35 * take(swell, 3.6, x, y, 200) * np.clip(np.hypot(x, y) / 40, 0.05, 1)
        return np.maximum(self.chalk(x, y), base + self.sand(x, y))


land = Floor()
fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(2.3, 400, int(1700 * fine)), np.geomspace(402, 24000, int(300 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.56 + 3)
chalk, base = land.chalk(x, y), 0.35 * take(swell, 3.6, x, y, 200) * np.clip(np.hypot(x, y) / 40, 0.05, 1)
sand = base + land.sand(x, y)
over = np.clip((sand - chalk) / 0.035, 0, 1)
grown = importlib.import_module("deserts-ripples").height
close = np.searchsorted(rows, 45)
z = np.maximum(chalk, sand)
z[:close] += over[:close] * np.clip((45 - y[:close]) / 12, 0, 1) * 0.011 * (0.45 * grown("fine", x[:close], y[:close], WIND) + 1.15 * grown("plain", x[:close], y[:close], WIND, (3.0, 7.0)))
z = z - (y / 1000) ** 2 * 0.067
chalky = importlib.import_module("deserts-chalk")
ground = desert.sheet("ground", x, y, z, [("sand", over), ("afar", np.clip((y - 35) / 60, 0, 1) * np.clip((700 - y) / 500, 0, 1))])
white = chalky.skin()
p = desert.Paint("floor", white.copy())
color = next(l.from_socket for l in p.t.links if l.to_socket == p.body.inputs["Base Color"])
relief = next(l.from_socket for l in p.t.links if l.to_socket == p.body.inputs["Normal"])
drift = p.mix(0.75, p.shade(p.scan("Ground097", "diff", 1.55, 1.1, long=1.5), 0.505, 0.72, 1.25), (0.60, 0.475, 0.325))
grain = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
grain.inputs["Scale"].default_value, grain.inputs["Detail"].default_value, grain.inputs["Roughness"].default_value = 90.0, 3.0, 0.8
drift = p.mix(1.0, drift, p.ramp(grain.outputs[0], (0.36, 0.76), (0.50, 1.0), (0.64, 1.15)), "MULTIPLY")
p.put(p.mix(p.number("sand"), color, drift), p.body.inputs["Base Color"])
p.put(p.bump(p.ripples("fine", WIND), 0.011, p.sum("MULTIPLY", p.number("afar"), p.number("sand")), relief), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

cell = 0.045 if width > 2000 else 0.06 if width > 1200 else 0.09
kinds = [chalky.rock("mushroom", 3, 6.4, cell), chalky.rock("anvil", 5, 5.0, cell), chalky.rock("mushroom", 8, 7.6, cell * 1.3), chalky.rock("stump", 12, 4.2, cell * 1.3), chalky.rock("tent", 14, 6.0, cell * 1.5), chalky.rock("mushroom", 21, 5.0, cell * 1.5)]
for tx, ty, k, size, turn in by_hand:
    o = kinds[k].copy()
    o.location, o.scale, o.rotation_euler = (tx, ty, float(land.at(np.array([tx]), np.array([ty]))[0]) - 0.35), (size,) * 3, (0, 0, turn)
    kit.bpy.context.scene.collection.objects.link(o)
ty = np.sqrt(r.uniform(190**2, 5200**2, 5000))
tx = r.uniform(-1, 1, len(ty)) * ty * 0.56
ok = r.uniform(size=len(ty)) < np.clip(0.12 + 0.6 * take(slow, 26, tx, ty), 0.01, 1)
kit.scatter("rocks far", [chalky.rock(k, 30 + i, 5.0, 0.16) for i, k in enumerate(("mushroom", "stump", "tent", "stump", "anvil", "mushroom"))], np.stack([tx, ty, land.at(tx, ty) - (ty / 1000) ** 2 * 0.067 - 0.4], -1)[ok], 0.35 + 2.0 * r.uniform(size=ok.sum()) ** 2.2, [0.8, 1.5, 1.4, 1.5, 0.6, 0.8], 0.03)

near_rocks = np.array([q[:2] for q in by_hand[:9]], float)
rubble = [desert.clod(50 + k, white, 0.7) for k in range(7)]
desert.feet("fallen from them", rubble, near_rocks, land, 210, 1.9, 0.03, 0.62, 0.7, seed=31)
desert.feet("crumbs at their feet", rubble, near_rocks, land, 700, 2.4, 0.012, 0.10, 0.6, seed=32)
crumbs, dark = [desert.clod(k, white, 0.6) for k in range(7)], desert.Paint("iron")
dark.put((0.045, 0.030, 0.022, 1), dark.body.inputs["Base Color"])
desert.strew("crumbs", crumbs, land, 4200, 2.5, 45, 0.56, 0.008, 0.20, 7.0, 0.2, where=lambda x, y: np.clip(0.35 + 0.6 * take(slow, 0.16, x, y, 500), 0.02, 1), seed=1, lean=0.4)
desert.strew("fallen blocks", crumbs, land, 1.3, 12, 500, 0.56, 0.25, 1.5, 4.0, 0.3, where=lambda x, y: np.clip(0.4 + 0.6 * take(slow, 1.2, x, y, 700), 0, 1), seed=2, lean=0.3)
desert.strew("iron stones", [desert.clod(20 + k, dark.m, 0.8) for k in range(4)], land, 420, 2.5, 60, 0.56, 0.006, 0.045, 3.0, 0.2, where=lambda x, y: np.clip(0.7 * take(slow, 0.3, x, y, 800), 0, 1), seed=3)

if light == "night":
    # an hour before the sun: lilac over the shadow of the earth, and light from nowhere in particular
    desert.sky("qwantani_dusk_2_puresky", 165, 6, 0.42, (1, 0.60, 0.66), 0.32, soft=0.7, turn=165, tint=(0.98, 0.92, 1.12))
else:
    desert.sky("evening_road_01_puresky", 126, 19, 8.0, (1, 0.83, 0.64), 0.70, soft=0.0093, tint=(0.97, 1.0, 1.02))
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
