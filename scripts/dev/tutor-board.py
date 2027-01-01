"""The student's work on the first page of the tutor application (/dev/tutor-application), in a real hand: letters,
digits and signs written with a pen by people of the UJI Pen Characters collection (CC BY 4.0, credited in
public/tutor-lake/CREDITS.md). Nothing is drawn from a font. The points were taken at even moments, so how far apart they
lie is how fast the pen moved: that gives each stroke its rhythm and its width.
  https://archive.ics.uci.edu/dataset/177/uji+pen+characters+version+2
  python scripts/dev/tutor-board.py <ujipenchars2.txt> src/app/dev/tutor-application/board-ink.ts"""
import json
import sys

import numpy as np

STUDENT, TUTOR = "tst_UPV_W33", "trn_UPV_W55"
UNIT = 1 / 1000  # a tall digit comes out at about 1
LEAD = 1.62  # from one line to the next

hands, now = {}, None
for row in open(sys.argv[1], encoding="latin1"):
    row = row.strip()
    if row.startswith("WORD"):
        _, sign, who = row.split(" ")[:3]
        now = hands.setdefault(who[:-3], {}).setdefault(sign, [])
        now.append([])
    elif row.startswith("POINTS"):
        now[-1].append(np.array(row.split("#")[1].split(), float).reshape(-1, 2) * UNIT)
pen, red = hands[STUDENT], hands[TUTOR]
rng = np.random.default_rng(7)
base = np.median([max(s[:, 1].max() for s in take) for d in "1248" for take in pen[d]])
tall = np.median([np.ptp(np.concatenate(take)[:, 1]) for d in "1248" for take in pen[d]])


def sign(c, n):
    """One sign as its strokes, standing on the line, its left edge at 0. Every time a little different, as a hand is."""
    if c == "=":
        a, b = pen["-"][n % 2][0], pen["-"][(n + 1) % 2][0]
        mid = np.array([0, base - tall * 0.44])
        strokes = [a - a.mean(0) + mid - [0, tall * 0.115], b - b.mean(0) + mid + [0.02, tall * 0.115]]
    elif c in "+-":
        a = pen["-"][n % 2][0]
        mid = np.array([0, base - tall * 0.44])
        strokes = [a - a.mean(0) + mid]
        if c == "+":
            # the upright: this hand's own 1, no taller than the sign is wide
            b = pen["1"][n % 2][-1]
            b = (b - b.mean(0)) * np.ptp(a[:, 0]) / np.ptp(b[:, 1]) * 1.05
            strokes.append(b + mid)
    else:
        strokes = [s.copy() for s in pen[c][n % 2]]
    lean, size = rng.normal(0, 0.02), 1 + rng.normal(0, 0.018)
    left = min(s[:, 0].min() for s in strokes)
    out = []
    for s in strokes:
        s = (s - [left, base]) / tall * size
        out.append(np.stack([s[:, 0] + s[:, 1] * lean, s[:, 1]], -1))
    return out


def ink(s, slow=1.0):
    """Corners rounded, and how firmly each point was pressed: full when slow, thin in a flick (the quiz's own pen)."""
    gone = np.concatenate([[True], np.linalg.norm(np.diff(s, axis=0), axis=1) > 1e-4])
    at = np.flatnonzero(gone)
    s = s[at]
    q = s.copy()
    q[1:-1] = s[:-2] * 0.2 + s[1:-1] * 0.6 + s[2:] * 0.2
    step = np.linalg.norm(np.diff(q, axis=0), axis=1)
    speed = np.convolve(np.concatenate([step[:1], step]), np.ones(3) / 3, "same") / slow
    press = 0.8 - 0.5 * np.clip((speed - 0.01) / 0.14, 0, 1)
    return [round(float(v), 3) for p, w in zip(q, press) for v in (*p, w)]


out, used = [], {}


