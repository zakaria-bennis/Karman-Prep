# Grows the forest's trees and photographs each from every side the camera will ever see it from
# (src/lib/places/forest/). Every tree is a real shape in Blender: a trunk, boughs, and tens of thousands of
# leaves or needles. The camera always travels the same way, so the sun and the moon stand still, and the
# light on each leaf, with the shadow of every other leaf, can be worked out here once.
# In each picture red is sunlight, green is moonlight, blue is the open sky's light, and see-through is air.
# Writes public/places/forest/trees.webp and src/lib/places/forest/trees.json (how the pictures are laid out,
# and how bright they are on average, for the far hills).
# Usage: python scripts/dev/forest-trees.py [a kind to draw alone]   (needs bpy, numpy and pillow; minutes)
import json
import math
import os
import subprocess
import sys
import tempfile

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../public/places/forest")
LIB = os.path.join(HERE, "../../src/lib/places/forest")
CELL = 128
AROUND = [-46, -23, 0, 23, 46]  # which way the camera looks at it, right of the way it travels
DOWN = [3, 20, 40]  # how steeply it looks down
SUN, MOON = (-64, 20), (24, 27)  # each light: degrees right of the way ahead, degrees up
# light is kept as its logarithm, STOPS doublings up from FAINT: each leaf's own tone is then the same step in
# all three lights, which a picture keeps sharp (it blurs the differences between its colours)
FAINT, STOPS = 0.003, 7.5
# name, leaf or needle, seed, height, half its width, how full
KINDS = [
    ("maple", "leaf", 1, 17, 5.2, 1.0),
    ("oak", "leaf", 2, 16, 6.0, 1.0),
    ("beech", "leaf", 3, 19, 5.0, 1.1),
    ("ash", "leaf", 4, 18, 4.4, 0.8),
    ("birch", "leaf", 5, 19, 3.3, 0.7),
    ("aspen", "leaf", 6, 20, 2.9, 0.85),
    ("thin", "leaf", 7, 17, 4.6, 0.3),
    ("spruce", "needle", 8, 23, 3.6, 1.0),
    ("fir", "needle", 9, 25, 2.9, 1.1),
    ("young", "needle", 10, 17, 3.4, 1.0),
    ("larch", "needle", 11, 22, 3.7, 0.55),
]


def quads(centre, normal, long, wide, rng):
    """Flat leaves: each a small kite about its centre."""
    n = len(centre)
    a = np.cross(normal, rng.normal(size=(n, 3)))
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
    b = np.cross(normal, a)
    a, b = a * long[:, None] / 2, b * wide[:, None] / 2
    return np.stack([centre - a, centre + b, centre + a, centre - b], 1)


def along(centre, way, long, wide, rng):
    """Sprays of needles: narrow, lying along a twig."""
    side = np.cross(way, rng.normal(size=way.shape) * 0.5 + np.array([0, 0, 1.0]))
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    a, b = way * long[:, None] / 2, side * wide[:, None] / 2
    return np.stack([centre - a, centre + b, centre + a, centre - b], 1)


def stick(p, q, r0, r1):
    """A branch: four flat sides from p to q."""
    w = q - p
    w = w / (np.linalg.norm(w) + 1e-9)
    u = np.cross(w, [0.3, 0.9, 0.1])
    u /= np.linalg.norm(u)
    v = np.cross(w, u)
    ring = [u, v, -u, -v]
    return [
        [p + ring[k] * r0, p + ring[(k + 1) % 4] * r0, q + ring[(k + 1) % 4] * r1, q + ring[k] * r1]
        for k in range(4)
    ]


def unit(rng, n):
    d = rng.normal(size=(n, 3))
    return d / np.linalg.norm(d, axis=1, keepdims=True)


