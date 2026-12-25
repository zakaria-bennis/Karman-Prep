"""Still water: its skin, hundreds of small ripples as a real net and never a painted bump, and the lilies lying on it."""
import importlib
import math

import bpy
import numpy as np

s = importlib.import_module("streams-kit")
kit, smooth = s.kit, s.smooth


def waves(x, y, cell, wind=0.9, steep=0.0052, calm=0.22, seed=3):
    """Ripples of every length in a light breeze, gone in the lanes where the air is still. `cell`: how fine the net is
    there; what is too short for it is left to the mirror's roughness."""
    r, z = np.random.default_rng(seed), np.zeros_like(x)
    breeze = smooth(-0.7, 0.9, s.Wander(9, 51)(x, y * 0.45) + 0.4 * s.Wander(3, 52)(x, y * 0.6))
    for long in np.geomspace(0.07, 2.6, 130):
        way = wind + r.normal(0, 0.75)
        near = smooth(2.0, 5.0, long / cell)
        z += near * steep * (0.5 if long > 0.8 else 1.0) * long / math.tau * np.sin((x * math.cos(way) + y * math.sin(way)) * math.tau / long + r.uniform(0, math.tau))
    return z * (calm + (1 - calm) * breeze)


def pond(eye, spread, level, near=0.9, far=95.0, n=1500, **ripple):
    """The water before the camera, its rows evenly spaced by the angle one looks down at them."""
    row = eye / np.tan(np.linspace(math.atan(eye / near), math.atan(eye / far), n))
    y, x = np.meshgrid(row, np.linspace(-1, 1, n), indexing="ij")
    x = x * (y * spread + 1.2)
    cell = np.maximum(np.gradient(y, axis=0), np.gradient(x, axis=1))
    water = s.sheet("water", x, y, waves(x, y, cell, **ripple))
    water.data.materials.append(s.water_material(level, ridge=0, ripple=0.00012, tint=(0.80, 0.93, 0.88), roughness=0.012))
    return water


def lily_leaf(r, name, paint):
    """A round leaf with its slit, a rim that lifts here and there, and ribs running out from the stalk."""
    a, q = np.meshgrid(np.linspace(0.10, math.tau - 0.10, 73), np.linspace(0, 1, 15) ** 0.8, indexing="ij")
    edge = 1 + 0.05 * np.sin(2 * a + r.uniform(0, 6)) + 0.03 * np.sin(5 * a + r.uniform(0, 6)) + 0.014 * np.sin(13 * a + r.uniform(0, 6))
    for _ in range(r.integers(0, 4)):  # bitten by beetles and torn by the wind
        edge = edge - r.uniform(0.06, 0.26) * np.exp(-(((a - r.uniform(0.4, 5.9)) / r.uniform(0.04, 0.12)) ** 2))
    x_, y_ = np.cos(a) * q * edge, np.sin(a) * q * edge
    curl = smooth(0.35, 1, np.sin(a + r.uniform(0, 6))) * r.uniform(0.0, 0.30)
    lift = 0.03 * smooth(0.85, 1.0, q) + curl * smooth(0.55, 1.0, q) ** 2 + 0.03 * np.sin(2 * a + r.uniform(0, 6)) * q**2 + 0.004 * np.abs(np.sin(a * 9)) * q
    o = s.sheet(name, x_, y_, lift + 0.012, [("out", q), ("rib", np.abs(np.sin(a * 9 + 0.5 * np.sin(q * 5))))])
    o.data.materials.append(paint)
    bpy.context.scene.collection.objects.unlink(o)
    return o


def pad_paint():
    p = s.Paint("pad")
    vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
    worn = p.sum("MULTIPLY", vary, 91.0)  # no two are worn alike
    blotch = p.node("ShaderNodeTexNoise", p.node("ShaderNodeTexCoord").outputs["Object"], worn, 2.2, 8.0, 0.68, noise_dimensions="4D").outputs[0]
    green = p.mix(p.step(vary, 0.0, 0.8), (0.030, 0.070, 0.016, 1), (0.095, 0.130, 0.026, 1))
    green = p.mix(p.step(p.sum("ADD", vary, p.sum("MULTIPLY", p.sum("SUBTRACT", blotch, 0.5), 0.5)), 0.86, 1.04), green, (0.24, 0.14, 0.030, 1))  # a few have yellowed
    spots = p.node("ShaderNodeTexNoise", p.node("ShaderNodeTexCoord").outputs["Object"], worn, 11.0, 5.0, 0.6, noise_dimensions="4D").outputs[0]
    green = p.mix(1.0, green, p.ramp(blotch, (0.3, (0.50, 0.50, 0.48)), (0.7, (1.45, 1.35, 1.1))), "MULTIPLY")
    green = p.mix(p.sum("MULTIPLY", p.step(spots, 0.60, 0.70), 0.8), green, (0.060, 0.030, 0.012, 1))  # brown specks
    rot = p.sum("ADD", p.sum("MULTIPLY", p.number("out"), 0.34), blotch)  # and rot that eats in from the rim
    green = p.mix(p.sum("MULTIPLY", p.step(rot, 0.88, 0.95), 0.85), green, (0.085, 0.045, 0.016, 1))
    green = p.mix(p.step(p.number("rib"), 0.12, 0.0, 0, 0.12), green, (0.17, 0.24, 0.06, 1))
    green = p.mix(p.step(p.number("out"), 0.95, 1.0), green, (0.16, 0.06, 0.02, 1))
    p.put(green, p.body.inputs["Base Color"])
    p.put(p.ramp(blotch, (0.3, 0.16), (0.7, 0.42)), p.body.inputs["Roughness"])
    p.put(p.bump(p.sum("ADD", blotch, p.number("rib")), 0.05, 0.25), p.body.inputs["Normal"])
    return p.m


