"""The swan's whole visit, frame by frame: it comes out of the distance, lands, takes the letter, turns and runs off the
water into the sunrise.
  python swan_film.py <out folder> way                                  the numbers the page needs (way.json)
  python swan_film.py <out folder> swan|mirror <pixels> <samples> <first> <last> <step>
World: meters, the water at z = 0, the camera at (0, 0, 1.35) looking level along +y, where the sun comes up."""
import json, math, sys
import numpy as np
import swan_body as B

FPS, END, EYE = 30, 17.0, 1.35
T = np.arange(0, round(END * FPS) + 1) / FPS
ramp, unit = B.ramp, B.unit


def keyed(ts, vs, soft=0.10):
    """Through the keys, then softened so that nothing starts or stops with a jerk."""
    vs = np.asarray(vs, float)
    if vs.ndim == 2:
        return np.stack([keyed(ts, vs[:, i], soft) for i in range(vs.shape[1])], -1)
    t = np.arange(-60, len(T) + 60) / FPS
    y = B.smooth(ts, vs, np.clip(t, ts[0], ts[-1]))
    lo, hi = (vs[1] - vs[0]) / (ts[1] - ts[0]), (vs[-1] - vs[-2]) / (ts[-1] - ts[-2])
    y = y + np.minimum(t - ts[0], 0) * lo + np.maximum(t - ts[-1], 0) * hi
    n = max(1, round(soft * FPS * 3))
    k = np.exp(-0.5 * (np.arange(-n, n + 1) / (soft * FPS)) ** 2)
    return np.convolve(y, k / k.sum(), "same")[60:-60]


# where it is -------------------------------------------------------------------------------------------------------
way = keyed(
    [0, 1.2, 2.4, 3.3, 4.0, 4.7, 5.5, 6.5, 7.4, 9.0, 9.8, 10.6, 11.4, 12.2, 13.0, 14.0, 15.4, 17.0],
    [[7.0, 56, 6.6], [5.2, 41, 4.4], [3.3, 26, 2.1], [2.05, 16.2, 0.80], [1.45, 11.3, 0.30], [1.08, 8.75, 0.16], [0.82, 7.40, 0.08], [0.62, 6.85, 0.07], [0.52, 6.70, 0.07],
     [0.44, 6.62, 0.07], [0.20, 6.62, 0.07], [-0.10, 7.05, 0.07], [-0.10, 8.1, 0.12], [0.02, 10.6, 0.24], [0.14, 14.8, 0.42], [0.35, 23.0, 1.5], [0.9, 38.0, 4.2], [1.9, 58.0, 8.6]], 0.16)
yaw = np.radians(keyed([0, 2.4, 3.6, 4.7, 5.6, 6.8, 9.2, 10.0, 10.8, 11.5, 12.4, 17], [263, 262, 260, 247, 228, 212, 208, 168, 112, 91, 88, 87], 0.16))
pitch = np.radians(keyed([0, 2.6, 3.5, 4.2, 4.9, 5.8, 10.8, 11.6, 12.4, 13.2, 14.2, 17], [-3, -2, 14, 30, 20, 0, 0, 12, 13, 12, 8, 7], 0.10))
roll = np.radians(keyed([0, 1.0, 2.2, 3.2, 4.5, 5.5, 9.4, 10.2, 11.0, 13, 14.5, 16, 17], [8, 10, 4, -3, 2, 0, 0, 3, 0, 0, 4, 6, 4], 0.2))
# the wings: how fast and how far they beat
rate = keyed([0, 2.2, 3.0, 3.5, 4.8, 5.4, 10.9, 11.3, 13.0, 14.5, 17], [2.0, 2.0, 0.5, 2.1, 2.1, 0.2, 0.2, 2.7, 2.7, 2.1, 2.0], 0.08)
amp = keyed([0, 2.2, 2.9, 3.4, 3.9, 4.6, 5.3, 10.9, 11.3, 13.0, 14.5, 17], [0.62, 0.62, 0.10, 0.25, 0.66, 0.50, 0.0, 0.0, 0.80, 0.80, 0.68, 0.64], 0.08)
mid = keyed([0, 2.2, 3.0, 3.6, 4.6, 5.4, 6.4, 10.5, 11.2, 12.5, 14, 17], [0.18, 0.18, -0.02, 0.35, 0.42, 0.80, 0.30, 0.30, 0.50, 0.24, 0.20, 0.18], 0.10)
shut = keyed([0, 4.9, 5.5, 6.7, 10.1, 11.0, 11.3, 17], [0, 0, 0.35, 1, 1, 0.15, 0, 0], 0.08)
arch = keyed([0, 5.6, 7.0, 8.0, 9.6, 10.4, 17], [0.3, 0.45, 0.62, 0.50, 0.60, 0.3, 0.3], 0.15)
back = keyed([0, 3.2, 4.1, 4.9, 5.6, 17], [0.05, 0.05, -0.50, -0.42, 0.0, 0.05], 0.08)  # wings turned up against the air
phase = np.cumsum(rate) / FPS * 2 * math.pi + 0.4
# neck and head
FLY, FLY_H = [8, 1, -4, -4, -2, 0], -3
LAND, LAND_H = [40, 60, 66, 50, 24, 2], -12
SWIM, SWIM_H = [38, 88, 114, 102, 76, 30], -18
DIP, DIP_H = [30, 34, 14, -28, -62, -72], -58
RUN, RUN_H = [30, 36, 30, 18, 8, 2], -2
NECK_KEYS = [(0, FLY, FLY_H), (3.1, FLY, FLY_H), (4.3, LAND, LAND_H), (5.9, SWIM, SWIM_H), (7.0, SWIM, SWIM_H), (7.95, "dip", 0), (8.25, "dip", 0), (9.1, SWIM, SWIM_H), (10.7, SWIM, SWIM_H), (11.7, RUN, RUN_H), (13.0, RUN, RUN_H), (14.2, FLY, FLY_H), (17, FLY, FLY_H)]
side = keyed([0, 6.6, 7.2, 8.4, 9.0, 9.4, 10.0, 11, 17], [0, 0, 0, 0, 0.38, 0.38, 0.0, 0, 0], 0.10)


