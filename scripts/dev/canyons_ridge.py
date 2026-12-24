"""Relief for a ridge that was only measured from the air: scanned ledges along every bed that forms a wall, one beside
the next and each in its bed's own colour, broken blocks on the slopes under them, and single junipers where soil lies.
The measured shape stays: the pieces are sunk into it and stand out a few metres, as ledges do.
"""
import math

import bpy
import numpy as np

import canyons_kit as canyon
import canyons_rock as cut
import scene_kit as kit


def dyed(objects):
    """The scan's light and dark only; its colour comes from the place it lies in ("tint" on each point)."""
    for m in {m for o in objects for m in o.data.materials if m}:
        tree = m.node_tree
        body = next((n for n in tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if not body or not body.inputs["Base Color"].links or "dyed" in m:
            continue
        m["dyed"] = 1
        source = body.inputs["Base Color"].links[0].from_socket
        image = next(n.image for n in tree.nodes if n.type == "TEX_IMAGE" and n.image and "diff" in n.image.name.lower())
        a = np.empty(len(image.pixels), "f4")
        image.pixels.foreach_get(a)
        a = a.reshape(-1, 4)[::97, :3]
        mean = float(np.median(np.where(a > 0.04, ((a + 0.055) / 1.055) ** 2.4, a / 12.92).mean(-1)))
        gray, by, own = tree.nodes.new("ShaderNodeHueSaturation"), tree.nodes.new("ShaderNodeVectorMath"), tree.nodes.new("ShaderNodeAttribute")
        gray.inputs["Saturation"].default_value, gray.inputs["Value"].default_value = 0.25, 1 / max(mean, 0.02)
        own.attribute_type, own.attribute_name = "INSTANCER", "tint"
        by.operation = "MULTIPLY"
        tree.links.new(source, gray.inputs["Color"])
        tree.links.new(gray.outputs[0], by.inputs[0])
        tree.links.new(own.outputs["Vector"], by.inputs[1])
        tree.links.new(by.outputs[0], body.inputs["Base Color"])
    return objects


def lay(name, objects, at, size, turn, tint):
    """Instances with a size (wide, deep, tall), a turn and a tint of their own."""
    o = kit.scatter(name, objects, at, np.ones(len(at)), [1] * len(objects), 0)
    put = lambda key, v: o.data.attributes[key].data.foreach_set("vector", np.asarray(v, "f4").ravel())
    put("size", size)
    put("turn", turn)
    o.data.attributes.new("tint", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.asarray(tint, "f4").ravel())
    return o


def relief(ground, beds, half, start, end, rock, rng, step=4.0, most=60000):
    """`rock(x, y, z)`: the colour of the bed there. Gives back nothing; everything stands in the scene."""
    wide = end * math.tan(math.radians(half + 2))
    x, y = np.meshgrid(np.arange(-wide, wide, step), np.arange(start, end, step))
    far = np.hypot(x, y)
    seen = (far > start) & (far < end) & (np.abs(x) < y * math.tan(math.radians(half + 2)))
    z = ground(x, y)
    zy, zx = np.gradient(z, step)
    tilt = np.hypot(zx, zy)
    dx, dy = -zx / np.maximum(tilt, 1e-6), -zy / np.maximum(tilt, 1e-6)  # downhill
    z0 = z + far**2 / 14.9e6
    k, t = beds.at(x, y, z0)
    under, _ = beds.at(x + dx * step, y + dy * step, ground(x + dx * step, y + dy * step) + far**2 / 14.9e6)
    thick = (beds.edge[1:] - beds.edge[:-1])[k]
    edge = seen & (under < k) & (tilt > 0.85) & (thick > 3.5) & (dx * -x + dy * -y > -0.35 * far)
    j, i = np.nonzero(edge)
    # one piece for every so many metres of ledge
    tall = np.clip(thick[j, i] * rng.uniform(0.75, 1.15, len(j)), 4, 24)
    keep = rng.random(len(j)) < np.clip(step / (1.15 * tall), 0, 1)
    j, i, tall = j[keep], i[keep], tall[keep]
    print("ledges", len(j), flush=True)
    faces = [cut.fewer(dyed(canyon.scan(a, [n], (1, 1, 1), 0.0, 1.0)), 9000)[0]
             for a, n in (("rock_face_01", "rock_face_01"), ("rock_face_02", "rock_face_02"), ("namaqualand_cliff_01", "namaqualand_cliff_01_LOD3"), ("namaqualand_cliff_02", "namaqualand_cliff_02_LOD3"))]
    for o in faces:  # each a metre tall, standing on its foot, its front at 0
        v = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", v)
        v = v.reshape(-1, 3)
        lo, hi = v.min(0), v.max(0)
        v = (v - [(lo[0] + hi[0]) / 2, np.percentile(v[:, 1], 20), lo[2]]) / (hi[2] - lo[2])
        o.data.vertices.foreach_set("co", v.astype("f4").ravel())
        o.data.update()
    n = len(j)
    px, py = x[j, i] + rng.normal(0, 1.2, n), y[j, i] + rng.normal(0, 1.2, n)
    out = rng.uniform(-0.16, 0.05, n) * tall
    at = np.stack([px + dx[j, i] * out, py + dy[j, i] * out, z[j, i] - 0.30 * tall], -1)
    yaw = np.arctan2(dy[j, i], dx[j, i]) + math.pi / 2 + rng.normal(0, 0.16, n)
    size = np.stack([tall * rng.uniform(0.9, 1.7, n), tall * rng.uniform(0.45, 0.75, n), tall], -1)
    hue = rock(px, py, z0[j, i]) * np.exp(rng.normal(0, 0.13, n))[:, None]
    lay("ledges", faces, at, size, np.stack([rng.normal(0, 0.05, n), rng.normal(0, 0.04, n), yaw], -1), hue)
    # what has broken off them lies below, small pieces everywhere, large ones seldom
    blocks = dyed([canyon.scan(f"namaqualand_boulder_0{q}", [f"namaqualand_boulder_0{q}_LOD2"])[0] for q in (2, 3, 4, 5, 6)])
    cut.fewer(blocks, 1500)
    m = min(most, 5 * n)
    pick = rng.integers(0, n, m)
    down = tall[pick] * 0.2 + rng.exponential(16, m)
    bx, by = px[pick] + dx[j, i][pick] * down + rng.normal(0, 5, m), py[pick] + dy[j, i][pick] * down + rng.normal(0, 5, m)
    bz = ground(bx, by)
    slope = np.hypot(ground(bx + 3, by) - bz, ground(bx, by + 3) - bz) / 3
    ok = slope < 1.15
    bx, by, bz, pick = bx[ok], by[ok], bz[ok], pick[ok]
    big = 0.35 * 9.0 ** (rng.random(len(bx)) ** 3.6)
    lay("blocks", blocks, np.stack([bx, by, bz - 0.1 * big], -1), big[:, None] * rng.uniform(0.7, 1.2, (len(bx), 3)),
        np.stack([rng.normal(0, 0.4, len(bx)), rng.normal(0, 0.4, len(bx)), rng.uniform(0, 6.28, len(bx))], -1), hue[pick] * rng.uniform(0.75, 1.25, (len(bx), 1)))
    # junipers and pinyons, every one by itself, more of them where the ground is level
    trees = cut.vary(kit.grab("searsia_burchellii", ["searsia_burchellii_small_LOD2"]) + kit.grab("searsia_lucida", [f"searsia_lucida_{q}_LOD1" for q in "ab"]), (0.15, 0.175, 0.125), 0.45, share=0.08)
    m = int(seen.sum() * step**2 / 46)
    pick = rng.choice(np.flatnonzero(seen), m)
    tx, ty = x.ravel()[pick] + rng.uniform(-2, 2, m), y.ravel()[pick] + rng.uniform(-2, 2, m)
    level = 1 / np.sqrt(1 + tilt.ravel()[pick] ** 2)
    ok = rng.random(m) < np.clip((level - 0.70) / 0.22, 0.02, 1) * np.clip(0.45 + 0.35 * cut.Field(8)(tx, ty, 70), 0.05, 1)
    tx, ty = tx[ok], ty[ok]
    tall = 1.6 * 2.6 ** rng.random(len(tx))
    kit.scatter("single junipers", trees, np.stack([tx, ty, ground(tx, ty) - 0.1 * tall], -1), tall / 1.9, [2, 1, 1], 0.06)
