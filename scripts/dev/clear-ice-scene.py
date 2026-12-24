"""Clear ice: standing on the black ice of Lake Baikal in February, under the measured wall of the Baikal Range. The cracks are
sheets that hang down into the ice, the bubbles froze in one over the other, and the wind runs dust over it all. Scanned rock and
snow; public/places/clear-ice/CREDITS.md names them all.

    python scripts/dev/winter-land.py olkhon 54.43 108.562 13,9000 12,16000 10,60000
    python scripts/dev/places/assets.py 2k snow_field_aerial; python scripts/dev/places/assets.py 8k rustig_koppie_puresky
    python scripts/dev/places/assets.py 4k marble_cliff_05 marble_cliff_02 snow_02 qwantani_dusk_2_puresky
    python scripts/dev/winter-kit.py ambient 4K Ice004 Rock026 Rock048; python scripts/dev/winter-kit.py ambient 2K Snow008A
    for l in day night; do python scripts/dev/clear-ice-scene.py $l /tmp/ci/$l.exr 1920 1200 64; done
"""
import importlib
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "places")]
import scene_kit as kit  # noqa: E402

light, out, width, height, samples = sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6])
kit.start()
w, t = importlib.import_module("winter-kit"), importlib.import_module("winter-trees")
bpy = kit.bpy
EYE, PITCH, HALF = 1.65, -2.5, 33.0
fine = 1.0 if width > 1200 else 0.5
r = np.random.default_rng(17)
land = w.Land("olkhon", 342, level=448.8)

# ---- the range, straight up from the shore
rock = w.bare_rock("range", 90, (0.93, 0.95, 1.0), 0.50, 0.60, 0.26, grain=1.0)
w.true_mountains("range", land, 2600, 15000, HALF, 0.0011 / fine, int(2200 * fine), 1.3, w.under_water(2.5, 9), bank=5, relief_=1.0, gullies=1.0, edge=2.2, clings=0.12).data.materials.append(rock.m)
distant = w.bare_rock("distant", 260, (0.93, 0.95, 1.0), 0.45, 0.6, 0.26, grain=1.0)
w.true_mountains("behind", land, 15000, 58000, HALF, 0.003, 1400, 0.6, relief_=1.6, gullies=1.0, edge=1.9).data.materials.append(distant.m)
patchy = w.soft((512, 512), (13, 5, 2), 21)


def wood(x, y, z):
    """Larch and pine up to six hundred metres over the lake, thinning out, broken by the chutes the avalanches keep open."""
    clump = w.map_coordinates(patchy, [y / 60 % 512, x / 60 % 512], order=1, mode="grid-wrap")
    return np.where(z < 3, 0, np.clip(0.85 + 0.55 * clump, 0, 0.95) * np.interp(z, (4, 20, 420, 760), (0.3, 1, 0.9, 0)) * np.interp(t.slope(land, x, y, 12), (24, 40), (1, 0.12)))


trees = t.grown_firs(0.2, 0.3) + t.wild(t.firs(2, 0.0, ("pine",)), 2) + t.snags(2)
t.grow("woods", trees, [1.0] * (len(trees) - 2) + [2.0, 2.0], land, EYE, 2700, 9000, 9.0 / math.sqrt(fine), 0.6, 1.9, wood, HALF, top=780)

# ---- the snow the wind has left on the ice: thin tongues, more of it far out
drifts, ripple = w.relief("snow_field_aerial"), w.relief("Snow008A")
packed = w.gaussian_filter(drifts, 7, mode="wrap")


def deep(x, y):
    d = 0.30 * w.lay(packed, x + 21, y + 44, 71, 1.5, 2.2) + 0.10 * w.lay(packed, x + 54, y + 9, 19, 1.5, 3.0)
    d = d + 0.040 * w.lay(ripple, x + 6, y + 2, 7.0, 1.5, 7.0) + 0.020 * w.lay(drifts, x + 1, y + 8, 5.2, 1.52, 6.0) + 0.008 * w.lay(ripple, x + 3, y, 1.7, 1.45, 4.0)
    return d - 0.075 + 0.055 * np.clip(y / 260, 0, 1)


