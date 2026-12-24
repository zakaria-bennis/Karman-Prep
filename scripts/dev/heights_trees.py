"""Trees and plants for the Heights places, made out of a few scanned ones: other greens, other shapes, and lighter ones for
far off (heights-kit.py plants them)."""
import math

import numpy as np
import scene_kit as kit

rng = kit.rng


def varied(things, colours):
    """The same plants in many greens: every one that is planted takes its own shade between these (how much colour, how
    bright, tint). Copies would each cost the renderer a whole tree."""
    done = set()
    for m in {m for o in things for m in o.data.materials if m}:
        for t in {m.node_tree, *(n.node_tree for n in m.node_tree.nodes if n.type == "GROUP" and n.node_tree)} - done:
            done.add(t)
            for n in [n for n in t.nodes if n.type == "TEX_IMAGE" and n.image and ("diff" in n.image.name or "_col" in n.image.name)]:
                to = [k.to_socket for k in n.outputs[0].links]
                one, shade, hue, dye = (t.nodes.new("ShaderNode" + k) for k in ("ObjectInfo", "ValToRGB", "HueSaturation", "Mix"))
                dye.data_type, dye.blend_type, dye.inputs[0].default_value = "RGBA", "MULTIPLY", 1
                stops = shade.color_ramp.elements
                while len(stops) < len(colours):
                    stops.new(0.5)
                for k, (_, bright, tint) in enumerate(colours):
                    stops[k].position, stops[k].color = k / max(1, len(colours) - 1), (*(bright * c for c in tint), 1)
                hue.inputs["Saturation"].default_value = sum(c[0] for c in colours) / len(colours)
                t.links.new(one.outputs["Random"], shade.inputs[0])
                t.links.new(n.outputs[0], hue.inputs["Color"])
                t.links.new(hue.outputs[0], dye.inputs[6])
                t.links.new(shade.outputs[0], dye.inputs[7])
                for socket in to:
                    t.links.new(dye.outputs[2], socket)
    return things


def thin(things, share):
    """Lighter trees for far off, where a twig is less than a dot: only `share` of the twigs, each that much larger, so
    that the crown stays as full. The trunk and boughs stay. A forest of many kinds then fits in memory."""
    import bmesh
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    for o in things:
        n = len(o.data.vertices)
        ends, co = np.empty(len(o.data.edges) * 2, "i4"), np.empty(n * 3, "f4")
        o.data.edges.foreach_get("vertices", ends)
        o.data.vertices.foreach_get("co", co)
        ends, co = ends.reshape(-1, 2), co.reshape(-1, 3)
        many, of = connected_components(coo_matrix((np.ones(len(ends), "b"), ends.T), shape=(n, n)), directed=False)
        size = np.bincount(of)
        low, high = np.full((many, 3), 1e9, "f4"), np.full((many, 3), -1e9, "f4")
        np.minimum.at(low, of, co)
        np.maximum.at(high, of, co)
        wood = (high - low).max(1) > 0.25 * co[:, 2].max()
        stay = wood | (rng.random(many) < share)
        middle = ((low + high) / 2)[of]
        co = np.where(wood[of][:, None], co, middle + (co - middle) * share**-0.42)
        o.data.vertices.foreach_set("co", co.astype("f4").ravel())
        b = bmesh.new()
        b.from_mesh(o.data)
        b.verts.ensure_lookup_table()
        bmesh.ops.delete(b, geom=[b.verts[k] for k in np.flatnonzero(~stay[of])], context="VERTS")
        b.to_mesh(o.data)
        b.free()
        print("thinned", o.name, many, "pieces of", int(np.median(size)), "faces now", len(o.data.polygons), flush=True)
    return things


