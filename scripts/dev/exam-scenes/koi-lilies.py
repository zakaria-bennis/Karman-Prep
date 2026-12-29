"""The koi pond's lily pads, the water lily in four states of opening, and the night's floating candle:
modeled by numbers and rendered from straight above. Run with Blender's Python module:
python scripts/dev/exam-scenes/koi-lilies.py <scratch folder>"""
import sys
from pathlib import Path

import bpy
import numpy as np
from PIL import Image

CELL = 320
OUT = Path(sys.argv[1])
rng = np.random.default_rng(8)


def fresh(sun: float, sky: tuple[float, float, float], samples: int = 48) -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.threads_mode, scene.render.threads = "FIXED", 2
    scene.render.film_transparent = True
    scene.render.resolution_x = scene.render.resolution_y = CELL * 2
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (*sky, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.75
    lamp = bpy.data.lights.new("sun", "SUN")
    lamp.energy, lamp.angle, lamp.color = sun, 0.03, (1.0, 0.95, 0.86)
    body = bpy.data.objects.new("sun", lamp)
    # upper left, as everywhere in the pond
    body.rotation_euler = (np.radians(-30), np.radians(-34), 0)
    scene.collection.objects.link(body)
    eye = bpy.data.cameras.new("eye")
    eye.type, eye.ortho_scale = "ORTHO", 2.3
    seen = bpy.data.objects.new("eye", eye)
    seen.location = (0, 0, 8)
    scene.collection.objects.link(seen)
    scene.camera = seen


def surface(name: str, points: np.ndarray, colors: np.ndarray, **look: float) -> bpy.types.Object:
    """A grid of points (rows, columns, 3) as a smooth surface with a color at every point."""
    rows, cols, _ = points.shape
    ids = np.arange(rows * cols).reshape(rows, cols)
    faces = np.stack([ids[:-1, :-1], ids[1:, :-1], ids[1:, 1:], ids[:-1, 1:]], -1).reshape(-1, 4)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points.reshape(-1, 3).tolist(), [], faces.tolist())
    paint = mesh.color_attributes.new("paint", "FLOAT_COLOR", "POINT")
    flat = np.concatenate([colors.reshape(-1, 3), np.ones((rows * cols, 1))], 1)
    paint.data.foreach_set("color", flat.astype(np.float32).ravel())
    mesh.polygons.foreach_set("use_smooth", np.ones(len(mesh.polygons), dtype=bool))
    stuff = bpy.data.materials.new(name)
    stuff.use_nodes = True
    nodes, links = stuff.node_tree.nodes, stuff.node_tree.links
    main = nodes["Principled BSDF"]
    tint = nodes.new("ShaderNodeVertexColor")
    tint.layer_name = "paint"
    links.new(tint.outputs[0], main.inputs["Base Color"])
    main.inputs["Roughness"].default_value = look.get("rough", 0.4)
    main.inputs["Coat Weight"].default_value = look.get("coat", 0.0)
    main.inputs["Coat Roughness"].default_value = 0.12
    through = look.get("through", 0.0)
    if through:
        thin, both = nodes.new("ShaderNodeBsdfTranslucent"), nodes.new("ShaderNodeMixShader")
        links.new(tint.outputs[0], thin.inputs[0])
        both.inputs[0].default_value = through
        links.new(main.outputs[0], both.inputs[1])
        links.new(thin.outputs[0], both.inputs[2])
        links.new(both.outputs[0], nodes["Material Output"].inputs[0])
    mesh.materials.append(stuff)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    if look.get("thick"):
        solid = thing.modifiers.new("thick", "SOLIDIFY")
        solid.thickness = look["thick"]
    return thing


def wave(x: np.ndarray, seed: int, spots: float) -> np.ndarray:
    """Smooth noise round a circle or along a line, -1 to 1."""
    dice = np.random.default_rng(seed)
    total = np.zeros_like(x)
    for k in range(1, 7):
        total += dice.standard_normal() * np.sin(x * k * spots + dice.uniform(0, 7)) / k**0.8
    return total / 2.2


def smooth(a: float, b: float, x: np.ndarray) -> np.ndarray:
    k = np.clip((x - a) / (b - a), 0, 1)
    return k * k * (3 - 2 * k)