def frame_of(i):
    """The swan's own space set into the world."""
    cy, sy, cp, sp, cr, sr = (f(a) for a in (yaw[i], pitch[i], roll[i]) for f in (math.cos, math.sin))
    z = np.array([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]])
    y = np.array([[cp, 0, -sp], [0, 1, 0], [sp, 0, cp]])
    x = np.array([[1, 0, 0], [0, cr, -sr], [0, sr, cr]])
    m = np.eye(4)
    m[:3, :3] = z @ y @ x
    m[:3, 3] = way[i]
    return m


def tip_of(neck, head, turn_=0.0):
    sp = B.Spine(neck, head, turn_)
    return sp.p[-1] + sp.t[-1] * 0.070 - sp.over[-1] * 0.012, sp


AT = round(8.05 * FPS)
lo, hi = 0.3, 1.0
for _ in range(30):  # how far the neck bends for the bill to reach the letter on the water
    k = (lo + hi) / 2
    neck = np.array(SWIM) * (1 - k) + np.array(DIP) * k
    tip = (frame_of(AT) @ np.append(tip_of(neck, SWIM_H * (1 - k) + DIP_H * k)[0], 1))[:3]
    lo, hi = (k, hi) if tip[2] > 0.022 else (lo, k)
REACH, LETTER = (neck, SWIM_H * (1 - k) + DIP_H * k), tip.copy()
necks = keyed([k[0] for k in NECK_KEYS], [np.append(REACH[0], REACH[1]) if k[1] == "dip" else np.append(k[1], k[2]) for k in NECK_KEYS], 0.10)
necks[AT - 3 : AT + 5] = np.append(REACH[0], REACH[1])
tail_s, tail_l = keyed([0, 3.2, 4.0, 5.0, 6.0, 11, 11.6, 13.5, 17], [0.22, 0.22, 0.62, 0.55, 0.16, 0.16, 0.5, 0.3, 0.22], 0.1), keyed([0, 3.2, 4.0, 5.0, 6.0, 11, 11.6, 17], [0.0, 0, -0.45, -0.30, 0.10, 0.10, -0.12, 0.0], 0.1)
ski = keyed([0, 2.9, 3.6, 5.0, 5.8, 17], [0, 0, 1, 1, 0, 0], 0.08)
steps = ramp(11.1, 11.4, T) * ramp(13.3, 13.0, T)
stride = np.cumsum(keyed([0, 11, 12, 13, 17], [0, 1.6, 2.6, 2.9, 0], 0.1)) / FPS * 2 * math.pi


