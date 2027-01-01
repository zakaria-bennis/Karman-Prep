"""Where a figure passes through itself, its clothes, its things, the rock or the wall, in every picture of its story.

    node scripts/dev/museum/figure.mjs told <folder> <study> day hall       the page writes down what stands where
    uv run --with numpy --with scipy python scripts/dev/museum/works/clip.py <folder> <study> [out.json]

A point is inside another part when it lies behind that part's nearest skin. How deep is given in millimeters of the hall, where one
dot of a laptop's screen is about 4. A hand may hold a thing and a foot may stand: those get a little room (GRIP, GROUND). What lies in
another part nearly all the time is sewn on (a cloak at its collar), and a shoe stands in its trouser leg, and that does not count. A body is meant to be inside
what it wears; there it counts when it comes out through it."""
import base64, json, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.spatial import cKDTree

SEEN = 0.006            # shallower than this nobody can see it
FAR = 0.05              # a point farther inside than this from any skin belongs to nothing
GRIP, GROUND = 0.030, 0.012
FOLD = 0.016            # cloth that bunches where a body bends: the shirt's hem on a thigh that is drawn up
NAMES = ["pelvis", "chest", "neck", "head"] + [f"{s} {b}" for s in ("left", "right") for b in ("arm", "forearm", "hand", "thigh", "shin", "foot")]
# a whole skeleton (person.py) has these besides: each counts as the limb it helps
_whole = [0, *(k + s for s in (0, 6) for k in (4, 5, 6, 7, 8)), 9, 15, 4, 10]
_strong = [0, 0, 1, 2, 3, 3, 3, *(k for s in (0, 6) for k in (4 + s, 5 + s, *[6 + s] * 6, 7 + s, 8 + s, 9 + s, 9 + s)), *(k + s for s in (0, 6) for k in (4, 5, 6, 7, 8))]
HELPS = {n: np.array(h) for n, h in ((31, [*range(16), *_whole]), (41, _strong))}          # the lifters' (acts.py) has fingers too
HANDS, FEET = {6, 12}, {9, 15}
ROCKS = ("water-rock", "book-ground", "moon-ground", "knight-rock", "spotter-rock", "bat-rock", "moon-step")
HELD = ("water-brass", "water-glass", "sword", "shield", "rag", "book-cover", "book-leaves", "book-spine", "spotter-", "made", "fork", "head", "highlighter", "ball", "bat-bat")
SKIP = ("moon-ball", "book-sun", "water-fill", "water-glass", "water-tree", "water-roots")
MOST = (700, 2600)      # points asked, points of skin they are asked against
SEWN = 0.88             # of the time
WEARS = {"knight-a": ("plate-a",), "knight-b": ("plate-b",), "knight-a-worn": ("plate-a",), "knight-b-worn": ("plate-b",), "bat-skin": ("bat-shirt", "bat-pants", "bat-gloves", "bat-mitt", "bat-shoes", "bat-helmet"), "bat-pants": ("bat-shirt", "bat-shoes"), "bat-shirt": ("bat-shoes",), "spotter-body": ("spotter-trunks", "spotter-belt"), "spotter-trunks": ("spotter-belt",)}
# these are built into each other: a joint in its socket, a beard on its chin
INTO = {(2, 1), (1, 1), (1, 4), (1, 10), (2, 4), (2, 10), (6, 5), (12, 11), (9, 8), (15, 14), (5, 4), (5, 5), (11, 10), (11, 11), (8, 8), (14, 14)}
JOINED = [{"spotter-arm", "spotter-stand"}, {"spotter-arm", "spotter-fore"}, {"spotter-fore", "spotter-hand"}, {"spotter-beard", "spotter-body"}, {"spotter-screen", "spotter-stand"}]


def read(s, kind=np.float32):
    return np.frombuffer(base64.b64decode(s), kind)


