"""The three logo directions of 10 Dec 2026, drawn as SVG paths on a 64 by 64 grid.

Nothing here is used by the site. `build.py` turns these paths into the review page and the SVG files.
"""

import math
import random

# ---------- helpers ----------


def f(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


def pt(p):
    return f"{f(p[0])},{f(p[1])}"


def poly_path(points, closed=False):
    d = "M" + " L".join(pt(p) for p in points)
    return d + (" Z" if closed else "")


def smooth_path(points, closed=True, corners=()):
    """Catmull-Rom through the points, as cubic Beziers. Indices in `corners` stay sharp."""
    n = len(points)
    d = "M" + pt(points[0])
    rng = range(n) if closed else range(n - 1)
    for i in rng:
        p0 = points[(i - 1) % n] if (closed or i > 0) else points[i]
        p1 = points[i]
        p2 = points[(i + 1) % n]
        p3 = points[(i + 2) % n] if (closed or i + 2 < n) else p2
        k = 1 / 6
        c1 = (p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k)
        c2 = (p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k)
        if i in corners:
            c1 = p1
        if (i + 1) % n in corners:
            c2 = p2
        d += f" C{pt(c1)} {pt(c2)} {pt(p2)}"
    return d + (" Z" if closed else "")


def rotate(p, deg, c=(0, 0)):
    a = math.radians(deg)
    x, y = p[0] - c[0], p[1] - c[1]
    return (c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a))


# ---------- A: Vortex street ----------
# Wind passing an island curls into a row of alternating eddies. Seen from space over the ocean, it is
# called a Karman vortex street, after Theodore von Karman, the same man as the Karman line.


def spiral(cx, cy, r_out, r_in, turns, start_deg, clockwise, tail=0.0, steps=64):
    pts = []
    sign = 1 if clockwise else -1
    a0 = math.radians(start_deg)
    if tail:
        # a short straight lead into the curl, along the tangent at the outer end
        tx, ty = -math.sin(a0) * sign, math.cos(a0) * sign
        sx, sy = cx + r_out * math.cos(a0), cy + r_out * math.sin(a0)
        pts.append((sx - tx * tail, sy - ty * tail))
    for i in range(steps + 1):
        t = i / steps
        a = a0 + sign * t * turns * 2 * math.pi
        r = r_out + (r_in - r_out) * (t**0.85)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def vortex_mark(simple=False):
    """Returns (ink_paths_as_strokes, accent_circle)."""
    if simple:
        curls = [
            spiral(29, 24, 9.5, 1.6, 1.55, 78, False, tail=9),
            spiral(48, 40, 10, 1.7, 1.55, 282, True, tail=9),
        ]
        dot = (8.5, 32, 5.5)
    else:
        curls = [
            spiral(23, 25.5, 6.2, 0.9, 1.7, 78, False, tail=7),
            spiral(37.5, 39, 7.0, 1.0, 1.7, 282, True, tail=7),
            spiral(52.5, 25, 7.9, 1.1, 1.7, 78, False, tail=7),
        ]
        dot = (8.5, 32.5, 4.0)
    return [poly_path(c) for c in curls], dot


# ---------- B: Sprout K ----------
# Karma is effort that comes back. The K grows: a stem, one leaf reaching up, one leaf resting.


def leaf(base, tip, half_w, bias=0.0, rib=True):
    """A leaf from base to tip. bias > 0 bulges the clockwise side more."""
    bx, by = base
    tx, ty = tip
    L = math.hypot(tx - bx, ty - by)
    ux, uy = (tx - bx) / L, (ty - by) / L
    nx, ny = -uy, ux  # left normal

    def at(s, w):
        return (bx + ux * L * s + nx * w, by + uy * L * s + ny * w)

    wl, wr = half_w * (1 + bias), half_w * (1 - bias)
    d = (
        f"M{pt(base)} C{pt(at(0.18, wl * 1.25))} {pt(at(0.62, wl * 1.25))} {pt(tip)}"
        f" C{pt(at(0.62, -wr * 1.25))} {pt(at(0.18, -wr * 1.25))} {pt(base)} Z"
    )
    if rib:
        # a thin midrib cut out of the leaf (even-odd fill)
        s0, s1, rw = 0.16, 0.78, 0.55
        a, b = at(s0, 0), at(s1, 0)
        d += (
            f" M{pt(a)} Q{pt(at((s0 + s1) / 2, rw * 2))} {pt(b)}"
            f" Q{pt(at((s0 + s1) / 2, -rw * 2))} {pt(a)} Z"
        )
    return d


