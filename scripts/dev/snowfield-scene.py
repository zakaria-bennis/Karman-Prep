"""The snowfield: low on the ice of Queen Maud Land in Antarctica, wind-carved snow running out to the granite towers
of the Fenris range, measured at 2 m, with the sun low. Scanned snow and rock; public/places/snowfield/CREDITS.md names them all.

    python scripts/dev/winter-land.py ulve -71.85 8.33 rema,2,9500,3 rema,10,24000,10 rema,32,60000,40
    python scripts/dev/places/assets.py 2k snow_field_aerial boulder_01 namaqualand_boulder_0{3,4}
    python scripts/dev/places/assets.py 4k marble_cliff_05 marble_cliff_02 snow_02 rosendal_park_sunset_puresky qwantani_moonrise_puresky
    python scripts/dev/winter-kit.py ambient 2K Snow008A Snow006; python scripts/dev/winter-kit.py ambient 4K Rock026 Rock048
    python scripts/dev/winter-photo.py glacier.jpg    (Pexels 34612544, w=5000)
    for l in day night; do python scripts/dev/snowfield-scene.py $l /tmp/sf/$l.exr 1920 1200 64; done
"""
import importlib
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
kit.start()
w = importlib.import_module("winter-kit")
EYE, PITCH, HALF = 2.1, 4.6, 17.0
fine = 1.0 if width > 1200 else 0.5
land = w.Land("ulve", 262, 8800, -1500)
land.level = land(0.0, 0.0)

meet = lambda x, y, z: z - 8 * np.clip((3300 - y) / 900, 0, 1)  # noqa: E731    under the near snow, where they meet
rock = w.bare_rock("peaks", 74, (1.0, 0.95, 0.90), 0.5, 0.7, 0.35)
w.true_mountains("peaks", land, 2300, 14000, HALF, 0.0006 / fine, int(2900 * fine), 0.0, meet, relief_=0.9).data.materials.append(rock.m)
distant = w.bare_rock("distant", 210, (1.0, 0.95, 0.90), 0.5, 0.7, 0.35)
w.true_mountains("behind", land, 14000, 50000, HALF, 0.0015, 1800, 0.0, relief_=2).data.materials.append(distant.m)

# ---- the snow at our feet: what the wind cuts, at every size, all along one direction
drifts, ripple, pits, grain = w.relief("snow_field_aerial"), w.relief("Snow008A"), w.relief("Snow006"), w.relief("snow_02", coarse=120)
WIND = 0.42
broad = w.gaussian_filter(drifts, 16, mode="wrap")  # only its wide shapes: the small ones have scans of their own
y = np.concatenate([1 / np.linspace(1 / 7.0, 1 / 700, int(2000 * fine)), np.geomspace(712, 3200, int(500 * fine))])
y, across = np.meshgrid(y, np.linspace(-1, 1, int(2300 * fine)), indexing="ij")
x = across * (y * 0.36 + 0.6)
z = land(x, y, 3)
z += np.clip(1.4 - y / 260, 0, 1) * 0.8 * w.lay(broad, x + 53, y + 71, 190, WIND, 1.8) + 0.20 * np.clip(1.15 - y / 220, 0, 1) * w.lay(broad, x + 31, y + 17, 44, WIND + 0.1, 2.4)
calm = np.clip(1.2 - y / 100, 0.05, 1)  # far off, seen edge on, they would stand up like teeth
# the ridges themselves are real ones, out of a photograph from the air (winter-photo.py), laid at two sizes
ridges, crisp, old = (np.load(f"{w.ASSETS}/photo-ice/{k}.npy") for k in ("height", "crisp", "blue"))
cut = np.clip(0.50 + 3.4 * w.lay(broad, x + 90, y + 40, 74, WIND + 0.6, 1.5) + 1.6 * w.lay(broad, x + 20, y + 11, 23, WIND + 0.2, 2.5), 0.06, 1.3)  # here it is carved, there smooth
RUN = WIND - 0.35


def undercut(u, v, wide, turn, by):
    """The ridges as the wind leaves them: pushed over to one side the higher they stand, so that this side is a steep, sharp
    edge and the other a long slope."""
    h = w.lay(ridges, u, v, wide, turn)
    for _ in range(3):
        h = w.lay(ridges, u - by * wide * h * np.cos(WIND + 0.5), v - by * wide * h * np.sin(WIND + 0.5), wide, turn)
    return h


