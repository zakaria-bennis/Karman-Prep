"""What beavers build and leave behind: a lodge and a dam of sticks and mud, and the silver spruces that drowned
when the water rose. Every stick is laid by itself; the wood is a scan (Rough Wood, Poly Haven, CC0)."""
import importlib

import numpy as np

lakes = importlib.import_module("lakes-kit")
import lakes_boat as boats  # noqa: E402

_WOOD = {}


def woods():
    """Old gray sticks, peeled pale ones, and those that still have their bark."""
    if not _WOOD:
        _WOOD.update(
            gray=boats.wood("gray stick", tint=(0.92, 0.95, 1.0), value=0.80, saturation=0.35, wet=0.05),
            pale=boats.wood("peeled stick", tint=(1.10, 0.95, 0.72), value=1.15, saturation=0.9, wet=0.05),
            bark=boats.wood("bark stick", tint=(0.62, 0.52, 0.44), value=0.50, saturation=0.7, wet=0.05),
            snag=boats.wood("silver snag", tint=(0.96, 0.98, 1.0), value=0.72, saturation=0.25, wet=0.12),
        )
    return _WOOD


def heap(name, spots, seed):
    """Sticks lying where `spots(r)` says: it returns the middle of one, the way it points and the way the pile faces there."""
    r = np.random.default_rng(seed)
    kinds = {k: boats.Timber(f"{name} {k}", woods()[k], seed + i) for i, k in enumerate(("gray", "pale", "bark"))}
    for middle, way, out in (spots(r) for _ in range(spots.n)):
        long, thick = r.uniform(0.35, 1.0) ** 1.6 * 2.3, 0.012 + 0.045 * r.uniform() ** 2.2
        way = way + r.normal(0, 0.06, 3) + out * r.normal(0.03, 0.10)
        way /= np.linalg.norm(way)
        t = np.linspace(-0.5, 0.5, 6)[:, None]
        bend = out * r.normal(0, 0.05) + np.cross(way, out) * r.normal(0, 0.07)
        line = middle + way * long * t + bend * long * (4 * t * t) + out * thick * 0.6
        kinds[r.choice(("gray", "pale", "bark"), p=(0.52, 0.20, 0.28))].round(line, thick * np.linspace(1.1, 0.75, 6), 7)
    for k in kinds.values():
        k.build()


def lodge(x, y, wide=3.4, high=1.75, sticks=2600, seed=3):
    """A dome of mud with sticks laid all over it, most of them pointing up its side."""
    lump = lakes.soft((128, 128), (18, 7), seed)

    def top(a, q):
        """The height at angle `a` and `q` of the way from the middle to the rim."""
        bump = lump[(a / 2 / np.pi * 127).astype(int) % 128, np.clip(q * 90, 0, 127).astype(int)]
        return -0.35 + (high + 0.35) * np.clip(1 - np.asarray(q) ** 1.6, 0, 1) * (1 + 0.07 * bump)

    a, q = np.meshgrid(np.linspace(0, 2 * np.pi, 160), np.linspace(0, 1, 60))
    r = 0.93 * wide * q * (1 + 0.06 * np.cos(3 * a + 1) + 0.04 * np.cos(5 * a))
    mud = lakes.plain("lodge mud", (0.060, 0.046, 0.032), look=dict(left=((0.0, 0.3), (1.0, 0.0)), own=((0.0, 0.0), (1.0, 0.0))))
    lakes.sheet("lodge", x + r * np.cos(a), y + r * np.sin(a), top(a, q)).data.materials.append(mud)

    def spots(r):
        a, q = r.uniform(0, 6.283), r.uniform(0.02, 1.0) ** 0.46
        at = lambda a, q: np.array([x + wide * q * np.cos(a), y + wide * q * np.sin(a), float(top(np.array(a), np.array(q)))])  # noqa: E731
        up, round_ = at(a, max(q - 0.1, 0.0)) - at(a, q + 0.1), at(a + 0.1, q) - at(a - 0.1, q)
        up, round_ = up / (np.linalg.norm(up) + 1e-6), round_ / (np.linalg.norm(round_) + 1e-6)
        out = np.cross(round_, up)
        out = out * np.sign(out[2] + 1e-6) / (np.linalg.norm(out) + 1e-6)
        turn = r.normal(0, 0.65)
        return at(a, q), up * np.cos(turn) + round_ * np.sin(turn), out

    spots.n = sticks
    heap("lodge", spots, seed)


