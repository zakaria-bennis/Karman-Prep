"""The slot canyon: a passage a few steps wide between walls of banded sandstone, lit from high above. The walls are
scanned cliff faces (Marble Cliff 03 and 04), raised by their own relief and bent round the winding passage.

    python scripts/dev/slot-canyon-scene.py day /tmp/day.exr 1920 1200 96
"""
import math
import os
import sys

import bpy
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import canyons_kit as canyon  # noqa: E402
import canyons_rock as cut  # noqa: E402
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
fine = float(os.environ.get("FINE", "1"))
EYE, PITCH, HALF = 1.7, 11.0, 33.0
rng = kit.rng
kit.start()


def middle(y, z):
    """The passage winds, and leans one way below and another above: water cut it."""
    return 0.9 * np.sin(y / 5.3 + 0.3) + 0.55 * np.sin(y / 2.9 + 1.9 + z * 0.16) + 0.75 * np.sin(z / 4.6 + y / 9.0) - 0.75 * np.sin(y / 9.0) + 0.012 * np.maximum(0, y - 15) ** 2


def half(y, z):
    """Narrow at the shoulders, wider at the floor and in the bowls the floods turned."""
    bowl = np.sin(y / 3.7 + 0.8 + z * 0.45) * np.sin(z / 3.1 + 1.2 + y * 0.21)
    return 1.32 + 0.42 * np.exp(-z / 1.6) + 0.50 * bowl + 0.045 * np.maximum(0, z - 6) + 0.10 * np.sin(y / 1.7 + z * 0.8) \
        + 1.0 * np.exp(-(((y - 11.5) / 3.4) ** 2)) * np.clip((z - 2.5) / 7, 0, 2.2)


