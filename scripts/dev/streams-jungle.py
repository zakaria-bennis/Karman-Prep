"""What a rainforest needs and nobody has scanned: tree ferns, hanging roots and vines, put together from scans.

A tree fern is a rough dark trunk with a scanned fern's crown on it, and last year's fronds hanging brown below.
"""
import importlib
import math

import bpy
import numpy as np

s = importlib.import_module("streams-kit")
kit, rng, smooth = s.kit, s.rng, s.smooth
FERNS = [f"fern_02_{k}" for k in "abcd"]


def tube(name, line, thick, sides=9, rough=0.0, seed=0, lobes=1.0):
    """A round stem along `line` (n x 3), `thick` at each point; `lobes` (n x sides): how far from round it is."""
    line, thick = np.asarray(line, float), np.asarray(thick, float)
    way = np.gradient(line, axis=0)
    way /= np.linalg.norm(way, axis=1, keepdims=True) + 1e-9
    side = np.cross(way, [0.31, 0.95, 0.05])
    side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
    other = np.cross(way, side)
    a = np.linspace(0, math.tau, sides, endpoint=False)
    r = thick[:, None] * (1 + rough * np.random.default_rng(seed).normal(size=(len(line), sides))) * lobes
    verts = line[:, None] + r[..., None] * (np.cos(a)[None, :, None] * side[:, None] + np.sin(a)[None, :, None] * other[:, None])
    i, j = np.meshgrid(np.arange(len(line) - 1), np.arange(sides), indexing="ij")
    k = lambda i, j: i * sides + j % sides  # noqa: E731
    faces = np.stack([k(i, j), k(i, j + 1), k(i + 1, j + 1), k(i + 1, j)], -1).reshape(-1, 4)
    o = kit.mesh(name, verts.reshape(-1, 3), faces)
    o.data.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    return o


def bark(name, tone=(0.075, 0.052, 0.036), moss=0.0):
    p = s.Paint(name)
    p.put(p.mix(0.35, (*tone, 1), p.tone(p.scan("bark_brown_02", "diff", 0.5, 0.0, True), 0.6, 0.30)), p.body.inputs["Base Color"])
    p.body.inputs["Roughness"].default_value = 0.85
    p.put(p.bump(p.scan("bark_brown_02", "disp", 0.5, 0.0, True), 0.03, 1.0), p.body.inputs["Normal"])
    if moss:
        s.mossy(p, moss, metres=0.4, tint=(0.75, 0.75, 0.45), wander=2.5)
    return p.m


class TreeFerns:
    def __init__(self):
        self.green = s.leaves(s.tinted(kit.grab("fern_02", FERNS), (0.70, 0.90), (0.65, 1.0), (0.465, 0.492)))
        self.brown = s.leaves(s.tinted(kit.grab("fern_02", FERNS[:2]), 0.7, 0.55, 0.40))
        self.bark = bark("tree fern", (0.030, 0.020, 0.013), 0.36)

    def at(self, x, y, z, tall, crown=2.0, lean=(0.0, 0.0), seed=0):
        """One of them, its foot at x, y, z. `crown`: how large its fronds are beside the scanned fern's."""
        r = np.random.default_rng(1000 + seed)
        t = np.linspace(0, 1, 60)
        line = np.stack([x + lean[0] * tall * t**1.6, y + lean[1] * tall * t**1.6, z + tall * t], -1)
        thick = 0.085 * (1 + 0.9 * np.exp(-t * tall / 0.35)) + 0.012 * np.sin(t * tall * 42)  # rings where fronds once sat
        tube("trunk", line, thick, 22, 0.10, seed).data.materials.append(self.bark)
        for k in range(3):
            o = s.link(self.green[(seed + k) % 4].copy())
            o.location, o.scale = line[-1] + [0, 0, -0.03 + 0.03 * k], (crown * r.uniform(0.85, 1.1),) * 3
            o.rotation_euler = (*r.normal(0, 0.14, 2), r.uniform(0, math.tau))
        for k in range(2):  # the dead ones hang down against the trunk
            o = s.link(self.brown[k].copy())
            o.location, o.scale = line[-3] + [0, 0, -0.02], (crown * 0.62,) * 3
            o.rotation_euler = (math.pi + r.normal(0, 0.12), r.normal(0, 0.12), r.uniform(0, math.tau))


def hanging(name, tops, low, high, material, leaves=None, thick=0.006, seed=5):
    """Roots or vines let down from `tops` (n x 3), each a little bent, some with small leaves along them."""
    r = np.random.default_rng(seed)
    spots = []
    for k, top in enumerate(tops):
        long, n = r.uniform(low, high), 40
        t = np.linspace(0, 1, n)
        sway = np.cumsum(r.normal(0, 0.010, (n, 2)), 0) * long * 0.35
        line = np.column_stack([top[0] + sway[:, 0], top[1] + sway[:, 1], top[2] - long * t])
        tube(f"{name} {k}", line, thick * r.uniform(0.5, 1.6) * (1 - 0.5 * t), 5).data.materials.append(material)
        if leaves and r.uniform() < 0.6:
            pick = r.integers(2, n, int(long * 26))
            spots.append(line[pick] + r.normal(0, 0.02, (len(pick), 3)))
    if spots:
        q = np.concatenate(spots)
        s.plant(name + " leaves", leaves, q[:, 0], q[:, 1], q[:, 2], 0.5, 1.1, None, 1.0)


