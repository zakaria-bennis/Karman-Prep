"""The letter's flight and the tern's, worked out and not drawn by hand.
The letter: a stiff sheet of LETTER_KG, thrown up with a spin. Gravity pulls it; the air presses on 40 patches of it, each
by the speed and the slant that patch has at that moment, harder toward the edge that leads, which is what makes paper
flutter. The tern: speed, bank and climb; the lift its wings must give comes out of those, and so does the circle it can
fly. At CATCH the bill closes on the letter's upper edge: from then on a stiff spring holds the two together and the same
air goes on pulling at the paper, so it snaps round, swings and trembles by itself.
  python flight.py            prints the numbers; with a seed after it, looks for a throw
World: meters, water at z = 0, the eye at (0, 0, 1.35) looking level along +y. Seconds are real ones from the catch."""
import math

import numpy as np

import tern_body as B

G, AIR, EYE = 9.81, 1.2, 1.35
FPS = 60
BEFORE, AFTER = -2.1, 3.1  # the film, in real seconds from the catch
TOSS = -0.78  # the letter leaves the hand
TERN_KG, LETTER_KG = 0.110, 0.012
WIDE, HIGH = 0.170, 0.1133
ramp, unit = B.ramp, B.unit


def keyed(ts, vs, t, soft=0.05):
    """Through the keys, then softened so that nothing starts or stops with a jerk."""
    ts = np.asarray(ts, float)
    fine = np.arange(ts[0] - 1, ts[-1] + 1, 0.005)
    y = B.smooth(ts, vs, np.clip(fine, ts[0], ts[-1]))
    n = max(1, round(soft / 0.005 * 3))
    k = np.exp(-0.5 * (np.arange(-n, n + 1) * 0.005 / soft) ** 2)
    y = np.convolve(np.pad(y, n, "edge"), k / k.sum(), "valid")
    return np.interp(t, fine, y)


def film_times():
    """The real second each picture of the film shows. Round the catch the film runs slower than life, as a sports film does,
    so the eye can follow what takes a few hundredths of a second."""
    out = [BEFORE]
    while out[-1] < AFTER:
        out.append(out[-1] + float(np.interp(out[-1], [-2.1, -1.0, -0.6, -0.1, 0.15, 0.45, 1.1, 2.0], [1.0, 0.85, 0.58, 0.42, 0.42, 0.55, 0.85, 1.0])) / FPS)
    return np.array(out[:-1])


T = film_times()


# ---- the tern -------------------------------------------------------------------------------------------------------
DT = 0.002
CLOCK = np.arange(round(BEFORE / DT) - 5, round(AFTER / DT) + 6) * DT
bank = np.radians(keyed([-2.2, -1.5, -1.0, -0.62, -0.30, 0.0, 0.32, 0.62, 1.0, 1.6, 2.4, 3.2], [-7.7, -2.7, 14, 46.9, 60, 60, 60, 27.1, -2.1, -9.2, -3.3, -1.6], CLOCK, 0.07))
climb = np.radians(keyed([-2.2, -1.5, -1.05, -0.70, -0.35, -0.10, 0.03, 0.15, 0.30, 0.50, 0.85, 1.3, 2.2, 3.2], [-7.5, 0.5, 6.1, 5.7, 2.5, -7.1, -10.4, -3.1, -12.3, -1.2, 11.6, 13.8, 14.8, 9.2], CLOCK, 0.05))
drive = keyed([-2.2, -1.35, -1.15, 0.05, 0.22, 1.2, 1.8, 3.2], [1.0, 1.0, 0.0, 0.0, 5.2, 4.2, 2.6, 2.0], CLOCK, 0.05)  # what the beats add, m/s2 over the drag