def wild(things, each, dead=0):
    """Mountain trees out of a few scanned forest ones, which are bare for half their trunk: `each` new ones from every
    scan, in their skirts to the ground, the firs true cones, thinned on one side, bitten into, bent or broken off
    short; and `dead` ones with the needles gone. Each keeps its bark and twigs as scanned."""
    out = []
    for o in things:
        n = len(o.data.vertices)
        co = np.empty(n * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        tall, angle, wide = co[:, 2].max(), np.arctan2(co[:, 1], co[:, 0]), np.hypot(co[:, 0], co[:, 1])
        for k in range(each + dead):
            c = o.copy()
            c.data = o.data.copy()
            p, up = co.copy(), np.clip(co[:, 2] / tall, 0, 1)
            a, b, s = rng.uniform(0, math.tau, 3), rng.uniform(4, 11, 3), rng.uniform(0.10, 0.26, 3)
            shape = 1 + s[0] * np.cos(angle - a[0]) + s[1] * np.sin(up * b[0] + 2 * angle + a[1]) + s[2] * np.sin(up * b[1] * 2.3 - angle + a[2])
            fir = "fir" in o.name
            bare = rng.uniform(0.26, 0.42) if fir else rng.uniform(0.08, 0.30)
            p[:, 2] = (p[:, 2] - bare * tall) / (1 - bare)
            up = np.clip(p[:, 2] / tall, 0, 1)
            shape = shape * (np.interp(up, [0, 0.12, 0.6, 1], [1.25, 1.42, 0.86, 0.42]) if fir else np.interp(up, [0, 0.3, 0.75, 1], [0.9, 1.25, 1.05, 0.6]))
            p[:, :2] *= np.clip(shape * rng.uniform(0.72, 1.02), 0.25, 1.7)[:, None] ** np.clip(wide / 0.35, 0, 1)[:, None]
            lean = rng.normal(0, 0.05 * tall, 2)
            p[:, :2] += lean * up[:, None] ** 2
            cut = rng.uniform(0.72, 0.9) if rng.random() < 0.3 else 2.0
            p[:, 2] = np.where(up > cut, cut * tall + (p[:, 2] - cut * tall) * 0.12, p[:, 2])
            c.data.vertices.foreach_set("co", p.ravel())
            c.data.update()
            if k >= each:  # the needles go: what is left is trunk and boughs
                bark = [q for q, m in enumerate(c.data.materials) if m and any(w in m.name.lower() for w in ("bark", "trunk", "branch"))] or [0]
                which = np.empty(len(c.data.polygons), "i4")
                c.data.polygons.foreach_get("material_index", which)
                import bmesh

                b_ = bmesh.new()
                b_.from_mesh(c.data)
                b_.faces.ensure_lookup_table()
                bmesh.ops.delete(b_, geom=[b_.faces[q] for q in np.flatnonzero(~np.isin(which, bark))], context="FACES")
                b_.to_mesh(c.data)
                b_.free()
            out.append(c)
    return out


def recolour(things, colour, value, tint=(1, 1, 1)):
    """Turns the scanned colours of things: how much colour, how bright, and a tint."""
    done = set()
    for m in {m for o in things for m in o.data.materials if m}:
        for t in {m.node_tree, *(n.node_tree for n in m.node_tree.nodes if n.type == "GROUP" and n.node_tree)} - done:
            done.add(t)
            for n in [n for n in t.nodes if n.type == "TEX_IMAGE" and n.image and ("diff" in n.image.name or "_col" in n.image.name)]:
                to = [k.to_socket for k in n.outputs[0].links]
                hue, dye = t.nodes.new("ShaderNodeHueSaturation"), t.nodes.new("ShaderNodeMix")
                dye.data_type, dye.blend_type = "RGBA", "MULTIPLY"
                hue.inputs["Saturation"].default_value, hue.inputs["Value"].default_value = colour, value
                dye.inputs[0].default_value, dye.inputs[7].default_value = 1, (*tint, 1)
                t.links.new(n.outputs[0], hue.inputs["Color"])
                t.links.new(hue.outputs[0], dye.inputs[6])
                for socket in to:
                    t.links.new(dye.outputs[2], socket)


def aspens(crowns, tall=12.0):
    """Aspens, a metre of them to a metre: a scanned crown drawn up slim over a pale stem that shows below it. Two from
    each crown, one full and one spare."""
    import bmesh
    import bpy

    bark = bpy.data.materials.new("aspen bark")
    bark.use_nodes = True
    bark.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.42, 0.40, 0.34, 1)
    bark.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.8
    out = []
    for o in crowns:
        for wide, low in ((0.34, 0.30), (0.24, 0.42)):
            c = o.copy()
            c.data = o.data.copy()
            co = np.empty(len(c.data.vertices) * 3, "f4")
            c.data.vertices.foreach_get("co", co)
            co = co.reshape(-1, 3)
            a, b = co.min(0), co.max(0)
            up = (co[:, 2] - a[2]) / (b[2] - a[2])
            co[:, :2] = (co[:, :2] - (a + b)[:2] / 2) / max(b[:2] - a[:2]) * tall * wide * np.interp(up, [0, 0.35, 0.75, 1], [0.55, 1.0, 0.85, 0.35])[:, None]
            co[:, 2] = tall * (low + (1 - low) * up)
            c.data.vertices.foreach_set("co", co.ravel())
            c.data.materials.append(bark)
            m = bmesh.new()
            m.from_mesh(c.data)
            had = len(m.faces)
            bmesh.ops.create_cone(m, segments=6, radius1=tall * 0.013, radius2=tall * 0.006, depth=tall * 0.8)
            m.verts.ensure_lookup_table()
            m.faces.ensure_lookup_table()
            for f in m.faces[had:]:
                f.material_index = len(c.data.materials) - 1
            bmesh.ops.translate(m, vec=(0, 0, tall * 0.4), verts=list({v for f in m.faces[had:] for v in f.verts}))
            m.to_mesh(c.data)
            m.free()
            c.scale, c.rotation_euler, c.parent = (1, 1, 1), (0, 0, 0), None
            out.append(c)
    return out
