"""The low clouds that sail between the camera and the red delta: fair-weather cumulus, each grown lump on lump over a flat
foot, no two alike, and lit in Blender as real cloud is, by light that wanders about inside it.

    python scripts/dev/red-delta-clouds.py draw <day|night> <folder> <which, as 0,1,2> [samples]
    python scripts/dev/red-delta-clouds.py join <folder> public/places/red-delta/front.webp      (eight of them, two rows of four:
        by day, in the evening, and how much each dot hides, under each other; scene.ts takes them out of there)

The camera looks 19 degrees down on them from 9 km, as red-delta-scene.py's does on the middle of its picture.
"""
import glob
import math
import os
import sys

import cv2
import numpy as np

WIDE, TALL = 512, 256  # one cloud's picture
SPAN = 1500.0  # metres across it
MANY = 8


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lumps(shape, size, r, billow):
    """Noise whose largest lumps are `size` dots across; billow: round heads with sharp creases between them."""
    from scipy.ndimage import zoom

    n = r.normal(size=[int(s / size) + 5 for s in shape]).astype("f4")
    big = zoom(n, [(s + 2 * size) / m for s, m in zip(shape, n.shape)], order=3)[tuple(slice(int(size / 2), int(size / 2) + s) for s in shape)]
    big = big / big.std()
    return np.abs(big) - 0.8 if billow else big


def grown(k):
    """How dense a cloud is, on dots `step` metres apart: x along, y away, z up from its foot."""
    r = np.random.default_rng(400 + k)
    step = 5.0
    shape = (280, 200, 130)
    x, y, z = np.meshgrid(*[(np.arange(n) - (n / 2 if a < 2 else 12)) * step for a, n in enumerate(shape)], indexing="ij", sparse=True)
    long_, tall = r.uniform(330, 620), r.uniform(150, 360)
    field = np.full(shape, -9.0, "f4")
    turn = r.uniform(-0.5, 0.5)
    heads = []
    for _ in range(r.integers(13, 26)):
        a = r.normal(0, 0.42)
        px, py = a * long_ * math.cos(turn) + r.normal(0, 45), a * long_ * math.sin(turn) + r.normal(0, 85)
        size = r.uniform(70, 165) * math.exp(-1.1 * a * a)
        top = tall * math.exp(-3.0 * a * a) * r.uniform(0.45, 1.0)
        heads += [(px + r.normal(0, 16), py + r.normal(0, 16), h, size * (1 - 0.42 * h / max(tall, 1))) for h in np.arange(size * 0.30, max(top, size * 0.31), size * 0.55)]
    for px, py, h, size in heads:
        d = 1 - np.sqrt((x - px) ** 2 + (y - py) ** 2 + (1.12 * (z - h)) ** 2) / size
        field = np.maximum(field, d * size / 100)
    detail = 0.46 * lumps(shape, 24, r, True) + 0.34 * lumps(shape, 11, r, True) + 0.22 * lumps(shape, 5.2, r, True) + 0.10 * lumps(shape, 2.6, r, True) + 0.34 * lumps(shape, 36, r, False)
    field = field + 0.62 * detail - 0.02
    foot = z - 7 * lumps((shape[0], shape[1], 9), 14, r, False)[..., :1]  # flat, and a little ragged
    crisp = 0.13 + 0.25 * smooth(60, 0, z)
    return smooth(0, 1, field / crisp) * smooth(-8, 26, foot), step