def tern_path():
    n, zero = len(CLOCK), int(np.argmin(np.abs(CLOCK)))
    v, psi, pos = np.zeros(n), np.zeros(n), np.zeros((n, 3))
    dclimb = np.gradient(climb, DT)
    lift = np.zeros(n)
    hit = LETTER_KG / (LETTER_KG + TERN_KG)
    def rates(i, v_, psi_):
        load = (math.cos(climb[i]) + v_ * dclimb[i] / G) / math.cos(bank[i])  # the lift it takes, in its own weights
        lift[i] = load
        # gliding costs speed: more when the wings must carry more
        drag = 0.9 * (v_ / 7.5) ** 2 + 0.55 * load**2 * (7.5 / v_) ** 2
        flying = float(drive[i] > 0.3)
        return drive[i] - drag * (1 - flying) - 0.25 * drag * flying - G * math.sin(climb[i]), G * load * math.sin(bank[i]) / (v_ * math.cos(climb[i]))
    v[zero], psi[zero] = 5.2, math.radians(-16.2)
    for step in (1, -1):
        i = zero
        vv, pp, p = v[zero], psi[zero], np.zeros(3)
        while 0 <= i + step < n:
            if step > 0 and i == zero:
                vv *= 1 - hit  # the letter was nearly still: the two go on with what the tern brought
            a, w = rates(i, vv, pp)
            d = np.array([math.cos(climb[i]) * math.cos(pp), math.cos(climb[i]) * math.sin(pp), math.sin(climb[i])])
            p = p + d * vv * DT * step
            vv, pp = vv + a * DT * step, pp + w * DT * step
            i += step
            v[i], psi[i], pos[i] = vv, pp, p
    return v, psi, pos, lift


SPEED, HEAD, PATH, LIFT = tern_path()
# how often and how far the wings beat
rate = keyed([-2.3, -1.45, -1.2, 0.0, 0.10, 0.9, 1.6, 3.2], [3.5, 3.5, 0.6, 0.6, 4.6, 4.3, 3.6, 3.4], CLOCK, 0.03)
amp = keyed([-2.3, -1.45, -1.15, -0.25, 0.02, 0.14, 0.9, 1.6, 3.2], [0.60, 0.60, 0.07, 0.05, 0.10, 0.92, 0.84, 0.64, 0.58], CLOCK, 0.03)
phase = np.cumsum(rate) * DT * 2 * math.pi
phase -= np.interp(0.11, CLOCK, phase)  # the first great downstroke begins as the weight is felt
mid = keyed([-2.3, -1.4, -0.9, -0.35, -0.02, 0.10, 0.6, 3.2], [0.16, 0.16, 0.14, 0.20, 0.52, 0.26, 0.18, 0.16], CLOCK, 0.04)
back = keyed([-2.3, -0.5, -0.05, 0.10, 0.25, 3.2], [0.02, 0.02, -0.34, -0.20, 0.05, 0.03], CLOCK, 0.03)
fan = keyed([-2.3, -1.2, -0.5, 0.0, 0.25, 0.9, 3.2], [0.10, 0.12, 0.30, 0.52, 0.42, 0.18, 0.10], CLOCK, 0.05)
tail = keyed([-2.3, -0.5, 0.0, 0.25, 0.7, 3.2], [0.02, 0.0, -0.30, -0.14, 0.05, 0.02], CLOCK, 0.05)
gape = keyed([-2.3, -0.26, -0.07, 0.0, 0.03, 3.2], [0, 0, 0.62, 0.50, 0.10, 0.10], CLOCK, 0.010)
nod = keyed([-2.3, -0.6, -0.10, 0.0, 0.10, 0.45, 1.1, 3.2], [-4, -6, 4, 0, -24, -14, -5, -4], CLOCK, 0.03)  # the head, over the body
aside = keyed([-2.3, -1.2, -0.5, 0.0, 0.3, 1.2, 3.2], [0.0, 0.16, 0.20, 0.0, 0.0, 0.0, 0.0], CLOCK, 0.05)
heave = 0.016 * amp / 0.6 * np.sin(phase + 0.6)  # each downstroke lifts the body a little


