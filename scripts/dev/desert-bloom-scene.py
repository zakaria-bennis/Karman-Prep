"""The desert in bloom: a Namaqualand plain after rain, low among the flowers, with quiver trees and granite hills.
The hills are measured (north of Springbok, South Africa; NASA's thirty metre survey); every plant and stone is a scan
made in that same country (Poly Haven's Namaqualand collection, CC0). public/places/desert-bloom/CREDITS.md.

    python scripts/dev/deserts-kit.py land desert-bloom
    python scripts/dev/places/assets.py 2k flower_ursinia flower_heliophila flower_stinkkruid flower_empodium \
        leipoldtia_schultzei cheiridopsis_succulent quiver_tree_01 quiver_tree_02 wild_rooibos_bush othonna_cerarioides \
        searsia_burchellii namaqualand_boulder_0{2,3,4,5,6} namaqualand_boulders_01 namaqualand_rocks_01 namaqualand_cliff_01
    python scripts/dev/places/assets.py 4k dry_ground_rocks sandy_gravel_02 rock_face_03 gray_rocks marble_cliff_03 marble_cliff_05
    python scripts/dev/places/assets.py 2k rustig_koppie_puresky rogland_moonlit_night
    for l in day night; do python scripts/dev/desert-bloom-scene.py $l /tmp/bloom/desert-bloom-$l.exr 2560 1600 192; done
    PLACE_ROOM=0.84 PLACE_SKY=<16k rustig_koppie_puresky.hdr>:-60:2:0.45 PLACE_STARS=-29.6:233:14:0.045:84 \\
        python scripts/dev/deserts-plate.py desert-bloom /tmp/bloom 1.15 2 27 1.2 1.0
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
fine = 1.2 if width > 2000 else 1.0 if width > 1200 else 0.6
rows = np.concatenate([np.geomspace(1.2, 600, int(1500 * fine)), np.arange(601, 3300, 2.2 / fine), np.geomspace(3305, 30000, int(350 * fine))])
y, across = np.meshgrid(rows, np.linspace(-1, 1, int(1800 * fine)), indexing="ij")
x = across * (y * 0.56 + 2)
z = land.at(x, y) - (y / 1000) ** 2 * 0.067
steep = land.slope(x, y, 12)
slow = desert.soft((512, 512), 11, 3)
patch = desert.map_coordinates(slow, [y / 9 % 512, x / 9 % 512], order=1, mode="wrap")
rocky = np.clip((steep - 5.5 + 2.5 * patch) / 5, 0, 1) * np.clip((np.hypot(x, y) - 380) / 260, 0, 1)
# the hills are bare granite: the survey has their shape, scanned rock their ledges and hollows
for asset, metres, tall in (("marble_cliff_05", 420, 9), ("rock_face_03", 150, 3.0), ("marble_cliff_03", 46, 1.0), ("rock_face_03", 15, 0.35)):
    relief = desert.relief(asset)
    n = len(relief)
    z += rocky * tall * desert.map_coordinates(relief, [(y + z) / metres * n % n, x / metres * n % n], order=1, mode="grid-wrap")


# ---- where which flower grows. After good rain each kind floods its own ground, in rivers that run between the others
def flow(seed, across, along, turn=0.0):
    """Long winding bands, about -1 to 1: `across` metres wide and `along` metres long."""
    field = desert.soft((512, 512), 10, seed)
    c, s = np.cos(turn), np.sin(turn)
    return lambda x, y: desert.map_coordinates(field, [((x * -s + y * c) / across * 16) % 512, ((x * c + y * s) / along * 16) % 512], order=1, mode="grid-wrap")


purple_run, yellow_run, white_run, lane, ragged = flow(41, 9, 38, 0.35), flow(42, 7, 26, -0.25), flow(43, 5, 13, 0.2), flow(44, 4.5, 34, 0.5), flow(45, 1.3, 1.5)
# far off a band covers more ground, or it would be a line
broad = lambda f: lambda x, y: f(x / (1 + y / 90), y / (1 + y / 90))
purple_run, yellow_run, white_run, lane = map(broad, (purple_run, yellow_run, white_run, lane))


def river(x, y, middle, wide):
    """1 along a winding line, falling to 0 at its banks."""
    return 1 - np.abs(x - middle(y)) / wide(y)


def blooms(x, y):
    """How thick each kind stands: orange, purple, yellow, white, 0 to 1. Two rivers cross the picture, a purple one from
    the near right to the far left and a yellow one the other way; past them the bands fall as they will."""
    rag = 0.35 * ragged(x, y)
    open_ = np.clip((np.abs(lane(x, y)) - 0.10 + 0.4 * rag) / 0.18, 0, 1)  # bare paths of sand and stones
    far = np.clip((y - 45) / 40, 0, 1)
    purple = river(x, y, lambda v: 3.4 - 0.55 * (v - 4) + 1.6 * np.sin(v / 4.5), lambda v: 0.9 + 0.10 * v)
    purple = np.maximum(purple - 1.2 * far, purple_run(x, y) - 1.0 - 0.3 * (1 - far))
    yellow = river(x, y, lambda v: -4.6 + 0.62 * (v - 6) + 1.5 * np.sin(v / 5 + 1.2), lambda v: 0.7 + 0.085 * v)
    yellow = np.maximum(yellow - 1.2 * far, yellow_run(x, y) - 1.1 - 0.3 * (1 - far))
    purple, yellow = np.clip((purple - 0.18 + rag) / 0.35, 0, 1), np.clip((yellow - 0.18 + rag) / 0.35, 0, 1)
    yellow = yellow * (1 - purple)
    white = np.clip((white_run(x, y) - 1.35 + rag) / 0.3, 0, 1) * (1 - purple) * (1 - yellow)
    orange = np.clip(1.05 - purple - yellow - 0.8 * white + rag, 0, 1)
    return [open_ * k for k in (orange, purple, yellow, white)]


# too far for single flowers the ground itself wears their colour, and it climbs the foot of the hill, thinning out
foot = np.clip((13 - steep) / 9, 0, 1) * np.clip((y - 90) / 80, 0, 1) * np.clip((2600 - y) / 900, 0, 1)
climb = desert.map_coordinates(slow, [y / 26 % 512, x / 14 % 512], order=1, mode="grid-wrap")
foot = foot * np.clip(0.62 + 0.55 * climb - np.clip((y - 500) / 1500, 0, 0.5), 0, 1)
tints = np.array([(0.80, 0.235, 0.018), (0.46, 0.055, 0.34), (0.82, 0.56, 0.035), (0.72, 0.70, 0.60)])
kinds_ = np.stack(blooms(x, y), -1)
carpet = np.clip(kinds_.sum(-1), 0, 1) * foot
tint = (kinds_ @ tints) / (kinds_.sum(-1, keepdims=True) + 1e-4)
ground = desert.sheet("ground", x, y, z, [("rocky", rocky), ("carpet", carpet), ("tint", tint)])
p = desert.Paint("ground")
soil = p.mix(0.5, p.shade(p.scan("dry_ground_rocks", "diff", 2.2), 0.49, 0.95, 0.75), p.shade(p.scan("sandy_gravel_02", "diff", 1.6, 0.8), 0.5, 0.9, 0.75))
granite = p.mix(0.5, p.scan("rock_face_03", "diff", 130, 0.3, True), p.scan("gray_rocks", "diff", 60, 0.9, True))
granite = p.mix(0.6, p.shade(granite, 0.5, 0.7, 0.8), p.ramp(p.scan("rock_face_03", "disp", 150, 0.5, True), (0.3, 0.45), (0.65, 1.1)), "MULTIPLY")
granite = p.mix(1.0, granite, (1.30, 0.98, 0.72), "MULTIPLY")
granite = p.mix(p.ramp(p.scan("rock_face_03", "disp", 240, 1.0, True), (0.5, 0.0), (0.72, 0.45)), granite, (0.070, 0.072, 0.035))
speck = p.node("TexNoise", p.node("NewGeometry").outputs["Position"])
speck.inputs["Scale"].default_value, speck.inputs["Detail"].default_value, speck.inputs["Roughness"].default_value = 1.6, 6.0, 0.8
ground_colour = p.mix(p.number("rocky"), soil, granite)
green = p.mix(speck.outputs[0], (0.075, 0.085, 0.030), (0.20, 0.19, 0.075))
flowery = p.mix(p.ramp(speck.outputs[0], (0.40, 0.25), (0.56, 0.92)), green, p.colour("tint"))
much = p.sum("MULTIPLY", p.number("carpet"), p.ramp(speck.outputs[0], (0.34, 0.3), (0.50, 1.0)))
p.put(p.mix(much, ground_colour, flowery), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.95
small = p.bump(p.scan("dry_ground_rocks", "disp", 2.2), 0.05)
p.put(p.bump(p.scan("gray_rocks", "disp", 46, 0.5, True), 2.2, p.number("rocky"), small), p.body.inputs["Normal"])
ground.data.materials.append(p.m)


# ---- the flowers
def drift(shift, size=1.6, edge=0.0):
    def where(x, y):
        v = desert.map_coordinates(slow, [y / size % 512, (x / size + shift) % 512], order=1, mode="wrap")
        return np.clip(0.5 + (v - edge) * 0.9, 0.03, 1)

    return where


SUN_LEFT, SUN_HIGH = (-78, 17) if light == "day" else (-84, 24)


def facing(at, lean=34, loose=11):
    """Daisies turn their faces to the sun: every plant leans that way, whichever way round it grew."""
    n = len(at.data.vertices)
    r = np.random.default_rng(n)
    spin = r.uniform(0, 2 * np.pi, n)
    much = np.radians(r.normal(lean, loose, n))
    way = np.radians(SUN_LEFT + r.normal(0, 14, n))
    ax, ay = -np.cos(way), -np.sin(way)  # tipping about this level axis brings the head over toward the sun
    c, s, k = np.cos(much), np.sin(much), 1 - np.cos(much)
    tip = np.stack([c + ax * ax * k, ax * ay * k, ay * s, ax * ay * k, c + ay * ay * k, -ax * s, -ay * s, ax * s, c], -1).reshape(-1, 3, 3)
    own = np.stack([np.cos(spin), -np.sin(spin), 0 * spin, np.sin(spin), np.cos(spin), 0 * spin, 0 * spin, 0 * spin, 0 * spin + 1], -1).reshape(-1, 3, 3)
    m = tip @ own
    turn = np.stack([np.arctan2(m[:, 2, 1], m[:, 2, 2]), -np.arcsin(np.clip(m[:, 2, 0], -1, 1)), np.arctan2(m[:, 1, 0], m[:, 0, 0])], -1)
    at.data.attributes["turn"].data.foreach_set("vector", turn.astype("f4").ravel())


def hills(x, y):
    v = desert.map_coordinates(slow, [y / 5 % 512, x / 5 % 512], order=1, mode="wrap")
    return np.clip((land.slope(x, y, 12) - 6) / 9, 0, 1) * np.clip(0.4 + 0.5 * v, 0.05, 1)


def lod(asset, level, keep=lambda n: True):
    return desert.models(asset, keep=keep, level=level)


orange, white = lod("flower_ursinia", 0), lod("flower_heliophila", 0)
daisy = lod("flower_empodium", 0)


def recoloured(things, hue, sat, value):
    """The same daisy in its sister's colour: the two grow side by side there."""
    made, done = [], {}
    for o in things:
        o = o.copy()
        o.data = o.data.copy()
        for k, m in enumerate(o.data.materials):
            if m.name not in done:
                done[m.name] = m.copy()
                p = desert.Paint("", done[m.name])
                for wire in list(p.t.links):
                    if wire.to_socket.name in ("Diffuse", "Translucency", "Base Color"):
                        p.put(p.shade(wire.from_socket, hue, sat, value), wire.to_socket)
            o.data.materials[k] = done[m.name]
        made.append(o)
    return made


