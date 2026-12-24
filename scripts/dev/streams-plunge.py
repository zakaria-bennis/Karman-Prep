"""Where a fall strikes its pool: the heap it throws up, the foam it drives outward, the drops that leap and fall back.

    python scripts/dev/streams-plunge.py <name> [<seed>]

Everything is worked out in metres and seconds and then seen from the place's own camera. Clots and drops are thrown up
from where the fall lands, a few metres a second, and gravity brings them back. On the water foam is carried away from
there, fast at first and slower with every metre, and opens into lace as its bubbles burst; the surface it lies on heaves.
Writes PLACE_ASSETS/water/plunge-<name>.mp4 for streams-photo.py: how much each dot hides, darker where foam shades foam.
"""
import os
import subprocess
import sys

import cv2
import numpy as np
from numba import njit
from scipy.ndimage import gaussian_filter, gaussian_filter1d

WATER = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "water")
G, FPS, SECONDS, SHUTTER, FINER = 9.81, 25, 11.0, 1 / 28, 4
# the camera (eye, pitch, half its width of view), where the water lands and how wide and deep, how far its foam goes, how
# hard it is thrown up, and the part of a 2560 x 1600 picture that is made
PLACES = {
    "jungle": dict(eye=1.35, pitch=8.0, half=32.0, at=(-1.58, 16.6), wide=1.30, deep=0.45, far=3.4, up=1.9, box=(400, 1000, 1776, 1400)),
    "pool": dict(eye=1.6, pitch=6.5, half=31.0, at=(1.56, 13.6), wide=1.35, deep=0.45, far=2.6, up=1.55, box=(840, 1060, 2216, 1460)),
}  # fmt: skip


def cloudy(r, n, cells):
    """A picture of clouds without edges, from `cells` big ones across down to single dots."""
    f = np.hypot(*np.meshgrid(np.fft.fftfreq(n, 1 / n), np.fft.fftfreq(n, 1 / n)))
    wave = np.fft.fft2(r.normal(size=(n, n))) / np.maximum(f, cells) ** 1.35 * (f > 0) * (1 - np.exp(-((f / cells) ** 2)))
    p = gaussian_filter(np.real(np.fft.ifft2(wave)), 1.3, mode="wrap")
    return ((p - p.mean()) / p.std()).astype("f4")