class Part:
    def __init__(self, p, k, count):
        self.name, self.k = p["name"] or "made", k
        n = p["n"]
        f = {a: read(b).reshape(count, -1) for a, b in p["film"].items()}
        self.show, self.move = f["show"][:, 0] > 0, f["move"].reshape(count, 3, 4)
        self.anew = p["anew"]
        self.index = read(p["index"], np.uint32).reshape(-1, 3)
        self.through = "THROUGH" in p["defines"]
        if self.anew:
            self.p = f["position"].reshape(count, n, 3)
            self.groups = {-1: np.arange(n)}
        else:
            self.p, self.n = read(p["position"]).reshape(n, 3), read(p["normal"]).reshape(n, 3)
            self.groups = {-1: np.arange(n)}
        self.bones = None
        if "bones" in p:
            self.bones = f["bones"].reshape(count, p["joints"], 3, 4)
            self.b, w = read(p["bones"]).reshape(n, 4).round().astype(int), read(p["weights"]).reshape(n, 4).copy()
            self.w = w / np.maximum(w.sum(1, keepdims=True), 1e-6)
            main = self.b[np.arange(n), self.w.argmax(1)]
            main = HELPS[p["joints"]][main] if p["joints"] in HELPS else main
            self.groups = {int(b): np.flatnonzero(main == b) for b in np.unique(main) if (main == b).sum() > 60}
        self.slim = read(p["slim"]).reshape(n, 3) if "slim" in p else None
        self.full = f.get("full")
        self.much = f.get("much")
        if self.much is not None:
            self.much = self.much.reshape(count, -1, 2, 4)
            self.pick = f["pick"].reshape(count, -1).round().astype(int)
            self.soft = (read(p["soft"], np.uint8).reshape(-1, 2, p["rows"] * 1024, 4)[:, :, :n].astype(np.float32) - 128) / 255
        used = np.unique(self.index)
        self.groups = {g: np.intersect1d(v, used) for g, v in self.groups.items()}
        rng = np.random.default_rng(1)
        ask, skin = MOST if len(self.groups) < 17 else (240, 900)
        self.ask = {g: v if len(v) < ask else np.sort(rng.choice(v, ask, False)) for g, v in self.groups.items()}
        self.skin = {g: v if len(v) < skin else np.sort(rng.choice(v, skin, False)) for g, v in self.groups.items()}
        # parts that meet at a joint always touch
        self.near = set()
        if self.bones is not None:
            t = {g: cKDTree(self.p[v]) for g, v in self.skin.items()}
            for a in t:
                for b in t:
                    if a < b and t[a].query(self.p[self.skin[b]])[0].min() < 0.012:
                        self.near |= {(a, b), (b, a)}

    def at(self, f, idx):
        """Where these points are, and which way they face."""
        if self.anew:
            p, n = self.p[f][idx], None
        else:
            p, n = self.p[idx], self.n[idx]
            if self.much is not None:
                gives = np.einsum("kcx,kcnx->cnx", self.much[f], self.soft[self.pick[f]][:, :, idx])
                p, n = p + gives[0, :, :3], n + gives[1, :, :3]
            if self.bones is not None:
                if self.slim is not None:
                    p = p + self.slim[idx] * (self.full[f][self.b[idx]] * self.w[idx]).sum(1)[:, None]
                M = (self.bones[f][self.b[idx]] * self.w[idx][:, :, None, None]).sum(1)
                p, n = np.einsum("nij,nj->ni", M[:, :, :3], p) + M[:, :, 3], np.einsum("nij,nj->ni", M[:, :, :3], n)
        m = self.move[f]
        p = p @ m[:, :3].T + m[:, 3]
        if n is not None:
            n = n @ m[:, :3].T
            n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
        return p, n

    def label(self, g):
        if g < 0:
            return self.name
        people = self.bones.shape[1] in (16, *HELPS)
        return f"{self.name}, {NAMES[g] if people else f'bone {g}'}"


NODES_ = range(33)          # a dragon's spine: tail, trunk, neck


