"""Grey pictures without a browser: points with their normals, near ones over far ones."""
import numpy as np
from PIL import Image, ImageDraw


def view(yaw=0, pitch=0):
    y, p = np.radians(yaw), np.radians(pitch)
    Y = np.array([[np.cos(y), 0, -np.sin(y)], [0, 1, 0], [np.sin(y), 0, np.cos(y)]])
    P = np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]])
    return P @ Y


def fill(V, N, T, step):
    """More points where the triangles are large, so nothing shows through."""
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    big = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2
    n = np.minimum(np.ceil(big / (step * step) * 1.6).astype(int), 60)
    i = np.repeat(np.arange(len(T)), n)
    u, v = np.random.default_rng(1).random((2, len(i)))
    f = u + v > 1
    u[f], v[f] = 1 - u[f], 1 - v[f]
    w = 1 - u - v
    P = V[T[i, 0]] * w[:, None] + V[T[i, 1]] * u[:, None] + V[T[i, 2]] * v[:, None]
    M = N[T[i, 0]] * w[:, None] + N[T[i, 1]] * u[:, None] + N[T[i, 2]] * v[:, None]
    return np.concatenate([V, P]), np.concatenate([N, M]), np.concatenate([np.arange(len(V)), T[i, 0]])


def draw(items, size, box, R=np.eye(3), light=(-0.55, 0.65, 0.55), eye=None, label=None):
    """items: (points, normals, tone 0..255 or one each). box: x0, x1, y0, y1 in turned meters."""
    W, H = size
    k = min(W / (box[1] - box[0]), H / (box[3] - box[2]))
    cx, cy = (box[0] + box[1]) / 2, (box[2] + box[3]) / 2
    l = np.array(light) / np.linalg.norm(light)
    Z, C = np.full(W * H, -1e9), np.full(W * H, 30.0)
    for X, N, tone in items:
        X, N = X @ R.T, N @ R.T
        N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        ok = N[:, 2] > -0.05
        X, N, tn = X[ok], N[ok], tone if np.isscalar(tone) else tone[ok]
        s = 1.0 if eye is None else eye / np.maximum(eye - X[:, 2], 0.2)
        px, py = W / 2 + (X[:, 0] - cx) * k * s, H / 2 - (X[:, 1] - cy) * k * s
        h = l + [0, 0, 1]
        h = h / np.linalg.norm(h)
        lit = tn * (0.16 + 0.70 * np.clip(N @ l, 0, 1) + 0.16 * np.clip(N @ [0.8, 0.1, 0.4], 0, 1)) + 60 * np.clip(N @ h, 0, 1) ** 30
        for dx in (0, 1):
            for dy in (0, 1):
                x, y = (px + dx * 0.7).astype(int), (py + dy * 0.7).astype(int)
                g = (x >= 0) & (x < W) & (y >= 0) & (y < H)
                at, d, c = (y * W + x)[g], X[g, 2], lit[g]
                o = np.argsort(d)
                at, d, c = at[o], d[o], c[o]
                w = d > Z[at]
                Z[at[w]], C[at[w]] = d[w], c[w]
    im = Image.fromarray(np.clip(C.reshape(H, W), 0, 255).astype(np.uint8))
    if label:
        ImageDraw.Draw(im).text((8, 6), label, fill=230)
    return im


def tile(ims, cols, path):
    W, H = ims[0].size
    S = Image.new("L", (W * cols, H * -(-len(ims) // cols)))
    for i, im in enumerate(ims):
        S.paste(im, (i % cols * W, i // cols * H))
    S.save(path, quality=90)