yellow = recoloured(lod("flower_ursinia", 0), 0.553, 1.0, 1.45)
near = 1.5
of = lambda k, least=0.0: lambda x, y: np.maximum(blooms(x, y)[k], least)
for name, things, count, near_, far_, low, high, k, least, seed in (
    ("orange", orange, 5200, near, 24, 0.75, 1.35, 0, 0.02, 1), ("orange further", orange, 3000, 24, 75, 0.95, 1.6, 0, 0.0, 11), ("orange far", orange, 900, 75, 170, 1.4, 2.4, 0, 0.0, 12),
    ("yellow", yellow, 4200, near, 30, 0.8, 1.35, 2, 0.01, 3), ("yellow far", yellow, 1500, 30, 110, 1.1, 2.0, 2, 0.0, 13),
    ("white", white, 1100, near, 34, 0.6, 1.0, 3, 0.0, 2), ("daisy", daisy, 500, near, 30, 0.7, 1.1, 3, 0.03, 4)):  # fmt: skip
    if light == "night" and name.startswith(("orange", "yellow")):
        high = low + 0.55 * (high - low)  # they shut at dusk
    facing(desert.strew(name, things, land, count, near_, far_, 0.56, low, high, where=of(k, least), seed=seed), 34 if light == "day" else 8)
