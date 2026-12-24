"""The true colours and shape of a piece of land, for the open-land family (scripts/dev/meadows-kit.py): photographed from
above by Sentinel-2 at 10 m (free to use: "contains modified Copernicus Sentinel data") and measured by the
Copernicus GLO-30 elevation model, far crisper on mountains than the older surveys.

    truth = Truth(50.22, 87.93, 222, ["45/U/WR/2022/10/S2A_45UWR_20221008_0_L2A"], half=30000)
    truth.height(x, y)      metres above where you stand; x right, y ahead (the bearing, degrees from north)
    truth.colour(x, y)      how much of red, green and blue light the ground throws back
"""
import math
import os

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, spline_filter

ROOT = os.path.join(os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets")), "truth")
SCENE = "/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/{}/{}.tif"
SHAPE = "/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{0}/{0}.tif"


class Truth:
    def __init__(self, lat, lon, bearing, scenes, half=30000, soft=0.6, tall=1.0, grain=10):
        # `grain`: metres to a dot of the colours; 20 will do for a view of forty kilometres
        self.turn, self.tall, self.half, self.grain = math.radians(bearing), tall, half, float(grain)
        kept = f"{ROOT}/{lat}_{lon}_{half}_four-{scenes[0].split('/')[-1] if scenes else 'bare'}{'' if grain == 10 else f'-{grain}'}.npz"
        if not os.path.exists(kept):
            os.makedirs(ROOT, exist_ok=True)
            self.fetch(lat, lon, scenes, kept)
        got = np.load(kept)
        self.z = gaussian_filter(got["z"], soft)
        self.step, self.kept = 20.0, kept
        self.curves = spline_filter(self.z, 3, output="f4")
        self.rgb = got["rgb"][..., :3].astype("f4") / 65535 if "rgb" in got else None
        if self.rgb is not None:  # leaves throw back infrared and swallow red: where they do, plants grow
            red, warm = self.rgb[..., 0], got["rgb"][..., 3].astype("f4") / 65535
            self.green = ((warm - red) / np.maximum(warm + red, 0.02)).astype("f4")
        self.sea = float(self._at(self.curves, [0.0], [0.0], self.step, 3)[0])

    def fetch(self, lat, lon, scenes, kept):
        import rasterio
        from rasterio.enums import Resampling
        from rasterio.transform import from_origin
        from rasterio.warp import reproject

        os.environ.setdefault("GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR")
        # a flat map with this spot in its middle: metres east and north
        flat = f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m"
        found = {}
        n = int(2 * self.half / 20)
        z = np.full((n, n), np.nan, "f4")
        reach = self.half / 111000 * 1.5
        for la in range(math.floor(lat - reach), math.floor(lat + reach) + 1):
            for lo in range(math.floor(lon - reach * 1.7), math.floor(lon + reach * 1.7) + 1):
                name = "Copernicus_DSM_COG_10_{}{:02d}_00_{}{:03d}_00_DEM".format("N" if la >= 0 else "S", abs(la), "E" if lo >= 0 else "W", abs(lo))
                part = np.full_like(z, np.nan)
                try:
                    with rasterio.open(SHAPE.format(name)) as d:
                        reproject(rasterio.band(d, 1), part, dst_transform=from_origin(-self.half, self.half, 20, 20), dst_crs=flat, dst_nodata=np.nan, resampling=Resampling.cubic)
                except rasterio.errors.RasterioIOError:
                    continue  # open sea
                z = np.where(np.isfinite(z), z, part)
        found["z"] = np.nan_to_num(z)
        if scenes:
            n = int(2 * self.half / self.grain)
            rgb = np.zeros((n, n, 4), "u2")
            for scene in scenes:
                for k, band in enumerate(("B04", "B03", "B02", "B08")):
                    part = np.zeros((n, n), "f4")
                    with rasterio.open(SCENE.format(scene, band)) as d:
                        reproject(rasterio.band(d, 1), part, src_nodata=0, dst_nodata=0, dst_transform=from_origin(-self.half, self.half, self.grain, self.grain), dst_crs=flat, resampling=Resampling.cubic if self.grain == 10 else Resampling.average)
                    new = np.clip(part * 1e-4, 0, 1) * 65535
                    rgb[..., k] = np.where(rgb[..., k] == 0, new, rgb[..., k])
            found["rgb"] = rgb
        np.savez(kept, **found)

    def _at(self, field, x, y, step, order=1):
        s, c = math.sin(self.turn), math.cos(self.turn)
        x, y = np.asarray(x, "f8"), np.asarray(y, "f8")
        east, north = s * y + c * x, c * y - s * x
        return map_coordinates(field, [(self.half - north) / step - 0.5, (self.half + east) / step - 0.5], order=order, mode="nearest", prefilter=False)

    def height(self, x, y, order=3):
        z = self._at(self.curves if order == 3 else self.z, x, y, self.step, order)
        if getattr(self, "fine", None) is not None:
            a, b, c, d = self.box
            row, col = (np.asarray(y) - c) / self.fine_step, (np.asarray(x) - a) / self.fine_step
            f = map_coordinates(self.fine, [row, col], order=1, mode="constant", cval=np.nan)
            edge = np.clip(np.minimum(np.minimum(row, len(self.fine) - row), np.minimum(col, self.fine.shape[1] - col)) * self.fine_step / 300, 0, 1)
            if self.sure is not None:
                edge = np.minimum(edge, map_coordinates(self.sure, [row / 8, col / 8], order=1, mode="nearest"))
            z = np.where(np.isfinite(f), z + (np.nan_to_num(f) - z) * edge, z)
        return (z - self.sea) * self.tall

    __call__ = height

    def leafy(self, x, y):
        """How green a spot is, by infrared: 0 bare, 0.3 dry grass, 0.5 and more woods and lush grass."""
        return self._at(self.green, x, y, self.grain)

    def colour(self, x, y):
        return np.stack([self._at(self.rgb[..., k], x, y, self.grain) for k in range(3)], -1)

    def sharpen(self, projects, zone, box, step=3.0):
        """Puts a laser survey of the U.S. Geological Survey (1 m, public domain) in place of the coarse shape, for a
        `box` of the view: left, right, near and far, in metres. `projects`: its folders under
        Elevation/1m/Projects, the best first; or survey files of any other country, by path."""
        import rasterio
        from rasterio.enums import Resampling
        from rasterio.transform import Affine
        from rasterio.warp import reproject, transform

        a, b, c, d = box
        self.box, self.fine_step = box, step
        kept = f"{self.kept[:-4]}-laser{len(projects)}-{math.degrees(self.turn):.0f}-{'_'.join(map(str, box))}-{step}.npy"
        if not os.path.exists(kept):
            lat, lon = map(float, os.path.basename(self.kept).split("_")[:2])
            flat = f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m"
            s, k = math.sin(self.turn), math.cos(self.turn)
            # rows run away from the camera, columns to the right
            grid = Affine(k * step, s * step, k * a + s * c, -s * step, k * step, -s * a + k * c)
            out = np.full((int((d - c) / step), int((b - a) / step)), np.nan, "f4")
            xs, ys = zip(*[(k * x + s * y, -s * x + k * y) for x in np.linspace(a, b, 9) for y in np.linspace(c, d, 9)])
            tiles = {(int(p // 10000), int(q // 10000) + 1) for p, q in zip(*transform(flat, f"EPSG:269{zone:02d}", xs, ys))} if zone else {}
            usgs = "/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/{0}/TIFF/USGS_1M_{1}_x{2}y{3}_{0}.tif"
            names = [n for p in projects for n in ([p] if p.endswith(".tif") else [usgs.format(p, zone, *t) for t in sorted(tiles)])]
            for name in names:
                part = np.full_like(out, np.nan)
                try:
                    with rasterio.open(name) as t:
                        k2 = max(int(step / t.res[0] * 0.8), 1)  # the file carries smaller copies of itself: read one of those
                        rows, cols = t.height // k2, t.width // k2
                        small = t.read(1, out_shape=(rows, cols), resampling=Resampling.average).astype("f4")
                        small[(small < -500) | (small > 9000)] = np.nan
                        reproject(small, part, src_transform=t.transform * Affine.scale(t.width / cols, t.height / rows), src_crs=t.crs, src_nodata=np.nan, dst_transform=grid, dst_crs=flat, dst_nodata=np.nan, resampling=Resampling.bilinear, num_threads=4)
                except rasterio.errors.RasterioIOError:
                    print("no survey", os.path.basename(name), flush=True)
                    continue
                print("laser", os.path.basename(name), round(float(np.isfinite(part).mean()), 2), flush=True)
                out = np.where(np.isfinite(out), out, part)
            np.save(kept, out)
        fine = np.load(kept)
        y, x = np.mgrid[c : c + step * fine.shape[0] : step * 8, a : a + step * fine.shape[1] : step * 8]
        rough = self._at(self.curves, x, y, self.step, 3)
        gap = np.nan_to_num(np.nanmedian(fine[::8, ::8] - rough[: len(fine[::8, ::8]), : len(fine[0, ::8])]))
        known = np.isfinite(fine)
        self.fine = np.where(known, fine - gap, np.nan)
        # a survey with a ragged end melts into the coarse one over 150 m
        small = np.pad(known[::8, ::8], 1)
        self.sure = None if known.mean() > 0.995 else np.clip(distance_transform_edt(small)[1:-1, 1:-1] * step * 8 / 150 - 0.1, 0, 1).astype("f4")
        return self

    def soothe(self, x, y, wide, metres=14.0):
        """Fills small gullies round one spot (`wide`: its half width and half depth), where from afar they would read as strokes
        of a brush; call before `facing`. The land's larger shape stays."""
        a, _, c, _ = self.box
        rows, cols = self.fine.shape
        v = np.arange(cols)[None] * self.fine_step + a, np.arange(rows)[:, None] * self.fine_step + c
        much = np.clip(1.6 - np.hypot((v[0] - x) / wide[0], (v[1] - y) / wide[1]) * 1.3, 0, 1) * 0.92
        known = np.isfinite(self.fine)
        k = metres / self.fine_step
        even = gaussian_filter(np.where(known, self.fine, 0), k) / np.maximum(gaussian_filter(known.astype("f4"), k), 1e-3)
        self.fine = np.where(known, self.fine + (even - self.fine) * much, np.nan).astype("f4")
        self.soothed = f"-soothed{x:.0f}_{y:.0f}"
        return self

    def facing(self):
        """Which way every spot of the laser survey faces, as a picture (for the kit's Paint.facing): a mesh keeps a point every
        five metres, the survey one every metre or two. So light and snow still find each true ledge."""
        from PIL import Image

        self.face_file = f"{self.kept[:-4]}{getattr(self, 'soothed', '')}-facing-{math.degrees(self.turn):.0f}-{'_'.join(map(str, self.box))}-{self.fine_step}-{self.tall}.png"
        if not os.path.exists(self.face_file):
            z = self.fine * self.tall
            out = np.empty((*z.shape, 3), "u1")
            for start in range(0, len(z), 800):  # in strips, for memory
                a, b = max(start - 1, 0), min(start + 801, len(z))
                gy, gx = np.gradient(z[a:b], self.fine_step)
                size = np.sqrt(gx * gx + gy * gy + 1)
                n = np.nan_to_num(np.stack([-gx / size, -gy / size, 1 / size], -1), nan=0.0)
                out[start : start + 800] = ((n * 0.5 + 0.5) * 255 + 0.5).astype("u1")[start - a : start - a + 800]
            Image.fromarray(out).save(self.face_file)
        return self

    def stands_out(self, x, y, metres):
        """How far a spot stands out from what lies `metres` around it, in the laser survey: ribs and edges above 0, cracks below."""
        kept = self.__dict__.setdefault("out", {})
        if metres not in kept:
            known = np.isfinite(self.fine)
            z = np.where(known, self.fine, 0).astype("f4")
            share = gaussian_filter(known.astype("f4"), metres / self.fine_step)
            kept[metres] = np.where(known, z - gaussian_filter(z, metres / self.fine_step) / np.maximum(share, 1e-3), 0).astype("f4")
        a, b, c, d = self.box
        return map_coordinates(kept[metres], [(np.asarray(y) - c) / self.fine_step, (np.asarray(x) - a) / self.fine_step], order=1, mode="constant", cval=0.0)

    def drain(self, box, step=2.5):
        """Finds where water truly runs, from the laser shape: every spot drains to its lowest neighbour, hollows fill until
        they spill. Afterwards `water(x, y)` gives the size of the land that drains through a spot, in square metres."""
        import heapq

        a, b, c, d = self.wet_box = box
        self.wet_step = step
        kept = f"{self.kept[:-4]}-water-{math.degrees(self.turn):.0f}-{'_'.join(map(str, box))}-{step}.npy"
        if not os.path.exists(kept):
            x, y = np.meshgrid(np.arange(a, b, step), np.arange(c, d, step))
            z = gaussian_filter(self.height(x, y, 1), 0.6).astype("f8")
            rows, cols = z.shape
            level, into = z.ravel().tolist(), [-1] * z.size
            seen = bytearray(z.size)
            edge = np.zeros(z.shape, bool)
            edge[[0, -1]] = edge[:, [0, -1]] = True
            heap = [(level[k], k) for k in np.flatnonzero(edge.ravel()).tolist()]
            for _, k in heap:
                seen[k] = 1
            heapq.heapify(heap)
            order = []
            around = [(r, q) for r in (-1, 0, 1) for q in (-1, 0, 1) if r or q]
            while heap:
                h, k = heapq.heappop(heap)
                order.append(k)
                r, q = divmod(k, cols)
                for dr, dq in around:
                    r2, q2 = r + dr, q + dq
                    if 0 <= r2 < rows and 0 <= q2 < cols:
                        n = r2 * cols + q2
                        if not seen[n]:
                            seen[n] = 1
                            into[n] = k
                            heapq.heappush(heap, (max(level[n], h + 1e-4), n))
            area = [step * step] * z.size
            for k in reversed(order):
                if into[k] >= 0:
                    area[into[k]] += area[k]
            np.save(kept, np.array(area, "f4").reshape(rows, cols))
        self.area = np.log10(np.load(kept))
        return self

    def water(self, x, y):
        a, b, c, d = self.wet_box
        return 10 ** map_coordinates(self.area, [(np.asarray(y) - c) / self.wet_step, (np.asarray(x) - a) / self.wet_step], order=1, mode="constant", cval=1.0)

    def aerial(self, box, metres=1.5, near=22.0, gray=False):
        """The grain of the land from aeroplane photographs (NAIP and orthoimagery, USDA and U.S. Geological Survey, public
        domain; the United States only) for a `box` of the view, as in `sharpen`: every dot against what lies `near`
        metres around it, so that the shade of that day goes and rock, scree, bushes and tracks stay. Writes a picture
        for the kit's Paint.grain: middle gray is no change. Called again, it adds a second box.
        `gray`: without colour, a quarter of the memory."""
        import subprocess
        import time

        import rasterio
        from PIL import Image
        from rasterio.enums import Resampling
        from rasterio.transform import Affine, from_bounds
        from rasterio.warp import reproject, transform

        a, b, c, d = box
        lat, lon = map(float, os.path.basename(self.kept).split("_")[:2])
        grain = f"{self.kept[:-4]}-aerial-{math.degrees(self.turn):.0f}-{'_'.join(map(str, box))}-{metres}-{near}.png"
        dull = grain[:-4] + "-gray.png"
        self.grains = [*getattr(self, "grains", []), (box, grain)]
        if gray and os.path.exists(grain) and not os.path.exists(dull):
            Image.MAX_IMAGE_PIXELS = None
            Image.open(grain).convert("L").save(dull)
        if gray and os.path.exists(dull):
            self.grains[-1] = (box, dull)
        if os.path.exists(grain):
            return self
        flat = f"+proj=aeqd +lat_0={lat} +lon_0={lon} +datum=WGS84 +units=m"
        s, k = math.sin(self.turn), math.cos(self.turn)
        grid = Affine(k * metres, s * metres, k * a + s * c, -s * metres, k * metres, -s * a + k * c)
        out = np.zeros((3, int((d - c) / metres), int((b - a) / metres)), "u1")
        gx, gy = np.meshgrid(np.linspace(a, b, 60), np.linspace(c, d, 60))
        px, py = (np.array(v) for v in transform(flat, "EPSG:3857", (k * gx + s * gy).ravel(), (-s * gx + k * gy).ravel()))
        side = 1500 * metres / math.cos(math.radians(lat))
        folder = os.path.join(ROOT, "naip")
        os.makedirs(folder, exist_ok=True)
        tiles = sorted({(int(u // side), int(v // side)) for u, v in zip(px, py)})
        for n, (i, j) in enumerate(tiles):
            edge = i * side, j * side, (i + 1) * side, (j + 1) * side
            file = f"{folder}/{metres}-{lat:.2f}-{i}-{j}.jpg"
            for turn in range(6):
                if os.path.exists(file):
                    break
                url = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox={:.2f},{:.2f},{:.2f},{:.2f}&bboxSR=3857&imageSR=3857&size=1500,1500&format=jpg&f=image".format(*edge)
                subprocess.run(["curl", "-s", "--max-time", "120", "-o", file + ".part", url], check=False)
                try:
                    Image.open(file + ".part").load()
                    os.rename(file + ".part", file)
                except OSError:
                    time.sleep(5 * (turn + 1))
            print("aerial", n + 1, "of", len(tiles), os.path.exists(file), flush=True)
            if not os.path.exists(file):
                continue
            rgb = np.asarray(Image.open(file).convert("RGB")).transpose(2, 0, 1)
            for band in range(3):
                part = np.zeros(out.shape[1:], "u1")
                reproject(rgb[band], part, src_transform=from_bounds(*edge, 1500, 1500), src_crs="EPSG:3857", dst_transform=grid, dst_crs=flat, resampling=Resampling.bilinear, num_threads=2)
                np.maximum(out[band], part, out=out[band])
        Image.fromarray(out.transpose(1, 2, 0)).save(grain[:-4] + "-photo.jpg", quality=92)
        known = out[1] > 0
        for band in range(3):
            v = (out[band].astype("f4") / 255) ** 2.2 + 0.012
            k = max(int(near / metres / 6), 1)  # against its surroundings: a wide blur is done on a small copy
            small = v[: v.shape[0] // k * k, : v.shape[1] // k * k].reshape(v.shape[0] // k, k, v.shape[1] // k, k).mean((1, 3))
            row, col = np.ogrid[: v.shape[0], : v.shape[1]]
            wide = gaussian_filter(small, near / metres / k)
            for start in range(0, len(v), 500):
                part = np.broadcast_arrays((row[start : start + 500] + 0.5) / k - 0.5, (col + 0.5) / k - 0.5)
                v[start : start + 500] /= map_coordinates(wide, part, order=1, mode="nearest")
            out[band] = np.where(known, np.clip(v ** (1 / 2.2) * 127.5, 0, 255), 127.5)
        Image.fromarray(out.transpose(1, 2, 0)).save(grain)
        return self

    def from_air(self, x, y, which=0):
        """What an aeroplane saw at a spot: red, green and blue, 0 to 1 (after `aerial`); below 0 outside its box."""
        from PIL import Image

        Image.MAX_IMAGE_PIXELS = None
        (a, b, c, d), file = self.grains[which]
        kept = self.__dict__.setdefault("seen_from_air", {})
        if which not in kept:
            kept[which] = np.asarray(Image.open(file.replace("-gray", "")[:-4] + "-photo.jpg"))
        photo = kept[which]
        row, col = (np.asarray(y) - c) / (d - c) * photo.shape[0], (np.asarray(x) - a) / (b - a) * photo.shape[1]
        ok = (row >= 0) & (row < photo.shape[0]) & (col >= 0) & (col < photo.shape[1])
        got = photo[np.where(ok, row, 0).astype(int), np.where(ok, col, 0).astype(int)] / 255.0
        return np.where(ok[..., None], got, -1.0)

    def carve(self, sizes=((430, 60), (200, 30), (92, 14), (42, 6)), least=0.42, seed=3):
        """Gives steep ground back what a survey with a point every thirty metres rounds off: ribs and gullies that run
        downhill, sharp on top, at several sizes (metres wide, metres deep). Call it after `unlit`."""
        kept = f"{self.kept[:-4]}-{"_".join(f"{a}x{b}" for a, b in sizes)}-{least}-{seed}.npy"
        if not os.path.exists(kept):
            from scipy.ndimage import zoom

            z = zoom(self.z, 2, order=3).astype("f4")
            for k, (wide, deep) in enumerate(sizes):
                gy, gx = np.gradient(gaussian_filter(z, wide / 60), 10.0)
                steep = np.hypot(gx, gy)
                r, c = np.nonzero(steep > least * 0.7)
                g = steep[r, c]
                px, py = -gy[r, c] / g, gx[r, c] / g  # along the slope's own contour
                x, y = (c * 10.0 / wide / 1.3).astype("f4"), (r * 10.0 / wide / 1.3).astype("f4")
                cx, cy = np.floor(x), np.floor(y)
                real = np.zeros(len(r), "f4")
                other = np.zeros(len(r), "f4")
                for i in (-1, 0, 1):
                    for j in (-1, 0, 1):
                        n = (cx + i) * 127.1 + (cy + j) * 311.7 + seed * 17.3 + k * 91.7
                        ox, oy = np.sin(n) * 43758.5453 % 1, np.sin(n + 57.3) * 24634.6345 % 1
                        dx, dy = x - (cx + i + ox), y - (cy + j + oy)
                        w = np.exp(-2.2 * (dx * dx + dy * dy))
                        turn = (dx * px + dy * py) * 1.3 * 2 * math.pi + np.sin(n + 11.1) * 43.7
                        real += (w * np.cos(turn)).astype("f4")
                        other += (w * np.sin(turn)).astype("f4")
                rib = 1 - 2 * np.abs(np.arctan2(other, real)) / math.pi  # 1 on a sharp crest, -1 in a gully
                z[r, c] += (rib - 0.35) * 0.5 * deep * np.clip((g - least * 0.7) / (least * 0.8), 0, 1.25)
            np.save(kept, z)
        self.z, self.step = np.load(kept), 10.0
        self.curves = spline_filter(self.z, 3, output="f4")
        return self

    def unlit(self, sun, high, most=2.4):
        """Takes the light of the moment out of the photograph from above, so that ours can fall on it: `sun`, `high`:
        where the sun stood then (its bearing and height, degrees)."""
        if getattr(self, "fine", None) is None:
            z, k = gaussian_filter(self.z, 0.8), round(self.step / self.grain)
            z = gaussian_filter(z.repeat(k, 0).repeat(k, 1), 1.0)[: len(self.rgb), : len(self.rgb)] if k > 1 else z
        else:  # by the laser survey, so that every rib loses its own shade
            line = np.arange(len(self.rgb)) * self.grain + self.grain / 2 - self.half
            t, k = math.sin(self.turn), math.cos(self.turn)
            z = np.stack([self.height(k * line - t * n, t * line + k * n, 1) for n in -line]).astype("f4") / self.tall
        gy, gx = np.gradient(z, self.grain)
        s, h = math.radians(sun), math.radians(high)
        lit = (-gx * math.sin(s) * math.cos(h) + gy * math.cos(s) * math.cos(h) + math.sin(h)) / np.sqrt(1 + gx**2 + gy**2)
        lit = gaussian_filter(lit, 0.7)
        sky = np.array([0.10, 0.13, 0.19])  # what reaches the shade is blue
        light = np.maximum(lit, 0)[..., None] * (1 - sky) + sky
        c = self.rgb * np.clip(math.sin(h) / light, 0.55, most)
        # what lay in shade was seen by blue light alone: its colour is a guess, so keep it quiet
        gray, dim = c.mean(-1, keepdims=True), np.clip(1.15 - lit / math.sin(h), 0.12, 0.72)[..., None]
        # the finest detail is the land's own (gullies, rock bands, crowns of trees): a little more of it than a satellite sees
        fine = (c.mean(-1) + 0.01) / (gaussian_filter(c.mean(-1), 2.2) + 0.01)
        c = c * np.clip(fine, 0.5, 1.8)[..., None] ** 0.8
        # nothing grows on bare rock, and rock is nearly gray
        rock = np.clip((0.26 - self.green) / 0.16, 0, 1) * np.clip((0.5 - c.mean(-1)) / 0.2, 0, 1)
        dim = np.maximum(dim, rock[..., None] * 0.78)
        self.rgb = np.clip(c + (gray * [1.04, 1.0, 0.95] - c) * dim, 0, 0.95).astype("f4")
        return self


def seen_from(truth, eye, pitch, half, width=1600, height=1000, sun=250, high=20, near=60.0, reach=None, sky=(0.55, 0.62, 0.72), clear=60000.0):
    """A quick look from the ground, in true colours: no plants, no shadows cast."""
    t = math.tan(math.radians(half))
    across = np.linspace(-t, t, width)
    reach = reach or truth.half * 0.97
    far = np.concatenate([np.geomspace(near, reach * 0.3, 500), np.linspace(reach * 0.3, reach, 1900)[1:]])
    y = far[:, None] * np.ones(width)
    x = y * across
    z = truth(x, y, 1)
    q = 7.0
    gx, gy = (truth(x + q, y, 1) - truth(x - q, y, 1)) / 2 / q, (truth(x, y + q, 1) - truth(x, y - q, 1)) / 2 / q
    s, h = math.radians(sun) - truth.turn, math.radians(high)
    lit = np.clip((-gx * math.sin(s) * math.cos(h) - gy * math.cos(s) * math.cos(h) + math.sin(h)) / np.sqrt(1 + gx**2 + gy**2), 0, 1)
    c = truth.colour(x, y) * (lit[..., None] * np.array([1.0, 0.93, 0.82]) * 2.6 + np.array([0.16, 0.20, 0.28]) * 1.6)
    lost = np.exp(-3 * y[..., None] / clear * np.array([0.72, 0.95, 1.42]))
    c = c * lost + np.array(sky) * (1 - lost)
    up = np.arctan2(z - eye, np.hypot(x, y)) - math.radians(pitch)
    row = (0.5 - np.tan(up) / (t * height / width) / 2) * height
    top = np.minimum.accumulate(np.concatenate([row, np.full((1, width), -1.0)]), 0)
    out = np.tile(np.array(sky), (height, width, 1)).astype("f4")
    for i in range(width):  # for every dot, the nearest land that reaches so high
        k = np.searchsorted(-top[:, i], -np.arange(height), side="left")
        land = (k < len(far)) & (row[:, i].min() <= np.arange(height))
        out[land, i] = c[k[land], i]
    return out