def pose_at(i):
    u, p = phase[i], {}
    down, up = max(0.0, math.sin(u)), max(0.0, -math.sin(u))
    a = amp[i] / 0.7
    beat = dict(flap=mid[i] + amp[i] * math.cos(u) * (1.0 if math.cos(u) > 0 else 0.85), hand=a * (0.10 * math.cos(u - 0.9) - 0.62 * up**1.3) - 0.05, pitch=back[i] + a * (0.16 * down - 0.14 * up), load=0.75 * (1 - a * 0.35) + a * (0.55 * down - 0.95 * up), sweep=0.05 - 0.10 * a * math.sin(u) * 0.6, open=1.0, arch=arch[i])
    fold = max(shut[i], 0.34 * a * up**1.2)
    p["left"], p["right"] = dict(beat, fold=fold), dict(beat, fold=fold)
    p["neck"], p["head"], p["side"] = necks[i, :6], necks[i, 6] - math.degrees(pitch[i]) * 0.8, side[i]
    if AT - 3 <= i < AT + 5:
        p["head"] = necks[i, 6]
    p["tail"] = (tail_s[i], tail_l[i])
    leg = []
    for s in (0, 1):
        tuck, slide = np.array([0.10, 0.05, 0.25]), np.array([2.0, 2.75, 1.0])
        w = stride[i] + math.pi * s
        run = np.array([1.55 + 0.75 * math.cos(w), 1.75 + 1.0 * math.cos(w - 0.6), 0.6 + 0.4 * math.cos(w)])
        paddle = np.array([1.5 + 0.35 * math.sin(T[i] * 5 + math.pi * s), 1.2, 0.6]) * 1.0
        float_ = float(ramp(5.6, 6.2, T[i]) * ramp(11.3, 11.0, T[i]))
        v = tuck * (1 - ski[i]) + slide * ski[i]
        v = v * (1 - float_) + paddle * float_
        leg.append(tuple(v * (1 - steps[i]) + run * steps[i]))
    p["legs"] = leg
    return p


# the letter ----------------------------------------------------------------------------------------------------------
WIDE, HIGH = 0.27, 0.18
DRAWN = 7.5  # from here on the letter is in the swan's picture; before, the page draws it


def letter_at(i, tip, m):
    """Its middle, and its two edges as unit vectors: flat on the water, then hanging from the bill."""
    t = T[i]
    flat_r, flat_u = unit(np.array([1.0, 0.10, 0])), unit(np.array([-0.10, 1.0, 0]))
    bob = 0.004 * math.sin(t * 2.1)
    k = float(ramp(8.12, 8.75, t))
    if t < 8.1:
        c = LETTER + flat_r * WIDE * 0.42 * 0 - flat_u * 0 + np.array([-0.0, 0, bob - 0.012])
        c = c - flat_r * (WIDE * 0.40)
        return c, flat_r, flat_u
    # it hangs a little behind the bill, more the faster the swan goes, and swings
    v = np.gradient(way, 1 / FPS, axis=0)[i]
    fast = float(np.linalg.norm(v))
    fwd = unit(np.array([math.cos(yaw[i] + side[i]), math.sin(yaw[i] + side[i]), 0]))
    lean = math.atan(fast * 0.085) + 0.16 * math.sin(t * 5.2) * math.exp(-max(0, t - 8.6) * 0.9) + 0.05 * math.sin(t * 9 + 1) * min(1, fast / 5)
    hang = unit(-np.array([0, 0, 1.0]) * math.cos(lean) - fwd * math.sin(lean))
    edge = unit(np.cross(np.cross(fwd, hang), hang)) * -1
    r = unit(flat_r * (1 - k) + (-edge if np.dot(-edge, flat_r) > 0 and k < 1 else -edge) * k)
    u = unit(flat_u * (1 - k) - hang * k)
    u = unit(u - r * np.dot(u, r))
    grip_flat, grip_hang = r * WIDE * 0.40, u * HIGH * 0.40 - r * WIDE * 0.05
    return tip - (grip_flat * (1 - k) + grip_hang * k), r, u


def letter_mesh(c, r, u):
    """An envelope: a thin body, its flap a hair above it with a shadow line under its edge."""
    n = np.cross(r, u)
    soup = B.Soup()
    w, h, d = WIDE / 2, HIGH / 2, 0.0022
    q = np.array([[-w, -h], [w, -h], [w, h], [-w, h]])
    for z, s in ((d, 1), (-d, -1)):
        pts = np.array([[[-w, -h], [w, -h]], [[-w, h], [w, h]]])
        g = c + pts[..., :1] * r + pts[..., 1:] * u + n * z
        soup.grid(g[None], np.zeros((1, 2, 2, 2)), 0.0)
    for i in range(4):
        a, b = q[i], q[(i + 1) % 4]
        g = np.array([[c + a[0] * r + a[1] * u + n * z, c + b[0] * r + b[1] * u + n * z] for z in (-d, d)])
        soup.grid(g[None], np.zeros((1, 2, 2, 2)), 0.0)
    for sgn in (1, -1):  # the flap, on both faces so that it reads from either side
        x = np.linspace(-1, 1, 9)
        rows = np.linspace(0, 1, 7)
        g = np.array([[c + (x_ * w * (1 - t_ * 0.985)) * r + (h - t_ * h * 1.12) * u + n * sgn * (d + 0.0012 + 0.004 * t_) for x_ in x] for t_ in rows])
        soup.grid(g[None], np.zeros((1, 7, 9, 2)), 0.5)
    return soup.done()


def world_tip(i):
    p, m = pose_at(i), frame_of(i)
    t, sp = tip_of(p["neck"], p["head"], p["side"])
    return (m @ np.append(t, 1))[:3], m, p