def pad(seed: int, turn: float, warm: float) -> None:
    rows, cols = 170, 900
    r = np.linspace(0.0, 1, rows)[:, None]
    gap = np.radians(9)
    a = np.linspace(gap, 2 * np.pi - gap, cols)[None]
    # the notch is a slit with round shoulders, not a wedge
    slit = np.minimum(a, 2 * np.pi - a)
    edge = (1 + 0.018 * wave(a, seed, 1) + 0.006 * wave(a, seed + 1, 9)) * (1 - 0.16 * np.exp(-(((slit - gap) / 0.10) ** 1.3)))
    count = 21
    at = (a / (2 * np.pi)) * count
    off = np.abs(at - np.round(at)) * 2 * np.pi / count * r
    # veins run out from the middle and fork before the rim
    fork = smooth(0.52, 0.98, r) * 0.42 / count * 2 * np.pi
    near = np.abs((at - np.round(at)) * 2 * np.pi / count)
    forked = np.abs(near - fork) * r
    width = 0.0085 * (1.25 - r)
    vein = np.exp(-((np.where(r < 0.52, off, forked) / (width + 0.0025)) ** 2)) * smooth(0.02, 0.1, r)
    net = np.zeros_like(vein)
    for k, turns in enumerate((37, 61, 83)):
        net += np.exp(-((np.sin(a * turns / 2 + r * (9 + 4 * k) * (-1) ** k + 0.5 * wave(a, seed + k, 6)) * r / 0.05) ** 2)) * 0.33
    bulge = np.sin(np.clip(near / (np.pi / count), 0, 1) * np.pi / 2 + 0) * 0.02 * r
    rim = smooth(0.90, 1.0, r)
    z = bulge - 0.012 * vein + 0.075 * rim**1.6 * (1 + 0.55 * wave(a, seed + 4, 2)) + 0.018 * r * wave(a, seed + 6, 1)
    z = z - 0.05 * np.exp(-((r / 0.10) ** 2))
    x, y = r * edge * np.cos(a + turn), r * edge * np.sin(a + turn)
    points = np.stack([x, y, np.broadcast_to(z, x.shape)], -1)
    blotch = wave(x * 5 + 2 * y, seed + 7, 1) * wave(y * 6 - x, seed + 8, 1)
    green = np.array([0.055, 0.17, 0.030])[None, None] * (1 + 0.35 * blotch[..., None] + 0.12 * net[..., None] - 0.2 * smooth(0.3, 0, r)[..., None])
    color = green + (np.array([0.30, 0.42, 0.10]) - green) * (0.55 * vein + 0.16 * smooth(0.3, 0.02, r))[..., None]
    color += (np.array([0.32, 0.075, 0.035]) - color) * (rim * 0.75 + warm * smooth(0.45, 1, r) * (0.5 + 0.5 * np.clip(blotch * 2, -1, 1)))[..., None].clip(0, 0.9)
    surface("pad", points, np.clip(color, 0.003, 1), rough=0.34, coat=0.35, thick=0.022)
    # beads of water, held by the leaf's waxy skin
    glass = bpy.data.materials.new("bead")
    glass.use_nodes = True
    main = glass.node_tree.nodes["Principled BSDF"]
    main.inputs["Transmission Weight"].default_value = 1
    main.inputs["Roughness"].default_value = 0.0
    main.inputs["IOR"].default_value = 1.33
    dice = np.random.default_rng(seed + 20)
    for i in range(26):
        far, way = 0.88 * np.sqrt(dice.uniform(0.02, 1)), dice.uniform(gap * 3, 2 * np.pi - gap * 3)
        size = 0.012 + 0.034 * dice.uniform() ** 3 + (0.03 if i == 3 else 0)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=18, radius=size, location=(far * np.cos(way + turn), far * np.sin(way + turn), 0.018 + size * 0.32))
        bead = bpy.context.object
        bead.scale[2] = 0.62
        bpy.ops.object.shade_smooth()
        bead.data.materials.append(glass)


