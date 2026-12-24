"""Ghost gums on the red sand of central Australia, spinifex round their feet, and low blue ranges very far off. By day a
high clean sky; in the evening the whole land lies in the rose light that comes from behind the watcher once the sun is
down, and the white trunks give it back. Everything grows here (deserts-gum.py, deserts-brush.py); the soil is scanned
(Poly Haven, CC0). public/places/ghost-gums/CREDITS.md names what it is made of.

    python scripts/dev/places/assets.py 2k kloppenheim_05_puresky rosendal_park_sunset_puresky grass_medium_01
    for l in day night; do python scripts/dev/ghost-gums-scene.py $l /tmp/gums/ghost-gums-$l.exr 2560 1600 192; done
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
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "1.7:6.5:27").split(":"))
kit.start()
r = np.random.default_rng(61)
swell, slow = desert.soft((512, 512), 9, 4), desert.soft((1024, 1024), 11, 3)
take = lambda f, m, x, y, k=0: desert.map_coordinates(f, [np.asarray(y) / m % len(f) + k, np.asarray(x) / m % len(f)], order=1, mode="grid-wrap")


by_hand = [(-10.5, 29, 0, 0.95), (13.5, 40, 1, 1.0), (-20, 62, 2, 1.0), (4.5, 84, 4, 1.0), (30, 90, 0, 0.95), (-7, 128, 3, 1.1), (-52, 120, 1, 1.0), (21, 150, 2, 0.9), (52, 170, 4, 1.05)]


class Sands:
    """A sand plain with long low rises; at its end, forty kilometres off, the worn down stumps of old ranges."""

    def at(self, x, y):
        far = np.hypot(x, y)
        low = 0.30 * take(swell, 2.6, x, y) * np.clip(far / 25, 0.08, 1) + 1.6 * take(swell, 14.0, x, y, 60) * np.clip((far - 40) / 300, 0, 1)
        for tx, ty, *_ in by_hand[:4]:
            low = low + 0.22 * np.exp(-np.maximum(np.hypot(np.asarray(x) - tx, np.asarray(y) - ty) - 0.35, 0) / 0.8)
        return low


land = Sands()
fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(2.2, 400, int(1600 * fine)), np.geomspace(402, 24000, int(400 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1800 * fine)), indexing="ij")
x = across * (y * 0.56 + 3)
flow = lambda seed, metres: lambda x, y: take(slow, metres / 22, x, y, seed * 137)
wide, middle, small = flow(1, 130), flow(2, 24), flow(3, 3.6)
z = land.at(x, y) - (y / 1000) ** 2 * 0.067
ripple = 0.006 * np.clip((30 - y) / 15, 0, 1) * np.sin((y * 0.94 + x * 0.34) * 62 + 2.2 * take(swell, 0.03, x, y)) * np.clip(take(slow, 0.10, x, y) * 0.6 + 0.4, 0, 1)
ground = desert.sheet("ground", x, y, z + ripple, [("far", np.clip((y - 90) / 500, 0, 1)), ("kind", np.clip(0.5 + 0.4 * middle(x, y) + 0.25 * small(x, y), 0, 1))])
p = desert.Paint("ground")
soil = p.mix(p.number("kind"), p.shade(p.scan("sandy_gravel_02", "diff", 1.7, 0.8), 0.5, 0.8, 0.95), p.shade(p.scan("dry_ground_rocks", "diff", 2.4), 0.5, 0.8, 0.95))
soil = p.mix(1.0, soil, (0.92, 0.51, 0.335), "MULTIPLY")
crusted = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
crusted.inputs["Scale"].default_value, crusted.inputs["Detail"].default_value, crusted.inputs["Roughness"].default_value = 0.8, 9.0, 0.7
soil = p.mix(1.0, soil, p.ramp(crusted.outputs[0], (0.34, (0.66, 0.60, 0.56)), (0.50, (1.0, 1.0, 1.0)), (0.66, (1.12, 1.22, 1.30))), "MULTIPLY")
speck = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value, speck.inputs["Roughness"].default_value = 0.30, 10.0, 0.80
plain = p.ramp(speck.outputs[0], (0.42, (0.40, 0.17, 0.085)), (0.50, (0.34, 0.24, 0.115)), (0.60, (0.20, 0.185, 0.085)))
p.put(p.mix(p.number("far"), soil, plain), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
p.put(p.bump(p.scan("sandy_gravel_02", "disp", 1.7, 0.8), 0.02), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

# ---- the far ranges: long, level, notched
hy, across = np.meshgrid(np.linspace(30000, 47000, 240), np.linspace(-1, 1, 1500), indexing="ij")
hx = across * hy * 0.56
crest = 560 + 170 * take(swell, 260.0, hx, 0 * hy, 11) + 90 * take(swell, 90.0, hx, 0 * hy, 200)
ridge = np.clip(1 - np.abs(hy - 39000 - 1500 * take(swell, 400.0, hx, 0 * hy, 90)) / 4200, 0, 1) ** 1.3
rough = 1 - 0.32 * np.abs(take(swell, 45.0, hx, hy)) - 0.12 * np.abs(take(swell, 14.0, hx, hy, 7))
hills = desert.sheet("ranges", hx, hy, np.clip(crest, 40, None) * ridge * rough - (hy / 1000) ** 2 * 0.067 + 8)
p2 = desert.Paint("ranges")
stone = p2.node("TexNoise", p2.node("NewGeometry").outputs["Position"])
stone.inputs["Scale"].default_value, stone.inputs["Detail"].default_value = 0.004, 8.0
p2.put(p2.ramp(stone.outputs[0], (0.38, (0.20, 0.105, 0.070)), (0.60, (0.27, 0.19, 0.105))), p2.body.inputs["Base Color"])
hills.data.materials.append(p2.m)

gum = importlib.import_module("deserts-gum").grow
kinds = [gum(4, 13.5, 1), gum(9, 12.0, 2), gum(15, 15.0, 1, 0.8), gum(22, 9.0, 3), gum(28, 11.0, 1, 1.2), gum(33, 6.0, 1, 1.1)]
at = np.array([q[:2] for q in by_hand], float)
for k in range(6):
    these = np.array([q[2] == k for q in by_hand])
    if these.any():
        kit.scatter(f"gums {k}", [kinds[k]], np.c_[at[these], land.at(*at[these].T)], np.array([q[3] for q in by_hand])[these], [1], 0.02)
ty = np.sqrt(r.uniform(190**2, 3600**2, 2600))
tx = r.uniform(-1, 1, len(ty)) * ty * 0.56
ok = r.uniform(size=len(ty)) < np.clip(0.10 + 0.7 * wide(tx, ty), 0.01, 1)
kit.scatter("gums far", kinds, np.stack([tx, ty, land.at(tx, ty)], -1)[ok], r.uniform(0.6, 1.1, ok.sum()), [1] * 6, 0.03)

brush = importlib.import_module("deserts-brush")
SPREAD = 0.56
round_ = brush.grow("spinifex", 12, seed=5) + brush.grow("spinifex gone gray", 5, seed=6)
clumps = lambda x, y: np.clip(0.34 + 0.55 * middle(x, y) + 0.40 * small(x, y), 0.0, 1)
desert.strew("spinifex", round_, land, 62, 3.4, 70, SPREAD, 0.35, 1.7, 1.6, where=clumps, seed=1)
desert.strew("spinifex far", round_, land, 22, 70, 620, SPREAD, 0.7, 2.1, 1.3, where=clumps, seed=2)
desert.strew("mulga", brush.grow("creosote", 6, seed=9) + brush.grow("paloverde", 2, seed=12), land, 0.30, 60, 3200, SPREAD, 0.9, 2.6, where=lambda x, y: np.clip(0.5 * wide(x, y) + 0.3 * middle(x, y), 0, 1), seed=3)
desert.strew("dry grass", brush.grow("ricegrass", 6, seed=8), land, 110, 2.6, 60, SPREAD, 0.2, 0.8, where=lambda x, y: np.clip(0.9 * small(x, y) - 0.25 * middle(x, y) - 0.25, 0, 1), seed=4)
desert.strew("fallen sticks", brush.grow("skeleton", 5, seed=6) + brush.grow("litter", 5, seed=7), land, 90, 2.6, 45, SPREAD, 0.25, 1.1, where=lambda x, y: np.clip(0.4 + 0.4 * small(x, y), 0.05, 1), seed=5, lean=0.4)
gums = importlib.import_module("deserts-gum")
desert.feet("shed bark", [gums.shed(k) for k in range(8)], at[:7], land, 130, 2.3, 0.7, 1.5, 0.25, seed=21, lean=0.2)
desert.feet("tufts at their feet", brush.grow("ricegrass", 5, seed=23) + brush.grow("skeleton", 3, seed=24), at[:7], land, 34, 1.2, 0.25, 0.9, 0.35, seed=22)
o = gums.fallen(3, 4.4)
o.location, o.rotation_euler = (-6.6, 21.5, float(land.at(np.array([-6.6]), np.array([21.5]))[0]) + 0.02), (0, 0, 0.35)
kit.bpy.context.scene.collection.objects.link(o)
gibber = desert.pebble("gibber", (0.30, 0.125, 0.080))
desert.strew("gibber", [desert.clod(30 + k, gibber, 0.6) for k in range(6)], land, 3000, 2.4, 60, SPREAD, 0.012, 0.13, 3.2, 0.2, where=lambda x, y: np.clip(0.28 + 0.6 * middle(x + 300, y) + 0.55 * small(x, y + 90), 0.04, 1), seed=16, lean=0.4)
stones = [desert.clod(k, p.m) for k in range(5)]
desert.strew("stones", stones, land, 1100, 2.6, 34, SPREAD, 0.008, 0.09, 6.0, 0.25, where=lambda x, y: np.clip(0.3 + 0.6 * small(x, y), 0, 1), seed=6)

if light == "night":
    # the sun is gone behind us; what is left of it is a rose light, soft and level, and blue from above
    desert.sky("rosendal_park_sunset_puresky", 172, 5, 0.75, (1, 0.50, 0.46), 0.20, soft=0.55, turn=172, tint=(1.05, 0.95, 1.10))
else:
    desert.sky("kloppenheim_05_puresky", 112, 27, 9.0, (1, 0.85, 0.68), 0.66, soft=0.0093, turn=156, tint=(0.90, 1.0, 1.12))
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