def numbers(out):
    """What the page needs: the square of the picture the swan stands in, how far off it is, its feet, its letter."""
    box, far, feet, tips = [], [], [], []
    for i in range(len(T)):
        parts, _ = B.swan(pose_at(i))
        m = frame_of(i)
        v = np.concatenate([parts[k][0][:: 7 if k == "white" else 1] for k in ("white", "bill", "dark")])
        v = v @ m[:3, :3].T + m[:3, 3]
        tip = world_tip(i)[0]
        c, r, u = letter_at(i, tip, m)
        l = np.array([c + a * r * WIDE / 2 + b * u * HIGH / 2 for a in (-1, 1) for b in (-1, 1)])
        if T[i] >= DRAWN - 0.01:
            v = np.vstack([v, l])
        both = []
        for flip in (1, -1):
            uv = np.stack([v[:, 0] / v[:, 1], (v[:, 2] * flip - EYE) / v[:, 1]], -1)
            both.append([uv.min(0), uv.max(0)])
        box.append(both)
        far.append(way[i, 1])
        feet.append([(m @ np.array([-0.20 - 0.105 * math.cos(a), s * 0.085, -0.085 - 0.105 * math.sin(a) - 0.05, 1]))[:3] for s, (a, b, _) in zip((1, -1), pose_at(i)["legs"])])
        tips.append(tip)
    box = np.array(box)  # frames, pass, corner, uv
    rects = []
    for k in range(2):
        mid_, half = (box[:, k, 0] + box[:, k, 1]) / 2, (box[:, k, 1] - box[:, k, 0]).max(-1) / 2
        n = 9  # the frame holds the largest reach of a whole beat, so the picture does not breathe with the wings
        wide = np.array([half[max(0, i - n) : i + n + 1].max() for i in range(len(T))])
        g = np.hanning(15); g /= g.sum()
        soft = lambda x: np.convolve(np.pad(x, 7, "edge"), g, "valid")
        cu, cv = soft(mid_[:, 0]), soft(mid_[:, 1])
        h = soft(wide) * 1.03
        need = np.maximum(np.abs(box[:, k, 0] - np.stack([cu, cv], -1)).max(-1), np.abs(box[:, k, 1] - np.stack([cu, cv], -1)).max(-1)) * 1.03
        rects.append(np.stack([cu, cv, np.maximum(h, need)], -1))
    r5 = lambda a: np.round(np.asarray(a), 5).tolist()
    json.dump(dict(fps=FPS, eye=EYE, letter=r5(LETTER - [WIDE * 0.40, WIDE * 0.04, 0.012]), size=[WIDE, HIGH], taken=8.1, drawn=DRAWN, swan=r5(rects[0]), mirror=r5(rects[1]), at=r5(way), feet=r5(feet), tip=r5(tips)), open(f"{out}/way.json", "w"))
    print("letter", LETTER, "frames", len(T))


def render(out, which, px, spp, first, last, step):
    import bpy
    import swan_stage as S
    from mathutils import Matrix
    way_ = json.load(open(f"{out}/way.json"))
    cam = S.stage(px, px, spp)
    paper = S.material("paper", S.paper)
    flip = np.diag([1, 1, -1 if which == "mirror" else 1, 1.0])
    cam.location, cam.rotation_euler = (0, 0, EYE), (math.pi / 2, 0, 0)
    cam.data.sensor_width = 36
    cam.data.clip_end = 500
    for i in range(first, min(last, len(T) - 1) + 1, step):
        S.clear()
        parts, _ = B.swan(pose_at(i))
        m = frame_of(i)
        for n, p in parts.items():
            S.put(n, *p, S.STUFF[n], flip @ m)
        tip, _, _ = world_tip(i)
        c, r, u = letter_at(i, tip, m)
        if T[i] >= DRAWN - 0.01:
            S.put("letter", *letter_mesh(c, r, u), paper, flip)
        cu, cv, h = way_["swan" if which == "swan" else "mirror"][i]
        # far away it is a few points tall: no more points than that are drawn
        r_ = bpy.context.scene.render
        r_.resolution_x = r_.resolution_y = int(np.clip(2 * h * 2600, px * 0.3, px))
        cam.data.lens = 36 / (2 * h)
        cam.data.shift_x, cam.data.shift_y = cu / (2 * h), cv / (2 * h)
        S.water(which)
        bpy.context.scene.render.filepath = f"{out}/{which}/{i:04d}.png"
        bpy.ops.render.render(write_still=True)
        print("frame", i, flush=True)


if __name__ == "__main__":
    if sys.argv[2] == "way":
        numbers(sys.argv[1])
    else:
        render(sys.argv[1], sys.argv[2], *(int(a) for a in sys.argv[3:8]))
