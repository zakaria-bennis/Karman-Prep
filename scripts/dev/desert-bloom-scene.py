"""The desert in bloom: a Namaqualand plain after rain, low among the flowers, with quiver trees and granite hills.
The hills are measured (north of Springbok, South Africa; NASA's thirty metre survey); every plant and stone is a scan
made in that same country (Poly Haven's Namaqualand collection, CC0). public/places/desert-bloom/CREDITS.md.

    python scripts/dev/deserts-kit.py land desert-bloom
    python scripts/dev/places/assets.py 2k flower_ursinia flower_heliophila flower_stinkkruid flower_empodium \
        leipoldtia_schultzei cheiridopsis_succulent quiver_tree_01 quiver_tree_02 wild_rooibos_bush othonna_cerarioides \
        searsia_burchellii namaqualand_boulder_0{2,3,4,5,6} namaqualand_boulders_01 namaqualand_rocks_01 namaqualand_cliff_01
    python scripts/dev/places/assets.py 4k dry_ground_rocks sandy_gravel_02 rock_face_03 marble_cliff_02
    python scripts/dev/places/assets.py 8k table_mountain_1_puresky qwantani_moonrise_puresky
    for l in day night; do python scripts/dev/desert-bloom-scene.py $l /tmp/bloom/desert-bloom-$l.exr 1920 1200 72; done
    python scripts/dev/deserts-plate.py desert-bloom /tmp/bloom 1.15 2 27 1.35 0.8
"""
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
EYE, PITCH, HALF = 1.15, 2.0, 27.0
kit.start()


class Plain(desert.Land):
    """The survey is a thirty metre one: near the eye the plain is levelled and given its own low swells."""

    def __init__(self, *spot):
        self.swell = desert.soft((512, 512), 9, 4)
        super().__init__(*spot)

    def at(self, x, y):
        far = np.hypot(x, y)
        share = np.clip((far - 150) / 900, 0, 1)
        share = share * share * (3 - 2 * share)
        low = desert.map_coordinates(self.swell, [np.asarray(y) / 1.6 % 512, np.asarray(x) / 1.6 % 512], order=3, mode="grid-wrap") * 0.16
        return super().at(x, y) * share + low * np.clip(far / 12, 0.2, 1) * (1 - share)


land = Plain("desert-bloom", 800853, 6695544, 233)
fine = 1.0 if width > 1200 else 0.5
x, y = desert.fan(1.2, 30000, int(2200 * fine), int(1700 * fine), 0.56, 2)
z = land.at(x, y) - (y / 1000) ** 2 * 0.067
steep = land.slope(x, y, 12)
slow = desert.soft((512, 512), 11, 3)
patch = desert.map_coordinates(slow, [y / 9 % 512, x / 9 % 512], order=1, mode="wrap")
rocky = np.clip((steep - 5.5 + 2.5 * patch) / 5, 0, 1) * np.clip((np.hypot(x, y) - 380) / 260, 0, 1)
# the hills are bare granite: the survey has their shape, scanned rock their ledges and hollows
for asset, metres, tall in (("marble_cliff_02", 340, 7), ("rock_face_03", 120, 1.6)):
    relief = desert.relief(asset)
    n = len(relief)
    z += rocky * tall * desert.map_coordinates(relief, [(y + z) / metres * n % n, x / metres * n % n], order=1, mode="grid-wrap")