def leafy(rng, high, half, full):
    """A crown of boughs, each a lumpy dome of leaves of its own, with dark gaps between."""
    low = high * 0.30
    mid = np.array([0, 0, low + (high - low) * 0.45])
    up, down = high - mid[2], mid[2] - low
    leaves, tones, wood = [], [], stick(np.zeros(3), np.array([0, 0, high * 0.75]), 0.28, 0.08)
    count = int(34 + half * 7)
    for k in range(count):
        # boughs spread evenly over the dome, then pushed about: some reach out, some leave a hollow
        z = 1 - (k + 0.5) / count * 1.5
        a = k * 2.39996 + rng.normal() * 0.35
        flat = math.sqrt(max(0, 1 - z * z))
        push = rng.uniform(0.55, 1.0) if k > 2 else rng.uniform(0.82, 1)
        lean = 1 + 0.16 * math.sin(a * 2 + high) + 0.10 * math.sin(a * 3 + half * 7)
        at = mid + push * np.array(
            [flat * math.cos(a) * half * lean, flat * math.sin(a) * half * lean, z * (up if z > 0 else down)]
        )
        size = rng.uniform(0.6, 1.4) * (0.50 + half * 0.15)
        root = np.array([0, 0, max(low * 0.8, at[2] - np.hypot(at[0], at[1]) * 0.9 - 1)])
        bend = root * 0.45 + at * 0.55 + np.array([0, 0, -0.3])
        wood += stick(root, bend, 0.10, 0.07) + stick(bend, at, 0.07, 0.03)
        away = (at - mid) / (np.linalg.norm(at - mid) + 1e-9)
        # each bough is a few layers of twigs that reach outward, with dark between the layers
        twigs = int(44 * full * size)
        d = unit(rng, twigs) + away * 0.8 + np.array([0, 0, 0.25])
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        far = size * rng.uniform(0.35, 1.25, twigs)
        tip = at + d * far[:, None] * [1.1, 1.1, 0.8]
        layer = 0.62
        tip[:, 2] += (np.round(tip[:, 2] / layer) * layer - tip[:, 2]) * 0.65
        for t in tip[:: 3 if full < 0.5 else 6]:
            wood += stick(at, t, 0.025, 0.012)
        each = 17
        tone = np.repeat(rng.normal(0, 0.13, twigs), each)
        spray = rng.normal(size=(twigs * each, 3)) * [0.26, 0.26, 0.085]
        centre = np.repeat(tip, each, 0) + spray
        n = np.repeat(d, each, 0) * 0.35 + [0, 0, 0.75] + unit(rng, len(centre)) * 0.7
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        leaves.append(quads(centre, n, rng.uniform(0.2, 0.36, len(centre)), rng.uniform(0.14, 0.25, len(centre)), rng))
        tones.append(tone)
    return np.concatenate(leaves), np.array(wood), np.concatenate(tones)


def needled(rng, high, half, full):
    """Whorl over whorl of hanging branches, each a flat fan of sprays."""
    leaves, tones, wood = [], [], stick(np.zeros(3), np.array([0, 0, high]), 0.24, 0.02)
    z = high * 0.16
    while z < high - 0.25:
        up = (z - high * 0.16) / (high * 0.84)
        reach = half * (1 - up) ** 0.86 * (1 - 0.35 * max(0, 0.12 - up) / 0.12) + 0.12
        n = int(rng.integers(5, 8))
        turn = rng.uniform(0, 7)
        for k in range(n):
            long = reach * rng.uniform(0.58, 1.16)
            if rng.random() < 0.06:
                continue
            a = turn + (k + rng.normal() * 0.18) * 2 * math.pi / n
            flat = np.array([math.cos(a), math.sin(a), 0])
            side = np.array([-math.sin(a), math.cos(a), 0])
            rise = 0.55 * up**2 - 0.30 * (1 - up) + rng.normal() * 0.05
            start = np.array([0, 0, z + rng.normal() * 0.12])
            path = lambda t: start + flat * long * t + np.array([0, 0, long * (rise * t - 0.16 * t * t + 0.20 * t**4)])
            wood += stick(start, path(1.0), 0.05, 0.012)
            shade = rng.normal() * 0.10
            m = max(3, int(long * 5.5 * full + 2))
            for s in (np.arange(m) + 0.5) / m:
                p = path(s)
                for hand in (-1, 1):
                    way = side * hand * 0.8 + flat * 0.75 + np.array([0, 0, -0.10 + rng.normal() * 0.08])
                    way /= np.linalg.norm(way)
                    fan = min(1.25, 0.42 * long) * (1 - 0.75 * s) * rng.uniform(0.75, 1.15) + 0.16
                    c = max(2, int(fan * 7))
                    t = rng.uniform(0.05, 1, c)
                    at = p + way * (fan * t)[:, None] + rng.normal(size=(c, 3)) * [0.05, 0.05, 0.04]
                    at[:, 2] -= 0.18 * fan * t**2
                    w = way + rng.normal(size=(c, 3)) * 0.32
                    w /= np.linalg.norm(w, axis=1, keepdims=True)
                    leaves.append(along(at, w, rng.uniform(0.24, 0.42, c), rng.uniform(0.08, 0.15, c), rng))
                    tones.append(np.full(c, shade + rng.normal() * 0.05))
        z += rng.uniform(0.42, 0.80) * (1 - 0.35 * up)
    return np.concatenate(leaves), np.array(wood), np.concatenate(tones)