def look(p, x, y, metres):
    n = len(p)
    return cv2.remap(p, ((x / metres) % 1 * n).astype("f4"), ((y / metres) % 1 * n).astype("f4"), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


@njit(cache=True)
def dots(thick, shade, x, y, sx, sy, half, much, tone):
    """Soft round pieces, drawn out by (sx, sy) while the shutter was open."""
    rows, cols = thick.shape
    for i in range(len(x)):
        steps = 1 + int(np.hypot(sx[i], sy[i]) / max(half[i], 0.7))
        reach = 2.3 * half[i]
        for k in range(steps):
            t = (k + 0.5) / steps - 0.5
            cx, cy = x[i] + sx[i] * t, y[i] + sy[i] * t
            for r in range(max(0, int(cy - reach)), min(rows, int(cy + reach) + 2)):
                for c in range(max(0, int(cx - reach)), min(cols, int(cx + reach) + 2)):
                    a = much[i] / steps * np.exp(-((r - cy) ** 2 + (c - cx) ** 2) / half[i] ** 2)
                    thick[r, c] += a
                    shade[r, c] += a * tone[i]


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def main(name, seed="5"):
    s, r = PLACES[name], np.random.default_rng(int(seed))
    x0, y0, x1, y1 = s["box"]
    w, h = x1 - x0, y1 - y0
    long, a, (atx, aty) = 1280 / np.tan(np.radians(s["half"])), np.radians(s["pitch"]), s["at"]

    def seen(x, y, z):
        """Metres from where the water lands -> dots of the picture, and dots to a metre there."""
        ahead = np.cos(a) * (y + aty) + np.sin(a) * (z - s["eye"])
        up = -np.sin(a) * (y + aty) + np.cos(a) * (z - s["eye"])
        return 1280 + (x + atx) / ahead * long - x0, 800 - up / ahead * long - y0, long / ahead

    yy, xx = np.mgrid[0:h, 0:w].astype("f4")
    # so low over the water one dot is a hand's width deep: the plane is worked out in finer rows, then brought together
    shore = int(800 - y0 + long * np.tan(a + np.arctan(s["eye"] / (aty + 9))))  # nothing floats beyond this row
    fy, fx = np.mgrid[shore * FINER : h * FINER, 0:w].astype("f4")
    fy = (fy + 0.5) / FINER - 0.5
    together = lambda f: np.vstack([np.zeros((shore, w)), f.reshape(h - shore, FINER, w).mean(1)])  # noqa: E731
    coarse, fine, slow = cloudy(r, 1024, 5), cloudy(r, 1024, 24), cloudy(r, 512, 3)

    def plane(rows):
        """Where on the water each dot looks."""
        ray = np.arctan((800 - rows - y0) / long) + a
        y = np.where(ray < -0.004, s["eye"] / np.tan(np.maximum(-ray, 0.004)), 400.0)
        ahead = np.cos(a) * y - np.sin(a) * s["eye"]
        return (fx + x0 - 1280) / long * ahead - atx, y - aty

    # what is thrown up: thick clots, loose ones, drops, fine drops: a second's worth, half as wide (m), how much each hides
    span, thrown = SECONDS + 2, []
    surge = np.stack([gaussian_filter1d(r.normal(size=(int(span * 30), 24)), k, 0) for k in (3, 9)]).sum(0)
    surge = np.exp(0.55 * surge / surge.std())
    n = int(420 * span)  # it bursts up here and there: every burst is a handful of clots and drops that leave together
    born, lane = r.uniform(0, span, n), r.uniform(-1, 1, n)
    strong = np.clip(surge[(born * 30).astype(int), ((lane + 1) * 11.99).astype(int)], 0.3, 2.4)
    x, y = lane * s["wide"] / 2 + r.normal(0, 0.10, n), r.normal(0, s["deep"] / 2, n)
    burst = np.stack([x, y, s["up"] * np.abs(r.normal(0, 0.60, n)) * strong**0.6 + 0.30, r.normal(0, 0.40, n) + lane * 0.75, r.normal(-0.15, 0.4, n)])
    for many, half, hides, apart in ((9, 0.030, 0.85, 0.16), (26, 0.014, 0.7, 0.28), (60, 0.0065, 0.55, 0.42), (50, 0.0040, 0.35, 0.75)):
        which = np.repeat(np.arange(n), r.poisson(many * np.clip(strong, 0.3, 1.6)))
        m = len(which)
        px, py, up, ax, ay = burst[:, which]
        loose = apart * (0.5 + 0.45 * up)  # the harder it is thrown, the wider it is torn
        thrown.append((born[which] + r.exponential(0.09, m), px + r.normal(0, 0.05, m), py + r.normal(0, 0.05, m), np.maximum(up * r.uniform(0.35, 1.1, m) + r.normal(0, loose, m), 0.15), ax + r.normal(0, loose * 0.8, m), ay + r.normal(0, loose * 0.8, m), half * r.lognormal(0, 0.4, m), hides * r.uniform(0.6, 1.3, m), r.uniform(0.6, 1.0, m)))
    mist = [(r.uniform(-1.2, 1.2) * s["wide"], r.uniform(0.2, 0.7), r.uniform(0, 9), r.uniform(5, 9)) for _ in range(22)]
    to = f"{WATER}/plunge-{name}.mp4"
    pipe = subprocess.Popen(f"ffmpeg -y -v error -f rawvideo -pix_fmt gray -s {w}x{h} -r {FPS} -i - -c:v libx264 -crf 11 -preset fast -pix_fmt yuv420p {to}".split(), stdin=subprocess.PIPE)
    for k in range(int(SECONDS * FPS)):
        now = k / FPS
        x, y = plane(fy)
        for _ in range(2):  # the water heaves: what is seen at a dot lies a little further or nearer
            off = np.hypot(np.maximum(np.abs(x) - s["wide"] * 0.4, 0), y)
            heave = 0.055 * np.exp(-off / 1.3) * (look(slow, x - np.sign(x) * 0.5 * now, y + 0.35 * now, 2.6) + 0.6 * look(coarse, x + 0.3 * now, y - 0.4 * now, 3.0))
            x, y = plane(fy + heave * long / np.maximum(y + aty, 1))
        gx, gy = np.sign(x) * np.maximum(np.abs(x) - s["wide"] * 0.4, 0), y
        off = np.hypot(gx, gy) + 1e-3
        speed = 1.0 * np.exp(-off / 1.5) + 0.07
        lace = 0
        for part in (0.0, 0.5):  # foam is carried outward; two sets take turns, so that neither is ever drawn out for long
            turn = now / 1.8 + part
            age, own = turn % 1, np.floor(turn) * 0.37 + part
            bx, by = x - gx / off * speed * (age - 0.5) * 1.8, y - gy / off * speed * (age - 0.5) * 1.8
            one = 0.75 * look(coarse, bx + own, by - own, 3.1) + 0.65 * look(fine, bx - own, by + own, 2.3)
            lace = lace + one * np.sin(np.pi * age) ** 2
        near = np.maximum(off / s["far"] * (1 + 0.22 * look(slow, x + 0.1 * now, y, 5.0)), 0)
        edge = -2.6 + 4.4 * near**0.75
        flat = smooth(edge, edge + 0.9, lace) * smooth(1.3, 0.6, near) * (y + aty < 100)
        thick, shade = np.zeros((h, w)), np.zeros((h, w))
        for born, px, py, up, ax, ay, half, hides, tone in thrown:
            t = now + 1.5 - born
            on = (t > 0) & (t < 2 * up / G)
            t = t[on]
            z = up[on] * t - G * t * t / 2
            cx, cy, per = seen(px[on] + ax[on] * t, py[on] + ay[on] * t, z)
            # it rises as a clot and tears as it goes
            grown = half[on] * (1 + 1.1 * t)
            dots(thick, shade, cx, cy, ax[on] * SHUTTER * per, -(up[on] - G * t) * SHUTTER * per, np.maximum(grown * per, 0.6), hides[on] * np.minimum(1, 1.2 * np.exp(-t * half[on] / 0.006)), tone[on])
        heap = 1 - np.exp(-0.75 * thick)
        # light comes from above: the upper side of every lump is bright, what lies under it is not
        lump = cv2.GaussianBlur(thick, (0, 0), 2.2)
        relief = np.clip(0.92 + 0.09 * np.tanh(0.8 * (np.roll(lump, -4, 0) - np.roll(lump, 4, 0))), 0.72, 1.05)
        relief = relief * (0.45 + 0.68 * shade / np.maximum(thick, 1e-6))
        bumps = cv2.GaussianBlur(together(lace), (0, 0), 1.0)
        under = np.clip(0.86 + 0.40 * (np.roll(bumps, -1, 0) - np.roll(bumps, 1, 0)) + 0.10 * bumps, 0.5, 1.08)
        flat = cv2.GaussianBlur(together(flat), (0, 0), sigmaX=1.6, sigmaY=0.7)
        veil = np.zeros((h, w))
        for mx, mz, late, slowly in mist:
            age = ((now + late) % slowly) / slowly
            cx, cy, per = seen(mx * (1 + 0.6 * age), 0.0, 0.15 + mz * 1.5 * age)
            veil += 0.050 * np.sin(np.pi * age) ** 2 * np.exp(-(((xx - cx) / (0.95 * per)) ** 2) - ((yy - cy) / (0.45 * per)) ** 2)
        veil = veil * np.exp(0.35 * look(slow, (xx - 0.2 * per * now) / 125, (yy + 0.35 * per * now) / 125, 7.0))
        veil = veil * smooth(0, 170, yy) * smooth(0, 260, xx) * smooth(w, w - 260, xx)
        lit = flat * under * (1 - heap) + heap * relief
        light = 0.62 * (lit + (1 - np.clip(lit, 0, 1)) * (1 - np.exp(-veil)))
        shown = np.where(light <= 0.0031308, 12.92 * light, 1.055 * np.maximum(light, 1e-6) ** (1 / 2.4) - 0.055)
        pipe.stdin.write((np.clip(shown, 0, 1) * 255 + 0.5).astype("u1").tobytes())
    pipe.stdin.close()
    pipe.wait()
    print(to, w, h, f"heap hides {heap.max():.2f}")


main(*sys.argv[1:3])
