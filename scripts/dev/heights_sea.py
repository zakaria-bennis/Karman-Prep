"""The sea of the coasts (coasts_water.py) as it is seen from high above, for the Heights family of places."""
import coasts_sea as sea
import numpy as np


def lace(water, patches, smooth):
    """From this high foam is lace: whole only where a wave has just broken, then torn into holes, then threads."""
    f = np.load(water.file(2.0))
    state = (f["much"].astype("f4"), f["one"].astype("f4"), f["two"].astype("f4"), float(f["age"]))
    for image, px, py, shape in water.pictures:
        net = 0
        for size, share in ((46.0, 0.62), (17.0, 0.38)):
            thin, much = sea.cover(state, water.web, px, py, size, soft=0.6)
            net = net + share * np.clip((thin / np.maximum(np.clip(much * 0.6, 1e-3, 1) ** 1.25, 1e-4) - 0.25) / 0.95, 0, 1)
        fresh = np.clip(much * 0.85, 0, 1)
        torn = smooth(0.0, 0.42, net - 0.62 * (1 - fresh) ** 0.8 + 0.10 * patches(px, py, 26, 31))
        white = (torn * (0.30 + 0.50 * fresh) * smooth(0.02, 0.22, much)).reshape(shape)
        white[[0, -1]] = 0
        white[:, [0, -1]] = 0
        image.pixels.foreach_set(np.dstack([white] * 3 + [np.ones_like(white)]).astype("f4").ravel())
        image.update()


def lower(water, feet):
    """Lays the water down on the round Earth, `feet` metres under the camera's."""
    co = np.empty(len(water.mesh.vertices) * 3, "f4")
    water.mesh.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    co[:, 2] -= (co[:, 0].astype("f8") ** 2 + co[:, 1].astype("f8") ** 2) / 14.9e6 + feet
    water.mesh.vertices.foreach_set("co", co.ravel())
    water.mesh.update()