def photograph(which, folder):
    """One tree, from every side."""
    import bpy

    name, sort, seed, high, half, full = KINDS[which]
    rng = np.random.default_rng(seed)
    leaves, wood, tones = (leafy if sort == "leaf" else needled)(rng, high, half, full)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    def thing(faces, shade, through, bright, patches=0):
        v = faces.reshape(-1, 3)
        mesh = bpy.data.meshes.new("m")
        mesh.vertices.add(len(v))
        mesh.vertices.foreach_set("co", v.ravel().astype(np.float32))
        mesh.loops.add(len(v))
        mesh.loops.foreach_set("vertex_index", np.arange(len(v), dtype=np.int32))
        mesh.polygons.add(len(v) // 4)
        mesh.polygons.foreach_set("loop_start", np.arange(0, len(v), 4, dtype=np.int32))
        mesh.update(calc_edges=True)
        tone = mesh.color_attributes.new("tone", "FLOAT_COLOR", "POINT")
        c = np.repeat(np.clip(rng.normal(bright, shade, len(v) // 4) + patches, 0.06, 0.92), 4)
        tone.data.foreach_set("color", np.stack([c, c, c, np.ones_like(c)], 1).ravel().astype(np.float32))
        mat = bpy.data.materials.new("m")
        mat.use_nodes = True
        t = mat.node_tree
        t.nodes.clear()
        out, mix = t.nodes.new("ShaderNodeOutputMaterial"), t.nodes.new("ShaderNodeMixShader")
        front, back = t.nodes.new("ShaderNodeBsdfDiffuse"), t.nodes.new("ShaderNodeBsdfTranslucent")
        paint = t.nodes.new("ShaderNodeVertexColor")
        paint.layer_name = "tone"
        mix.inputs[0].default_value = through
        t.links.new(paint.outputs[0], front.inputs[0])
        t.links.new(paint.outputs[0], back.inputs[0])
        t.links.new(front.outputs[0], mix.inputs[1])
        t.links.new(back.outputs[0], mix.inputs[2])
        t.links.new(mix.outputs[0], out.inputs[0])
        mesh.materials.append(mat)
        scene.collection.objects.link(bpy.data.objects.new("m", mesh))

    thing(leaves, 0.15, 0.38 if sort == "leaf" else 0.12, 0.50, tones)
    thing(wood, 0.04, 0.0, 0.22)

    from mathutils import Vector

    for (az, el), colour in ((SUN, (1, 0, 0)), (MOON, (0, 1, 0))):
        a, e = math.radians(az), math.radians(el)
        to = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
        light = bpy.data.lights.new("l", "SUN")
        light.energy, light.angle, light.color = math.pi, math.radians(1.2), colour
        lamp = bpy.data.objects.new("l", light)
        lamp.rotation_euler = to.to_track_quat("Z", "Y").to_euler()
        scene.collection.objects.link(lamp)
    # the open sky above, and next to nothing from the forest below
    world = scene.world = bpy.data.worlds.new("w")
    world.use_nodes = True
    t = world.node_tree
    where, split = t.nodes.new("ShaderNodeTexCoord"), t.nodes.new("ShaderNodeSeparateXYZ")
    ramp, glow = t.nodes.new("ShaderNodeMapRange"), t.nodes["Background"]
    tint = t.nodes.new("ShaderNodeCombineColor")
    ramp.inputs[1].default_value, ramp.inputs[2].default_value = -0.1, 0.55
    ramp.inputs[3].default_value, ramp.inputs[4].default_value = 0.03, 1.0
    t.links.new(where.outputs["Generated"], split.inputs[0])
    t.links.new(split.outputs[2], ramp.inputs[0])
    t.links.new(ramp.outputs[0], tint.inputs[2])
    t.links.new(tint.outputs[0], glow.inputs[0])

    # the picture is a square about the crown; the trunk's foot is never seen
    pts = leaves.reshape(-1, 3)
    foot = np.percentile(pts[:, 2], 1)
    middle = (foot + pts[:, 2].max()) / 2
    rel = pts - [0, 0, middle]
    side = wide = 0.0
    views = [(a, d) for d in DOWN for a in AROUND]
    for az, el in views:
        a, e = math.radians(az), math.radians(el)
        right = np.array([math.cos(a), -math.sin(a), 0])
        up = np.array([math.sin(a) * math.sin(e), math.cos(a) * math.sin(e), math.cos(e)])
        wide = max(wide, np.abs(rel @ right).max())
        side = max(side, wide, np.abs(rel @ up).max())
    side = side * 2 * 1.03

    cam = bpy.data.cameras.new("c")
    cam.type, cam.ortho_scale, cam.clip_end = "ORTHO", side, 500
    eye = bpy.data.objects.new("c", cam)
    scene.collection.objects.link(eye)
    scene.camera = eye
    scene.render.engine = "CYCLES"
    scene.cycles.device, scene.cycles.samples = "CPU", 96
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = scene.cycles.diffuse_bounces = scene.cycles.transmission_bounces = 5
    scene.render.film_transparent = True
    scene.render.use_persistent_data = True
    scene.render.threads_mode, scene.render.threads = "FIXED", 1
    scene.render.resolution_x = scene.render.resolution_y = CELL
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.image_settings.color_mode = "RGBA"
    shots = []
    for k, (az, el) in enumerate(views):
        a, e = math.radians(az), math.radians(el)
        look = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), -math.sin(e)))
        eye.location = Vector((0, 0, middle)) - look * 100
        eye.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(folder, f"{which}-{k}.exr")
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(scene.render.filepath)
        px = np.empty(CELL * CELL * 4, np.float32)
        img.pixels.foreach_get(px)
        shots.append(px.reshape(CELL, CELL, 4)[::-1])
    np.savez(os.path.join(folder, f"{which}.npz"), shots=np.array(shots), side=side, middle=middle, wide=wide * 2.04 / side)
    print(name, len(leaves), "leaves, side", round(side, 1))


def spread(rgb, alpha):
    """Carries each crown's colours out into the air round it, so no dark line shows at its edge."""
    keep = alpha > 0.02
    for _ in range(10):
        total, much = np.zeros_like(rgb), np.zeros_like(alpha)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                k = np.roll(keep, (dy, dx), (0, 1))
                total += np.roll(rgb, (dy, dx), (0, 1)) * k[..., None]
                much += k
        rgb = np.where(keep[..., None], rgb, total / np.maximum(much, 1)[..., None])
        keep = keep | (much > 0)
    return rgb


def main():
    from PIL import Image

    os.makedirs(OUT, exist_ok=True)
    os.makedirs(LIB, exist_ok=True)
    only = [k for k, kind in enumerate(KINDS) if len(sys.argv) < 2 or kind[0] == sys.argv[1]]
    with tempfile.TemporaryDirectory() as new:
        # FOREST_SHOTS keeps the photographs, so that packing them again takes a second
        folder = os.environ.get("FOREST_SHOTS", new)
        waiting, running = [k for k in only if not os.path.exists(os.path.join(folder, f"{k}.npz"))], []
        while waiting or running:
            while waiting and len(running) < (os.cpu_count() or 4):
                running.append(subprocess.Popen([sys.executable, __file__, "--one", str(waiting.pop(0)), folder]))
            if running.pop(0).wait():
                raise SystemExit("a tree failed")
        rows, about = [], []
        for k in only:
            got = np.load(os.path.join(folder, f"{k}.npz"))
            row, light = [], []
            for shot in got["shots"]:
                a = np.clip(shot[..., 3], 0, 1)
                # what shows through a gap in the crown is dark, not air: colours are kept unmixed
                rgb = shot[..., :3] / np.maximum(a, 1e-3)[..., None]
                light.append([round(float((rgb[..., c] * a).sum() / a.sum()), 3) for c in range(3)])
                rgb = np.clip(np.log2(np.maximum(spread(rgb, a), 1e-6) / FAINT) / STOPS, 0, 1)
                row.append(np.concatenate([rgb, np.clip(a * 1.15, 0, 1)[..., None]], -1))
            rows.append(np.concatenate(row, 1))
            about.append({"name": KINDS[k][0], "side": round(float(got["side"]), 2), "wide": round(min(1.0, float(got["wide"])), 3), "middle": round(float(got["middle"]), 2), "high": KINDS[k][3], "half": KINDS[k][4], "light": light})
        sheet = (np.concatenate(rows, 0) * 255 + 0.5).astype(np.uint8)
    if len(sys.argv) > 1:
        Image.fromarray(sheet).save(f"{sys.argv[1]}.png")
        return
    path = os.path.join(OUT, "trees.webp")
    Image.fromarray(sheet).save(path, quality=76, alpha_quality=80, method=6, exact=True, use_sharp_yuv=True)
    with open(os.path.join(LIB, "trees.json"), "w") as f:
        json.dump({"cell": CELL, "faint": FAINT, "stops": STOPS, "around": AROUND, "down": DOWN, "sun": SUN, "moon": MOON, "kinds": about}, f)
    print("trees.webp", sheet.shape, os.path.getsize(path) // 1024, "KB")


if sys.argv[1:2] == ["--one"]:
    photograph(int(sys.argv[2]), sys.argv[3])
else:
    main()
