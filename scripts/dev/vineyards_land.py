"""The land of the vineyards (vineyards-scene.py): the Mosel's bend at Trittenheim, on a map of five metres to a dot. River, hills,
woods and the open fields of the heights are where they truly are (Copernicus GLO-30, a Sentinel-2 picture of October 10, 2018). The
vines are laid out as they are there: tracks run along the river, one above the other, and between two tracks lie long narrow plots
whose rows run straight down to the water. Every plot has its own owner, so its own colour, age and spacing; those are ours."""
import math

import cv2
import numpy as np
from scipy.ndimage import binary_closing, distance_transform_edt, gaussian_filter, label, map_coordinates
from scipy.spatial import cKDTree
from skimage.graph import MCP_Geometric

STEP, X0, X1, Y0, Y1 = 5.0, -4600.0, 4600.0, -700.0, 11600.0
GOLD, LEMON, GREEN, RUST, WINE, BROWN = (np.array(c, "f4") for c in ((0.300, 0.208, 0.034), (0.215, 0.205, 0.036), (0.098, 0.122, 0.030), (0.190, 0.092, 0.034), (0.105, 0.030, 0.028), (0.130, 0.096, 0.060)))


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lumps(metres, seed, times=4, fall=0.55):
    """Unevenness around 0 with a spread of about 1: a function of the spot."""
    r, layers, much = np.random.default_rng(seed), [], 1.0
    for _ in range(times):
        n = gaussian_filter(r.normal(size=(256, 256)), 3, mode="wrap")
        layers.append(((n / n.std()).astype("f4"), metres / 5, much, r.uniform(0, 256, 2), r.uniform(0, math.tau)))
        metres, much = metres / 2.7, much * fall
    total = math.sqrt(sum(q[2] ** 2 for q in layers))

    def at(x, y):
        out = 0.0
        for n, cell, much, (a, b), turn in layers:
            c, s = math.cos(turn) / cell, math.sin(turn) / cell
            out = out + much * map_coordinates(n, [(s * x + c * y + a) % 256, (c * x - s * y + b) % 256], order=1, mode="grid-wrap")
        return out / total

    return at


