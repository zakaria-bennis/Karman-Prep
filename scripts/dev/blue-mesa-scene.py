"""The lilac clay hills: the Blue Mesa in Arizona's Petrified Forest, as measured (US Geological Survey, 1 m) and then
rained on (canyons_clay.py), in its beds of lilac, violet, blue gray and white, from above the washes that wind to its rows of hills.

    scripts/dev/places/cloud.sh assets 2k sandy_gravel_02 aerial_ground_rock namaqualand_stones_01 namaqualand_rocks_01 grass_medium_01 shrub_02
    scripts/dev/places/cloud.sh draw day blue-mesa-day scripts/dev/blue-mesa-scene.py 2560 1600 192
"""
import importlib
import math
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canyons_kit as canyon  # noqa: E402
import canyons_rock as cut  # noqa: E402
import canyons_truth as truth  # noqa: E402
import scene_kit as kit  # noqa: E402
from canyons_clay import Clay  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
VIEW = os.environ.get("VIEW", "613175 3866580 310 60 -11.5 28").split()  # east, north, bearing, metres above the ground, pitch, half
E, N, BEARING, UP, PITCH, HALF = map(float, VIEW)
SURVEYS, TILES = ["AZ_NorthEast_D23"], ["n35w110"]
NEAR, RAIN = (611770, 3865680, 614970, 3868880), (612400, 3866300, 613600, 3867300)


def sheet(name, box, step, far):
    z = canyon.survey(f"bluemesa-{name}", box, step, 26912, SURVEYS, TILES)
    if step == 1:  # the survey's own blur taken back
        z = z + 1.0 * np.clip(z - gaussian_filter(z, 1.6), -1.2, 1.2) + 0.4 * np.clip(z - gaussian_filter(z, 5), -1.5, 1.5)
    return z, box, step, far


ground = canyon.Ground(E, N, BEARING, [
    sheet("near", NEAR, 1, 1500),
    sheet("far", (594000, 3856000, 622000, 3882000), 10, 11000),
    sheet("wide", (560000, 3830000, 640000, 3920000), 40, 1e9),
])
clay = Clay("bluemesa", canyon.survey("bluemesa-near", NEAR, 1, 26912, SURVEYS, TILES), RAIN, NEAR, cell=0.25 if fine < 2 else 0.5)


def world(x, y):
    s, k = math.sin(ground.b), math.cos(ground.b)
    return ground.e + y * s + x * k, ground.n + y * k - x * s


crusty = cut.Field(77)


def carved(x, y):
    far = np.hypot(x, y)
    z = ground(x, y)
    if np.ndim(x) == 0 or far.min() < 1600:
        drop = far**2 / 14.9e6
        z = clay.over(*world(x, y), z + drop) - drop
        # the crust of dried clay: lumps like popcorn, larger and smaller ones, some of it smooth
        lumpy = np.clip(0.8 + 0.4 * crusty(x, y, 24), 0.35, 1.7)
        z = z + lumpy * (0.075 * crusty(x, y, 2.3) + np.clip((900 - far) / 500, 0, 1) * (0.070 * crusty(y, x, 1.0) + 0.040 * crusty(x + 50, y, 0.45)) + np.clip((350 - far) / 150, 0, 1) * 0.022 * crusty(y + 50, x, 0.2))
    return z


EYE = float(ground(np.zeros(1), np.zeros(1))[0]) + UP
print("eye", round(EYE, 2), flush=True)
seen = truth.Seen("12/S/XD/2024/10/S2A_12SXD_20241005_0_L2A", (606000, 3848000, 632000, 3876000), ground)
kit.start()

# ---- the beds: (metres thick, colour), from the lowest up, as photographs of these hills show them
LILAC, MAUVE, VIOLET, INK = (0.33, 0.255, 0.365), (0.36, 0.265, 0.325), (0.215, 0.160, 0.255), (0.135, 0.110, 0.165)
BLUE, PALE, WHITE, ASH, ROSE = (0.245, 0.270, 0.345), (0.385, 0.405, 0.475), (0.60, 0.575, 0.60), (0.36, 0.345, 0.385), (0.47, 0.36, 0.385)
BEDS = [(9, ASH), (2.2, LILAC), (0.7, WHITE), (2.6, MAUVE), (1.1, VIOLET), (3.0, PALE), (0.5, INK), (2.4, LILAC), (1.6, WHITE), (0.8, ROSE), (3.4, BLUE),
        (1.2, VIOLET), (2.0, PALE), (0.6, MAUVE), (3.1, LILAC), (0.9, WHITE), (0.5, VIOLET), (4.2, BLUE), (1.5, PALE), (0.7, INK), (2.2, MAUVE), (2.8, PALE),
        (1.0, WHITE), (3.6, LILAC), (0.8, VIOLET), (2.9, BLUE), (1.4, ROSE), (2.4, PALE), (0.5, INK), (3.8, LILAC), (1.8, WHITE), (9, ASH), (40, (0.42, 0.34, 0.30))]