y = np.concatenate([1 / np.linspace(1 / 3.0, 1 / 1200, int(1500 * fine)), np.geomspace(1300, 7000, 40)])
y, across = np.meshgrid(y, np.linspace(-1, 1, int(1900 * fine)), indexing="ij")
x = across * (y * 0.75 + 1.5)
d = deep(x, y)
floor = w.sheet("ice", x, y, np.maximum(d, 0) ** 1.15 * 0.8, [("deep", d)])
p = w.Paint("ice")
snow = p.ramp(p.sum("ADD", p.number("deep"), p.sum("MULTIPLY", p.sum("SUBTRACT", p.scan("snow_02", "height", 0.9), 0.5), 0.03)), (0.0, 0.0), (0.045, 1.0))
grain = p.bump(p.scan("snow_02", "height", 2.0), 0.02, p.sum("MULTIPLY", snow, 0.7))
p.set(Base_Color=p.mix(0.8, p.tone(p.scan("snow_02", "colour", 2.0), 0.2, 1.7), w.WHITE), Roughness=0.7, Subsurface_Weight=0.3, Subsurface_Scale=0.05, Normal=grain)
p.body.inputs["Subsurface Radius"].default_value = (0.35, 0.65, 1.0)
# bare ice: a mirror where one looks along it, a window where one looks down; worn dull here and there, dusted with rime
worn = p.sum("ADD", 0.012, p.sum("MULTIPLY", p.scan("Ice004", "rough", 5.3, 0.5, False), 0.10))
level = p.bump(p.scan("snow_field_aerial", "height", 9.0, 0.7, False), 0.012, 0.5, p.bump(p.scan("Ice004", "height", 4.3, 0.5, False), 0.003, 0.4))
gloss = p.node("ShaderNodeBsdfAnisotropic")
p.put(worn, gloss.inputs["Roughness"])
p.put(level, gloss.inputs["Normal"])
gloss.inputs["Color"].default_value = (1, 1, 1, 1)
fresnel = p.node("ShaderNodeFresnel", 1.31, level).outputs[0]
glass = p.node("ShaderNodeMixShader", fresnel, p.node("ShaderNodeBsdfTransparent", (0.97, 0.985, 0.99, 1)).outputs[0], gloss.outputs[0]).outputs[0]
rime = p.sum("MULTIPLY", p.ramp(p.scan("snow_field_aerial", "height", 13.0, 2.0, False), (0.38, 0.0), (0.72, 1.0)), p.ramp(p.scan("Ice004", "colour", 3.1, 1.1, False), (0.25, 0.02), (0.85, 0.24)))
dusty = p.node("ShaderNodeBsdfDiffuse", (0.72, 0.80, 0.86, 1)).outputs[0]
bare = p.node("ShaderNodeMixShader", rime, glass, dusty).outputs[0]
end = next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL")
p.t.links.new(p.node("ShaderNodeMixShader", snow, bare, p.body.outputs[0]).outputs[0], end.inputs[0])
floor.data.materials.append(p.m)

# ---- under it: a metre of ice over fourteen hundred of water, black, with a little blue in it
SQUASH = 1 / 1.31  # what lies in the ice looks less deep than it is
bed = w.sheet("dark", *np.meshgrid(np.linspace(-1100, 1100, 60), np.geomspace(1, 7000, 60)), np.full((60, 60), -1.05 * SQUASH))
p = w.Paint("dark water")
cloudy = p.node("ShaderNodeTexNoise", p.node("ShaderNodeNewGeometry").outputs["Position"], None, 0.35, 6.0, 0.6).outputs[0]
p.set(Base_Color=p.mix(p.ramp(cloudy, (0.35, 0.0), (0.75, 1.0)), (0.0015, 0.010, 0.017), (0.006, 0.040, 0.052)), Roughness=1.0, Specular_IOR_Level=0.0)
bed.data.materials.append(p.m)


def veiled(name, thick, dense):
    """What the light meets inside a crack: a white seam at the top, and below it a torn veil that turns turquoise with depth."""
    p = w.Paint(name)
    down, along, own = p.number("down"), p.number("along"), p.number("own")
    depth = p.sum("MULTIPLY", p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2], -1.31)
    where = p.node("ShaderNodeCombineXYZ", p.sum("MULTIPLY", along, 1.0), p.sum("MULTIPLY", down, 0.8), p.sum("MULTIPLY", own, 90.0)).outputs[0]
    big = p.node("ShaderNodeTexNoise", where, None, 1.1, 5.0, 0.62).outputs[0]
    small = p.node("ShaderNodeTexNoise", where, None, 9.0, 7.0, 0.72).outputs[0]
    veil = p.sum("MULTIPLY", p.ramp(big, (0.36, 0.0), (0.66, 1.0)), p.ramp(small, (0.38, 0.12), (0.64, 1.0)))
    veil = p.sum("MULTIPLY", p.sum("MULTIPLY", veil, dense), p.ramp(down, (0.0, 1.0), (1.0, 0.0)))
    seam = p.sum("MULTIPLY", p.ramp(down, (0.0, 1.0), (thick, 0.0)), p.ramp(small, (0.30, 0.35), (0.60, 1.0)))
    much = p.sum("MINIMUM", p.sum("MAXIMUM", veil, seam), 0.96)
    blue = p.mix(p.ramp(depth, (0.0, 0.0), (0.34, 1.0)), (0.80, 0.90, 0.93), (0.16, 0.56, 0.62))
    blue = p.mix(p.ramp(depth, (0.30, 0.0), (1.0, 1.0)), blue, (0.015, 0.14, 0.19))
    both = p.node("ShaderNodeMixShader", 0.5, p.node("ShaderNodeBsdfDiffuse", blue).outputs[0], p.node("ShaderNodeBsdfTranslucent", blue).outputs[0]).outputs[0]
    end = next(n for n in p.t.nodes if n.type == "OUTPUT_MATERIAL")
    p.t.links.new(p.node("ShaderNodeMixShader", much, p.node("ShaderNodeBsdfTransparent").outputs[0], both).outputs[0], end.inputs[0])
    return p.m


