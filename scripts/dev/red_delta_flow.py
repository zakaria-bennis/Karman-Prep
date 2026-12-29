"""The current of the red delta on a map: which way each arm runs (red-delta-maps.py), and patterns drawn out along it."""
import cv2
import numpy as np
from scipy.ndimage import map_coordinates


def current(flow, at, west, north, shape, step):
    """The flow on a map's own dots: east, north and how fast. `at`: space.json, `west`, `north`: the map's corner, `step`: metres to a dot."""
    r, c = np.mgrid[0 : shape[0] : 4, 0 : shape[1] : 4].astype("f4")
    e, n = west + (c + 0.5) * step, north - (r + 0.5) * step
    where = [(at["north"] + at["half"] - n) / 40 - 0.5, (e - at["east"] + at["half"]) / 40 - 0.5]
    q = [map_coordinates(flow[..., k], where, order=1, mode="nearest").astype("f4") for k in range(3)]
    return [cv2.resize(a, shape[::-1], interpolation=cv2.INTER_LINEAR) for a in q]


def drawn(field, fe, fn, steps, long_):
    """A field smeared along the current, `steps` times `long_` dots each way."""
    r, c = np.mgrid[0 : field.shape[0], 0 : field.shape[1]].astype("f4")
    total = field.copy()
    for sign in (1, -1):
        y, x = r.copy(), c.copy()
        for _ in range(steps):
            ex, no = (cv2.remap(f, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for f in (fe, fn))
            size = np.hypot(ex, no) + 1e-3
            x, y = x + sign * long_ * ex / size, y - sign * long_ * no / size
            total += cv2.remap(field, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return total / total.std()