EDGE = 1642.0 + np.cumsum([0] + [t for t, _ in BEDS[:-1]])
TINT = np.array([c for _, c in BEDS])
DULL = np.array([0.335, 0.315, 0.318])  # the popcorn crust of dried clay that lies over all of them
TINT = 0.90 * (TINT.mean(-1, keepdims=True) + 0.42 * (TINT - TINT.mean(-1, keepdims=True)))  # the page's camera gives pale colours their strength back


def bed(z, soft):
    """The colour at a height, each bed running a little into the next (`soft` metres)."""
    k = np.clip(np.searchsorted(EDGE, z) - 1, 0, len(BEDS) - 1)
    up = np.clip(k + 1, 0, len(BEDS) - 1)
    t = np.clip((z - EDGE[up]) / np.maximum(soft, 0.02) + 1, 0, 1) * (up > k)
    t = (t * t * (3 - 2 * t))[..., None]
    return TINT[k] * (1 - t) + TINT[up] * t


def colour(x, y, z, n, steep, _, field):
    e, no = world(x, y)
    water = clay.water(e, no) if np.hypot(x, y).min() < 1600 else 0
    # beds dip, swell and pinch out; mud of the bed above runs down over the one below it, mostly in the runnels
    lift = z + 1.5 * field(x, y, 210) + 0.7 * field(x, y, 48) + 0.28 * field(x, y, 9) + 0.10 * field(y, x, 2.2)
    run = np.clip(0.5 + 0.5 * field(y, x, 17), 0, 1.4)
    own = bed(lift, 0.25 + 0.5 * run)
    above = bed(lift + 1.2 + 2.6 * run * water, 1.6)
    over = np.clip(0.16 + 0.75 * water * run, 0, 0.72)[..., None]
    c = own * (1 - over) + above * over
    crust = np.clip(0.14 + 0.30 * field(x, y, 33) + 0.16 * field(y, x, 6), 0, 0.8)[..., None]
    c = c * (1 - crust) + DULL * (0.6 + 0.4 * c.mean(-1, keepdims=True) / 0.3) * crust
    # where it is level lies washed mud: paler, the beds only guessed at in it; the satellite says how light and how warm
    level = np.clip((gaussian_filter(n[..., 2], 1.0) - 0.955) / 0.03, 0, 1)[..., None]
    sky = seen.ground_colour(x, y, much=1.10, rich=0.42)
    tone = sky.mean(-1, keepdims=True)
    mud = tone * np.array([1.05, 0.98, 0.95]) * 0.62 + 0.38 * sky
    hill = np.clip(1 - (np.hypot(x, y) - 1700) / 900, 0, 1)[..., None]  # beyond the hills it is grassland, as seen from above
    mud = mud * hill + sky * (1 - hill) * np.array([0.92, 1.0, 1.02])
    # pebbles gather on the level in dark sheets, and rain leaves a pale thread wherever it ran
    sheet = np.clip(0.15 + 0.50 * field(x, y, 19) + 0.45 * field(y, x, 3.2), 0, 1)
    grit = np.clip(0.9 * field(x, y, 0.5) + 0.7 * field(y, x, 1.3) - 0.35 + sheet, 0, 1)
    c = c * (1 - 0.42 * level * (sheet * grit)[..., None])
    wash = np.clip(np.asarray(water) * 2.4 - 0.95, 0, 1)[..., None] * np.clip(0.35 + level, 0, 1)
    c = c * (1 - 0.66 * level) + mud * 0.66 * level
    c = c * (1 - 0.6 * wash) + np.array([0.50, 0.475, 0.465]) * 0.6 * wash  # the beds of the washes, dried white
    c = c * hill + (1 - hill) * (sky * np.array([0.92, 1.0, 1.02]) * 0.75 + 0.25 * c)
    return np.clip(c * np.exp(0.09 * field(x, y, 5) + 0.08 * field(x, y, 1.3) + 0.10 * field(y, x, 70))[..., None], 0.01, 0.75)


SCANS = [canyon.relief(k, 1024) for k in ("sandy_gravel_02", "aerial_ground_rock")]
skin = cut.stone("clay", (("sandy_gravel_02", 2.3), ("aerial_ground_rock", 7), ("aerial_ground_rock", 40)), (("sandy_gravel_02", 1.9), ("aerial_ground_rock", 9), ("aerial_ground_rock", 60)),
                 layers=0.0, stain=0.0, calm=0.8, rich=0.6, stony=0.035, bump=1.3)
beds = cut.Beds(5, 1500, 1900, thick=(1.0, 2.5, 6.0))
shown = cut.land(carved, beds, EYE, HALF, 40.0, 45000, (3000 / fine, 2700 / fine), skin, colour, SCANS, -0.62,
                 sizes=(3, 11, 60), scale=130, out=0.0, block=0.0, crack=0.0, rough=0.20, even=120)
