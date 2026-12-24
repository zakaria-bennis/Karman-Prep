"""Mountain conifers for the lakes. The scanned ones grew in a wood and are bare for half their trunk; after the heights'
`wild` (heights-kit.py) each is dressed to the ground and given a shape of its own."""
import numpy as np


def clothed(things, each, seed=3):
    """`each` new trees from every scanned one, in their skirts to the ground, the firs true cones, thinned on one side, bent or
    broken off short. Each keeps its bark and needles as scanned."""
    rng, out = np.random.default_rng(seed), []
    for o in things:
        co = np.empty(len(o.data.vertices) * 3, "f4")
        o.data.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3)
        tall, angle, wide = co[:, 2].max(), np.arctan2(co[:, 1], co[:, 0]), np.hypot(co[:, 0], co[:, 1])
        for _ in range(each):
            c = o.copy()
            c.data = o.data.copy()
            p, up = co.copy(), np.clip(co[:, 2] / tall, 0, 1)
            a, b, s = rng.uniform(0, 2 * np.pi, 3), rng.uniform(4, 11, 3), rng.uniform(0.10, 0.26, 3)
            shape = 1 + s[0] * np.cos(angle - a[0]) + s[1] * np.sin(up * b[0] + 2 * angle + a[1]) + s[2] * np.sin(up * b[1] * 2.3 - angle + a[2])
            fir = "fir" in o.name
            bare = rng.uniform(0.26, 0.42) if fir else rng.uniform(0.08, 0.30)
            p[:, 2] = (p[:, 2] - bare * tall) / (1 - bare)
            up = np.clip(p[:, 2] / tall, 0, 1)
            shape = shape * (np.interp(up, [0, 0.12, 0.6, 1], [1.25, 1.42, 0.86, 0.42]) if fir else np.interp(up, [0, 0.3, 0.75, 1], [0.9, 1.25, 1.05, 0.6]))
            p[:, :2] *= np.clip(shape * rng.uniform(0.72, 1.02), 0.25, 1.7)[:, None] ** np.clip(wide / 0.35, 0, 1)[:, None]
            p[:, :2] += rng.normal(0, 0.05 * tall, 2) * up[:, None] ** 2
            cut = rng.uniform(0.72, 0.9) if rng.random() < 0.3 else 2.0
            p[:, 2] = np.where(up > cut, cut * tall + (p[:, 2] - cut * tall) * 0.12, p[:, 2])
            c.data.vertices.foreach_set("co", p.ravel())
            c.data.update()
            out.append(c)
    return out
