"""The lily bridge: a small old wooden bridge over a pond full of water lilies, between weeping willows, in June.

    python scripts/dev/lily-bridge-scene.py <day|night> <out.exr> <width> <height> <samples>

The bridge, the lilies and the willows' hanging branches are our own, built here and in streams-still.py out of scanned
wood and bark; every other plant is a scan.

Two pictures a light: the scene without the willow strands that hang before the bridge, and those strands alone on nothing
(<out>-front.exr). On the page they sway in front of the wood, which stays still (scripts/dev/lily-bridge-front.py). The water
is nearly a mirror: the ripples that cross it are the page's own, so they travel.
"""
import importlib
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
s, still, j_ = (importlib.import_module(f"streams-{k}") for k in ("kit", "still", "jungle"))
kit, rng, smooth = s.kit, s.rng, s.smooth

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
EYE, PITCH, HALF, SUN = 1.45, -2.0, 30.0, 68
kit.start()
fine = 1.0 if width > 1200 else 0.6
big, mid, small = s.Wander(11, 1), s.Wander(3.2, 2), s.Wander(0.9, 3)


# ---- the pond: wide in front, drawn in where the bridge crosses it, and on into the green behind
BY, X0, X1, RISE = 13.5, -4.9, 5.5, 1.15


def landing(x, y):
    """1 where the bank is built out to carry an end of the bridge."""
    x, y = x + 0.45 * mid(x + 40, y) + 0.12 * small(x, y + 9), y + 0.5 * mid(x, y + 40)
    return np.exp(-(((y - BY) / 2.4) ** 2)) * (smooth(X1 - 2.2, X1 - 0.3, x) + smooth(X0 + 2.2, X0 + 0.3, x))


def outside(x, y):
    """How far a point is beyond the water's edge (below 0: in the water)."""
    half = 4.6 - 1.5 * np.exp(-(((y - 13.5) / 3.2) ** 2)) + 0.06 * y + 1.2 * smooth(16, 24, y)
    d = np.maximum(np.abs(x - 0.35 - 0.8 * np.sin(y / 7.5)) - half, y - 34 - 3 * np.sin(x / 6))
    d = np.maximum(d, 1.9 - y) + 0.42 * mid(x, y) + 0.14 * small(x, y)
    return d + landing(x, y) * np.maximum(0, 1.3 - d)


def ground(x, y):
    d = outside(x, y)
    return 0.09 * landing(x, y) - 1.1 * smooth(0.4, -2.2, d) - 0.10 + 0.34 * smooth(-0.4, 1.4, d) + 0.05 * small(x, y) + 0.10 * np.clip(d - 1, 0, 6) + 0.35 * smooth(3, 26, d) * (1 + big(x, y)) + 7 * smooth(24, 90, d)


mud = s.height_picture("brown_mud_02")
x, y = s.view_grid(1.0, 220, int(800 * fine), int(1000 * fine), 0.85, 3)
z = ground(x, y) + (s.lay(mud, x, y, 1.9) - 0.5) * 0.04 * smooth(50, 12, y)
land = s.sheet("land", x, y, z, [("wild", 0.5 * big(x, y + 9) + 0.5 * mid(x + 7, y))])
p = s.Paint("land")
grassy = p.mix(1.0, p.mix(p.step(p.number("wild"), -0.6, 0.8), p.scan("leafy_grass", "diff", 2.2), p.scan("leafy_grass", "diff", 1.1)), (0.17, 0.23, 0.085, 1), "MULTIPLY")
p.put(p.mix(p.step(p.height, 0.0, 0.14), p.tone(p.scan("brown_mud_02", "diff", 1.9), 0.9, 0.35), grassy), p.body.inputs["Base Color"])
p.body.inputs["Roughness"].default_value = 0.9
gy, gx = np.meshgrid(np.arange(0, 45, 0.25), np.arange(-20, 20, 0.25), indexing="ij")
level = s.Map("water", (np.zeros_like(gx), np.zeros_like(gx), np.maximum(0, -ground(gx, gy)), np.zeros_like(gx)), -20, 0, 0.25)
s.wetted(p, level, (0.36, 0.42, 0.16), 0.35)
land.data.materials.append(p.m)
still.pond(EYE, 0.70, level, far=48, n=int(1500 * fine), steep=0.0005, calm=0.3)
lilies = still.Lilies(light == "night", outside)
lilies.rafts(((-1.9, 4.6, 1.5, 0.9, 420), (1.9, 6.2, 1.7, 1.2, 560), (-2.2, 8.6, 1.8, 1.4, 560), (2.4, 10.6, 1.4, 1.4, 460), (-0.7, 11.8, 1.3, 1.0, 260), (0.9, 17.5, 2.6, 1.8, 480), (-1.6, 23.0, 3.0, 2.4, 480), (0.4, 3.4, 0.7, 0.3, 40)), 0.12)