def petal_paint():
    p = s.Paint("petal")
    vary = p.node("ShaderNodeObjectInfo").outputs["Random"]
    pale, deep = p.mix(p.step(vary, 0.45, 0.55), (0.86, 0.84, 0.80, 1), (0.83, 0.42, 0.55, 1)), p.mix(p.step(vary, 0.45, 0.55), (0.82, 0.72, 0.62, 1), (0.70, 0.12, 0.28, 1))
    white = p.mix(p.step(p.number("out"), 0.75, 0.0), pale, deep)
    front = p.node("ShaderNodeBsdfPrincipled", white)
    front.inputs["Roughness"].default_value = 0.5
    p.put(p.node("ShaderNodeMixShader", 0.4, front.outputs[0], p.node("ShaderNodeBsdfTranslucent", white).outputs[0]).outputs[0], p.out.inputs[0])
    return p.m


def lily_flower(r, name, night, petal, heart):
    """Four rings of pointed petals round a heart of yellow threads."""
    verts, faces, tone, which = [], [], [], []

    def strip(turn, open_, long, broad, cup, mat):
        q, u = np.meshgrid(np.linspace(0, 1, 9), np.linspace(-1, 1, 5), indexing="ij")
        half_ = broad * np.sin(np.pi * np.clip(q * 0.86 + 0.12, 0, 1)) ** 0.8 * (1 - q**6)
        bend = open_ - cup * q
        out_ = long * np.cumsum(np.cos(bend), 0) / 9
        up = long * np.cumsum(np.sin(bend), 0) / 9 + 0.22 * half_ * u**2
        across = half_ * u
        base = len(verts)
        verts.extend(np.stack([np.cos(turn) * out_ - np.sin(turn) * across, np.sin(turn) * out_ + np.cos(turn) * across, up + 0.02], -1).reshape(-1, 3))
        tone.extend(q.ravel())
        for i in range(8):
            for j in range(4):
                k = base + i * 5 + j
                faces.append((k, k + 1, k + 6, k + 5))
                which.append(mat)

    bud = r.choice([0.0, 0.1, 0.25, 0.8], p=[0.4, 0.3, 0.2, 0.1])  # drawn in both lights, or the evening's lilies lie elsewhere
    shut = 0.75 if night else bud  # at night they close; some are still buds
    for ring, (n, open_, long) in enumerate(((7, 0.25, 0.072), (8, 0.62, 0.068), (8, 0.95, 0.058), (7, 1.2, 0.046))):
        for k in range(n):
            strip(math.tau * (k + 0.5 * (ring % 2)) / n + r.normal(0, 0.07), min(open_ + shut, 1.5) + r.normal(0, 0.06), long * r.uniform(0.92, 1.06), 0.0145, -0.25, 0)
    for k in range(46):
        strip(r.uniform(0, math.tau), r.uniform(0.75, 1.45), r.uniform(0.018, 0.030), 0.0013, -0.3, 1)
    o = kit.mesh(name, np.array(verts), np.array(faces))
    bpy.context.scene.collection.objects.unlink(o)
    o.data.attributes.new("out", "FLOAT", "POINT").data.foreach_set("value", np.array(tone, "f4"))
    o.data.materials.append(petal)
    o.data.materials.append(heart)
    o.data.polygons.foreach_set("material_index", np.array(which, "i4"))
    o.data.polygons.foreach_set("use_smooth", np.ones(len(which), bool))
    return o


class Lilies:
    """Water lilies, leaves and flowers, on a pond whose edge `outside` knows (below 0: in the water)."""

    def __init__(self, night, outside, seed=14):
        self.r, self.outside, self.at, self.wide = np.random.default_rng(seed), outside, [], []
        heart = s.Paint("heart")
        heart.body.inputs["Base Color"].default_value, heart.body.inputs["Roughness"].default_value = (0.85, 0.42, 0.02, 1), 0.6
        pad, petal = pad_paint(), petal_paint()
        self.pads = [lily_leaf(self.r, f"pad-{k}", pad) for k in range(24)]
        self.flowers = [lily_flower(self.r, f"flower-{k}", night, petal, heart.m) for k in range(12)]

    def rafts(self, places, flowers=0.085):
        """Rafts of them (x, y, half as wide, half as deep, how many tries): each leaf finds its own room."""
        r = self.r
        for cx, cy, rx, ry, n in places:
            for _ in range(n):
                x, y = cx + r.normal(0, 0.5) * rx, cy + r.normal(0, 0.5) * ry
                size = 0.030 + 0.145 * r.uniform() ** 1.5
                if self.outside(np.array(x), np.array(y)) >= -0.25 or any((x - q[0]) ** 2 + (y - q[1]) ** 2 <= (0.60 * (size + w)) ** 2 for q, w in zip(self.at, self.wide)):
                    continue
                self.at.append((x, y))
                self.wide.append(size)
                o = s.link(self.pads[len(self.at) % 24].copy())
                o.location, o.scale, o.rotation_euler = (x, y, 0.006 + 0.020 * r.uniform()), (size,) * 3, (*r.normal(0, 0.035, 2), r.uniform(0, math.tau))
                if r.uniform() < flowers:  # its flower stands beside it
                    f, way = s.link(self.flowers[r.integers(12)].copy()), r.uniform(0, math.tau)
                    f.location = (x + math.cos(way) * size, y + math.sin(way) * size, r.uniform(0.0, 0.05))
                    f.scale, f.rotation_euler = (r.uniform(0.85, 1.25),) * 3, (*r.normal(0, 0.16, 2), r.uniform(0, math.tau))
        print("lily leaves", len(self.at), flush=True)
