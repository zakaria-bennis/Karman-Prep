"""A small house for the places of open land, with someone in at night."""
import bpy
import numpy as np


def cabin(m, ground, light, x0, y0, turn, long=6.2, deep=4.6, wall=2.9, roof=1.35, stand=0.0, tint=(0.7, 1.25), glow=6.0, tiles=(0.75, 0.95)):
    """A small stone hut of the fields: dry walls, a tiled roof, one door, one window, lit at night. `stand`: how far its walls
    go down below the ground, for a slope."""
    lift = float(ground(np.array([x0]), np.array([y0]))[0]) - 0.15
    a, b, d = long / 2, deep / 2, stand

    def body(name, faces, asset, metres, sat, value):
        points = np.array([q for f in faces for q in f], "f8")
        mesh = bpy.data.meshes.new(name)
        m.fill(mesh, points, np.arange(len(points)), np.arange(0, len(points), 4))
        mesh.update(calc_edges=True)
        mesh.polygons.foreach_set("use_smooth", np.zeros(len(mesh.polygons), bool))
        q = m.Paint(name)
        if asset:
            q.put(q.tone(q.scan(asset, "diff", metres), 0.5, sat, value), q.body.inputs["Base Color"])
            rough = q.node("ShaderNodeBump", 0.8)
            rough.inputs["Distance"].default_value = 0.05
            q.put(q.relief(asset, metres), rough.inputs["Height"])
            q.put(rough.outputs[0], q.body.inputs["Normal"])
        else:
            q.body.inputs["Base Color"].default_value = (0.02, 0.016, 0.012, 1)
            if value and light == "night":  # someone is in
                q.body.inputs["Emission Color"].default_value, q.body.inputs["Emission Strength"].default_value = (1, 0.52, 0.18, 1), value
        q.body.inputs["Roughness"].default_value = 0.95
        mesh.materials.append(q.m)
        o = bpy.data.objects.new(name, mesh)
        o.location, o.rotation_euler = (x0, y0, lift), (0, 0, turn)
        bpy.context.scene.collection.objects.link(o)

    h, t = wall, wall + roof
    walls = [[(-a, -b, -d), (a, -b, -d), (a, -b, h), (-a, -b, h)], [(a, b, -d), (-a, b, -d), (-a, b, h), (a, b, h)], [(a, -b, -d), (a, b, -d), (a, b, h), (a, -b, h)], [(-a, b, -d), (-a, -b, -d), (-a, -b, h), (-a, b, h)]]
    walls += [[(a, -b, h), (a, b, h), (a, 0.02, t), (a, -0.02, t)], [(-a, b, h), (-a, -b, h), (-a, -0.02, t), (-a, 0.02, t)]]
    e, s = 0.32, 0.32 * roof / b
    slopes = [[(-a - e, -b - e, h - s), (a + e, -b - e, h - s), (a + e, 0, t + 0.10), (-a - e, 0, t + 0.10)], [(a + e, b + e, h - s), (-a - e, b + e, h - s), (-a - e, 0, t + 0.10), (a + e, 0, t + 0.10)]]
    body("walls", walls, "castle_wall_slates", 3.0, *tint)
    body("tiles", slopes, "clay_roof_tiles", 2.6, *tiles)
    body("door", [[(0.7, -b - 0.02, 0), (1.7, -b - 0.02, 0), (1.7, -b - 0.02, 2.0), (0.7, -b - 0.02, 2.0)]], None, 1, 1, 0)
    w = -b - 0.02
    body("window", [[(-1.7, w, 1.1), (-0.95, w, 1.1), (-0.95, w, 1.95), (-1.7, w, 1.95)]], None, 1, 1, glow)
    bars = [[(-1.35, w - 0.03, 1.1), (-1.29, w - 0.03, 1.1), (-1.29, w - 0.03, 1.95), (-1.35, w - 0.03, 1.95)], [(-1.7, w - 0.03, 1.60), (-0.95, w - 0.03, 1.60), (-0.95, w - 0.03, 1.66), (-1.7, w - 0.03, 1.66)]]
    shut = [[(x, w - 0.03, 1.05), (x + 0.42, w - 0.03, 1.05), (x + 0.42, w - 0.03, 2.0), (x, w - 0.03, 2.0)] for x in (-2.14, -0.93)]
    body("frame", bars + shut, None, 1, 1, 0)
    c = min(a - 0.7, 1.9)  # a chimney
    body("chimney", [[(c + p, q, t - 0.5), (c + r, s_, t - 0.5), (c + r, s_, t + 0.75), (c + p, q, t + 0.75)] for p, q, r, s_ in ((-0.3, -0.3, 0.3, -0.3), (0.3, -0.3, 0.3, 0.3), (0.3, 0.3, -0.3, 0.3), (-0.3, 0.3, -0.3, -0.3))], "castle_wall_slates", 3.0, *tint)
    if light == "night" and glow:  # what falls out of the window onto the ground before it
        lamp = bpy.data.lights.new("window", "AREA")
        lamp.size, lamp.energy, lamp.color = 0.8, glow * 14, (1, 0.52, 0.18)
        o = bpy.data.objects.new("window", lamp)
        c, s_ = np.cos(turn), np.sin(turn)
        o.location = (x0 - 1.32 * c - (w - 0.2) * s_, y0 - 1.32 * s_ + (w - 0.2) * c, lift + 1.5)
        o.rotation_euler = (np.radians(55), 0, turn)
        bpy.context.scene.collection.objects.link(o)