z += calm * cut * (0.46 * undercut(x + 11, y + 6, 31, RUN, 0.045) + 0.095 * undercut(x + 2.3, y + 5.1, 7.3, RUN + 0.2, 0.045) + 0.03 * w.lay(ripple, x + 4, y + 1.7, 4.7, WIND + 0.2, 1.9))
z += calm * np.clip(cut - 0.25, 0.03, 1) ** 1.5 * (0.045 * w.lay(crisp, x + 11, y + 6, 31, RUN) + 0.008 * w.lay(crisp, x + 2.3, y + 5.1, 7.3, RUN + 0.2) + 0.002 * w.lay(crisp, x + 0.3, y + 1.1, 2.1, RUN - 0.1))
blue = np.clip(w.lay(old, x + 11, y + 6, 31, RUN), 0, 1) * np.clip(cut, 0, 1)
z += np.clip(1.4 - y / 40, 0, 1) * (0.006 * w.lay(pits, x + 1.1, y + 0.9, 2.6, WIND) + 0.002 * w.lay(grain, x + 0.7, y + 1.3, 2.0))
# low swells of the ice, one behind another, so that no straight line ends the plain
swell = w.gaussian_filter(drifts, 70, mode="wrap")
swell = swell / np.abs(swell).max()
z += np.clip((y - 60) / 340, 0, 1) * 1.7 * w.lay(swell, x + 210, y + 330, 1900, WIND + 0.5, 1.2)
# three long drifts across the view: a slow rise on the wind's side, a short fall behind
for at, lean, tall, a, b, rise, fall in ((96, 0.55, 1.2, -6, 34, 26, 6), (190, -0.35, 1.5, 12, -62, 44, 10), (420, 0.2, 2.2, -30, 120, 80, 22)):
    crest = at + lean * x + at * 0.10 * w.lay(swell, x + at, x * 0.3, 260) + at * 0.03 * w.lay(broad, x + at, x * 0.2, 240)
    along = np.clip((x - a) / (b - a), 0, 1)
    along = along * along * (3 - 2 * along) * (1 + 0.35 * w.lay(swell, x + 7 * at, x * 0.4, at * 1.7))
    from_ = y - crest
    z += tall * along * np.where(from_ < 0, np.exp(-((from_ / rise) ** 2)), np.exp(-np.abs(from_ / fall) ** 1.4))
# we stand on a long rise: beyond it the ice falls away to a basin, and lies open as far as the foot of the mountains
ease = lambda v: (v := np.clip(v, 0, 1)) * v * (3 - 2 * v)  # noqa: E731
z -= 24 * ease((y - 45) / 520) * (1 - ease((y - 1300) / 1500))
# out there the glacier is broken into long ridges: the photographed ones, at the size they really have
z += ease((y - 380) / 420) * (1 - 0.6 * ease((y - 2300) / 800)) * (7.0 * w.lay(ridges, x + 130, y + 90, 520, RUN + 1.2) * np.clip(0.55 + 3 * w.lay(swell, x + 900, y + 400, 2600), 0.1, 1.2))
middle = len(z[0]) // 2
z -= z[: int(60 * fine), middle - 100 : middle + 100].max() - 0.05
ground = w.sheet("snow", x, y, z, [("blue", blue)])
# a moraine: the stones a glacier has carried down, in two loose strings along its flow, far out on the ice
rocks = [o for a in ("boulder_01", "namaqualand_boulder_03", "namaqualand_boulder_04") for o in w.stones(a, 0.3)]
r = np.random.default_rng(8)
far = 620 + 1500 * r.random(520) ** 1.2
string = r.random(520) < 0.7
side = np.where(string, 60 - 0.16 * far + 40 * np.sin(far / 330), 0.21 * far - 40 + 25 * np.sin(far / 210)) + r.normal(0, 7 + far / 160)
row = np.clip(np.searchsorted(y[:, 0], far), 0, len(y) - 1)
col = np.clip(((side / (far * 0.36 + 0.6)) + 1) / 2 * (x.shape[1] - 1), 0, x.shape[1] - 1).astype(int)
size = np.clip(0.8 + 1.1 * r.pareto(1.9, 520), 0, 8.0)
kit.scatter("moraine", rocks, np.stack([side, far, z[row, col] - 0.3 * size], -1), size, [1] * len(rocks), 0.4)
p = w.snow_paint(w.Paint("snow"))
worn = p.sum("MULTIPLY", p.number("blue"), 0.55)  # where the wind has laid the old ice bare it is bluer, and shines a little
p.set(Base_Color=p.mix(worn, p.mix(0.82, p.tone(p.scan("snow_02", "colour", 2.0), 0.2, 1.7), w.WHITE), (0.50, 0.68, 0.80)))
p.set(Roughness=p.sum("SUBTRACT", 0.62, p.sum("MULTIPLY", worn, 0.45)))
p.set(Normal=p.bump(p.scan("snow_02", "height", 1.1, 0.8, True, 0.37), 0.008, 0.7))
ground.data.materials.append(p.m)

if light == "night":
    kit.sky("qwantani_moonrise_puresky", 78, 9.5, 4.2, (0.97, 0.98, 1), 0.2)
    w.deepen_sky(1.0, 1.0, (0.62, 0.90, 1.14))  # the shade is lit by the blue sky
else:
    kit.sky("rosendal_park_sunset_puresky", 64, 7.5, 6.5, (1, 0.74, 0.53), 0.16)
    w.one_sun(7.0)
    w.deepen_sky(0.55)  # the page's camera adds the colour
kit.bpy.context.scene.cycles.sample_clamp_indirect = 6
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=light == "night")