def smooth_walk(n, size, wide):
    return w.gaussian_filter(np.cumsum(r.normal(size=n + 6 * wide)), wide)[3 * wide : 3 * wide + n] * size


def cracks(name, starts, material, long, deepest, step, bends, rows=9, width_=0.0):
    """Each wanders over the ice and hangs down into it as a sheet, now upright, now leaning far over."""
    verts, faces, fields, n = [], [], [[], [], []], 0
    for (x0, y0), way, reach, down in zip(starts, r.uniform(0, math.pi, len(starts)), long, deepest):
        k = max(int(reach / step), 6)
        turn = way + np.clip(smooth_walk(k, bends, 6), -0.9, 0.9) + r.normal(0, 0.10, k) * 0.5
        px, py = x0 + np.cumsum(np.cos(turn)) * step, y0 + np.cumsum(np.sin(turn)) * step
        px, py = px - px[k // 2] + x0, py - py[k // 2] + y0
        lean = np.tan(np.clip(r.normal(0, 0.45) + smooth_walk(k, 0.05, 12), -1.05, 1.05))
        ends = np.sin(np.linspace(0, math.pi, k)) ** 0.35
        fall = down * ends * np.clip(0.72 + 0.10 * smooth_walk(k, 1.0, 5) + 0.16 * r.normal(size=k), 0.12, 1.25)
        v = np.linspace(0, 1, rows) ** 1.5
        side = lean[:, None] * v * fall[:, None]
        X, Y, Z = px[:, None] - np.sin(turn)[:, None] * side, py[:, None] + np.cos(turn)[:, None] * side, -0.004 - v * fall[:, None] * SQUASH
        keep = (py > 1.2) & (py < 900)
        if keep.sum() < 4:
            continue
        i = np.arange(k * rows).reshape(k, rows) + n
        f = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1)[keep[:-1] & keep[1:]].reshape(-1, 4)
        verts.append(np.stack([X, Y, Z], -1).reshape(-1, 3))
        faces.append(f)
        for store, q in zip(fields, (np.broadcast_to(v, X.shape), np.broadcast_to((np.arange(k) * step)[:, None], X.shape), np.full(X.shape, r.uniform()))):
            store.append(q.ravel())
        n += k * rows
        if width_:  # its open top: a line of crushed white ice as wide as a hand, or two
            broad = width_ * r.uniform(0.3, 1.0) * np.clip(1 + 0.35 * r.normal(size=k), 0.15, 2.2) * ends * (1 + py / 90)
            a = np.stack([np.stack([px - s * np.sin(turn) * broad, py + s * np.cos(turn) * broad, np.full(k, -0.003)], -1) for s in (-0.5, 0.5)], 1).reshape(-1, 3)
            i = np.arange(k * 2).reshape(k, 2) + n
            verts.append(a)
            faces.append(np.stack([i[:-1, 0], i[1:, 0], i[1:, 1], i[:-1, 1]], -1)[keep[:-1] & keep[1:]])
            for store, q in zip(fields, (np.zeros(2 * k), np.repeat(np.arange(k) * step, 2), np.full(2 * k, r.uniform()))):
                store.append(q)
            n += 2 * k
    m = bpy.data.meshes.new(name)
    m.from_pydata(np.concatenate(verts).tolist(), [], np.concatenate(faces).tolist())
    for key, q in zip(("down", "along", "own"), fields):
        m.attributes.new(key, "FLOAT", "POINT").data.foreach_set("value", np.concatenate(q).astype("f4"))
    m.update()
    m.shade_smooth()
    m.materials.append(material)
    o = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(o)
    print(name, len(starts), "cracks", n, "points", flush=True)