# ---- the bridge: two bowed beams, boards across them, posts and a double rail, all gray with age and mossy on top
def aged(name, tone, moss):
    q = s.Paint(name)
    vary = q.node("ShaderNodeObjectInfo").outputs["Random"]
    lie = q.node("ShaderNodeAttribute", attribute_name="grain").outputs["Vector"]  # the grain runs along each piece

    def scan(what):
        n = q.node("ShaderNodeTexImage", lie, image=bpy.data.images.load(s.scan_file("medieval_wood", what), check_existing=True))
        n.image.colorspace_settings.name = "sRGB" if what == "diff" else "Non-Color"
        return n.outputs[0]

    wood = q.tone(scan("diff"), 0.55, q.sum("ADD", tone, q.sum("MULTIPLY", vary, 0.35)))
    q.put(q.mix(1.0, wood, (0.92, 0.97, 0.86, 1), "MULTIPLY"), q.body.inputs["Base Color"])
    q.body.inputs["Roughness"].default_value = 0.85
    q.put(q.bump(scan("disp"), 0.012, 1.0), q.body.inputs["Normal"])
    s.mossy(q, moss, "leafy_grass", metres=0.3, tint=(0.8, 0.8, 0.5), wander=3.0)
    return q.m


BOARDS, FRAME = aged("boards", 0.55, 0.16), aged("frame", 0.50, 0.24)


def bow(x):
    """The deck's height at x."""
    t = (x - X0) / (X1 - X0) * 2 - 1
    return 0.42 + RISE * (1 - t**2)


def timber(name, a, b, wide, tall, material, seed):
    """A squared piece of wood from a to b, its edges worn round and nothing about it quite straight."""
    r = np.random.default_rng(seed)
    a, b = np.array(a, float), np.array(b, float)
    way = (b - a) / np.linalg.norm(b - a)
    side = np.cross(way, [0, 0, 1.0]) if abs(way[2]) < 0.9 else np.array([1.0, 0, 0])
    side /= np.linalg.norm(side)
    up = np.cross(side, way)
    n, corner = 9, [(-1, -0.7), (-0.7, -1), (0.7, -1), (1, -0.7), (1, 0.7), (0.7, 1), (-0.7, 1), (-1, 0.7)]
    verts, lie, start = [], [], r.uniform(0, 9, 2)
    around = np.array([0, 0.05, 0.5, 0.55, 1, 1.05, 1.5, 1.55]) * (wide + tall)  # the way round the piece, from corner to corner
    warp = np.cumsum(r.normal(0, 0.0016, (n, 2)), 0)
    for i, t in enumerate(np.linspace(0, 1, n)):
        lie += [(start[0] + g / 0.9, start[1] + t * np.linalg.norm(b - a) / 0.9, 0) for g in around]
        for u, v in corner:
            verts.append(a + (b - a) * t + side * (u * wide / 2 + warp[i, 0] + r.normal(0, 0.0007)) + up * (v * tall / 2 + warp[i, 1] + r.normal(0, 0.0007)))
    faces = [(i * 8 + j, i * 8 + (j + 1) % 8, i * 8 + 8 + (j + 1) % 8, i * 8 + 8 + j) for i in range(n - 1) for j in range(8)]
    base = kit.mesh(name, np.array(verts), np.array(faces))
    ends = [*range(8), *range(8 * n - 8, 8 * n)]
    caps = kit.mesh(name + " ends", np.array(verts)[ends], np.array([(0, 1, 2, 3), (0, 3, 4, 7), (7, 4, 5, 6), (11, 10, 9, 8), (15, 12, 11, 8), (14, 13, 12, 15)]))
    for o, g in ((base, lie), (caps, np.array(verts)[ends] / 0.9)):
        o.data.attributes.new("grain", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.array(g, "f4").ravel())
        o.data.materials.append(material)
        o.pass_index = 6