desert.strew("purple", lod("leipoldtia_schultzei", 0), land, 420, near, 60, 0.56, 0.7, 1.4, where=of(1, 0.01), seed=5)
desert.strew("purple far", lod("leipoldtia_schultzei", 1), land, 240, 60, 170, 0.56, 1.0, 1.9, where=of(1), seed=15)
desert.strew("succulents", lod("cheiridopsis_succulent", 0), land, 8, 2.5, 40, 0.56, 0.5, 0.9, where=drift(60), seed=6)
desert.strew("low brush", lod("wild_rooibos_bush", 0) + lod("othonna_cerarioides", 0, lambda n: n[-6] in "efgh"), land, 9, 7, 260, 0.56, 0.5, 1.0, where=drift(260), seed=7)
desert.strew("bushes", lod("searsia_burchellii", 0, lambda n: "large" not in n), land, 1.6, 25, 1600, 0.56, 0.25, 0.7, where=drift(150, 9), seed=8)
desert.strew("hill brush", lod("searsia_burchellii", 1, lambda n: "large" not in n), land, 4.5, 420, 3000, 0.56, 0.3, 1.1, where=hills, seed=13)
desert.strew("stones", desert.models("namaqualand_rocks_01") + desert.models("namaqualand_boulders_01"), land, 30, 2, 70, 0.56, 0.4, 1.4, 3, 0.1, seed=9, lean=0.3)