def spread(n, near, far, out_=0.75):
    y = near * (far / near) ** r.uniform(size=n)
    return np.stack([r.uniform(-1, 1, n) * (y * out_ + 2), y], -1)


great, thin, hair = veiled("great cracks", 0.035, 0.80), veiled("cracks", 0.05, 0.55), veiled("hairs", 0.10, 0.34)
cracks("great", spread(46, 4, 700), great, r.uniform(40, 260, 46), r.uniform(0.45, 0.95, 46), 0.16, 0.035, 12, 0.055)
cracks("cracks", spread(130, 2.5, 160), thin, r.uniform(5, 34, 130), r.uniform(0.15, 0.6, 130), 0.07, 0.030, 9, 0.014)
cracks("hairs", spread(420, 2.0, 38), hair, r.uniform(0.6, 5, 420), r.uniform(0.04, 0.26, 420), 0.035, 0.030, 6, 0.004)

# ---- gas from the bottom, caught on its way up in winter's first weeks: discs, one over the other
u, v = np.meshgrid(np.linspace(0, math.tau, 22), np.linspace(0, 1, 7), indexing="ij")
discs = []
p = w.Paint("bubble")
depth = p.sum("MULTIPLY", p.node("ShaderNodeSeparateXYZ", p.node("ShaderNodeNewGeometry").outputs["Position"]).outputs[2], -1.31)
rim = p.node("ShaderNodeLayerWeight", 0.35).outputs["Facing"]
p.set(Base_Color=p.mix(p.ramp(depth, (0.0, 0.0), (0.9, 1.0)), (0.80, 0.90, 0.93), (0.05, 0.30, 0.36)), Roughness=0.35, Alpha=p.sum("ADD", 0.62, p.sum("MULTIPLY", rim, 0.35)))
for k in range(5):
    wave = 1 + 0.10 * np.sin(2 * u + k) + 0.07 * np.sin(3 * u + 2 * k) + 0.04 * np.sin(5 * u + k)
    o = w.sheet(f"disc{k}", v * wave * np.cos(u), v * wave * np.sin(u), r.uniform(0.12, 0.30) * np.sqrt(np.clip(1 - v**2, 0, 1)))
    o.data.materials.append(p.m)
    bpy.context.scene.collection.objects.unlink(o)
    discs.append(o)
at, size = [], []
for cx, cy, wide, many in ((-2.6, 5.2, 1.1, 60), (1.7, 7.4, 1.6, 90), (5.0, 9.5, 1.3, 50), (-6.5, 10.5, 2.0, 90), (0.2, 13.5, 2.4, 80), (-1.2, 3.4, 0.6, 24), (9.5, 15, 2.6, 70), (-13, 19, 3.0, 80)):
    for _ in range(many):
        x0, y0 = cx + r.normal(0, wide * 0.5), cy + r.normal(0, wide * 0.5)
        z0, first = r.uniform(0.03, 0.35), min(0.012 * (1 + r.pareto(1.5)), 0.13)
        for _ in range(int(r.integers(1, 9))):
            at.append((x0 + r.normal(0, 0.008), y0 + r.normal(0, 0.008), -z0 * SQUASH))
            size.append(first * r.uniform(0.55, 1.15))
            z0 += r.uniform(0.035, 0.12)
            if z0 > 0.95:
                break
kit.scatter("bubbles", discs, np.array(at), np.array(size), [1] * 5, 0.02)
print("bubbles", len(at), flush=True)

if light == "night":
    # the green hour: the sun is down behind the range, and the ice holds the last of the sky
    kit.sky("qwantani_dusk_2_puresky", 22, 4, 0.0, (1, 0.8, 0.6), 0.115)
    w.one_sun(1.5)
    w.deepen_sky(1.05, 1.0, (0.80, 1.02, 1.02))
    w.air(60000, (0.040, 0.062, 0.070), (0.110, 0.092, 0.060), 22)
else:
    kit.sky("rustig_koppie_puresky", -104, 13, 7.5, (1, 0.86, 0.70), 1.15)
    w.one_sun(1.5)
    w.deepen_sky(0.75)
    w.air(70000, (0.33, 0.43, 0.58), (0.66, 0.60, 0.54), -70)
bpy.context.scene.cycles.sample_clamp_indirect = 6
bpy.context.scene.cycles.transparent_max_bounces = 24
w.strip()
kit.render(out, width, height, samples, EYE, PITCH, HALF)