for k, x in enumerate(np.arange(X0, X1, 0.152)):  # the boards, each a little longer or shorter than the next
    z = bow(x + 0.07) + rng.normal(0, 0.004)
    timber(f"board {k}", (x + 0.07 + rng.normal(0, 0.004), BY - 0.72 + rng.normal(0, 0.012), z), (x + 0.07 + rng.normal(0, 0.004), BY + 0.72 + rng.normal(0, 0.012), z + rng.normal(0, 0.005)), 0.138, 0.036, BOARDS, k)
spans = np.linspace(X0 - 0.1, X1 + 0.1, 19)
for side_ in (-0.62, 0.62):
    for a, b in zip(spans[:-1], spans[1:]):
        timber("beam", (a - 0.02, BY + side_, bow(a) - 0.13), (b + 0.02, BY + side_, bow(b) - 0.13), 0.13, 0.21, FRAME, int(a * 31 + 900))
    posts = np.linspace(X0 + 0.15, X1 - 0.15, 8)
    for a, b in zip(posts[:-1], posts[1:]):  # each rail runs from post to post
        for up_, thick in ((0.94, 0.085), (0.50, 0.060)):
            timber("rail", (a - 0.02, BY + side_ * 1.06, bow(a) + up_), (b + 0.02, BY + side_ * 1.06, bow(b) + up_), thick * 0.8, thick, FRAME, int(a * 37 + up_ * 90 + 2000))
    for k, x in enumerate(posts):
        timber("post", (x, BY + side_ * 1.06, bow(x) - 0.16), (x + rng.normal(0, 0.006), BY + side_ * 1.06 + rng.normal(0, 0.006), bow(x) + 1.03), 0.092, 0.092, FRAME, 3000 + k)
# paper lanterns under the near rail, one in most of its bays; at dusk they burn
q = s.Paint("paper")
q.put(q.node("ShaderNodeMixShader", 0.55, q.node("ShaderNodeBsdfDiffuse", (0.80, 0.74, 0.60, 1)).outputs[0], q.node("ShaderNodeBsdfTranslucent", (0.86, 0.74, 0.52, 1)).outputs[0]).outputs[0], q.out.inputs[0])
if light == "night":  # brightest round the flame, low in the lantern
    glow = q.node("ShaderNodeEmission", (1.0, 0.37, 0.075, 1), q.sum("MULTIPLY", q.number("flame"), 3.2))
    q.put(glow.outputs[0], q.out.inputs[0])
for k, bay in enumerate((0, 1, 2, 4, 5, 6)):
    x, r = float(posts[bay : bay + 2].mean()) + rng.normal(0, 0.05), 0.105 * (1 + 0.12 * math.sin(k * 5))
    a, t = np.meshgrid(np.linspace(0, math.tau, 41), np.linspace(0, 1, 61), indexing="ij")
    wide_ = r * (0.42 + 0.58 * np.sin(np.pi * t) ** 0.55) * (1 + 0.022 * np.cos(t * math.tau * 11))
    middle_ = bow(x) + 0.94 - 0.085 - 0.03 - r * 1.15
    o = s.sheet("lantern", x + wide_ * np.cos(a), BY - 0.657 + wide_ * np.sin(a), middle_ + r * 1.15 * (2 * t - 1), [("flame", 0.35 + 0.95 * np.exp(-(((t - 0.40) / 0.30) ** 2)))])
    o.data.materials.append(q.m)
    o.pass_index = 6
    if light == "night":  # the candle itself, which lights the wood, the leaves and the lilies
        o.visible_shadow = False
        flame = bpy.data.lights.new("candle", "POINT")
        flame.energy, flame.color, flame.shadow_soft_size = 7.0, (1.0, 0.42, 0.12), 0.07
        s.link(bpy.data.objects.new("candle", flame)).location = (x, BY - 0.657, middle_)
    timber("cord", (x, BY - 0.657, middle_ + r * 1.1), (x, BY - 0.657, bow(x) + 0.94), 0.006, 0.006, FRAME, 5000 + k)