cut.shadow(ground, shown, 2500, 9000, 1500, lower=1.0)

# what the hills have let go lies at their feet; dry grass and low scrub on the level only, for nothing grows on the clay
strewn, patch = cut.Field(31), cut.Field(12)
near = math.degrees(math.atan(math.tan(math.radians(HALF)) * 1.1))
stones = cut.vary(canyon.scan("namaqualand_stones_01", [f"namaqualand_stones_01_{k}_LOD3" for k in "abcde"], (0.92, 0.88, 0.95), 0.88, 0.62), spread=0.5, share=0)
lumps = cut.vary(canyon.scan("namaqualand_rocks_01", [f"namaqualand_rocks_01_{k}_LOD3" for k in "abcd"], (0.95, 0.88, 0.92), 0.85, 0.66), spread=0.5, share=0)
gentle = lambda level: np.clip((level - 0.955) / 0.03, 0, 1)
canyon.scrub("stones", stones, carved, near, 60, 420, 0.7, 1.4, 6.0, kit.rng, lambda x, y, z, level: gentle(level) * np.clip(-0.10 + 0.42 * strewn(x, y, 14), 0, 0.8))
canyon.scrub("pebbles", stones, carved, near, 60, 210, 0.34, 0.8, 3.0, kit.rng, lambda x, y, z, level: np.clip((level - 0.90) / 0.06, 0, 1) * np.clip(-0.05 + 0.40 * strewn(y, x, 9), 0, 0.8))
canyon.scrub("lumps", lumps, carved, near, 60, 800, 2.6, 0.7, 3.6, kit.rng, lambda x, y, z, level: np.clip((level - 0.80) / 0.1, 0, 1) * np.clip(-0.12 + 0.36 * strewn(y, x, 40), 0, 0.6))
grass = cut.vary(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "large_a")]), (0.95, 0.86, 0.66), 0.45, (0.62, 0.58, 0.48), 1.0)
scrub = cut.vary(kit.grab("shrub_02", [f"shrub_02_{k}_LOD1" for k in "abcd"]), (0.72, 0.74, 0.70), 0.5, (0.60, 0.56, 0.48), 0.5)
canyon.scrub("grass", grass, carved, near, 60, 520, 0.8, 1.3, 3.2, kit.rng, lambda x, y, z, level: gentle(level) * np.clip(-0.22 + 0.42 * patch(x, y, 26) + 0.16 * patch(y, x, 5), 0, 0.6))
canyon.scrub("scrub", scrub, carved, near, 70, 1700, 3.6, 0.6, 1.8, kit.rng, lambda x, y, z, level: gentle(level) * np.clip(-0.10 + 0.26 * patch(x, y, 60), 0.004, 0.45))

meadows = importlib.import_module("meadows-kit")
SKY = os.environ.get("SKY")


def dusk(low, high, cast):
    """The photographed sky as the last sun leaves it: one colour low over the land, another above it, and a third in the light it throws."""
    import bpy

    tree = bpy.context.scene.world.node_tree
    link, new, back = tree.links.new, tree.nodes.new, tree.nodes["Background"]
    up, ramp = new("ShaderNodeSeparateXYZ"), new("ShaderNodeMapRange")
    link(new("ShaderNodeTexCoord").outputs["Generated"], up.inputs[0])
    ramp.interpolation_type = "SMOOTHSTEP"
    ramp.inputs[1].default_value, ramp.inputs[2].default_value = -0.02, 0.17
    link(up.outputs[2], ramp.inputs[0])

    def mix(a, b, how, kind="MIX"):
        node = new("ShaderNodeMix")
        node.data_type, node.blend_type = "RGBA", kind
        for socket, v in ((node.inputs["Factor"], how), (node.inputs["A"], a), (node.inputs["B"], b)):
            link(v, socket) if isinstance(v, bpy.types.NodeSocket) else setattr(socket, "default_value", v)
        return node.outputs["Result"]

    shown = mix((*low, 1), (*high, 1), ramp.outputs[0])
    tint = mix((*cast, 1), shown, new("ShaderNodeLightPath").outputs[0])
    link(mix(back.inputs[0].links[0].from_socket, tint, 1.0, "MULTIPLY"), back.inputs[0])


if light == "night":
    # the last sun, low on the left: every ridge has a warm side and a blue one, the sky is peach over the land and clear blue above
    meadows.photographed(SKY or "evening_road_01_puresky", 62, 7, 5.2, (1, 0.60, 0.40), 0.33, angle=1.5)
    dusk((0.98, 0.62, 0.52), (0.62, 0.66, 0.92), (1.12, 0.93, 1.06))
else:
    meadows.photographed(SKY or "kloofendal_48d_partly_cloudy_puresky", 72, 25, 7.4, (1, 0.91, 0.79), 0.70)
cut.only(os.environ.get("CROP"))
kit.render(out, width, height, samples, EYE, PITCH, HALF)
