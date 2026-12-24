"""The acid springs of Dallol in the Danakil, Ethiopia: hot brine wells up through salt, dams itself in with rims of its own
crystals, and stands in pools of green, yellow and rust, a step below one another; between them salt chimneys, still
steaming. By day a hard blue sky; the dark picture is the green-gray first light. The crust is a photograph of that very
place ("Close-Up Shot of Sulfur Crystals", Pexels 12258557, kept out of the repository); its shapes are made here.
public/places/acid-plain/CREDITS.md names what it is made of.

    python scripts/dev/deserts-photo.py <its lower part.jpg> photo-sulfur 2048
    for l in day night; do python scripts/dev/acid-plain-scene.py $l /tmp/acid/acid-plain-$l.exr 2560 1600 192; done
"""
import importlib
import os
import sys

import numpy as np
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

desert = importlib.import_module("deserts-kit")
light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF = map(float, os.environ.get("VIEW", "2.6:-1.5:26").split(":"))
kit.start()
r = np.random.default_rng(81)
swell, slow, rough = desert.soft((512, 512), 9, 4), desert.soft((1024, 1024), 11, 3), desert.soft((1024, 1024), 2.4, 17)
take = lambda f, m, x, y, k=0: desert.map_coordinates(f, [np.asarray(y) / m % len(f) + k, np.asarray(x) / m % len(f)], order=1, mode="grid-wrap")