class Valley:
    def __init__(self, truth, village):
        self.truth, self.village = truth, village
        self.age = lumps(75, 19, 3)
        self.r = r = np.random.default_rng(77)
        self.gx, self.gy = gx, gy = np.meshgrid(np.arange(X0, X1, STEP), np.arange(Y0, Y1, STEP))
        self.high = gaussian_filter(truth(gx, gy, 1) + truth.sea, 1.2).astype("f4")
        seen, leaf = truth.colour(gx, gy), truth.leafy(gx, gy)
        warm = seen[..., 0] * (1 + leaf) / np.maximum(1 - leaf, 0.05)
        wet = gaussian_filter((seen[..., 1] - warm) / np.maximum(seen[..., 1] + warm, 0.02), 1.0)
        water = binary_closing(wet > 0.05, np.ones((3, 3)), iterations=7)  # over the bridge and the boats
        lab, _ = label(water)
        sizes = np.bincount(lab.ravel())
        sizes[0] = 0
        water = lab == sizes.argmax()
        water = gaussian_filter(water.astype("f4"), 3.0) > 0.5
        self.level = float(np.median(self.high[water]))
        print("river at", round(self.level, 1), "spread", np.percentile(self.high[water], (5, 95)).round(1), "wide", round(2 * distance_transform_edt(water).max() * STEP), flush=True)
        t = (distance_transform_edt(~water) - distance_transform_edt(water)) * STEP
        self.t = gaussian_filter(t, 1.2).astype("f4")
        # the middle of the river, from one end to the other
        k = 4
        w = water[::k, ::k]
        cost = np.where(w, 1 / (0.05 + distance_transform_edt(w) ** 2), -1)
        def farthest(p):
            m = MCP_Geometric(cost)
            c, _ = m.find_costs([p])
            c = np.where(np.isfinite(c), c, -1)
            return m, tuple(int(v) for v in np.unravel_index(c.argmax(), c.shape))
        one = farthest(tuple(int(v) for v in np.argwhere(w)[0]))[1]
        m, two = farthest(one)
        path = np.array(m.traceback(two), "f8")
        path = np.stack([X0 + path[:, 1] * k * STEP, Y0 + path[:, 0] * k * STEP], -1)
        path = np.stack([gaussian_filter(path[:, i], 9, mode="nearest") for i in (0, 1)], -1)
        long = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(path, axis=0).T))])
        s = np.arange(0, long[-1], 4.0)
        self.path = path = np.stack([np.interp(s, long, path[:, i]) for i in (0, 1)], -1)
        _, near = cKDTree(path).query(np.stack([gx, gy], -1).reshape(-1, 2), workers=-1)
        near = near.reshape(gx.shape)
        way = np.gradient(path, axis=0)[near]
        off = np.stack([gx, gy], -1) - path[near]
        self.left = (way[..., 0] * off[..., 1] - way[..., 1] * off[..., 0]) > 0
        # places along the river: a map of whole steps, made smooth where nothing tears it
        s_ = (near * 4.0).astype("f4")
        torn = (np.hypot(*np.gradient(s_)) > 45) | (cv2.dilate(self.left.astype("u1"), np.ones((3, 3), "u1")) != cv2.erode(self.left.astype("u1"), np.ones((3, 3), "u1")))
        self.crest = distance_transform_edt(~torn) * STEP  # metres from the line where one bank's plots meet the other's
        self.crest[self.t < 0] = 999
        soft = gaussian_filter(s_, 2.0)
        self.s = np.where(self.crest > 32, soft, s_)
        gy_, gx_ = np.gradient(gaussian_filter(self.t, 3), STEP)
        n = np.hypot(gx_, gy_) + 1e-6
        self.up_x, self.up_y = gaussian_filter(gx_ / n, 4), gaussian_filter(gy_ / n, 4)
        sy, sx = np.gradient(gaussian_filter(s_, 3), STEP)
        self.wide = 1 / np.clip(np.hypot(sx, sy), 0.25, 4.0)  # metres on the ground for one along the river
        qy, qx = np.gradient(gaussian_filter(self.high, 3), STEP)
        self.steep = np.hypot(qx, qy)
        self.classes(seen, leaf, water)
        self.plots()

    def classes(self, seen, leaf, water):
        x, y, above = self.gx, self.gy, self.high - self.level
        shade = gaussian_filter(seen.mean(-1), 1.5)
        self.seen = seen.astype("f4")
        vx, vy = self.village
        i, j = int((vy - Y0) / STEP), int((vx - X0) / STEP)
        self.s0, along = float(self.s[i, j]), np.abs(self.s - self.s[i, j])
        self.town = smooth(262, 240, self.t) * smooth(340, 310, along + 0.35 * self.t) * (self.left == self.left[i, j]) * (self.t > 0)
        leafy = gaussian_filter(leaf, 1.5)
        ragged = lumps(60, 3, 3)(x, y)
        plateau = smooth(120, 165, above + 6 * ragged) * smooth(0.34, 0.20, self.steep)
        # dark and green: woods. The steepest slopes that are not vines are scrub
        wood = smooth(0.0365, 0.0315, shade + 0.0012 * ragged) * smooth(0.50, 0.62, leafy)
        wood = np.maximum(wood, smooth(0.052, 0.044, shade) * smooth(0.62, 0.72, leafy) * smooth(0.10, 0.2, self.steep) * smooth(60, 130, above))
        wood = np.maximum(wood, smooth(172, 192, above + 8 * ragged) * smooth(0.10, 0.22, self.steep) * smooth(0.45, 0.6, leafy))
        crest = smooth(26, 10, self.crest + 6 * ragged) * (above > 45)
        wood = np.maximum(wood, crest * 0.8)
        wood = np.where(self.t < 60, 0, wood)
        # a dark plot among the vines is a plot in shade, no wood: only what is large, or high on the hill, counts
        lab, _ = label(wood > 0.5)
        big = np.bincount(lab.ravel()) * STEP**2
        wood = np.where((lab > 0) & (big[lab] < np.where(above < 70, 90000, 16000)) & (above < 150), 0, wood)
        self.wood = gaussian_filter(wood, 1.0).astype("f4")
        self.field = (plateau * (1 - self.wood)).astype("f4")
        self.vines = ((1 - smooth(0.35, 0.55, self.wood)) * (1 - smooth(0.4, 0.6, self.field)) * (self.town < 0.3) * (self.t > 30) * (self.crest > 14) * (above < 200) * (self.t < 1350) * smooth(1.15, 0.95, self.steep)).astype("f4")

    def plots(self):
        """Tracks along the river, plots between them. A plot's number tells everything about it."""
        r = self.r
        self.wobble = lumps(420, 11, 2)(self.gx, self.gy) * 9
        t, s = self.t + self.wobble, self.s
        bins = int(s.max() // 25) + 2
        self.bands, self.cuts, first, kinds = {}, {}, 0, []
        for side in (0, 1):
            edges = [30.0]
            while edges[-1] < 1900:
                edges.append(edges[-1] + r.uniform(62, 150))
            self.bands[side] = np.array(edges)
            on = (self.left == bool(side)) & (self.vines > 0.4)
            band = np.searchsorted(edges, t) - 1
            for b in range(len(edges) - 1):
                me = on & (band == b)
                if me.sum() < 40:
                    self.cuts[side, b] = (np.array([0.0, s.max() + 1]), first, np.array([False, False]))
                    first += 1
                    kinds.append(self.kind(0, 0, t[me].mean() if me.any() else 0))
                    continue
                k = (s[me] // 25).astype(int)
                n = np.bincount(k, minlength=bins)
                stretch = np.bincount(k, self.wide[me], minlength=bins) / np.maximum(n, 1)
                known = np.flatnonzero(n)
                stretch = np.interp(np.arange(bins), known, stretch[known])
                at, cuts, lanes, left = 0.0, [0.0], [True], int(r.integers(3, 9))
                own = float(np.exp(r.normal(math.log(27), 0.35)))  # small holdings here, larger ones there
                while at < s.max():
                    at += np.clip(r.lognormal(math.log(own), 0.5), 9, 95) / stretch[min(int(at // 25), bins - 1)]
                    left -= 1
                    cuts.append(at)
                    lanes.append(left == 0)
                    if left == 0:
                        left = int(r.integers(3, 10))
                self.cuts[side, b] = (np.array(cuts), first, np.array(lanes))
                for c in cuts:
                    kinds.append(self.kind(side, c, edges[b]))
                first += len(cuts)
        self.count = first
        self.own = np.array(kinds, "f4")
        self.dye = self.own[:, :3]

    def kind(self, side, s, t):
        """One owner's plot: colour, how brown its ground is, metres between rows, across the hill or down it, how full it stands."""
        r = self.r
        # neighbours are of one mind now and then: riesling here, red grapes there
        near = math.sin(s / 310 + 2.1 * side + t / 170) + 0.6 * math.sin(s / 97 + 1.3 + t / 61)
        p = np.exp(np.array([1.15 + 0.35 * near, 0.95 - 0.1 * near, 0.35 - 0.55 * near, -0.65 + 0.3 * near, -0.75 - 0.75 * math.sin(s / 230 + t / 90 + side), -1.35]))
        k = r.choice(6, p=p / p.sum())
        base = (GOLD, LEMON, GREEN, RUST, WINE, BROWN)[k]
        other = (GOLD, LEMON, GREEN, RUST, WINE, BROWN)[r.choice(6, p=p / p.sum())]
        c = (base * 0.80 + other * 0.20) * math.exp(r.normal(0, 0.17))
        bare = float(r.choice((0.12, 0.45, 0.85), p=(0.5, 0.3, 0.2)))
        state = r.uniform()  # a few lie fallow, a few were planted this spring
        full = 0.0 if state < 0.055 else 0.35 if state < 0.10 else float(np.clip(r.normal(0.95, 0.05), 0.75, 1))
        return *c, bare, float(np.clip(r.normal(2.0, 0.22), 1.5, 2.6)), float(r.uniform() < 0.10), full, k

    def look(self, field, x, y, order=1):
        return map_coordinates(field, [(np.asarray(y) - Y0) / STEP, (np.asarray(x) - X0) / STEP], order=order, mode="nearest")

    def plot(self, x, y):
        """For any spot: its plot, metres to the next track along the river (+ above one, - below one) and to the next plot beside it,
        and whether a lane runs there."""
        shape = np.shape(x)
        x, y = np.ravel(x), np.ravel(y)
        t, s = self.look(self.t, x, y) + self.look(self.wobble, x, y), self.look(self.s, x, y)
        side, wide = self.look(self.left.astype("f4"), x, y) > 0.5, self.look(self.wide, x, y)
        which, along, across, lane = np.zeros(len(x), int), np.zeros(len(x)), np.zeros(len(x)), np.zeros(len(x), bool)
        for q in (0, 1):
            on = side == bool(q)
            edges = self.bands[q]
            b = np.clip(np.searchsorted(edges, t) - 1, 0, len(edges) - 2)
            low, high = t - edges[b], edges[b + 1] - t
            along[on] = np.where(low < high, low, -high)[on]
            for k in np.unique(b[on]):
                me = on & (b == k)
                cuts, first, lanes = self.cuts[q, k]
                c = np.clip(np.searchsorted(cuts, s[me]) - 1, 0, len(cuts) - 1)
                n = np.minimum(c + 1, len(cuts) - 1)
                a, z = (s[me] - cuts[c]) * wide[me], (cuts[n] - s[me]) * wide[me]
                which[me], across[me], lane[me] = first + c, np.minimum(a, z), np.where(a < z, lanes[c], lanes[n])
        return which.reshape(shape), along.reshape(shape), across.reshape(shape), lane.reshape(shape)

    def rows(self, long, far):
        """Where the vines stand: pieces of row `long` metres each, with the way they run and their plot."""
        k = slice(None, None, 1)
        on = (self.vines > 0.45) & (self.gy < far) & (self.gy > 100) & (np.abs(self.gx) < 0.60 * self.gy + 60)
        x, y = self.gx[k, k][on], self.gy[k, k][on]
        which = self.plot(x, y)[0]
        up = np.arctan2(self.up_y[on], self.up_x[on])
        order = np.argsort(which, kind="stable")
        x, y, which, up = x[order], y[order], which[order], up[order]
        starts = np.flatnonzero(np.r_[True, np.diff(which) > 0])
        ends = np.r_[starts[1:], len(which)]
        out = []
        for a, b in zip(starts, ends):
            if b - a < 8:
                continue
            own = self.own[which[a]]
            if own[6] == 0:
                continue
            # a plot that bends with the river is worked in two or three straight parts
            px, py = x[a:b], y[a:b]
            turn = math.atan2(np.sin(up[a:b]).mean(), np.cos(up[a:b]).mean()) + self.r.normal(0, 0.02) + (math.pi / 2 if own[5] else 0)
            c, d, mx, my = math.cos(turn), math.sin(turn), px.mean(), py.mean()
            u, v = (px - mx) * c + (py - my) * d, -(px - mx) * d + (py - my) * c
            uu, vv = np.meshgrid(np.arange(u.min() - 4, u.max() + 4, long), np.arange(v.min() - 4, v.max() + 4, own[4]))
            uu, vv = uu.ravel(), vv.ravel() + self.r.normal(0, 0.05, uu.size)
            out.append(np.stack([mx + uu * c - vv * d, my + uu * d + vv * c, np.full(uu.size, turn), np.full(uu.size, which[a])], -1))
        q = np.concatenate(out)
        w, along, across, lane = self.plot(q[:, 0], q[:, 1])
        ok = (w == q[:, 3]) & (np.abs(along) > 3.4) & (across > np.where(lane, 2.6, 0.9)) & (self.look(self.vines, q[:, 0], q[:, 1]) > 0.5)
        return q[ok]

    def kept_up(self, x, y):
        """How much of a wall still stands: high here, fallen and grown over there."""
        return smooth(-0.9, 0.9, self.age(x, y))

    def ground(self, x, y):
        """Metres above the sea of the bare ground, with the walls that hold the tracks on the steep parts."""
        x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
        inside = (x > X0 + 50) & (x < X1 - 50) & (y < Y1 - 50) & (y > Y0 + 20)
        z = self.truth(x, y, 1) + self.truth.sea
        if not inside.any():
            return z
        a, b = x[inside], y[inside]
        t = self.look(self.t, a, b)
        h = self.look(self.high, a, b)
        # the banks: stones a metre and a half high, then a flat meadow; the water has its own bed
        bank = self.level + 1.4 * smooth(-1.5, 3.5, t) + 1.6 * smooth(4, 26, t)
        h = np.maximum(h, bank)
        h = np.where(t < 70, bank + (h - bank) * smooth(12, 70, t), h)
        h = np.where(t < 0, self.level + np.maximum(0.45 * t, -4), h)
        which, along, across, lane = self.plot(a, b)
        steep, vines = self.look(self.steep, a, b), self.look(self.vines, a, b)
        much = smooth(0.22, 0.5, steep) * smooth(0.3, 0.7, vines) * self.kept_up(a, b)
        h = h + much * 2.0 * np.where(along > 1.7, np.exp(-np.maximum(along - 1.7, 0) / 14), 0)
        rim = np.minimum(np.minimum(a - X0, X1 - a), Y1 - b) - 50
        z[inside] += (h - z[inside]) * smooth(0, 500, rim)
        return z