for x in (X0 + 2.4, X1 - 2.4):  # and the piles it stands on
    for side_ in (-0.55, 0.55):
        timber("pile", (x, BY + side_, -1.0), (x, BY + side_, bow(x) - 0.2), 0.15, 0.15, FRAME, int(x * 11) + 4000)


# ---- weeping willows: bark that is scanned, branches let down to the water
def willow_leaves():
    """One narrow leaf, pale beneath, the light coming through it."""
    q = s.Paint("willow leaf")
    vary = q.node("ShaderNodeAttribute", attribute_name="own").outputs["Fac"]
    green = q.mix(vary, (0.075, 0.150, 0.026, 1), (0.185, 0.255, 0.050, 1))
    green = q.mix(q.step(vary, 0.90, 0.97, 0, 0.8), green, (0.36, 0.27, 0.05, 1))  # a few have turned already
    front = q.node("ShaderNodeBsdfPrincipled", green)
    front.inputs["Roughness"].default_value = 0.42
    q.put(q.node("ShaderNodeMixShader", 0.45, front.outputs[0], q.node("ShaderNodeBsdfTranslucent", q.tone(green, 1.1, 1.5)).outputs[0]).outputs[0], q.out.inputs[0])
    return q.m


LEAF, TWIG = willow_leaves(), j_.bark("twig", (0.16, 0.13, 0.04))
q = s.Paint("willow bark")
q.put(q.tone(q.scan("bark_willow", "diff", 1.7, 0.0, True), 0.7, 0.6), q.body.inputs["Base Color"])
q.put(q.bump(q.scan("bark_willow", "disp", 1.7, 0.0, True), 0.09, 1.0), q.body.inputs["Normal"])
s.mossy(q, 0.36, "leafy_grass", tint=(0.8, 0.8, 0.5))
BARK = q.m


FRONT = []  # what hangs between us and the bridge


def before(curve):
    """Whether a strand crosses the bridge as we see it."""
    x, y, z = curve.T
    far = BY - 0.66
    k = far / np.maximum(y, 1.0)
    on = (x * k > X0 - 0.4) & (x * k < X1 + 0.4)
    z = EYE + (z - EYE) * k
    return bool(np.any(on & (y < far - 0.05) & (z > bow(x * k) - 0.45) & (z < bow(x * k) + 1.2)))