ground = desert.sheet("ground", x, y, z, [("rocky", rocky), ("green", np.clip((y - 60) / 200, 0, 1))])
p = desert.Paint("ground")
soil = p.mix(0.5, p.shade(p.scan("dry_ground_rocks", "diff", 2.2), 0.49, 0.95, 0.75), p.shade(p.scan("sandy_gravel_02", "diff", 1.6, 0.8), 0.5, 0.9, 0.75))
granite = p.mix(0.5, p.scan("rock_face_03", "diff", 130, 0.3, True), p.scan("marble_cliff_02", "diff", 210, 0.9, True))
granite = p.mix(0.6, p.shade(granite, 0.5, 0.7, 0.8), p.ramp(p.scan("marble_cliff_02", "disp", 160, 0.5, True), (0.3, 0.35), (0.65, 1.1)), "MULTIPLY")
granite = p.mix(1.0, granite, (1.08, 0.94, 0.78), "MULTIPLY")
granite = p.mix(p.ramp(p.scan("rock_face_03", "disp", 240, 1.0, True), (0.45, 0.0), (0.62, 0.8)), granite, (0.070, 0.072, 0.035))
p.put(p.mix(p.number("rocky"), soil, granite), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
small = p.bump(p.scan("dry_ground_rocks", "disp", 2.2), 0.05)
p.put(p.bump(p.scan("marble_cliff_02", "disp", 160, 0.5, True), 5.0, p.number("rocky"), small), p.body.inputs["Normal"])
ground.data.materials.append(p.m)


# ---- the flowers: each kind in its own drifts
def drift(shift, size=1.6, edge=0.0):
    def where(x, y):
        v = desert.map_coordinates(slow, [y / size % 512, (x / size + shift) % 512], order=1, mode="wrap")
        return np.clip(0.5 + (v - edge) * 0.9, 0.03, 1)

    return where


def hills(x, y):
    v = desert.map_coordinates(slow, [y / 5 % 512, x / 5 % 512], order=1, mode="wrap")
    return np.clip((land.slope(x, y, 12) - 6) / 9, 0, 1) * np.clip(0.4 + 0.5 * v, 0.05, 1)


def lod(asset, level, keep=lambda n: True):
    return desert.models(asset, keep=keep, level=level)


orange, white = lod("flower_ursinia", 0), lod("flower_heliophila", 0)
yellow, daisy = lod("flower_stinkkruid", 0), lod("flower_empodium", 0)
near = 1.5
desert.strew("orange", orange, land, 2600, near, 26, 0.56, 0.8, 1.35, where=drift(0), seed=1)
desert.strew("orange far", orange, land, 1300, 26, 150, 0.56, 1.0, 1.7, where=drift(0), seed=11)
desert.strew("white", white, land, 220, near, 40, 0.56, 0.6, 1.05, where=drift(200, 1.1, 0.3), seed=2)
desert.strew("yellow", yellow, land, 900, near, 40, 0.56, 0.8, 1.3, where=drift(330, 1.3, 0.2), seed=3)
desert.strew("daisy", daisy, land, 260, near, 30, 0.56, 0.7, 1.15, where=drift(110, 0.9, 0.3), seed=4)
desert.strew("purple", lod("leipoldtia_schultzei", 0), land, 16, 2.5, 90, 0.56, 0.7, 1.3, where=drift(400, 1.5, 0.3), seed=5)
desert.strew("succulents", lod("cheiridopsis_succulent", 0), land, 8, 2.5, 40, 0.56, 0.5, 0.9, where=drift(60), seed=6)
desert.strew("low brush", lod("wild_rooibos_bush", 0) + lod("othonna_cerarioides", 0, lambda n: n[-6] in "efgh"), land, 9, 7, 260, 0.56, 0.5, 1.0, where=drift(260), seed=7)
desert.strew("bushes", lod("searsia_burchellii", 0, lambda n: "large" not in n), land, 1.6, 25, 1600, 0.56, 0.25, 0.7, where=drift(150, 9), seed=8)
desert.strew("hill brush", lod("searsia_burchellii", 1, lambda n: "large" not in n), land, 1.1, 420, 3000, 0.56, 0.4, 1.2, where=hills, seed=13)
desert.strew("stones", desert.models("namaqualand_rocks_01") + desert.models("namaqualand_boulders_01"), land, 30, 2, 70, 0.56, 0.4, 1.4, 3, 0.1, seed=9, lean=0.3)


boulders = [o for k in (2, 3, 4, 5, 6) for o in desert.models(f"namaqualand_boulder_0{k}", 1.0)] + desert.models("namaqualand_cliff_01", 1.0)
desert.strew("boulders", boulders, land, 0.55, 420, 3200, 0.56, 1.6, 11.0, 3.0, 0.15, where=hills, seed=12, lean=0.2)


def put(things, x, y, size, turn, sink=0.0):
    o = things.copy()
    o.location, o.scale, o.rotation_euler = (x, y, float(land.at(np.array([x]), np.array([y]))[0]) - sink), (size,) * 3, (0, 0, turn)
    bpy.context.scene.collection.objects.link(o)


# quiver trees grow far apart; placed by hand, for they make the picture
tall, short = desert.models("quiver_tree_01")[0], desert.models("quiver_tree_02")[0]
for thing, tx, ty, size, turn in ((tall, 5.6, 14.5, 1.45, 0.4), (short, 8.9, 21, 1.5, 2.1), (tall, -9.5, 27, 1.35, 3.3), (short, -13.5, 33, 1.35, 1.0),
                                  (tall, 17, 48, 1.4, 5.0), (tall, -30, 78, 1.5, 0.9), (short, 6, 74, 1.4, 2.7), (tall, 40, 120, 1.5, 1.9)):  # fmt: skip
    put(thing, tx, ty, size, turn, 0.03)
rocks = [desert.models(f"namaqualand_boulder_0{k}")[0] for k in (2, 4, 6)]
for k, (bx, by, size, turn) in enumerate(((-5.4, 11.5, 0.62, 0.5), (-7.4, 13.0, 0.5, 2.0), (7.4, 15.5, 0.6, 4.0), (12, 30, 1.0, 1.1), (-17, 40, 1.2, 3.0))):
    put(rocks[k % 3], bx, by, size, turn, 0.12)

if light == "night":
    desert.sky("qwantani_moonrise_puresky", -75, 27, 2.4, (0.66, 0.78, 1), 0.24)
else:
    desert.sky("table_mountain_1_puresky", -75, 24, 9.0, (1, 0.86, 0.70), 0.85)
kit.render(out, width, height, samples, EYE, PITCH, HALF)