boulders = [o for k in (2, 3, 4, 5, 6) for o in desert.models(f"namaqualand_boulder_0{k}", 1.0)] + desert.models("namaqualand_cliff_01", 1.0)
desert.strew("rubble", boulders, land, 60, 400, 2600, 0.56, 0.35, 2.6, 2.4, 0.2, where=hills, seed=14, lean=0.4)
desert.strew("boulders", boulders, land, 4.2, 400, 3200, 0.56, 1.8, 14.0, 3.6, 0.15, where=hills, seed=12, lean=0.2)


def put(things, x, y, size, turn, sink=0.0):
    o = things.copy()
    o.location, o.scale, o.rotation_euler = (x, y, float(land.at(np.array([x]), np.array([y]))[0]) - sink), (size,) * 3, (0, 0, turn)
    bpy.context.scene.collection.objects.link(o)


# quiver trees grow far apart; placed by hand, for they make the picture: one old one near, the others further off
quiver = importlib.import_module("deserts-quiver").grow
old = quiver(4, 5.4)
others = [quiver(7, 4.4, 5), quiver(9, 3.6, 5), quiver(12, 2.6, 3)]
put(old, 5.3, 17.0, 1.0, 0.6, 0.06)
for k, tx, ty, size, turn in ((2, 15.6, 37, 1.0, 2.1), (1, -12.8, 34, 1.05, 3.3), (2, -15.5, 38, 0.9, 1.0), (0, 24, 66, 1.05, 5.0), (0, -36, 92, 1.1, 0.9), (1, 9, 88, 1.0, 2.7), (0, 47, 150, 1.15, 1.9)):
    put(others[k], tx, ty, size, turn, 0.06)
rocks = [desert.models(f"namaqualand_boulder_0{k}")[0] for k in (2, 4, 6)]
for k, (bx, by, size, turn) in enumerate(((-5.4, 11.5, 0.62, 0.5), (-7.4, 13.0, 0.5, 2.0), (7.4, 15.5, 0.6, 4.0), (12, 30, 1.0, 1.1), (-17, 40, 1.2, 3.0))):
    put(rocks[k % 3], bx, by, size, turn, 0.12)

if light == "night":
    desert.sky("rogland_moonlit_night", SUN_LEFT, SUN_HIGH, 3.4, (0.68, 0.85, 1.0), 0.32, soft=0.008, tint=(0.75, 0.95, 1.2))
else:
    desert.sky("rustig_koppie_puresky", SUN_LEFT, SUN_HIGH, 10.0, (1, 0.80, 0.56), 0.62, soft=0.0093, tint=(0.75, 0.96, 1.28))
desert.forget(globals())
kit.render(out, width, height, samples, EYE, PITCH, HALF, clear=True)
