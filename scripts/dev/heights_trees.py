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


def wild(things, each, dead=0, broken=0.3, tip=0.42):
    """Mountain trees out of a few scanned forest ones, which are bare for half their trunk: `each` new ones from every
    scan, in their skirts to the ground, the firs true cones, thinned on one side, bitten into, bent or broken off
    short; and `dead` ones with the needles gone. Each keeps its bark and twigs as scanned. `broken`: how many have lost their tops; `tip`: how wide the top is, 0.15 for the spires of high mountains."""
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
            shape = shape * (np.interp(up, [0, 0.12, 0.6, 1], [1.25, 1.42, 0.5 + 0.86 * tip, tip]) if fir else np.interp(up, [0, 0.3, 0.75, 1], [0.9, 1.25, 1.05, 0.6]))
            p[:, :2] *= np.clip(shape * rng.uniform(0.72, 1.02), 0.25, 1.7)[:, None] ** np.clip(wide / 0.35, 0, 1)[:, None]
            lean = rng.normal(0, 0.05 * tall, 2)
            p[:, :2] += lean * up[:, None] ** 2
            cut = rng.uniform(0.72, 0.9) if rng.random() < broken else 2.0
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


def aspens(colours, tall=12.0, each=14, leaves=5200, leaf=0.21):
    """`each` different aspens about `tall` metres high, grown here: a pale stem, and on it a dozen boughs, each a lump of
    small tilted sprays of leaves that catch the sun on one side and shade each other on the other. Meant for 150 metres
    and more. `colours`: every tree takes its own between these; every spray strays a little from its tree."""
    import bpy

    def paint(name):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        return m, m.node_tree.nodes, m.node_tree.links.new, m.node_tree.nodes["Principled BSDF"]

    bark, _, _, body = paint("aspen bark")
    body.inputs["Base Color"].default_value, body.inputs["Roughness"].default_value = (0.36, 0.345, 0.29, 1), 0.8
    crown, nodes, link, body = paint("aspen leaves")
    one, spray, ramp, vary = (nodes.new("ShaderNode" + k) for k in ("ObjectInfo", "NewGeometry", "ValToRGB", "HueSaturation"))
    stops = ramp.color_ramp.elements
    while len(stops) < len(colours):
        stops.new(0.5)
    for k, c in enumerate(colours):
        stops[k].position, stops[k].color = k / max(1, len(colours) - 1), (*c, 1)
    bright = nodes.new("ShaderNodeMapRange")
    bright.inputs[3].default_value, bright.inputs[4].default_value = 0.62, 1.30
    link(one.outputs["Random"], ramp.inputs[0])
    link(spray.outputs["Random Per Island"], bright.inputs[0])
    link(bright.outputs[0], vary.inputs["Value"])
    link(ramp.outputs[0], vary.inputs["Color"])
    link(vary.outputs[0], body.inputs["Base Color"])
    body.inputs["Roughness"].default_value, body.inputs["Specular IOR Level"].default_value = 0.6, 0.2
    through, both = nodes.new("ShaderNodeBsdfTranslucent"), nodes.new("ShaderNodeMixShader")
    both.inputs[0].default_value = 0.30  # an aspen's leaves glow when the sun is behind them
    link(vary.outputs[0], through.inputs[0])
    link(body.outputs[0], both.inputs[1])
    link(through.outputs[0], both.inputs[2])
    link(both.outputs[0], nodes["Material Output"].inputs[0])
    out = []
    for t in range(each):
        low, wide, boughs = rng.uniform(0.18, 0.52), rng.uniform(0.075, 0.165), rng.integers(9, 18)
        full = int(leaves * (rng.uniform(0.18, 0.4) if t % 4 == 3 else rng.uniform(0.65, 1.0)) * (wide / 0.14))  # one in four has lost most of its leaves
        up = np.sort(rng.uniform(0, 1, boughs))
        girth = wide * np.sin(np.pi * (0.20 + 0.76 * up)) ** 0.7
        turn = 2.4 * np.arange(boughs) + rng.uniform(-0.5, 0.5, boughs)
        off = girth * rng.uniform(0.35, 0.85, boughs)
        middle = np.stack([off * np.cos(turn), off * np.sin(turn), low + 0.04 + (0.90 - low) * up], -1) * tall
        size = tall * girth * rng.uniform(0.40, 0.95, boughs)
        of = rng.choice(boughs, full, p=size**2 / np.sum(size**2))
        way = rng.normal(size=(full, 3))
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        at = middle[of] + way * (size[of] * rng.uniform(0.55, 1.05, full) ** 0.5)[:, None] * (1, 1, 1.15)
        face = way + rng.normal(size=(full, 3)) * 0.55  # turned mostly outward, as leaves are
        a = np.cross(face, rng.normal(size=(full, 3)))
        a /= np.linalg.norm(a, axis=1, keepdims=True)
        b = np.cross(face, a)
        b /= np.linalg.norm(b, axis=1, keepdims=True)
        w = (leaf * rng.uniform(0.6, 1.4, full))[:, None] / 2
        verts = np.stack([at - a * w, at - b * w * 0.7, at + a * w, at + b * w * 0.7], 1).reshape(-1, 3)
        n, ring = len(verts), np.arange(5) / 5 * math.tau
        bend = rng.normal(0, 0.02, 2) * tall
        stem = np.concatenate([np.stack([np.cos(ring) * r + bend[0] * z * z, np.sin(ring) * r + bend[1] * z * z, np.full(5, z * tall)], -1) for z, r in ((0, 0.011 * tall), (0.45, 0.008 * tall), (0.9, 0.003 * tall))])
        # limbs, from the stem up to the middle of every bough
        root = np.stack([bend[0] * (middle[:, 2] / tall - 0.10) ** 2, bend[1] * (middle[:, 2] / tall - 0.10) ** 2, middle[:, 2] - 0.10 * tall], -1)
        side = np.stack([-np.sin(turn), np.cos(turn), 0 * turn], -1) * tall * 0.0028
        limbs = np.stack([root - side, root + side, middle + side * 0.4, middle - side * 0.4], 1).reshape(-1, 3)
        faces = [*np.arange(n).reshape(-1, 4).tolist(), *[[n + 5 * r + k, n + 5 * r + (k + 1) % 5, n + 5 * r + 5 + (k + 1) % 5, n + 5 * r + 5 + k] for r in range(2) for k in range(5)], *(np.arange(4 * boughs).reshape(-1, 4) + n + 15).tolist()]
        m = bpy.data.meshes.new(f"aspen {t}")
        m.from_pydata(np.concatenate([verts, stem, limbs]).tolist(), [], faces)
        m.materials.append(crown)
        m.materials.append(bark)
        m.polygons.foreach_set("material_index", np.r_[np.zeros(full, "i4"), np.ones(10 + boughs, "i4")])
        m.update()
        out.append(bpy.data.objects.new(f"aspen {t}", m))
    return out