def willow(x, y, tall, reach, strands, seed, low=0.25):
    """`reach`: how far its crown spreads; `low`: how high above the water its longest branches end."""
    r, foot = np.random.default_rng(seed), float(ground(np.array(x), np.array(y)))
    t = np.linspace(0, 1, 30)
    lean = r.normal(0, 0.10, 2)
    trunk = np.stack([x + lean[0] * tall * t**1.5, y + lean[1] * tall * t**1.5, foot - 0.2 + tall * 0.62 * t], -1)
    t, trunk = np.linspace(0, 1, 90), np.stack([np.interp(np.linspace(0, 1, 90), t, trunk[:, j]) for j in range(3)], -1)
    round_ = np.linspace(0, math.tau, 64, endpoint=False)
    # old wood is never round: ridges that wander up it, burrs, and roots that spread at its foot
    lobes = 1 + 0.07 * np.sin(4 * round_ + 5 * t[:, None] + seed) + 0.045 * np.sin(9 * round_ - 9 * t[:, None]) + 0.03 * np.sin(17 * round_ + 14 * t[:, None])
    lobes += 0.30 * np.exp(-t * 16)[:, None] * np.maximum(0, np.sin(3 * round_ + seed)) ** 1.5
    for _ in range(7):
        at, side, big_ = r.uniform(0.1, 0.9), r.uniform(0, math.tau), r.uniform(0.05, 0.14)
        lobes += big_ * np.exp(-(((t[:, None] - at) / 0.05) ** 2) - (np.angle(np.exp(1j * (round_ - side))) / 0.4) ** 2)
    j_.tube("willow", trunk, reach * 0.080 * (1 + 0.8 * np.exp(-t * 9)) * (1 - 0.35 * t), 64, 0.012, seed, lobes).data.materials.append(BARK)
    trunk = trunk[::3]
    limbs = []
    for k in range(9):  # limbs that rise, spread and bend over
        a, u = math.tau * (k + r.uniform(-0.3, 0.3)) / 9, np.linspace(0, 1, 24)
        far_, high = reach * r.uniform(0.65, 1.0), tall * r.uniform(0.30, 0.42)
        start = trunk[r.integers(18, 30)]
        line = start + np.stack([np.cos(a) * far_ * u, np.sin(a) * far_ * u, high * np.sin(u * 2.1)], -1) + np.cumsum(r.normal(0, 0.012 * reach / 4, (24, 3)), 0)
        j_.tube("limb", line, reach * 0.030 * (1 - 0.88 * u) + 0.006, 10, 0.03, seed + k).data.materials.append(BARK)
        limbs.append(line)
    cards, own, rods, front, rod_front = [], [], [], [], []
    for k in range(strands):
        # one hanging branch in nine comes from a limb; the others part from it on the way down, and hang about it
        if k % 9 == 0:
            line = limbs[r.integers(9)]
            root = line[int(23 * r.uniform(0.25, 1.0) ** 0.7)] + r.normal(0, 0.05 * reach / 4, 3)
            long = max(0.6, min(root[2] - low - r.exponential(0.7), tall * 0.8) * r.uniform(0.45, 1.0))
            mother, spread_, family = None, 0.35, r.uniform()
        else:
            q = int(25 * r.uniform(0.05, 0.75))
            mother = main[q]
            root, long, spread_ = mother, max(0.35, (mother[2] - max(low, main[-1][2])) * r.uniform(0.45, 1.1)), r.uniform(0.05, 0.24)
        v = np.linspace(0, 1, 26)
        out_ = root[:2] - [x, y]
        out_ = out_ / (np.linalg.norm(out_) + 1e-6)
        if mother is not None:
            turn = r.uniform(0, math.tau)
            out_ = np.array([math.cos(turn), math.sin(turn)])
        curve = np.column_stack([root[0] + out_[0] * spread_ * np.sin(v * 1.5), root[1] + out_[1] * spread_ * np.sin(v * 1.5), root[2] + 0.10 * np.sin(v * 3) * (mother is None) - long * v**1.15])
        curve[:, :2] += np.cumsum(r.normal(0, 0.007, (26, 2)), 0)
        if mother is None:
            main = curve
        if k % 9 < 4:  # its stem: a thin three-sided rod, all of them one mesh
            thin = (0.0045 if mother is None else 0.0026) * (1 - 0.6 * v)
            rod_front.append(before(curve))
            rods.append(np.stack([curve + thin[:, None] * [math.cos(w), math.sin(w), 0] for w in (0.3, 2.4, 4.5)], 1))
        n = int(long * r.uniform(18, 52))
        w = r.beta(1.5, 0.9, n) * 25  # bare above, thick toward the tips
        base = np.stack([np.interp(w, np.arange(26), curve[:, i]) for i in range(3)], -1)
        a = r.uniform(0, math.tau, n)
        tip = np.stack([np.cos(a) * 0.45, np.sin(a) * 0.45, np.full(n, -0.85)], -1) + r.normal(0, 0.18, (n, 3))
        tip *= (r.uniform(0.040, 0.125, n) / np.linalg.norm(tip, axis=1))[:, None]
        flat = np.cross(tip, r.normal(size=(n, 3)))
        flat *= r.uniform(0.0045, 0.0085, (n, 1)) / (np.linalg.norm(flat, axis=1, keepdims=True) + 1e-9)
        cards.append(np.stack([base, base + tip * 0.4 + flat, base + tip, base + tip * 0.4 - flat], 1))
        own.append(r.uniform(0, 1, n) * 0.42 + family * 0.38 + r.uniform(0, 0.20))
        front.append(np.full(n, before(curve)))
    cards, own = np.concatenate(cards), np.concatenate(own)
    front, rods, rod_front = np.concatenate(front), np.array(rods), np.array(rod_front)
    for near in (False, True):
        some, leaf, tint = rods[rod_front == near], cards[front == near], own[front == near]
        if not len(leaf):
            continue
        a, b, c = np.meshgrid(np.arange(len(some)), np.arange(25), np.arange(3), indexing="ij")
        at = lambda i, j, k: (i * 26 + j) * 3 + k % 3  # noqa: E731
        stems = kit.mesh("willow twigs", some.reshape(-1, 3), np.stack([at(a, b, c), at(a, b, c + 1), at(a, b + 1, c + 1), at(a, b + 1, c)], -1).reshape(-1, 4))
        stems.data.materials.append(TWIG)
        o = kit.mesh("willow crown", leaf.reshape(-1, 3), np.arange(len(leaf) * 4).reshape(-1, 4))
        o.data.attributes.new("own", "FLOAT", "POINT").data.foreach_set("value", np.repeat(tint, 4).astype("f4"))
        o.data.materials.append(LEAF)
        s.leaves([stems, o])
        if near:
            FRONT.extend([stems, o])
    print("willow leaves", len(cards), "before the bridge", int(front.sum()), flush=True)