def allowed(a, ga, b, gb):
    """How deep these two may lie in each other."""
    rock = lambda p: p.name.startswith(ROCKS)
    if rock(a) and rock(b) or {a.name, b.name} in JOINED:
        return None
    if rock(a) or rock(b):
        return GROUND
    beast = a.name.split("-")[0]
    if beast in ("dragon", "toy") and beast == b.name.split("-")[0]:
        # legs and wings are set into the trunk, and the wing's skin grows out of the flank and hangs on its arm
        trunk = lambda g, p: "wings" not in p.name and len(NODES_) // 3 < g < len(NODES_) - 6
        limb = lambda g, p: "wings" in p.name or g > len(NODES_) + 1
        if trunk(ga, a) and limb(gb, b) or trunk(gb, b) and limb(ga, a) or limb(ga, a) and limb(gb, b) and "wings" in a.name + b.name:
            return None
    if {a.name, b.name} <= {"spotter-hand", "made"}:    # fingers closed round a bar
        return GROUND
    if a.name == b.name == "spotter-body" and {ga, gb} & {0, 1} and {ga, gb} & {7, 13}:
        return FOLD
    if b.name + "-worn" == a.name or a.name + "-worn" == b.name:          # one person: his neck goes down into the collar, his hood hangs on it, a hand comes out of a sleeve, a bare forearm out of a rolled one, a leg goes into a boot
        bare, cloth = (ga, gb) if b.name.endswith("-worn") else (gb, ga)
        if (bare, cloth) in INTO:
            return None
    if a is not b and (ga in HANDS and b.name.startswith(HELD) or gb in HANDS and a.name.startswith(HELD)):
        return GRIP
    if a is b and len(a.groups) == 16 and {ga, gb} in ({1, 7}, {1, 13}, {0, 8}, {0, 14}):
        return FOLD
    return SEEN


def worn(a, b):
    """True where one of the two is a body and the other its clothes, on the same bones."""
    for x, y in ((a, b), (b, a)):
        if y.name in WEARS.get(x.name, ()) and x.bones is not None and y.bones is not None and x.bones.shape == y.bones.shape:
            return np.allclose(x.bones[9], y.bones[9], atol=2e-3)
    return False


def under(body, cloth):
    """Points of the body that its clothes cover, each with the piece of cloth right over it, as they were cast."""
    used = np.unique(cloth.index)
    rng = np.random.default_rng(2)
    mine = np.unique(body.index)
    mine = np.sort(rng.choice(mine, min(6000, len(mine)), False))
    d, i = cKDTree(cloth.p[used]).query(body.p[mine], k=24, distance_upper_bound=0.03)
    out, over = [], []
    for v, dd, ii in zip(mine, d, i):
        ok = np.isfinite(dd)
        c = used[ii[ok]]
        up = (cloth.n[c] @ body.n[v] > 0.5) & (((body.p[v] - cloth.p[c]) * cloth.n[c]).sum(1) < -0.001)
        if up.any():
            out.append(v), over.append(c[up][0])
    return np.array(out, int), np.array(over, int)


def look(job):
    parts, frames, fit, sewn, layers = LOADED
    found, wall, inside_ = {}, {}, {}
    for f in frames[job::JOBS]:
        spots = []
        for p in parts:
            if not p.show[f]:
                continue
            for g in p.groups:
                q, _ = p.at(f, p.ask[g])
                spots.append((p, g, q, q.min(0), q.max(0)))
                if not p.name.startswith(ROCKS) and not p.through:
                    deep = -(q[:, 2] * fit[3] + fit[2]).min()
                    if deep > SEEN:
                        wall.setdefault(f"{p.label(g)} / the wall", []).append((f, float(deep)))
        for body, cloth, v, c in layers:
            if not len(v) or not (body.show[f] and cloth.show[f]):
                continue
            (p, _), (q, n) = body.at(f, v), cloth.at(f, c)
            out = ((p - q) * n).sum(1)
            side = np.linalg.norm(p - q, axis=1)
            bare = np.sort(np.where(side < 0.04, out, 0))[-3:].min() * fit[3]
            if bare > 0.004:
                found.setdefault(f"{body.name} comes out of {cloth.name}", []).append((f, float(bare)))
        trees = {}
        for a, ga, q, lo, hi in spots:
            for b, gb, _, lo2, hi2 in spots:
                if a is b and (ga == gb or (ga, gb) in a.near) or b.anew or a.name.startswith(ROCKS) or worn(a, b):
                    continue
                room = allowed(a, ga, b, gb)
                if room is None or (lo > hi2).any() or (hi < lo2).any():
                    continue
                key = (b.k, gb)
                if key not in trees:
                    s, n = b.at(f, b.skin[gb])
                    trees[key] = (cKDTree(s), s, n)
                tree, s, n = trees[key]
                inside = ((q > lo2) & (q < hi2)).all(1)
                if not inside.any():
                    continue
                w = q[inside]
                d, i = tree.query(w, k=4, distance_upper_bound=FAR)
                ok = np.isfinite(d).all(1)
                if not ok.any():
                    continue
                w, i, d = w[ok], i[ok], d[ok]
                deep = ((s[i] - w[:, None]) * n[i]).sum(-1)
                # behind every one of the nearest pieces of skin, and more behind it than beside it
                deep = np.where((deep > 0).all(1) & (deep[:, 0] > 0.55 * d[:, 0]), deep.min(1), 0)
                key = (a.k, ga, b.k, gb)
                at = np.flatnonzero(inside)[ok]
                hit = at[deep * fit[3] > 0.002]
                if sewn is None:
                    inside_.setdefault(key, []).append(hit)
                    continue
                if key in sewn:
                    deep = np.where(sewn[key][at], 0, deep)
                # three points or more: a single one is noise
                third = float(np.sort(deep)[-3]) * fit[3] if len(deep) > 2 else 0
                if third > room:
                    la, lb = a.label(ga), b.label(gb)
                    found.setdefault(" / ".join(sorted((la, lb))), []).append((f, third))
    return (found, wall) if sewn is not None else inside_