def palm_paint(name, green, dry=0.0):
    """A palm's leaflet: leathery, shining a little, the light coming through it."""
    p = s.Paint(name)
    vary = p.node("ShaderNodeAttribute", attribute_name="own").outputs["Fac"]
    colour = p.mix(vary, (*[c * 0.62 for c in green], 1), (*[c * 1.35 for c in green], 1))
    front = p.node("ShaderNodeBsdfPrincipled", colour)
    front.inputs["Roughness"].default_value = 0.36 + 0.4 * dry
    p.put(p.node("ShaderNodeMixShader", 0.30, front.outputs[0], p.node("ShaderNodeBsdfTranslucent", p.tone(colour, 1.1, 1.5)).outputs[0]).outputs[0], p.out.inputs[0])
    return p.m


class Palms:
    """Coconut palms: a ringed trunk, some twenty arching fronds of long hanging leaflets, the lowest ones dry."""

    def __init__(self, kinds=4, seed=77):
        self.r = np.random.default_rng(seed)
        self.bark = bark("palm", (0.13, 0.11, 0.09), 0.12)
        self.crowns = [self.crown(k) for k in range(kinds)]

    def crown(self, k):
        r, quads, own, dry, stems = self.r, [], [], [], []
        n = 23
        for i in range(n):
            t = i / (n - 1)  # 0: the youngest, nearly upright; 1: the oldest, hanging
            turn, rise, long = i * 2.4 + r.normal(0, 0.12), 1.35 - 2.0 * t**1.2 + r.normal(0, 0.08), r.uniform(3.9, 4.8) * (0.72 + 0.28 * min(1, t * 4))
            u = np.linspace(0, 1, 60)
            bend = rise - (1.15 + 0.35 * r.uniform()) * u**1.4  # heavier toward its tip
            out_, up = np.cumsum(np.cos(bend)) * long / 60, np.cumsum(np.sin(bend)) * long / 60
            away, side = np.array([np.cos(turn), np.sin(turn), 0]), np.array([-np.sin(turn), np.cos(turn), 0])
            line = out_[:, None] * away + up[:, None] * [0, 0, 1] + (0.25 * u**2 * r.normal())[:, None] * side
            stems.append((line, 0.022 * (1 - 0.85 * u) + 0.002))
            way = np.gradient(line, axis=0)
            way /= np.linalg.norm(way, axis=1, keepdims=True)
            m = 88
            for hand in (-1, 1):
                at = np.linspace(0.10, 0.995, m) + r.normal(0, 0.002, m)
                a, w = (np.stack([np.interp(at, u, q[:, j]) for j in range(3)], -1) for q in (line, way))
                size = 0.78 * np.sin(np.pi * np.clip(at * 0.86 + 0.12, 0, 1)) ** 0.7 * r.uniform(0.85, 1.1, m)
                fwd = 0.45 + 0.5 * at + r.normal(0, 0.06, m)
                head = side * hand * np.cos(fwd)[:, None] + w * np.sin(fwd)[:, None] + np.array([0, 0, 1]) * (0.22 - 0.25 * t + r.normal(0, 0.07, m))[:, None]
                head /= np.linalg.norm(head, axis=1, keepdims=True)
                flat = np.cross(head, np.cross(w, head))
                flat /= np.linalg.norm(flat, axis=1, keepdims=True) + 1e-9
                sag = np.array([0, 0, -1.0]) * (size * r.uniform(0.25, 0.75, m))[:, None]
                p0, p1, p2 = a, a + head * size[:, None] * 0.5 + sag * 0.22, a + head * size[:, None] * 0.92 + sag
                b = 0.022 * r.uniform(0.8, 1.2, m)[:, None]
                quads += [np.stack([p0 - flat * b * 0.6, p0 + flat * b * 0.6, p1 + flat * b, p1 - flat * b], 1), np.stack([p1 - flat * b, p1 + flat * b, p2 + flat * b * 0.12, p2 - flat * b * 0.12], 1)]
                shade = r.uniform(0, 1, m) * 0.6 + r.uniform(0, 0.4)
                own += [shade, shade]
                dry += [np.full(m, i >= n - 2)] * 2
        quads, own, dry = np.concatenate(quads), np.concatenate(own), np.concatenate(dry)
        parts = []
        for name, which, colour in (("green", ~dry, (0.072, 0.105, 0.018)), ("dry", dry, (0.120, 0.092, 0.058))):
            q = quads[which]
            o = kit.mesh(f"palm {name} {k}", q.reshape(-1, 3), np.arange(len(q) * 4).reshape(-1, 4))
            o.data.attributes.new("own", "FLOAT", "POINT").data.foreach_set("value", np.repeat(own[which], 4).astype("f4"))
            o.data.materials.append(palm_paint(f"palm {name}", colour, name == "dry"))
            parts.append(o)
        for line, thick in stems:
            o = tube("palm stem", line, thick, 5)
            o.data.materials.append(parts[0].data.materials[0])
            parts.append(o)
        for o in parts:
            o.pass_index = 7
            bpy.context.scene.collection.objects.unlink(o)
        return parts

    def at(self, x, y, z, tall, lean=(0.0, 0.0), size=1.0, seed=0):
        r = np.random.default_rng(3000 + seed)
        t = np.linspace(0, 1, 120)
        curve = t**0.75  # it leans most at its foot and then grows up straight
        line = np.stack([x + lean[0] * tall * curve + 0.05 * np.sin(t * 5 + seed), y + lean[1] * tall * curve, z + tall * t], -1)
        thick = 0.125 * (1 + 0.9 * np.exp(-t * tall / 0.5) - 0.25 * t) + 0.006 * np.sin(t * tall * 50)
        tube("palm trunk", line, thick, 18, 0.03, seed).data.materials.append(self.bark)
        turn, tip = r.uniform(0, math.tau), r.normal(0, 0.08, 2)
        for part in self.crowns[seed % len(self.crowns)]:
            o = s.link(part.copy())
            o.location, o.scale, o.rotation_euler = line[-1], (size,) * 3, (*tip, turn)