willow(-6.6, 9.6, 8.6, 4.6, 1500, 3)
willow(7.6, 17.0, 9.6, 5.0, 1500, 5)
willow(-7.8, 21.5, 9.0, 4.8, 1100, 8)
willow(5.6, 39.0, 9.5, 5.2, 900, 11)

# ---- duckweed: thousands of green specks that gather along the banks and between the lilies
specks = s.Paint("duckweed")
vary = specks.node("ShaderNodeObjectInfo").outputs["Random"]
specks.put(specks.mix(vary, (0.10, 0.17, 0.02, 1), (0.21, 0.27, 0.05, 1)), specks.body.inputs["Base Color"])
specks.body.inputs["Roughness"].default_value = 0.4
mats, six = [], np.linspace(0, math.tau, 6, endpoint=False)
for k in range(8):
    at, wide_ = rng.normal(0, 0.055, (55, 2)), rng.uniform(0.0014, 0.0034, 55)
    verts = np.concatenate([np.column_stack([a[0] + b * np.cos(six), a[1] + b * np.sin(six), np.full(6, 0.0075 + 0.001 * (j % 3))]) for j, (a, b) in enumerate(zip(at, wide_))])
    o = kit.mesh(f"duckweed {k}", verts, np.arange(55 * 6).reshape(-1, 6))
    o.data.materials.append(specks.m)
    bpy.context.scene.collection.objects.unlink(o)
    mats.append(o)
x, y = s.sow(60000, 2.0, 26, 0.75, 1.0, 0.7)
d = outside(x, y)
near_ = np.min([np.hypot(x - a, y - b) for a, b in np.array(lilies.at)[::6]], 0)
ok = (d < -0.02) & (rng.uniform(size=len(x)) < 0.55 * np.exp(d / 0.30) + 0.30 * np.exp(-((near_ / 0.16) ** 2)) * smooth(-0.2, 0.9, small(x + 5, y)))
s.plant("duckweed", mats, x[ok], y[ok], np.zeros(ok.sum()), 0.8, 1.5, None, 0.0)

