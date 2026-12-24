"""How the spacing sculpture moves: a wheel, turned by a falling stone, lifts and lets go two sprung arms, and each arm
flicks a top. Nothing here is drawn by hand: the tops are heavy tops on a fixed tip, with friction (Euler's equations),
and an arm can only bring a top up to the arm's own speed. That is the study in wood: the top pushed twice at the
start gains little from its second push and falls; the one pushed again as it slows is still turning at the end.

To make it all again, with PLACE_ASSETS and GALLERY_OUT set, in this order: tops.py $GALLERY_OUT/tops.npz (numpy only),
tops_skin.py, pieces.py -- bake 160 spacing, sculpture.py -- bake 96, pack.py spacing, Prettier on words.json, stills.mjs.

Lengths are meters, seen from the front: x to the right, z up from the tops' tips, the room on the negative side of y.
"""
import sys

import numpy as np

FPS, LONG = 60, 14.5
# the wheel, its two rings of pegs, and the arms' shoulders
WHEEL_Z, HUB = 0.885, 0.043
TURN = 0.56                      # radians a second
SHOULDER_X, SHOULDER_Z = 0.56, 0.975
RING = {"left": 0.17, "right": 0.262}      # how far from the wheel's middle each arm's pegs stand
TAIL = {"left": 0.47, "right": 0.44}      # how far each arm's tail reaches in from its shoulder
DROOP = {"left": 0.0, "right": 0.15}       # how far below level each tail hangs at rest
SPRING, LOSS = 8.6, 0.10
ARM = 0.735                      # shoulder to hand
# both arms are raised once more, and the stone lands before they are let go: nobody is touching either top at the end
LET_GO = {"left": (1.5, 3.75, 11.5), "right": (1.5, 8.02, 11.5)}
STONE_LANDS = 10.6

# the top: a wide, low body on a short tip, with a slim stem. Per kilogram.
RIM_R, RIM_H = 0.2, 0.112
MIDDLE = 0.112
I3 = 0.0205
I1 = 0.0112 + MIDDLE**2
NECK = 0.088                     # where the hand brushes it
GRAVITY = 9.81
RISE = 0.3
RUB = 0.09                       # a waxed rim on polished bronze
DISH = 0.42                      # how the bowl rises toward its edge: height = DISH * distance squared
REST = {"left": -0.7, "right": -0.7}      # which way each lies before it is first pushed


# its shape as it is turned: radius, height, and whether that part is painted wood (1) or brass (0)
SKIN = [(0.0004, 0.0, 0), (0.007, 0.0015, 0), (0.0115, 0.008, 0), (0.0125, 0.02, 0), (0.021, 0.0235, 0), (0.022, 0.03, 0),
        (0.034, 0.034, 1), (0.075, 0.049, 1), (0.125, 0.07, 1), (0.165, 0.09, 1), (0.188, 0.104, 1), (0.1985, 0.1165, 1),
        (0.2, 0.1255, 1), (0.196, 0.1335, 1), (0.185, 0.139, 1), (0.15, 0.147, 1), (0.108, 0.158, 1), (0.072, 0.1745, 1),
        (0.047, 0.197, 1), (0.033, 0.223, 1), (0.0262, 0.25, 1), (0.0262, 0.262, 0), (0.0295, 0.2645, 0), (0.0295, 0.2725, 0),
        (0.0225, 0.2755, 0), (0.0165, 0.3, 1), (0.0142, 0.335, 1), (0.0162, 0.362, 1), (0.0255, 0.373, 0), (0.0305, 0.389, 0),
        (0.0262, 0.4055, 0), (0.014, 0.4145, 0), (0.0004, 0.4165, 0)]


def skin_run():
    """How far up the skin each ring of SKIN lies, from 0 at the tip to 1 at the bead."""
    line = np.array([(r, h) for r, h, _ in SKIN])
    run = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(line, axis=0).T))])
    return run / run[-1]


def wheel(t):
    """The wheel's turn: it gathers speed, runs evenly, and stops when the stone lands."""
    ease = 0.7
    t = np.minimum(t, STONE_LANDS)
    run = np.where(t < ease, t * t / (2 * ease), t - ease / 2)
    return TURN * run


def lift(peg, side):
    """How far a peg at angle `peg` holds an arm up, or 0 when it does not touch. Left pegs go down onto the tail,
    right ones come up under it."""
    s = -1 if side == "left" else 1
    x = s * RING[side] * np.cos(peg)
    z = WHEEL_Z + s * RING[side] * np.sin(peg)
    dx, dz = s * SHOULDER_X - x, z - SHOULDER_Z
    far = np.hypot(dx, dz)
    a = np.arctan2(s * dz, abs(dx)) + DROOP[side]
    return a if far <= TAIL[side] and np.cos(peg) > 0 and a > 0 else None


def last_touch(side):
    """The peg angle at which the tail slips off."""
    best = 0
    for a in np.linspace(-1.2, 1.4, 5201):
        if lift(a, side) is not None:
            best = a
    return best


def arms(dt, n):
    out = {}
    for side in ("left", "right"):
        off = last_touch(side)
        pegs = [off - wheel(np.array(t)) for t in LET_GO[side]]
        a = v = 0.0
        ang, vel = np.zeros(n), np.zeros(n)
        for i in range(n):
            w = wheel(np.array(i * dt))
            held = max((h for p in pegs if (h := lift(p + w, side)) is not None), default=None)
            v += (-SPRING**2 * a - 2 * LOSS * SPRING * v) * dt
            a += v * dt
            if held is not None and held > a:
                a, v = held, max(v, 0.0)
            ang[i], vel[i] = a, v
        out[side] = ang, vel, pegs, off
    return out


