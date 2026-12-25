"""The crests of dunes, as wind leaves them. A survey from the air gives every crest a wobble and a round back; blown
sand runs in one clean line and breaks at an edge. So the measured sand is smoothed along each crest, never across it,
and then its edge is brought back. What the laser took for bumps on open sand is grass, and is handed back as places
for tufts."""
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label, map_coordinates, maximum_filter, spline_filter

STEP = 0.2


def eased(v):
    """From 0 to 1 without a kink, which low light would show as a line running beside the crest."""
    v = np.clip(v, 0, 1)
    return v * v * (3 - 2 * v)


class Crests:
    """`crests.lift(x, y)` is what to add to the height; `crests.tufts` is where grass stood."""

    def __init__(self, land, left=-330, right=330, near=0, far=700, edge=1.0, length=9.0):
        self.left, self.near = left, near
        x, y = np.meshgrid(np.arange(left, right, STEP), np.arange(near, far, STEP))
        was = land.at(x, y).astype("f4")
        z, tufts = self.weed(was)
        self.tufts = np.stack([x[0, tufts[1]], y[tufts[0], 0]], -1)
        for _ in range(2):
            z = self.comb(z, length)
        z = self.whet(self.iron(z), edge)
        side = np.minimum.reduce([x - left, right - x, far - y]) / 40
        self.delta = spline_filter((z - was) * np.clip(side, 0, 1)).astype("f4")

    def bends(self, z, wide):
        """How the land curves over `wide` metres: across the crest, along it, and the way the crest runs."""
        hy, hx = np.gradient(gaussian_filter(z, wide / STEP), STEP)
        (hyy, hyx), (_, hxx) = np.gradient(hy, STEP), np.gradient(hx, STEP)
        half, gap = (hxx + hyy) / 2, np.sqrt(((hxx - hyy) / 2) ** 2 + hyx**2)
        return half - gap, half + gap, 0.5 * np.arctan2(2 * hyx, hxx - hyy)

    def weed(self, z):
        bump = gaussian_filter(z, 0.8 / STEP) - gaussian_filter(z, 3.2 / STEP)
        least, most, _ = self.bends(z, 1.2)
        ridge, _, _ = self.bends(z, 5.0)
        tuft = (most < -0.012) & (bump > 0.07) & (ridge > -0.03)  # curved down every way, and on no crest
        at = np.nonzero(tuft & (bump == maximum_filter(bump, int(5 / STEP))))
        rub = np.clip(gaussian_filter(maximum_filter(tuft.astype("f4"), int(11 / STEP)), 3.5 / STEP) * 1.3, 0, 1)
        rub = rub * rub * (3 - 2 * rub)
        return z + rub * (gaussian_filter(z, 6 / STEP) - z), at

    def comb(self, z, length):
        """Smooth along the crest, by the way the land runs over a few metres."""
        least, most, turn = self.bends(z, 4.0)
        # `turn` is the way it curves up most; a crest runs along that, a hollow across it
        crest = np.clip((-least - 0.012) / 0.03, 0, 1) * np.clip((np.abs(least) - np.abs(most)) / (np.abs(least) + 1e-6), 0, 1)
        c, s = (gaussian_filter(crest * f(2 * turn), 4 / STEP) for f in (np.cos, np.sin))
        turn = 0.5 * np.arctan2(s, c)
        crest = eased(gaussian_filter(crest, 2 / STEP) * 1.6)
        rows, cols = np.indices(z.shape, "f4")
        total, weight = np.zeros_like(z), 0.0
        for way in (-1, 1):
            r, c, a = rows.copy(), cols.copy(), turn
            for k in range(int(2 * length)):
                w = float(np.exp(-0.5 * (k / length) ** 2)) * (0.5 if k == 0 else 1)
                total, weight = total + w * map_coordinates(z, [r, c], order=1, mode="nearest"), weight + w
                r, c = r + way * np.sin(a) / STEP, c + way * np.cos(a) / STEP
                new = map_coordinates(turn, [r, c], order=0, mode="nearest")
                a = a + (new - a + np.pi / 2) % np.pi - np.pi / 2  # keep walking the same way
        return z + crest * (total / weight - z)

    def iron(self, z):
        """Open sand is smooth between its ripples: what is left there of a metre or five is the laser's."""
        least, most, _ = self.bends(z, 3.0)
        sharp = gaussian_filter(np.clip((np.maximum(-least, np.abs(most)) - 0.025) / 0.03, 0, 1), 3.0 / STEP)
        return z + eased(1 - 1.5 * sharp) * (gaussian_filter(z, 5 / STEP) - z)

    def whet(self, z, edge, away=8.0):
        """Give the crest back its edge. The crest is traced; the slope on either side of it is carried on from `away`
        metres off to where the two meet, like a roof. The round lip a survey shows there goes."""
        least, _, turn = self.bends(z, 2.0)
        runs_on, along, _ = self.bends(z, 4.5)
        dr, dc = np.cos(turn), -np.sin(turn)  # straight across the crest, which runs along `turn`
        rows, cols = np.indices(z.shape, "f4")
        beside = [map_coordinates(least, [rows + k * dr / STEP, cols + k * dc / STEP], order=1, mode="nearest") for k in (-0.6, 0.6)]
        line = (least < np.minimum(*beside)) & (runs_on < -0.02) & (np.abs(along) < -0.5 * runs_on)
        name, count = label(line, np.ones((3, 3)))
        size = np.bincount(name.ravel())
        line &= size[name] > 12 / STEP  # a crest runs on for a while
        far, (r, c) = distance_transform_edt(~line, return_indices=True)
        far *= STEP
        self.edge = np.minimum(far, 30).astype("f4")
        near = np.nonzero(far < away)
        r, c = r[near], c[near]
        up, over = dr[r, c], dc[r, c]
        strong = np.clip((-runs_on - 0.02) / 0.03, 0, 1)[r, c]
        # the crest lies between the cells, and the foot of each slope straight across from the spot itself
        low, mid, high = beside[0][r, c], least[r, c], beside[1][r, c]
        off = 0.3 * (low - high) / np.maximum(low - 2 * mid + high, 1e-6)
        r, c = r + up * off / STEP, c + over * off / STEP
        past = (near[0] - r) * -over + (near[1] - c) * up
        r, c = r - over * past, c + up * past
        side = ((near[0] - r) * up + (near[1] - c) * over) * STEP
        soft = gaussian_filter(z, 0.8 / STEP)
        look = lambda m: map_coordinates(soft, [r + up * m / STEP, c + over * m / STEP], order=1, mode="nearest")
        flank = []
        for way in (-1, 1):
            foot, below = look(way * away), look(way * (away + 1.5))
            flank.append(foot + (foot - below) / 1.5 * (away - way * side))
        change, sure = np.zeros_like(z), np.zeros_like(z)
        change[near] = np.minimum(*flank) - z[near]
        sure[near] = strong * eased((away - far[near]) / 7.0)
        change = np.where(sure > 0, gaussian_filter(change, 0.9), 0)
        sure = edge * gaussian_filter(sure, 1.5 / STEP)
        # each slope by itself has no edge, so it can be kept smooth and the two brought together wherever one looks
        turned = np.where(over < 0, -1, 1)
        slopes = [np.where(turned > 0, *flank), np.where(turned > 0, *flank[::-1])]
        full = np.zeros_like(z)
        full[near] = 1
        share = gaussian_filter(full, 1.6) + 1e-6
        self.slopes = []
        for slope in slopes:
            one = np.zeros_like(z)
            one[near] = slope - z[near]
            self.slopes.append((gaussian_filter(one, 1.6) / share).astype("f4"))
        self.met = (2.4 * np.tanh(change / 2.4)).astype("f4")
        self.sure = sure.astype("f4")
        return z + sure * self.met

    def off(self, x, y):
        """How many metres a spot lies from the nearest crest (30 and more count as 30)."""
        return map_coordinates(self.edge, [(np.asarray(y) - self.near) / STEP, (np.asarray(x) - self.left) / STEP], order=1, mode="constant", cval=30.0)

    def keen(self, x, y, upto=70.0):
        """Close by, a crest comes to a finer edge than the steps `lift` is kept in: what to add for that."""
        at = [(np.asarray(y) - self.near) / STEP, (np.asarray(x) - self.left) / STEP]
        look = lambda v: map_coordinates(v, at, order=1, mode="constant")
        left, right = map(look, self.slopes)
        meet = (left + right - np.sqrt((left - right) ** 2 + 0.012**2)) / 2  # sand rounds it by a finger's breadth
        close = np.clip((upto - np.hypot(x, y)) / 20, 0, 1) * np.clip((6 - look(self.edge)) / 3, 0, 1)
        return np.clip(meet - look(self.met), -0.6, 0.6) * look(self.sure) * close

    def lift(self, x, y):
        return map_coordinates(self.delta, [(np.asarray(y) - self.near) / STEP, (np.asarray(x) - self.left) / STEP], order=3, prefilter=False, mode="constant")


def heaps(x, y, rows, spots, girth, wind, tall=0.34, tail=2.1):
    """Sand piles up at the foot of whatever grows in it and trails off behind: how much higher it lies at each point.
    `rows` are the distances of the sheet's rows, `girth` how wide each plant is, `wind` the way it blows."""
    out = np.zeros_like(x)
    c, s = np.cos(wind), np.sin(wind)
    for (bx, by), w in zip(spots, girth):
        part = slice(*np.searchsorted(rows, [by - 6 * w, by + 6 * w]))
        u, v = x[part] - bx, y[part] - by
        u, v = u * c + v * s, v * c - u * s
        out[part] = np.maximum(out[part], tall * w * np.exp(-((u / (np.where(u > 0, tail, 0.8) * w)) ** 2) - (v / (0.75 * w)) ** 2))
    return out