# ---- the banks: tall grass, ferns, broad leaves, and a round green wood behind
grass = s.leaves(s.tinted(kit.grab("grass_medium_01", [f"grass_medium_01_{k}_LOD0" for k in ("tall_a", "tall_b", "tall_c", "mid_c")]), (0.95, 1.25), (0.55, 0.95), (0.482, 0.515)))
x, y = s.sow(90000, 1.6, 45, 0.8, 2.5, 0.55)
d = outside(x, y)
ok = (d > -0.10) & (mid(x + 30, y) > -1.0 + rng.normal(0, 0.4, len(x))) & ~((np.abs(y - BY) < 0.75) & ((x > X1) | (x < X0)))
s.plant("grass", grass, x[ok], y[ok], ground(x[ok], y[ok]) - 0.01, 0.6, 1.0, None, 0.2)
ok &= y > 4.5
s.plant("tall grass", grass, x[ok][::2], y[ok][::2], ground(x[ok][::2], y[ok][::2]) - 0.01, 1.1, 2.4, None, 0.2)
x, y = rng.uniform(-24, 24, 60000), rng.uniform(20, 46, 60000)  # the far shore stands deep in grass, down into the water
ok = (outside(x, y) > -0.25) & (outside(x, y) < 5) & (rng.uniform(size=len(x)) < np.exp(-np.maximum(0, outside(x, y)) / 2.2))
s.plant("shore grass", grass, x[ok], y[ok], np.maximum(ground(x[ok], y[ok]), -0.12), 1.3, 2.9, None, 0.2)
x, y = rng.uniform(X0 - 1, X1 + 1, 9000), rng.uniform(BY - 3, BY + 3, 9000)  # and grass hangs over the banks that carry the bridge
z = ground(x, y)
under = (landing(x, y) > 0.15) & (z > -0.08) & (z < bow(x) - 0.25)
s.plant("landing grass", grass, x[under], y[under], z[under] - 0.01, 0.45, 0.95, None, 0.35)
ferns = s.leaves(s.tinted(kit.grab("fern_02", j_.FERNS), (0.68, 0.90), (0.55, 0.95), (0.465, 0.492)))
x, y = s.sow(3800, 2.4, 45, 0.8, 2.5)
ok = (outside(x, y) > 0.3) & (mid(x + 70, y) > -0.1)
s.plant("ferns", ferns, x[ok], y[ok], ground(x[ok], y[ok]) - 0.03, 0.5, 1.4, None, 0.2)
bush = s.leaves(s.tinted(kit.grab("shrub_04", [f"shrub_04_{k}_LOD0" for k in "abcd"]), (0.65, 0.9), (0.45, 0.8), (0.465, 0.50)))
x, y = s.sow(9000, 6, 90, 0.8, 3, 0.3)
ok = (outside(x, y) > 1.4) & (big(x + 60, y) > -0.6)
s.plant("bushes", bush, x[ok], y[ok], ground(x[ok], y[ok]) - 0.04, 0.8, 2.6, None, 0.1)
wood = s.leaves(s.tinted(kit.grab("tree_small_02", ["tree_small_02_LOD0"]) + kit.grab("island_tree_01", ["island_tree_01_LOD0"]) + kit.grab("island_tree_02", ["island_tree_02_LOD0"]), (0.75, 0.95), (0.6, 0.95), (0.465, 0.495)))
n = 460
x, y = rng.uniform(-75, 75, n), rng.uniform(17, 120, n)
ok = (outside(x, y) > 5.5) & (np.abs(x) < y * 0.85 + 8)
s.plant("wood", wood, x[ok], y[ok], ground(x[ok], y[ok]) - 0.2, 1.7, 3.6, None, 0.04)

s.focus(12.6, 1.6)
s.light_up(
    light,
    ("kloofendal_48d_partly_cloudy_puresky", SUN, 36, 12.0, (1, 0.88, 0.70), 1.7),
    ("qwantani_dawn_puresky", 170, 5, 0.0, (1, 1, 1), 0.10, (0.72, 0.98, 1.12)),
)
for o in FRONT:
    o.visible_camera = False
kit.render(out, width, height, samples, EYE, PITCH, HALF)
for o in bpy.context.scene.objects:
    if o.type == "MESH":
        o.visible_camera = o in FRONT
kit.render(out.replace(".exr", "-front.exr"), width, height, max(16, samples // 2), EYE, PITCH, HALF, clear=True)