def top(side, ang, vel, dt, n):
    """Euler's equations for a top on a fixed tip: L' = torque. Returns its axis and its turn for every step."""
    lean = np.arctan2(RIM_H - DISH * RIM_R**2, RIM_R)
    phi = REST[side]
    u = np.array([np.sin(lean) * np.cos(phi), np.sin(lean) * np.sin(phi), np.cos(lean)])
    L = np.zeros(3)
    turn = 0.0
    axis, spin, rate = np.zeros((n, 3)), np.zeros(n), np.zeros(n)
    up = np.array([0, 0, 1.0])
    # it has lain there a while: let it come to rest before the clock starts
    quiet = int(4 / dt)
    for i in range(-quiet, n):
        w3 = L @ u / I3
        w = L / I1 + (1 / I3 - 1 / I1) * (L @ u) * u
        # the bowl is not quite level, so a top that lies down rolls back to where it lay before
        q = np.cross(u, GRAVITY * MIDDLE * np.array([0.05 * np.cos(phi), 0.05 * np.sin(phi), -1.0]))
        # the rounded tip slides as it spins: that friction is what makes a fast top stand up
        level = up - (up @ u) * u
        q = q + RISE * level * np.clip((abs(w3) - 15) / 6, 0, 1)
        # air and the bearing
        wide = w - w3 * u
        q = q - 0.00185 * w3 * u - 0.034 * wide
        # the lowest point of the rim, when it touches the bowl
        down = -up + (up @ u) * u
        d = np.linalg.norm(down)
        if d > 1e-6:
            c = RIM_H * u + RIM_R * down / d
            deep = DISH * (c[0] ** 2 + c[1] ** 2) - c[2]
            if deep > 0:
                slip = np.cross(w, c)
                push = max(0.0, 5200 * deep - 26 * slip[2])
                flat = np.array([slip[0], slip[1], 0])
                speed = np.linalg.norm(flat)
                stands = np.array([-2 * DISH * c[0], -2 * DISH * c[1], 1.0])
                q = q + np.cross(c, push * stands - RUB * push * flat / max(speed, 0.05))
                # rolling costs a little too
                q = q - 0.011 * w
        # the hand passes its lowest point, level, and its threads catch the neck: they draw it upright and give it their
        # own speed, no more
        swing = -vel[i] * ARM if i >= 0 else 0.0
        if abs(ang[max(i, 0)]) < 0.2 and swing > 1.6:
            q = q + 60 * max(0.0, swing / NECK - w3) * I3 * up + I1 * (2600 * np.cross(u, level) - 95 * (w - w3 * u))
            q = q - 90 * (L - (L @ up) * up)
        L = L + q * dt
        w3 = L @ u / I3
        w = L / I1 + (1 / I3 - 1 / I1) * (L @ u) * u
        old = u
        u = u + np.cross(w, u) * dt
        u /= np.linalg.norm(u)
        # the turn to draw it with, after its axis is tipped the shortest way: tipping round a circle turns it too
        turn += w3 * dt + (old[0] * u[1] - old[1] * u[0]) / (1 + u[2])
        if i < 0:
            turn = 0.0
        else:
            axis[i], spin[i], rate[i] = u, turn, w3
    return axis, spin, rate


def tassel(ang, vel, dt, n):
    """The threads at a hand: they hang, lag behind the arm and swing on after it. Their lean from straight down."""
    a = v = 0.0
    out = np.zeros(n)
    acc = np.gradient(vel, dt)
    for i in range(n):
        v += (-(9.81 / 0.11) * a - np.clip(acc[i], -60, 60) * ARM / 0.11 * 0.55 - 11.0 * v) * dt
        a = float(np.clip(a + v * dt, -1.0, 1.0))
        out[i] = a
    return out


def run():
    sub = 60
    dt = 1 / (FPS * sub)
    n = int(LONG * FPS * sub)
    a = arms(dt, n)
    out = {"wheel": wheel(np.arange(n) * dt)[::sub]}
    for side in ("left", "right"):
        ang, vel, pegs, off = a[side]
        axis, spin, rate = top(side, ang, vel, dt, n)
        out |= {f"{side}_arm": ang[::sub], f"{side}_axis": axis[::sub], f"{side}_spin": spin[::sub],
                f"{side}_rate": rate[::sub], f"{side}_pegs": np.array(pegs),
                f"{side}_tassel": tassel(ang, vel, dt, n)[::sub]}
    return out


if __name__ == "__main__":
    r = run()
    np.savez(sys.argv[1], **r)
    for side in ("left", "right"):
        lean = np.degrees(np.arccos(np.clip(r[side + "_axis"][:, 2], -1, 1)))
        print(side, "pegs", np.degrees(r[side + "_pegs"]).round(0), "lift", np.degrees(r[side + "_arm"]).max().round(1),
              np.degrees(r[side + "_arm"]).min().round(1))
        for t in np.arange(0, LONG, 0.5):
            i = int(t * FPS)
            print(f"{t:5.1f}s lean {lean[i]:5.1f} rate {r[side+'_rate'][i]:6.1f}", end=" |" if (t * 2) % 4 < 3 else "\n")
        print()
        end = r[side + "_axis"][[0, -1]]
        print("leans toward", np.degrees(np.arctan2(end[:, 1], end[:, 0])).round(0), "arm at the end", np.degrees(r[side + "_arm"][-1]).round(1))