def sprout_mark():
    stem = (
        "M18.4,57.2 C18.9,44 19.4,28 20.1,10.6 C20.3,7.4 21.6,5.6 23.2,5.6"
        " C24.8,5.6 26.1,7.4 26.3,10.6 C26.9,28 27.4,44 27.9,57.2"
        " C27.9,59.3 25.8,60.4 23.15,60.4 C20.5,60.4 18.4,59.3 18.4,57.2 Z"
    )
    up = leaf((26.2, 34.5), (55.5, 7.5), 6.2, bias=0.05)
    down = leaf((26.8, 37.2), (50.5, 57.5), 4.6, bias=-0.1)
    return stem, up, down


# ---------- C: Quill feather ----------
# One feather that is also a pen: the lift that carries you up, and the writing that earns it.


def feather_outline(seed=7, wobble=0.22):
    rnd = random.Random(seed)
    tip_y, base_y = -30.0, 11.0
    wR, wL = 10.2, 7.0

    def width(t, w):
        return w * math.sin(math.pi * (t**0.82)) ** 0.9

    def edge(side, notches):
        w = wR if side > 0 else wL
        pts, corners = [], []
        n = 22
        notch_ts = sorted(notches)
        i = 0
        while i <= n:
            t = i / n
            y = tip_y + (base_y - tip_y) * t
            x = side * max(width(t, w), 1.15)
            pts.append((x + rnd.uniform(-wobble, wobble) * (t > 0.05), y))
            for nt in notch_ts:
                if t <= nt < t + 1 / n:
                    yy = tip_y + (base_y - tip_y) * nt
                    xx = side * width(nt, w)
                    corners.append(len(pts))
                    pts.append((xx, yy))
                    corners.append(len(pts))
                    pts.append((xx * 0.3, yy + 4.6))  # the split follows a barb toward the shaft
                    t2 = nt + 0.06
                    corners.append(len(pts))
                    pts.append((side * width(t2, w) * 0.97, tip_y + (base_y - tip_y) * t2))
            i += 1
        return pts, corners

    right, rc = edge(1, [0.40, 0.64])
    left, lc = edge(-1, [0.53])
    # the bare quill below the vane, cut to a writing point
    quill_r = [(1.6, 13.5), (1.9, 19.5), (1.2, 25.5), (0.15, 31.0)]
    quill_l = [(-1.55, 25.0), (-1.8, 19.5), (-1.5, 13.5)]
    pts = right + quill_r + quill_l + list(reversed(left))[:-1]
    corners = set(rc)
    corners.add(len(right) + len(quill_r) - 1)  # the point of the pen
    off = len(right) + len(quill_r) + len(quill_l)
    nl = len(left)
    for c in lc:
        corners.add(off + (nl - 1 - c))
    corners.add(0)
    return pts, corners


def quill_mark(angle=36, center=(32.5, 32), scale=1.12):
    pts, corners = feather_outline()
    tr = [rotate((p[0] * scale + center[0], p[1] * scale + center[1]), angle, center) for p in pts]
    outline = smooth_path(tr, closed=True, corners=corners)
    # the shaft drawn through the vane, and the slit of the pen, cut out (even-odd)
    shaft = [(0.0, -25.5), (0.55, -8), (0.75, 10.5), (-0.75, 10.5), (-0.55, -8)]
    shaft = [rotate((p[0] * scale + center[0], p[1] * scale + center[1]), angle, center) for p in shaft]
    slit = [(0.45, 22.0), (0.2, 29.2), (-0.15, 22.0)]
    slit = [rotate((p[0] * scale + center[0], p[1] * scale + center[1]), angle, center) for p in slit]
    hole = rotate((0.15 * scale + center[0], 21.0 * scale + center[1]), angle, center)
    cut = smooth_path(shaft, closed=True) + " " + poly_path(slit, closed=True)
    r = 0.85
    cut += (
        f" M{f(hole[0] - r)},{f(hole[1])} a{f(r)},{f(r)} 0 1,0 {f(2 * r)},0"
        f" a{f(r)},{f(r)} 0 1,0 {f(-2 * r)},0 Z"
    )
    return outline + " " + cut
