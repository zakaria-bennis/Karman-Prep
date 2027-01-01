"""Whether a figure keeps its size: its bones may not stretch, its joints may not come apart, and a limb may not swell or shrink as it bends.

    uv run --with numpy --with scipy python scripts/dev/museum/works/steady.py <folder> <study> <part>... [21.5-33]

Reads what `figure.mjs told` wrote. For a joint it finds the one point that both its bones carry to the same place, and says how far apart they
carry it at worst. For a limb it closes the skin at both ends and says how much room is in it, against the middle picture of the film, or of
the seconds named: the lifters grow strong in theirs."""
import json, sys
import numpy as np
from clip import NAMES, Part

LIMBS = {"arm": 4, "forearm": 5, "thigh": 7, "shin": 8}
# the lifters' bones have their own numbers (acts.py)
STRONG = {0: 0, 1: 2, **{4 + k + s: 7 + n + t for s, t in ((0, 0), (6, 12)) for k, n in enumerate((0, 1, 2, 8, 9, 10))}}
JOINTS = [(b + s, c + s) for s in (0, 6) for b, c in ((4, 5), (5, 6), (7, 8), (8, 9))] + [(0, 7), (0, 13)]


def tube(part, group):
    """The faces of a limb, and lids on its open ends."""
    mine = np.zeros(len(part.p), bool)
    mine[part.groups[group]] = True
    F = part.index[mine[part.index].all(1)]
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    # points that lie on each other are one point: a seam is not an end
    _, same = np.unique(np.round(part.p, 5), axis=0, return_inverse=True)
    k = same.reshape(-1)[e]
    there = {tuple(x) for x in k}
    rim = e[[(b, a) not in there for a, b in k]]
    up = {}
    def top(x):
        while up.setdefault(x, x) != x:
            x = up[x]
        return x
    for a, b in same.reshape(-1)[rim]:
        up[top(a)] = top(b)
    ends = np.array([top(a) for a in same.reshape(-1)[rim][:, 0]])
    return F, [rim[ends == g] for g in np.unique(ends)]


def room(q, F, ends):
    o = q[F].mean((0, 1))
    six = lambda a, b, c: np.einsum("ni,ni->n", a - o, np.cross(b - o, c - o)).sum()
    v = six(q[F[:, 0]], q[F[:, 1]], q[F[:, 2]])
    for rim in ends:
        m = q[rim].mean((0, 1))
        v += six(q[rim[:, 1]], q[rim[:, 0]], np.broadcast_to(m, (len(rim), 3)))
    return v / 6


if __name__ == "__main__":
    folder, study, *names = sys.argv[1:]
    told = json.load(open(f"{folder}/{study}.json"))
    parts = [Part(p, k, told["count"]) for k, p in enumerate(told["parts"]) if p["name"] in names]
    span = next(([int(float(x) * 30) for x in n.split("-")] for n in names if n[0].isdigit()), [0, told["count"]])
    seen = set()
    for part in parts:
        if part.name in seen:                               # the pitcher wears the same
            continue
        seen.add(part.name)
        B = part.bones.astype(float)
        R, t = B[..., :3], B[..., 3]
        size = np.linalg.svd(R, compute_uv=False)
        apart = {}
        for a, b in JOINTS:
            i, j_ = (STRONG[a], STRONG[b]) if R.shape[1] == 41 else (a, b)
            A, y = (R[:, i] - R[:, j_]).reshape(-1, 3), (t[:, j_] - t[:, i]).reshape(-1)
            j = np.linalg.lstsq(A, y, rcond=None)[0]
            apart[b] = np.linalg.norm((A @ j - y).reshape(-1, 3), axis=1).max()
        worst = max(apart, key=apart.get)
        print(f"{part.name}: a bone is between {size.min():.4f} and {size.max():.4f} of its size; joints apart {1000 * apart[worst]:.1f} mm at worst ({NAMES[worst]})")
        for limb, g in LIMBS.items():
            for s, side in ((0, "left"), (6, "right")):
                if len(part.groups.get(g + s, ())) < 200:
                    continue
                F, ends = tube(part, g + s)
                every = np.arange(len(part.p))
                v = np.array([room(part.at(f, every)[0], F, ends) for f in range(span[0], min(span[1], told["count"]), 6)])
                v = v / np.median(v)
                print(f"   {side} {limb}: {100 * v.min():.0f}% to {100 * v.max():.0f}% of its room, {100 * v.std():.1f}% from picture to picture")
