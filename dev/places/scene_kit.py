"""What every place's Blender scene shares: scanned models, scattering by the thousand, photographed skies, and a
render that also writes where every point is (scripts/dev/places/plate.py turns that into what the site draws).

World: metres, x right, y ahead of the camera, z up. The camera stands at (0, 0, eye).
"""
import math
import os

import bpy
import numpy as np

ASSETS = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
rng = np.random.default_rng(5)


def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def mesh(name, verts, faces=()):
    m = bpy.data.meshes.new(name)
    m.from_pydata(np.asarray(verts).tolist(), [], np.asarray(faces).tolist() if len(faces) else [])
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    return o


def grab(asset, names):
    """Objects out of a downloaded asset, at the origin and not in the scene yet. Trees have _LOD0 (millions of
    faces, for within 150 m), _LOD1 (to 500 m) and _LOD2 (beyond)."""
    path = f"{ASSETS}/{asset}/{asset}.blend"
    with bpy.data.libraries.load(path, link=False) as (there, here):
        missing = [n for n in names if n not in there.objects]
        if missing:
            raise KeyError(f"{asset} has no {missing}; it has {sorted(there.objects)}")
        here.objects = list(names)
    for o in here.objects:
        o.location = (0, 0, 0)
    return list(here.objects)


def scatter(name, objects, points, scale, weights, lean=0.03):
    """One instance of a random object on every point (n x 3), turned at random. Instances are almost free: the
    forest has 210,000 trees in 2 GB."""
    pool = bpy.data.collections.new(name)
    for o in objects:
        pool.objects.link(o)
    n = len(points)
    at = mesh(name, points)

    def attribute(key, kind, values, slot="value"):
        at.data.attributes.new(key, kind, "POINT").data.foreach_set(slot, np.asarray(values).ravel())

    wide = scale * rng.uniform(0.8, 1.1, n)
    attribute("size", "FLOAT_VECTOR", np.stack([wide, wide, scale], -1).astype("f4"), "vector")
    turn = np.stack([rng.normal(0, lean, n), rng.normal(0, lean, n), rng.uniform(0, math.tau, n)], -1)
    attribute("turn", "FLOAT_VECTOR", turn.astype("f4"), "vector")
    w = np.array(weights, float)
    attribute("pick", "INT", rng.choice(len(objects), n, p=w / w.sum()).astype("i4"))

    tree = bpy.data.node_groups.new(name, "GeometryNodeTree")
    for way in ("INPUT", "OUTPUT"):
        tree.interface.new_socket("Geometry", in_out=way, socket_type="NodeSocketGeometry")
    new, link = tree.nodes.new, tree.links.new
    source, out = new("NodeGroupInput"), new("NodeGroupOutput")
    put, info, spin = new("GeometryNodeInstanceOnPoints"), new("GeometryNodeCollectionInfo"), new("FunctionNodeEulerToRotation")
    info.inputs[0].default_value = pool
    info.inputs["Separate Children"].default_value = True
    info.inputs["Reset Children"].default_value = True

    def named(key, kind):
        node = new("GeometryNodeInputNamedAttribute")
        node.data_type = kind
        node.inputs[0].default_value = key
        return node.outputs[0]

    link(named("turn", "FLOAT_VECTOR"), spin.inputs[0])
    link(source.outputs[0], put.inputs["Points"])
    link(info.outputs[0], put.inputs["Instance"])
    put.inputs["Pick Instance"].default_value = True
    link(named("pick", "INT"), put.inputs["Instance Index"])
    link(spin.outputs[0], put.inputs["Rotation"])
    link(named("size", "FLOAT_VECTOR"), put.inputs["Scale"])
    link(put.outputs[0], out.inputs[0])
    at.modifiers.new("scatter", "NODES").node_group = tree
    print(name, n, flush=True)
    return at


def sky(asset, sun_left, sun_high, sun_power, sun_colour, strength=0.9):
    """A photographed sky, turned so its own sun stands `sun_left` degrees left of straight ahead, and a sun lamp in
    the same direction at `sun_high` degrees. Use the *_puresky ones: no ground in them."""
    scene = bpy.context.scene
    img = bpy.data.images.load(f"{ASSETS}/{asset}/{asset}.hdr")
    w, h = img.size
    every = np.empty(w * h * 4, "f4")
    img.pixels.foreach_get(every)  # as a plain list it takes gigabytes
    light = every.reshape(h, w, 4)[..., :3].sum(-1)
    column = np.unravel_index(light.argmax(), light.shape)[1]
    bearing = (column + 0.5) / w * math.tau - math.pi
    left = math.radians(sun_left)
    world = bpy.data.worlds.new("sky")
    scene.world = world
    world.use_nodes = True
    world.cycles.sampling_method, world.cycles.sample_map_resolution = "MANUAL", 1024  # or a 16k sky eats all memory
    nodes, link = world.node_tree.nodes, world.node_tree.links.new
    photo, place, where = nodes.new("ShaderNodeTexEnvironment"), nodes.new("ShaderNodeMapping"), nodes.new("ShaderNodeTexCoord")
    photo.image = img
    link(where.outputs["Generated"], place.inputs[0])
    link(place.outputs[0], photo.inputs[0])
    link(photo.outputs[0], nodes["Background"].inputs[0])
    nodes["Background"].inputs[1].default_value = strength
    place.inputs["Rotation"].default_value = (0, 0, -bearing - (math.pi / 2 + left))
    lamp = bpy.data.lights.new("sun", "SUN")
    lamp.energy, lamp.angle, lamp.color = sun_power, 0.012, sun_colour
    o = bpy.data.objects.new("sun", lamp)
    o.rotation_euler = (math.radians(90 - sun_high), 0, left + math.pi)
    scene.collection.objects.link(o)


def render(out, width, height, samples, eye, pitch, half, clear=False, last=None):
    """`pitch` in degrees (below level is negative), `half` the half-width of the view in degrees. `clear`: leave the
    sky out of the picture (it still lights the land and shows in the water), for plate.py to lay real stars there."""
    scene = bpy.context.scene
    lens = bpy.data.cameras.new("camera")
    cam = bpy.data.objects.new("camera", lens)
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = (0, 0, eye)
    cam.rotation_euler = (math.radians(90 + pitch), 0, 0)
    lens.sensor_fit = "HORIZONTAL"
    lens.angle = math.radians(2 * half)
    lens.clip_end = 60000
    scene.render.engine = "CYCLES"
    c = scene.cycles
    c.debug_use_compact_bvh, c.debug_use_spatial_splits = True, False  # sorting so many leaves takes twice the memory else
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.use_denoising = samples, True, 0.008, True
    # camera.py gives the grain of rock and grass back; the denoiser alone leaves them looking painted
    scene.view_layers[0].cycles.denoising_store_passes = True
    c.filter_width = 1.3
    scene.render.film_transparent = clear
    c.max_bounces, c.diffuse_bounces, c.transmission_bounces, c.transparent_max_bounces = 6, 3, 4, 16
    c.caustics_reflective = c.caustics_refractive = False
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.view_layers[0].use_pass_position = True
    s = scene.render.image_settings
    s.media_type = "MULTI_LAYER_IMAGE"
    s.file_format, s.color_depth = "OPEN_EXR_MULTILAYER", "16"
    scene.render.filepath = os.path.abspath(out)
    if last:
        last(scene)
    bpy.ops.render.render(write_still=True)