def lily(open_: float) -> None:
    """0 is a closed bud, 1 a flower wide open."""
    # for each ring of petals: how many, how long, how wide, and how steeply they stand when open
    whorls = [(4, 0.96, 0.25, 4), (8, 0.98, 0.25, 13), (8, 0.92, 0.23, 27), (8, 0.80, 0.20, 42), (8, 0.64, 0.155, 57), (7, 0.46, 0.115, 68)]
    for w, (count, long, wide, flat) in enumerate(whorls):
        for i in range(count):
            u = np.linspace(0, 1, 44)[:, None]
            v = np.linspace(-1, 1, 19)[None]
            dice = np.random.default_rng(100 * w + i)
            way = 2 * np.pi * (i + 0.5 * (w % 2)) / count + dice.normal(0, 0.05) + w * 0.13
            half = wide * np.sin(np.pi * np.clip(u, 0, 1) ** 0.72) ** 0.8 * (1 - 0.25 * u) + 0.012 * (1 - u)
            # shut, a petal bellies out and closes over the middle; open, it lies back and curves up at the tip
            shut = 52 + 66 * u + 2 * w
            wide_open = flat + 26 * (u - 0.2) + dice.normal(0, 3)
            bend = np.radians(shut + (wide_open - shut) * open_)
            step = long * (1 + dice.normal(0, 0.04)) / 43
            out = np.cumsum(np.cos(bend) * step, 0)
            high = np.cumsum(np.sin(bend) * step, 0)
            cup = 0.42 * half * (v**2) * (1.3 - 0.4 * open_)
            along = out - np.sin(bend) * cup + 0.05
            rise = high + np.cos(bend) * cup + 0.03 * w
            side = half * v + 0.02 * wave(u * 3, 100 * w + i, 1) * u
            side, along = np.broadcast_arrays(side, along)
            x = along * np.cos(way) - side * np.sin(way)
            y = along * np.sin(way) + side * np.cos(way)
            grain = 1 - 0.10 * (0.5 + 0.5 * np.cos(v * 26)) * np.sin(np.pi * u)
            pale, blush = np.array([0.95, 0.87, 0.86]), np.array([0.86, 0.30, 0.44])
            k = (0.05 + 0.62 * u**2.2) * (1.0 - 0.12 * w)
            color = (pale + (blush - pale) * np.broadcast_to(k, x.shape)[..., None]) * np.broadcast_to(grain, x.shape)[..., None]
            if w == 0:
                # the four outermost are green outside
                color = color * 0.45 + np.array([0.20, 0.26, 0.09]) * 0.55
            surface(f"petal{w}{i}", np.stack([x, y, np.broadcast_to(rise, x.shape)], -1), color, rough=0.5, through=0.42)
    if open_ > 0.3:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=(0, 0, 0.12))
        heart = bpy.data.materials.new("heart")
        heart.use_nodes = True
        heart.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.85, 0.46, 0.04, 1)
        bpy.context.object.data.materials.append(heart)
        for i in range(120):
            dice = np.random.default_rng(900 + i)
            far, way = 0.02 + 0.16 * np.sqrt(i / 120), i * 2.39996
            u, v = np.linspace(0, 1, 12)[:, None], np.linspace(0, 2 * np.pi, 7)[None]
            r = 0.017 * (1 - 0.3 * u)
            lean = 0.10 + far * 3.2 * open_
            reach = far + np.sin(lean) * 0.22 * u - 0.05 * u**3
            x = reach * np.cos(way) + r * np.cos(v)
            y = reach * np.sin(way) + r * np.sin(v)
            z = 0.12 + np.cos(lean) * 0.24 * u + 0 * v
            tone = np.array([0.90, 0.52, 0.05]) + (np.array([1.0, 0.78, 0.22]) - np.array([0.90, 0.52, 0.05])) * np.broadcast_to(u, x.shape)[..., None]
            surface(f"stamen{i}", np.stack([x, y, z], -1), tone * dice.uniform(0.85, 1.1), rough=0.6)