def dam(line, high=0.38, wide=0.9, sticks=900, seed=8):
    """A low wall along `line` (points x, y): mud and sticks, most of them along it."""
    line = np.asarray(line, float)
    long = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    at = lambda s: np.array([np.interp(s, long, line[:, k]) for k in (0, 1)])  # noqa: E731
    bump = lakes.soft((256, 8), (12, 4), seed)[:, 3]
    rise = lambda s, c: (high * (1 + 0.22 * bump[int(s / long[-1] * 255)]) + 0.3) * np.clip(1 - np.abs(c) ** 2.0, 0, 1) - 0.3  # noqa: E731
    s, c = np.meshgrid(np.linspace(0, long[-1], 220), np.linspace(-1, 1, 24), indexing="ij")
    mid = np.stack([np.interp(s, long, line[:, k]) for k in (0, 1)], -1)
    go = np.gradient(mid[:, 0], axis=0)
    go /= np.linalg.norm(go, axis=1)[:, None]
    side = np.stack([-go[:, 1], go[:, 0]], -1)[:, None]
    p = mid + side * (c * wide)[..., None]
    z = np.array([[rise(a, b) for a, b in zip(*row)] for row in zip(s, c)])
    mud = lakes.plain("dam mud", (0.050, 0.040, 0.028), look=dict(left=((0.0, 0.3), (1.0, 0.0)), own=((0.0, 0.0), (1.0, 0.0))))
    lakes.sheet("dam", p[..., 0], p[..., 1], z).data.materials.append(mud)

    def spots(r):
        s, c = r.uniform(0, long[-1]), r.uniform(-1, 1)
        g = at(min(s + 0.1, long[-1])) - at(max(s - 0.1, 0))
        g = np.array([*g / np.linalg.norm(g), 0.0])
        across = np.array([-g[1], g[0], 0.0])
        middle = np.array([*(at(s) + across[:2] * c * wide), rise(s, c)])
        out = across * c * high * 1.6 + np.array([0, 0, 1.0])
        turn = r.normal(0, 0.55) + (np.pi / 2) * (r.random() < 0.22)
        way = g * np.cos(turn) + across * np.sin(turn)
        out /= np.linalg.norm(out)
        return middle, way - out * (way @ out), out

    spots.n = sticks
    heap("dam", spots, seed)


def snag(name, seed, tall=10.0, broken=False):
    """A drowned spruce: silver, bare, most of its boughs broken short and hanging."""
    wood = boats.Timber(name, woods()["snag"], seed)
    r = wood.r
    bend = r.normal(0, 0.012, 2) * tall
    axis = lambda t: np.array([bend[0] * np.sin(2.4 * t), bend[1] * np.sin(3.1 * t), tall * t])  # noqa: E731
    foot, t = 0.030 * tall, np.linspace(-0.12, 1, 26)
    thick = foot * np.clip(1 - t * (0.55 if broken else 0.93), 0.05, None) * (1 + 0.5 * np.exp(-np.clip(t, 0, 1) * 22))
    wood.round([axis(q) for q in t], thick, 14)
    for q in np.sort(r.uniform(0.14, 0.98, int(tall * 13))):
        full = tall * 0.17 * (1 - q) ** 0.75 + 0.12
        long = full * (r.uniform(0.06, 0.35) if r.random() < 0.55 else r.uniform(0.45, 1.25))
        turn, lift = r.uniform(0, 6.283), r.uniform(-0.55, 0.0) + 0.5 * q
        go = np.array([np.cos(turn) * np.cos(lift), np.sin(turn) * np.cos(lift), np.sin(lift)])
        s = np.linspace(0, 1, 6)[:, None]
        line = axis(q) + go * long * s + np.array([0, 0, 0.18]) * long * s**2.4 + r.normal(0, 0.012, (6, 3)) * long * s
        wood.round(line, (0.016 + 0.020 * full) * np.linspace(1, 0.3, 6), 6)
        if long > 0.6:
            for u in r.uniform(0.3, 1, int(long * 5)):
                side = np.cross(go, (0, 0, 1)) * r.choice((-1, 1)) + go * 0.6 + np.array([0, 0, r.uniform(-0.5, 0.1)])
                b = line[0] + (line[-1] - line[0]) * u
                wood.round([b, b + side * long * 0.13, b + side * long * 0.24 - np.array([0, 0, 0.03])], 0.007, 4)
    return wood.build()