def bird_at(t):
    """Its pose and where it is set in the world."""
    g = lambda a: float(np.interp(t, CLOCK, a))
    u, a = g(phase), g(amp) / 0.7
    s = math.sin(u)
    down, up = max(0.0, s), max(0.0, -s)
    c = math.cos(u)
    load = g(LIFT)
    beat = dict(
        flap=g(mid) + g(amp) * c * (1.0 if c > 0 else 0.80),
        hand=a * (0.12 * math.cos(u - 0.9) - 0.72 * up**1.3) - 0.16,
        fold=0.05 + 0.30 * a * up**1.2 + 0.10 * (1 - min(1, a)),
        pitch=g(back) + a * (0.18 * down - 0.16 * up),
        load=0.55 * min(1.8, load) * (1 - a * 0.35) + a * (0.60 * down - 0.95 * up),
        sweep=0.02 - 0.08 * a * s,
    )
    lean = g(bank)
    pitch = g(climb) + math.radians(6 * load)  # nose a little over the path, more when the wings carry more
    h = g(nod)
    bend = h - math.degrees(pitch) * 0.55
    pose = dict(left=beat, right=dict(beat), neck=[2, bend * 0.15, bend * 0.3, bend * 0.5, bend * 0.7, bend * 0.85], head=bend, side=g(aside), tail=(g(fan), g(tail)), trail=-0.05 * math.sin(u - 1.2) * a, gape=g(gape))
    # turning left, the left wing goes down
    cy, sy, cp, sp, cr, sr = (f(q) for q in (g(HEAD), pitch, -lean) for f in (math.cos, math.sin))
    z = np.array([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]])
    y = np.array([[cp, 0, -sp], [0, 1, 0], [sp, 0, cp]])
    x = np.array([[1, 0, 0], [0, cr, -sr], [0, sr, cr]])
    m = np.eye(4)
    m[:3, :3] = z @ y @ x / B.SIZE
    m[:3, 3] = np.array([np.interp(t, CLOCK, PATH[:, i]) for i in range(3)]) + [0, 0, g(heave)] + AIM
    return pose, m


def bill_tip(t):
    pose, m = bird_at(t)
    sp = B.Spine(pose["neck"], pose["head"], pose["side"])
    p, d, o = sp.p[-1], sp.t[-1], sp.over[-1]
    return (m @ np.append(p + d * 0.080 - o * 0.008, 1))[:3], m


# ---- the letter -----------------------------------------------------------------------------------------------------
NX, NY = 8, 5
gx, gy = np.meshgrid((np.arange(NX) + 0.5) / NX - 0.5, (np.arange(NY) + 0.5) / NY - 0.5, indexing="ij")
PATCH = np.stack([gx.ravel() * WIDE, gy.ravel() * HIGH, 0 * gx.ravel()], -1)
AREA = WIDE * HIGH / len(PATCH)
INERTIA = LETTER_KG / 12 * np.array([HIGH**2, WIDE**2, WIDE**2 + HIGH**2]) * 1.15  # the air that turns with it
GRIP = np.array([-WIDE * 0.43, HIGH * 0.30, 0.0])  # the near corner, so the head is seen as the bill closes


def spin_to(w):
    """A small turn as a matrix."""
    a = np.linalg.norm(w)
    if a < 1e-12:
        return np.eye(3)
    k = w / a
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K


def air(R, v, w):
    """Force and turning force of the air, in the world and in the letter's own axes."""
    n = R[:, 2]
    arm = PATCH @ R.T
    u = v + np.cross(R @ w, arm)
    speed = np.linalg.norm(u, axis=1)
    un = u @ n
    ut = u - un[:, None] * n
    # the leading edge takes more than its share
    way = v - (v @ n) * n
    far = np.linalg.norm(way)
    lead = (arm @ way) / (far * WIDE * 0.5) if far > 0.2 else 0.0
    push = -0.5 * AIR * 1.25 * speed * un * (1 + 0.55 * np.clip(lead, -1, 1)) * AREA
    f = push[:, None] * n - 0.5 * AIR * 0.06 * speed[:, None] * ut * AREA
    return f.sum(0), R.T @ np.cross(arm, f).sum(0)


def hold(R0, p0, v0, w0, t0, t1, bird=None, keep=True):
    """Follows the letter from t0 to t1. With `bird`, a stiff spring holds GRIP at the bill, and the bill does not let the
    paper turn freely."""
    dt = 0.0004 if bird is None else 0.0001
    R, p, v, w = R0.copy(), p0.copy(), v0.copy(), w0.copy()
    n = round((t1 - t0) / dt)
    every = max(1, round(0.002 / dt))
    out = []
    for i in range(n + 1):
        if keep and i % every == 0:
            out.append((t0 + i * dt, p.copy(), R.copy()))
        f, tq = air(R, v, w)
        f = f + [0, 0, -G * LETTER_KG]
        if bird is not None:
            tip, tv, axes = bird(t0 + i * dt)
            arm = R @ GRIP
            soft = min(1.0, 0.15 + (i * dt) / 0.02)
            pull = 220.0 * soft * (tip - (p + arm)) + 1.1 * soft * (tv - (v + np.cross(R @ w, arm)))
            f = f + pull
            tq = tq + np.cross(GRIP, R.T @ pull)
            # the bill pinches the paper: its face stays near the bird's side, its edge near the line of the bill
            fwd, left, over = axes
            face = np.sign(R[:, 2] @ left) or 1.0
            want = np.cross(R[:, 2], left * face) * 0.028 + np.cross(R[:, 0], unit(fwd - over * 0.42)) * 0.026
            tq = tq + R.T @ want * soft - 0.00050 * w
        v = v + f / LETTER_KG * dt
        w = w + (tq - np.cross(w, INERTIA * w)) / INERTIA * dt
        p = p + v * dt
        R = R @ spin_to(w * dt)
        if i % 50 == 0:
            q, r = np.linalg.qr(R)
            R = q * np.sign(np.diag(r))
    return out if keep else (R, p, v, w)