# ---- where the pools are: each has its own middle, its own height, its own age
n = 9000
sy = np.sqrt(r.uniform(1, 420**2, n))
sx = r.uniform(-1, 1, n) * (sy * 0.60 + 12)
keep = r.uniform(size=n) < np.clip((sy / 60) ** 0.1, 0, 1)
seeds = np.stack([sx, sy], -1)[keep]
apart = r.uniform(1.3, 4.6, len(seeds)) * np.clip(1 + seeds[:, 1] / 160, 1, 3)
chosen, tree_ = [], {}
for q, d in zip(seeds, apart):
    cell = tuple((q // 6).astype(int))
    if all(np.hypot(*(q - o)) > max(d, 0.6 * e) for a in range(-2, 3) for b in range(-2, 3) for o, e in tree_.get((cell[0] + a, cell[1] + b), ())):
        chosen.append(q)
        tree_.setdefault(cell, []).append((q, d))
seeds = np.array(chosen)
tree = cKDTree(seeds)
level = 0.42 * take(slow, 1.6, *seeds.T) + 0.016 * (seeds[:, 1] - 20) * np.exp(-seeds[:, 1] / 120)
wet = r.uniform(size=len(seeds)) < 0.62
age = np.clip(0.30 + 0.24 * take(slow, 0.9, *seeds.T, 520) + r.normal(0, 0.13, len(seeds)) + 0.12 * (seeds[:, 1] > 60), 0, 1)
print(len(seeds), "pools", flush=True)


class Crust:
    def split(self, x, y):
        """The nearest pool, the next, and how far the rim between them is."""
        x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
        wx = x + 0.55 * take(slow, 0.10, x, y) + 0.16 * take(slow, 0.024, x, y, 300)
        wy = y + 0.55 * take(slow, 0.10, x, y, 600) + 0.16 * take(slow, 0.024, x, y, 800)
        d, k = tree.query(np.stack([wx, wy], -1).reshape(-1, 2), k=2)
        d, k = d.reshape(*x.shape, 2), k.reshape(*x.shape, 2)
        return k[..., 0], k[..., 1], (d[..., 1] - d[..., 0]) / 2

    def at(self, x, y, full=False):
        a, b, edge = self.split(x, y)
        wide = 0.05 + 0.09 * np.clip(take(slow, 0.05, x, y, 77) + 0.5, 0, 1.4)
        lump = take(rough, 0.030, x, y)
        tiny = take(rough, 0.008, x, y, 90)
        top = np.maximum(level[a], level[b]) + 0.040 + 0.024 * lump + 0.010 * tiny
        inside = level[a] + np.where(wet[a], -0.16, 0.035 + 0.045 * lump + 0.014 * tiny + 0.05 * take(slow, 0.06, x, y, 50))
        fall = np.clip((edge - wide) / 0.12, 0, 1)
        fall = fall * fall * (3 - 2 * fall)
        shelf = np.clip((edge - wide - 0.10) / (0.45 + 0.35 * np.clip(take(slow, 0.10, x, y, 940) + 0.5, 0, 2)), 0, 1)  # under water the salt goes on, and slopes away
        inside = np.where(wet[a], level[a] - 0.018 - 0.145 * shelf**1.4 + 0.020 * lump * (1 - shelf) + 0.03 * np.clip(take(slow, 0.05, x, y, 333) - 0.9, 0, 1), inside)
        z = top + (inside - top) * fall
        far = np.clip((np.hypot(x, y) - 260) / 140, 0, 1)
        z = z * (1 - far) + far * 0.05 * lump
        return (z, a, edge) if full else z


land = Crust()
fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(2.6, 420, int(2200 * fine)), np.geomspace(421, 30000, int(200 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(2000 * fine)), indexing="ij")
x = across * (y * 0.54 + 2)
z, a, edge = land.at(x, y, True)
deep = np.clip((level[a] - z) / 0.16, 0, 1) * wet[a]
ground = desert.sheet("crust", x, y, z - (y / 1000) ** 2 * 0.067, [("age", np.clip(age[a] + 0.12 * take(slow, 0.05, x, y, 500), 0, 1)), ("rim", np.clip(1 - edge / 0.55, 0, 1)), ("far", np.clip((y - 230) / 170, 0, 1)), ("under", np.clip(deep * 4, 0, 1))])
p = desert.Paint("crust")
photo = p.mix(0.5, p.scan("photo-sulfur", "diff", 1.5, 0.4), p.scan("photo-sulfur", "diff", 2.7, 2.1))
bone = p.mix(1.0, p.shade(photo, 0.5, 0.12, 1.5), (0.97, 0.93, 0.84), "MULTIPLY")
rust = p.mix(1.0, p.shade(photo, 0.47, 0.75, 0.75), (0.95, 0.50, 0.26), "MULTIPLY")
c = p.mix(p.ramp(p.number("age"), (0.10, 0.0), (0.26, 1.0)), bone, photo)
c = p.mix(p.ramp(p.number("age"), (0.50, 0.0), (0.80, 1.0)), c, rust)
c = p.mix(p.sum("MULTIPLY", p.number("rim"), 0.55), c, p.mix(1.0, bone, (1.0, 0.97, 0.80), "MULTIPLY"))  # the newest salt is on the rims
c = p.mix(p.number("far"), c, (0.62, 0.55, 0.45))
p.put(c, p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value, p.body.inputs["Specular IOR Level"].default_value = 0.55, 0.4
p.body.inputs["Subsurface Weight"].default_value, p.body.inputs["Subsurface Scale"].default_value = 0.12, 0.012
p.put(p.bump(p.scan("photo-sulfur", "disp", 1.5, 0.4), 0.035, 1.0, p.bump(p.scan("photo-sulfur", "disp", 0.45, 1.3), 0.010)), p.body.inputs["Normal"])
ground.data.materials.append(p.m)

# ---- the brine: every pool its own colour, paler over its shallow edge
keep = y[:, 0] < 415
wz = level[a] - 0.012
paint = np.array([(0.040, 0.33, 0.270), (0.170, 0.43, 0.130), (0.42, 0.50, 0.050), (0.55, 0.40, 0.012), (0.40, 0.16, 0.014)])
own = np.stack([np.interp(np.clip(age * 1.15 - 0.05, 0, 1) * 4, np.arange(5), paint[:, k]) for k in range(3)], -1)
cloudy = 1 + 0.16 * take(slow, 0.13, x, y, 111) + 0.09 * take(slow, 0.035, x, y, 222)
shallow = (1 - np.clip(deep * 1.15, 0, 1))[..., None] ** 1.3
shade = own[a] * ((1.10 - 0.42 * deep) * cloudy)[..., None] * (1 - 0.7 * shallow) + np.array((0.52, 0.53, 0.25)) * shallow * 0.85 * (0.8 + 0.25 * take(rough, 0.03, x, y))[..., None]
# salt that has grown on the still surface and drifted to the edges: thin pale rafts
raft = np.clip((take(slow, 0.040, x, y, 444) + 0.6 * take(rough, 0.012, x, y, 55) + 0.9 * (1 - np.clip(edge / 0.9, 0, 1)) - 1.55) / 0.12, 0, 1) * wet[a]
water = desert.sheet("brine", x[keep], y[keep], np.where(wet[a], wz, z - 0.3)[keep], [("own", (shade * (1 - raft[..., None]) + np.array((0.70, 0.66, 0.46)) * raft[..., None])[keep]), ("raft", raft[keep])])
w = desert.Paint("brine")
w.put(w.colour("own"), w.body.inputs["Base Color"])
w.put(w.ramp(w.number("raft"), (0.0, 0.03), (1.0, 0.6)), w.body.inputs["Roughness"])
w.body.inputs["IOR"].default_value = 1.37
ripple = w.node("TexNoise", w.node("NewGeometry").outputs["Position"])
ripple.inputs["Scale"].default_value, ripple.inputs["Detail"].default_value = 5.0, 3.0
w.put(w.bump(ripple.outputs[0], 0.0018), w.body.inputs["Normal"])
water.data.materials.append(w.m)

# ---- chimneys and knobs of salt, on the rims, and pillars of the old salt far off
chalk = importlib.import_module("deserts-chalk")
cell = 0.012 if width > 2000 else 0.016
knobs = [chalk.rock(kind, 200 + k, 1.0, cell) for k, kind in enumerate(("tent", "stump", "tent", "stump", "tent"))]
q = desert.Paint("sulfur")
here = q.node("SeparateXYZ", q.node("TexCoord").outputs["Object"]).outputs[2]
crusty = q.mix(0.5, q.scan("photo-sulfur", "diff", 1.1, 0.4, True), q.scan("photo-sulfur", "diff", 0.5, 1.4, True))
snowy = q.mix(1.0, q.shade(crusty, 0.5, 0.18, 1.5), (0.97, 0.94, 0.84), "MULTIPLY")
patch_ = q.node("TexNoise", q.node("NewGeometry").outputs["Position"])
patch_.inputs["Scale"].default_value, patch_.inputs["Detail"].default_value = 2.2, 6.0
c = q.mix(q.ramp(patch_.outputs[0], (0.42, 0.0), (0.58, 1.0)), crusty, snowy)
q.put(q.mix(q.ramp(here, (0.0, 1.0), (0.35, 0.0)), c, q.mix(1.0, q.shade(crusty, 0.47, 0.8, 0.8), (0.98, 0.62, 0.32), "MULTIPLY")), q.body.inputs["Base Color"])
q.body.inputs["Roughness"].default_value = 0.6
q.put(q.bump(q.scan("photo-sulfur", "disp", 1.1, 0.4, True), 0.03, 1.0, q.bump(q.scan("photo-sulfur", "disp", 0.4, 1.3, True), 0.012)), q.body.inputs["Normal"])
for o in knobs:
    o.data.materials[0] = q.m
by_hand = [(-4.6, 13.0, 0, 0.9), (5.4, 17.5, 2, 1.2), (-9.5, 24, 4, 1.6), (9.0, 30, 0, 1.3), (-1.0, 37, 1, 1.2), (-20, 46, 2, 2.0), (21, 52, 4, 2.2), (5.5, 70, 0, 2.0)]
for tx, ty, k, size in by_hand:
    gx, gy = np.meshgrid(tx + np.linspace(-3, 3, 61), ty + np.linspace(-3, 3, 61))
    _, _, near_ = land.at(gx, gy, True)
    i = np.argmin(near_ + 0.03 * np.hypot(gx - tx, gy - ty))  # they stand on a rim, where the brine once came up
    tx, ty = gx.flat[i], gy.flat[i]
    o = knobs[k].copy()
    o.location, o.scale, o.rotation_euler = (tx, ty, float(land.at(np.array([tx]), np.array([ty]))[0]) - 0.06), (size * 0.85, size * 0.85, size), (0, 0, tx)
    kit.bpy.context.scene.collection.objects.link(o)
    print("vent", np.round([tx, ty, o.location[2] + size - EYE], 2), flush=True)
ty = np.sqrt(r.uniform(4**2, 260**2, 30000))
tx = r.uniform(-1, 1, len(ty)) * (ty * 0.54 + 2)
_, own_, e_ = land.at(tx, ty, True)
ok = (e_ < 0.34) | ~wet[own_]
ok &= r.uniform(size=len(ty)) < np.clip(0.05 + 0.6 * take(slow, 0.5, tx, ty, 222), 0, 1)
kit.scatter("knobs", knobs, np.stack([tx, ty, land.at(tx, ty) - 0.03], -1)[ok], 0.06 + 0.75 * r.uniform(size=ok.sum()) ** 3.5, [1] * 5, 0.10)
hy = np.sqrt(r.uniform(700**2, 5000**2, 260))
hx = r.uniform(-1, 1, len(hy)) * hy * 0.54
kit.scatter("old salt", [chalk.rock("stump", 230 + k, 5.0, 0.16) for k in range(3)], np.stack([hx, hy, -(hy / 1000) ** 2 * 0.067 - 0.5 + 0 * hy], -1), 0.8 + 3.2 * r.uniform(size=len(hy)) ** 2, [1, 1, 1], 0.03)

if light == "night":
    desert.sky("qwantani_dusk_2_puresky", -150, 6, 0.30, (0.95, 0.80, 0.62), 0.42, soft=0.8, turn=-150, tint=(0.82, 1.06, 0.95))
else:
    desert.sky("rustig_koppie_puresky", 118, 34, 8.5, (1, 0.90, 0.76), 0.75, soft=0.0093, tint=(0.90, 1.0, 1.10))
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
