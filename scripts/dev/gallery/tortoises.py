"""How the small-steps sculpture moves (Rai and others 2023). Two tortoises, the same road, the same lettuce at its end.
The lower one sees only the lettuce, far away: it walks a little, stops, and puts it off inside its shell. To the upper
one a reed bows down every few steps with a single leaf, and it walks from leaf to leaf. (Founder, 2026-12-24: they are
to be far apart at the end, to show clearly that one way is better.)

The legs are worked out from the ground: a foot that stands does not slide, so the steps come from the distance walked.

    python scripts/dev/gallery/tortoises.py $GALLERY_OUT/tortoises.npz      (numpy only)

Then as sand.py says, with "steps" for "retrieval".
"""
import sys

import numpy as np
from crows import soft, track

FPS, LONG = 60, 18.5
ROAD = 1.30                              # from the first place a tortoise stands to the last
LEAVES = 7
STEP = ROAD / (LEAVES + 0.0)
CYCLE = 0.124                            # how far four steps take it
EVERY, BITE, START = 1.62, 0.5, 1.0      # seconds for each leaf, of which so many to eat it


def walk(t, goes):
    """The way walked: each part has a start, a length and a time, slow to begin and to end."""
    x = np.zeros(len(t))
    for at, far, long in goes:
        k = np.clip((t - at) / long, 0, 1)
        ease = min(0.3, 0.22 / long)
        # even in the middle
        v = np.where(k < ease, k**2 / (2 * ease), np.where(k > 1 - ease, 1 - ease - (1 - k) ** 2 / (2 * ease), k - ease / 2))
        x += far * v / (1 - ease)
    return x


def legs(x, going):
    """For each leg how far it reaches forward and how high it is lifted, both from -1 to 1 and 0 to 1."""
    out = []
    # a tortoise moves one leg at a time: hind, then the fore leg of the same side
    for start in (0.25, 0.75, 0.0, 0.5):            # fore left, fore right, hind left, hind right
        p = (x / CYCLE + start) % 1
        stand = 0.7
        reach = np.where(p < stand, 1 - 2 * p / stand, -1 + 2 * soft((p - stand) / (1 - stand)))
        lift = np.where(p < stand, 0, np.sin(np.pi * np.clip((p - stand) / (1 - stand), 0, 1)))
        out += [reach, lift * going]
    return out


if __name__ == "__main__":
    t = np.arange(int(LONG * FPS) + 1) / FPS
    out = {"t": t}

    # from leaf to leaf
    goes, bites = [], []
    for k in range(LEAVES):
        a = START + k * EVERY
        goes.append((a, STEP if k else STEP, EVERY - BITE))
        bites.append(a + EVERY - BITE + 0.14)
    x = walk(t, goes)
    end = START + LEAVES * EVERY
    neck, nod = [], []
    for b in bites[:-1]:
        # it stretches, takes the leaf, and draws back
        neck += [(b - 0.3, 0.3, 0.16), (b + 0.02, 0, 0.2)]
        nod += [(b - 0.34, 0.16, 0.2), (b + 0.03, -0.2, 0.14), (b + 0.2, 0.0, 0.2)]
    # at the lettuce it stays, and eats
    for i in range(6):
        b = bites[-1] - 0.1 + i * 0.92
        neck += [(b, 0.42, 0.24), (b + 0.34, 0.1, 0.3)]
        nod += [(b, 0.32, 0.24), (b + 0.34, -0.1, 0.24)]
    out |= dict(up_x=x, up_neck=track(0, neck, t), up_nod=track(0, nod, t), up_hide=np.zeros(len(t)), up_yaw=np.zeros(len(t)))
    for k in range(LEAVES - 1):
        b = bites[k]
        bow = soft((t - (START + k * EVERY) + 0.35) / 0.5)
        s = np.clip(t - b - 0.05, 0, None)
        # rid of its leaf, the reed swings back up and trembles
        back = 1 - np.exp(-s * 5) * np.cos(s * 19)
        out[f"bow{k}"] = bow * (1 - back * (s > 0))
        out[f"eaten{k}"] = np.clip((t - b) / 0.09, 0, 1)

    # to the lettuce, one day
    x = walk(t, [(1.3, 0.165, 1.75), (7.1, 0.12, 1.45), (13.7, 0.085, 1.2)])
    hide = track(0, [(4.5, 1, 0.5), (6.35, 0, 0.55), (10.2, 1, 0.55), (12.7, 0.0, 0.7), (16.2, 0.62, 0.8)], t)
    neck = track(0, [(3.2, 0.42, 0.45), (4.3, 0, 0.3), (8.75, 0.5, 0.5), (10.0, 0, 0.3), (15.0, 0.35, 0.5), (16.1, 0, 0.4)], t)
    nod = track(0, [(3.15, -0.55, 0.45), (4.3, 0.1, 0.3), (6.7, -0.1, 0.3), (8.7, -0.6, 0.5), (9.9, 0.25, 0.4), (12.9, 0, 0.4),
                    (15.0, -0.6, 0.5), (16.1, 0.3, 0.5)], t)
    # it looks at the other one go by, over its shoulder
    yaw = track(0, [(3.6, 0.3, 0.3), (4.1, 0, 0.3), (9.2, 0.55, 0.35), (9.9, 0, 0.3), (15.35, 0.6, 0.4), (16.1, 0.15, 0.4)], t)
    out |= dict(low_x=x, low_neck=neck, low_nod=nod, low_hide=hide, low_yaw=yaw)
    for row in ("up", "low"):
        x = out[row + "_x"]
        going = np.clip(np.gradient(x, t) / 0.04, 0, 1)
        out[row + "_going"] = going
        for name, v in zip(("fl", "fl_up", "fr", "fr_up", "hl", "hl_up", "hr", "hr_up"), legs(x, going)):
            out[f"{row}_{name}"] = v
    print("up walked", round(float(out["up_x"][-1]), 3), "by", round(end, 2), "s; low", round(float(x[-1]), 3), "of", ROAD)
    np.savez(sys.argv[1], **out)