# in the hand: upright before the eye, its closed side toward it (columns: to the right, up, toward the eye)
START_R = np.array([[1.0, 0, 0], [0, 0, -1.0], [0, 1.0, 0]])
START_P = np.array([0.0, 0.78, EYE + 0.083])


def toss(go, spin):
    return hold(START_R, START_P, np.array(go, float), np.array(spin, float), TOSS, 0.0)


THROW = ([0.355, 5.539, 3.517], [-17.49, -1.823, 0.304])  # found by search(), below
AIM = np.zeros(3)


def miss(h):
    """How far a throw is from the one wanted: just past its top, turning slowly, its closed side to the eye, edge up."""
    p, R = h[-1][1], h[-1][2]
    z = np.array([q[1][2] for q in h])
    turn = np.linalg.norm(R - h[-26][2]) / 0.05
    turns = sum(np.linalg.norm(h[i + 25][2] - h[i][2]) for i in range(0, len(h) - 26, 25)) / 2.83
    seen = (-R[1, 2], R[2, 1], R[0, 0])
    bad = abs(p[0]) * 2 + abs(p[1] - 3.5) + abs(z.max() - 2.35) * 2 + abs(z.max() - z[-1] - 0.07) * 6 + max(0, turn - 2.5) * 0.25 + sum((1 - q) * w for q, w in zip(seen, (1.5, 1.5, 0.8))) + max(0, 1.2 - turns) * 2
    # never a mere line for long: how much of its face the eye sees, from soon after the throw
    sight = [q[1] - [0, 0, EYE] for q in h[70::5]]
    face = np.array([-(q[2][:, 2] @ d) / np.linalg.norm(d) for q, d in zip(h[70::5], sight)])
    bad += np.maximum(0, 0.4 - abs(face)).mean() * 30
    return bad, np.round([*p, z.max(), turn, turns, *seen, (abs(face) < 0.2).mean()], 2).tolist()


def search(seed, many=1500):
    """Throws it again and again, each time a little differently from the best so far."""
    r = np.random.default_rng(seed)
    best, step = None, 1.0
    for i in range(many):
        x = np.array([r.uniform(-0.1, 0.3), r.uniform(4, 7), r.uniform(4, 7), r.choice([-1, 1]) * r.uniform(8, 18), r.uniform(-2, 2), r.uniform(-2, 2)]) if i < 40 else best[1] + r.normal(size=6) * step * [0.15, 0.5, 0.4, 2.0, 0.8, 0.8] * (r.random(6) < 0.5)
        bad, told = miss(toss(x[:3], x[3:]))
        if best is None or bad < best[0]:
            best, step = (bad, x, told), min(1.2, step * 1.2)
        else:
            step = max(0.03, step * 0.985)
        if i % 100 == 99:
            print(i, round(best[0], 3), np.round(best[1], 3).tolist(), best[2], flush=True)
    return best


if __name__ == "__main__":
    import sys

    i0 = np.argmin(np.abs(CLOCK))
    for t in np.arange(-2.1, 3.1, 0.2):
        i = np.argmin(np.abs(CLOCK - t))
        print(f"{t:5.1f} s  {SPEED[i]:4.1f} m/s  lift {LIFT[i]:4.2f}  at {np.round(PATH[i], 2)}  heading {math.degrees(HEAD[i]):6.1f}")
    print("dip", PATH[i0:, 2].min(), "lift", LIFT.min(), LIFT.max())
    if len(sys.argv) > 1:
        search(int(sys.argv[1]))