def draw(light, folder, which, samples):
    import bpy

    sys.path.insert(0, glob.glob(f"{sys.prefix}/lib/python*/site-packages/bpy/*/python/lib/python*/site-packages")[0])
    import openvdb

    scale = 0.01  # Blender's distances here are in hundreds of metres
    for k in which:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        thick, step = grown(k)
        grid = openvdb.FloatGrid()
        grid.copyFromArray(thick.astype("f4"), tolerance=0.002)
        grid.name, grid.gridClass = "density", openvdb.GridClass.FOG_VOLUME
        grid.transform = openvdb.createLinearTransform(voxelSize=step * scale)
        path = os.path.abspath(f"{folder}/cloud-{k}.vdb")
        openvdb.write(path, grids=[grid])
        bpy.ops.object.volume_import(filepath=path)
        o = bpy.context.object
        o.location = (-thick.shape[0] / 2 * step * scale, -thick.shape[1] / 2 * step * scale, -12 * step * scale)
        m = bpy.data.materials.new("cloud")
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        body, end = t.nodes.new("ShaderNodeVolumePrincipled"), t.nodes.new("ShaderNodeOutputMaterial")
        body.inputs["Color"].default_value = (0.998, 0.998, 0.998, 1)
        body.inputs["Density"].default_value = 11  # light gets about 9 m into it
        body.inputs["Anisotropy"].default_value = 0.55
        t.links.new(body.outputs[0], end.inputs["Volume"])
        o.data.materials.append(m)
        day = light == "day"
        world = bpy.data.worlds.new("sky")
        scene.world = world
        world.use_nodes = True
        n, link = world.node_tree.nodes, world.node_tree.links.new
        way, up, ramp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeValToRGB")
        lift = n.new("ShaderNodeMapRange")
        lift.inputs[1].default_value, lift.inputs[2].default_value = -1, 1
        link(way.outputs["Generated"], up.inputs[0])
        link(up.outputs[2], lift.inputs[0])
        link(lift.outputs[0], ramp.inputs[0])
        stops = [(0.45, (0.08, 0.075, 0.055)), (0.52, (0.42, 0.50, 0.60)), (1.0, (0.13, 0.24, 0.50))] if day else [(0.45, (0.05, 0.035, 0.04)), (0.505, (0.62, 0.30, 0.16)), (0.60, (0.26, 0.20, 0.28)), (1.0, (0.10, 0.13, 0.24))]
        e = ramp.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for s, (at, c) in zip(e, stops):
            s.position, s.color = at, (*c, 1)
        link(ramp.outputs[0], n["Background"].inputs[0])
        left, high = (-108, 40) if day else (9, 4)  # as in red-delta-scene.py
        lamp = bpy.data.lights.new("sun", "SUN")
        lamp.energy, lamp.angle, lamp.color = (4.6, 0.012, (1, 0.93, 0.82)) if day else (1.6, 0.012, (1, 0.42, 0.16))
        s = bpy.data.objects.new("sun", lamp)
        s.rotation_euler = (math.radians(90 - high), 0, math.radians(left) + math.pi)
        scene.collection.objects.link(s)
        lens = bpy.data.cameras.new("camera")
        cam = bpy.data.objects.new("camera", lens)
        scene.collection.objects.link(cam)
        scene.camera = cam
        down, far = math.radians(19), 90.0
        cam.location = (0, -far * math.cos(down), far * math.sin(down) + 1.0)
        cam.rotation_euler = (math.pi / 2 - down, 0, 0)
        lens.angle, lens.clip_end = 2 * math.atan(SPAN * scale / 2 / far), 1000
        scene.render.engine = "CYCLES"
        c = scene.cycles
        c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.use_denoising = samples, True, 0.02, True
        c.max_bounces = c.volume_bounces = 40
        scene.render.film_transparent = True
        scene.render.resolution_x, scene.render.resolution_y = WIDE * 5 // 4, TALL * 5 // 4
        i = scene.render.image_settings
        i.file_format, i.color_mode, i.color_depth = "OPEN_EXR", "RGBA", "16"
        scene.render.filepath = os.path.abspath(f"{folder}/{light}-{k}.exr")
        bpy.ops.render.render(write_still=True)
        os.remove(path)


def join(folder, out):
    """All of them in one picture, for plate.ts's `front`."""
    import OpenEXR
    from PIL import Image

    parts = []
    for light in ("day", "night"):
        tiles = []
        for k in range(MANY):
            a = next(c.pixels for p in OpenEXR.File(f"{folder}/{light}-{k}.exr").parts for c in p.channels.values()).astype("f4")
            tiles.append(cv2.resize(a, (WIDE, TALL), interpolation=cv2.INTER_AREA))
        parts.append(np.vstack([np.hstack(tiles[r * 4 : r * 4 + 4]) for r in range(MANY // 4)]))
    cover = parts[0][..., 3]
    both = []
    for a in parts:
        c = a[..., :3] / np.maximum(a[..., 3:], 1e-3)
        # the colour goes on past the edge, so no dark rim comes in where the page looks between two dots
        w = (a[..., 3] > 0.35).astype("f4")
        around = cv2.GaussianBlur(c * w[..., None], (0, 0), 9) / np.maximum(cv2.GaussianBlur(w, (0, 0), 9), 1e-4)[..., None]
        both.append(np.where(w[..., None] > 0, c, around))
    print("brightest", [round(float(np.percentile(c[cover > 0.5], 99.5)), 2) for c in both])
    q = [np.sqrt(np.clip(c / 3.0, 0, 1)) for c in both] + [np.dstack([cover] * 3)]  # light as root of light over 3, as scene.ts reads it
    Image.fromarray((np.vstack(q) * 255 + 0.5).clip(0, 255).astype("u1")).save(out, quality=86, method=6, use_sharp_yuv=True)
    print(out, os.path.getsize(out) // 1000, "KB")


if __name__ == "__main__":
    if sys.argv[1] == "draw":
        os.makedirs(sys.argv[3], exist_ok=True)
        draw(sys.argv[2], sys.argv[3], [int(k) for k in sys.argv[4].split(",")], int((sys.argv[5:] or [64])[0]))
    else:
        join(*sys.argv[2:4])