def candle() -> None:
    """A small candle afloat in a cup folded of thin paper petals, lit only by its own flame."""
    for w, (count, long, wide, stands) in enumerate([(9, 0.86, 0.30, 34), (8, 0.70, 0.27, 52), (7, 0.52, 0.22, 68)]):
        for i in range(count):
            u, v = np.linspace(0, 1, 40)[:, None], np.linspace(-1, 1, 21)[None]
            dice = np.random.default_rng(40 * w + i)
            way = 2 * np.pi * (i + 0.5 * (w % 2)) / count + dice.normal(0, 0.05)
            half = wide * np.sin(np.pi * np.clip(0.10 + 0.86 * u, 0, 1)) ** 0.62
            bend = np.radians(stands + dice.normal(0, 4) + 16 * (u - 0.3))
            step = long * (1 + dice.normal(0, 0.03)) / 39
            along = 0.10 + np.cumsum(np.cos(bend) * step, 0) - np.sin(bend) * 0.30 * half * v**2
            rise = 0.03 * w + np.cumsum(np.sin(bend) * step, 0) + np.cos(bend) * 0.30 * half * v**2
            # thin paper: a crease down the middle and fine crinkles
            rise = rise + 0.012 * np.exp(-((v / 0.09) ** 2)) + 0.004 * np.sin(v * 17 + u * 9 + i)
            side, along = np.broadcast_arrays(half * v, along)
            x = along * np.cos(way) - side * np.sin(way)
            y = along * np.sin(way) + side * np.cos(way)
            fibers = 1 - 0.07 * dice.random(x.shape)
            color = np.array([0.96, 0.78, 0.62]) * fibers[..., None]
            surface(f"paper{w}{i}", np.stack([x, y, np.broadcast_to(rise, x.shape)], -1), color, rough=0.8, through=0.6)
    for name, radius, deep, high, tint in (("wax", 0.13, 0.16, 0.13, (0.95, 0.86, 0.70)), ("foot", 0.2, 0.03, 0.02, (0.30, 0.14, 0.05))):
        bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=deep, location=(0, 0, high), vertices=64)
        stuff = bpy.data.materials.new(name)
        stuff.use_nodes = True
        main = stuff.node_tree.nodes["Principled BSDF"]
        main.inputs["Base Color"].default_value = (*tint, 1)
        main.inputs["Subsurface Weight"].default_value = 0.4 if name == "wax" else 0
        bpy.context.object.data.materials.append(stuff)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.034, location=(0.012, 0.008, 0.31))
    flame = bpy.context.object
    flame.scale = (0.9, 0.8, 2.3)
    fire = bpy.data.materials.new("fire")
    fire.use_nodes = True
    main = fire.node_tree.nodes["Principled BSDF"]
    main.inputs["Emission Color"].default_value = (1.0, 0.56, 0.20, 1)
    main.inputs["Emission Strength"].default_value = 95
    flame.data.materials.append(fire)


def shoot(name: str) -> None:
    bpy.context.scene.render.filepath = str(OUT / f"{name}.png")
    bpy.ops.render.render(write_still=True)


def main() -> None:
    # a name after the folder renders only that one and leaves the others as they were
    only = sys.argv[2:]
    day = (0.62, 0.78, 1.0)
    made = {}
    for i, (seed, turn, warm) in enumerate(((3, 0.7, 0.05), (14, 3.4, 0.2), (27, 5.2, 0.55))):
        made[f"pad{i}"] = (3.4, day, 48, lambda a=(seed, turn, warm): pad(*a))
    for i, open_ in enumerate((0.04, 0.36, 0.7, 1.0)):
        made[f"lily{i}"] = (2.9, day, 48, lambda a=open_: lily(a))
    made["candle"] = (0.0, (0.02, 0.035, 0.05), 128, candle)
    for name, (sun, sky, samples, build) in made.items():
        if only and name not in only:
            continue
        fresh(sun, sky, samples)
        build()
        shoot(name)
    sheet = Image.new("RGBA", (CELL * 4, CELL * 2))
    for i, name in enumerate(("pad0", "pad1", "pad2", "candle", "lily0", "lily1", "lily2", "lily3")):
        cell = Image.open(OUT / f"{name}.png").convert("RGBA").resize((CELL, CELL), Image.Resampling.LANCZOS)
        sheet.paste(cell, (i % 4 * CELL, i // 4 * CELL))
    to = Path("public/exam-scenes/koi")
    sheet.save(to / "lilies.webp", quality=72, alpha_quality=80, method=6)
    sheet.resize((CELL * 2, CELL), Image.Resampling.LANCZOS).save(to / "lilies-small.webp", quality=72, alpha_quality=80, method=6)


main()