JOBS = 4
if __name__ == "__main__":
    folder, study = sys.argv[1:3]
    t0 = time.time()
    told = json.load(open(f"{folder}/{study}.json"))
    count = told["count"]
    parts = [Part(p, k, count) for k, p in enumerate(told["parts"]) if not p["clear"] and not p["name"].startswith(SKIP) and p["n"] > 8]
    fit = told["fit"]
    layers = [(a, b, *under(a, b)) for a in parts for b in parts if b.name in WEARS.get(a.name, ()) and worn(a, b)]
    import multiprocessing as mp
    # first a look at some of the pictures, for what is sewn on
    some = np.arange(count)[:: max(1, count // 60)]
    LOADED = (parts, some, fit, None, [])
    sewn = {}
    with ProcessPoolExecutor(JOBS, mp_context=mp.get_context("fork")) as pool:
        for got in pool.map(look, range(JOBS)):
            for key, hits in got.items():
                n = len(parts[[p.k for p in parts].index(key[0])].ask[key[1]])
                sewn[key] = sewn.get(key, np.zeros(n)) + np.bincount(np.concatenate(hits), minlength=n)
    shown = {p.k: max(1, int(p.show[some].sum())) for p in parts}
    sewn = {k: v >= SEWN * min(shown[k[0]], shown[k[2]]) for k, v in sewn.items()}
    LOADED = (parts, np.arange(count), fit, sewn, layers)
    del told["parts"]
    total = {}
    with ProcessPoolExecutor(JOBS, mp_context=mp.get_context("fork")) as pool:
        for pair in pool.map(look, range(JOBS)):
            for part in pair:
                for k, v in part.items():
                    total.setdefault(k, {}).update({f: max(d, total.get(k, {}).get(f, 0)) for f, d in v})
    bad = {f for v in total.values() for f in v}
    rows = sorted(((k, len(v), max(v.values()), max(v, key=v.get), min(v), max(v)) for k, v in total.items()), key=lambda r: -r[1] * r[2])
    fps = told["FPS"]
    print(f"{study}: something passes through something in {len(bad)} of {count} pictures ({100 * len(bad) / count:.0f}%); worst {1000 * max([r[2] for r in rows], default=0):.0f} mm; {len(rows)} pairs, {sum(r[1] for r in rows) / count:.1f} in an average picture   [{time.time() - t0:.0f} s]")
    for k, n, deep, at, a, b in rows[:24]:
        print(f"  {n:5d} pictures  {1000 * deep:4.0f} mm at {at / fps:5.1f} s  ({a / fps:.1f} to {b / fps:.1f})  {k}")
    if len(sys.argv) > 3:
        json.dump(dict(study=study, pictures=count, clipped=len(bad), worst_mm=round(1000 * max([r[2] for r in rows], default=0)), average=round(sum(r[1] for r in rows) / count, 2), pairs={r[0]: [r[1], round(1000 * r[2])] for r in rows}), open(sys.argv[3], "w"), indent=1)