SCANS = [canyon.relief(k, 2048) for k in ("marble_cliff_04", "marble_cliff_03", "rock_face_03")]
cols, rows = int(2600 / fine), int(1500 / fine)
y = np.concatenate([np.linspace(-6, 0.6, cols // 9), np.geomspace(0.62, 46, cols)])
z = np.concatenate([np.linspace(-0.3, 7, int(rows * 0.7)), np.linspace(7.02, 30, int(rows * 0.3))])
Y, Z = np.meshgrid(y, z, indexing="ij")


def photo(asset):
    folder = f"{kit.ASSETS}/{asset}/textures/"
    return bpy.data.images.load(folder + next(f for f in os.listdir(folder) if "_diff_" in f), check_existing=True)


def sandstone(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
    body = nodes["Principled BSDF"]

    def layer(asset, key):
        tex, at = nodes.new("ShaderNodeTexImage"), nodes.new("ShaderNodeAttribute")
        tex.image, at.attribute_name = photo(asset), key
        link(at.outputs["Vector"], tex.inputs[0])
        return tex.outputs[0]

    def mix(a, b, how, kind="MIX"):
        node = nodes.new("ShaderNodeMix")
        node.data_type, node.blend_type = "RGBA", kind
        for socket, v in ((node.inputs[0], how), (node.inputs[6], a), (node.inputs[7], b)):
            link(v, socket) if isinstance(v, bpy.types.NodeSocket) else setattr(socket, "default_value", v)
        return node.outputs[2]

    which = nodes.new("ShaderNodeAttribute")
    which.attribute_name = "which"
    c = mix(layer("marble_cliff_04", "at0"), layer("marble_cliff_03", "at1"), which.outputs["Fac"])
    c = mix(c, layer("rock_face_03", "at2"), 0.35)
    tint = nodes.new("ShaderNodeAttribute")
    tint.attribute_name = "tint"
    link(mix(c, tint.outputs["Vector"], 1.0, "MULTIPLY"), body.inputs["Base Color"])
    body.inputs["Roughness"].default_value = 0.85
    body.inputs["Specular IOR Level"].default_value = 0.2
    return mat


face = sandstone("sandstone")
for side in (-1, 1):
    x = middle(Y, Z) + side * half(Y + side * 2.1, Z)
    p = np.stack([x, Y, Z], -1)
    # the beds tilt and sweep, as wind-blown sand lies: the scans are laid along them, not level
    sweep = 0.55 * np.sin(Y / 6.1 + side) + 0.22 * np.sin(Y / 2.3 + Z * 0.5) + 0.07 * Y * side
    run, up = Y + 3.1 * side + 0.35 * np.sin(Z / 2.2), Z + sweep
    at = [np.stack([run / 6.3 + 0.3 * side, up / 6.3], -1), np.stack([run / 4.4, up / 4.4 + 0.4], -1), np.stack([run / 2.7, up / 2.7], -1)]
    h = [map_coordinates(s, [-a[..., 1] * 2048 % 2048, a[..., 0] * 2048 % 2048], order=1, mode="wrap") for s, a in zip(SCANS, at)]
    which = np.clip(0.5 + 1.1 * canyon.noise(rng, Y.shape, (110 / fine, 50 / fine)), 0, 1)
    raised = 0.30 * h[0] * (1 - which) + 0.20 * h[1] * which + 0.05 * h[2]
    n = canyon.facing(p)
    n = n * -np.sign((n[..., 0] * side).mean())
    p = p + n * gaussian_filter(raised, 0.8)[..., None]
    pale = 0.5 + 0.5 * np.sin(up * 2.6 + 1.3 * np.sin(up * 0.9))
    tint = np.array([1.14, 0.90, 0.70]) * (1 - 0.35 * pale[..., None]) + np.array([1.22, 1.04, 0.86]) * 0.35 * pale[..., None]
    flat = lambda a: np.concatenate([a, 0 * a[..., :1]], -1)
    canyon.shell(f"wall{side}", p.astype("f4"), None, at0=flat(at[0]), at1=flat(at[1]), at2=flat(at[2]), which=which, tint=tint).data.materials.append(face)

# the floor: sand the last flood left, and the stones it dropped
fy, fu = np.meshgrid(np.concatenate([np.linspace(-6, 0.5, 60), np.geomspace(0.52, 46, int(1500 / fine))]), np.linspace(-3.2, 3.2, int(700 / fine)), indexing="ij")
SAND = canyon.relief("gravelly_sand", 1024)
fx = middle(fy, 0 * fy) + fu


def sand(x, y):
    u = x - middle(y, 0 * y)
    return 0.10 * np.sin(y / 2.6 + u) + 0.05 * np.sin(y / 1.1 + 2 * u) + 0.22 * np.abs(u / 1.6) ** 2.2


lift = map_coordinates(SAND, [-fy / 2.48 * 1024 % 1024, fx / 2.48 * 1024 % 1024], order=1, mode="wrap")
floor = canyon.shell("floor", np.stack([fx, fy, sand(fx, fy) + 0.035 * lift], -1).astype("f4"), None, at=np.stack([fx / 2.48, fy / 2.48, 0 * fx], -1))
ground = bpy.data.materials.new("sand")
ground.use_nodes = True
g = ground.node_tree
tex, where, warm = g.nodes.new("ShaderNodeTexImage"), g.nodes.new("ShaderNodeAttribute"), g.nodes.new("ShaderNodeVectorMath")
tex.image, where.attribute_name, warm.operation = photo("gravelly_sand"), "at", "MULTIPLY"
warm.inputs[1].default_value = (1.2, 0.92, 0.72)
g.links.new(where.outputs["Vector"], tex.inputs[0])
g.links.new(tex.outputs[0], warm.inputs[0])
g.links.new(warm.outputs[0], g.nodes["Principled BSDF"].inputs["Base Color"])
g.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
floor.data.materials.append(ground)

warm = ((1.15, 0.80, 0.58), 0.15, 1.0)
small = canyon.scan("namaqualand_rocks_01", [f"namaqualand_rocks_01_{k}_LOD0" for k in "abcd"], *warm)
small += canyon.scan("namaqualand_boulders_01", [f"namaqualand_boulders_01_{k}_LOD0" for k in "ab"], *warm)
n = 420
sy = 1.6 + 34 * rng.random(n) ** 1.6
su = rng.choice([-1, 1], n) * np.clip(rng.normal(1.15, 0.35, n), 0, 1.7)
sx = middle(sy, 0 * sy) + su
kit.scatter("stones", small, np.stack([sx, sy, sand(sx, sy) - 0.02], -1), 0.25 * (5.0 ** (rng.random(n) ** 2.2)), [1] * 6, 0.25)
tiny = canyon.scan("namaqualand_stones_01", [f"namaqualand_stones_01_{k}_LOD3" for k in "abcde"], *warm)
n = 2600
sy = 1.4 + 26 * rng.random(n) ** 1.6
su = rng.normal(0, 0.95, n)
sx = middle(sy, 0 * sy) + su
kit.scatter("pebbles", tiny, np.stack([sx, sy, sand(sx, sy) - 0.004], -1), 0.25 * (4.0 ** rng.random(n)), [1] * 5, 0.25)

if light == "night":
    kit.sky("qwantani_dusk_2_puresky", -128, 66, 3.6, (1, 0.60, 0.36), 1.0)
    canyon.tinted_sky((0.72, 0.84, 1.12))
else:
    kit.sky("kloofendal_43d_clear_puresky", -128, 72, 34.0, (1, 0.93, 0.82), 3.4)
cut.only(os.environ.get("CROP"))
kit.render(out, width, height, samples, EYE, PITCH, HALF)