def write(row, text, x, marks=None, gap=0.15):
    """A line of work. `marks` says when a sign is there: always, until the correction (`was`), or after it (`is`)."""
    spots = []
    for i, c in enumerate(text):
        if c == " ":
            x += 0.17
            continue
        n = used.get(c, 0)
        used[c] = n + 1
        strokes = sign(c, n)
        wide = max(s[:, 0].max() for s in strokes)
        drop = rng.normal(0, 0.014)
        for k, s in enumerate(strokes):
            out.append({"row": row, "when": (marks or {}).get(i, "always"), "ink": ink(s + [x, row * LEAD + drop])})
        spots.append((x, x + wide))
        x += wide + gap
    return spots


write(0, "2x + 6 = 14", 0.0)
two = write(1, "2x = 14", 0.03)
two += write(1, "+ 6", two[-1][1] + 0.44, {0: "was"})
three = write(2, "2x = ", 0.05)
write(2, "20", three[-1][1] + 0.34, {0: "was", 1: "was"})
write(2, "8", three[-1][1] + 0.38, {0: "is"})
four = write(3, "x = ", 0.72)
write(3, "10", four[-1][1] + 0.34, {0: "was", 1: "was"})
write(3, "4", four[-1][1] + 0.34, {0: "is"})

# the tutor's pen: a ring round the lost sign and its number, a firm minus in its place, and a tick for a right line
plus, six = two[5], two[6]
o = max(red["O"], key=lambda t: len(t[0]))[0][4:-3]
o = (o - (o.min(0) + o.max(0)) / 2) / np.ptp(o, axis=0)
mid = np.array([(plus[0] + six[1]) / 2, LEAD - 0.47])
ring = o * [six[1] - plus[0] + 0.66, 1.52] + mid
out.append({"row": 1, "when": "ring", "ink": ink(ring, 1.5)})
m = red["-"][0][0]
m = (m - m.mean(0)) / np.ptp(m[:, 0]) * (plus[1] - plus[0]) * 1.12
out.append({"row": 1, "when": "minus", "ink": ink(m + [(plus[0] + plus[1]) / 2, LEAD - 0.44])})
ends = [max(max(s["ink"][::3]) for s in out if s["row"] == r and s["when"] in ("always", "is")) for r in range(4)]
v = red["v"][0][0]
v = (v - v[np.argmax(v[:, 1])]) / np.ptp(v[:, 1])
low = int(np.argmax(v[:, 1]))
tick = np.concatenate([v[: low + 1] * [0.62, 0.42], v[low + 1 :] * [1.1, 0.95]])
for r in range(4):
    out.append({"row": r, "when": "tick", "ink": ink(tick * 0.86 + [ends[r] + 0.62, r * LEAD - 0.06])})

every = np.concatenate([np.array(s["ink"]).reshape(-1, 3)[:, :2] for s in out])
low, high = every.min(0), every.max(0)
print("box", low.round(2), high.round(2), "strokes", len(out), "points", len(every))
with open(sys.argv[2], "w") as f:
    f.write("// Made by scripts/dev/tutor-board.py from real pen strokes (UJI Pen Characters, CC BY 4.0). Do not edit by hand.\n")
    f.write("// Each stroke: x, y and how firmly it was pressed, point after point, at even moments. A tall digit is 1 high.\n")
    f.write("export type When = \"always\" | \"was\" | \"is\" | \"ring\" | \"minus\" | \"tick\";\n")
    f.write("export interface Stroke {\n  row: number;\n  when: When;\n  ink: readonly number[];\n}\n")
    f.write(f"export const LEAD = {LEAD};\n")
    f.write(f"export const BOX = {json.dumps([round(float(v), 2) for v in (*low, *high)])};\n")
    f.write("// prettier-ignore\nexport const INK: readonly Stroke[] = [\n")
    f.writelines(f'  {{ row: {s["row"]}, when: "{s["when"]}", ink: {json.dumps(s["ink"], separators=(",", ":"))} }},\n' for s in out)
    f.write("];\n")
