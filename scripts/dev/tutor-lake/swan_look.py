"""Stills of the swan in a pose, to judge it by: python swan_look.py <out folder> <pixels> <samples> [pose ...]"""
import math, sys, time
import bpy, numpy as np
sys.path.insert(0, __file__.rsplit("/", 1)[0])
import swan_body as B
import swan_stage as T
out, px, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
W = lambda flap=0.1, hand=0.0, fold=0.0, pitch=0.05, load=0.8, sweep=0.0, open=1.0: dict(flap=flap, hand=hand, fold=fold, pitch=pitch, load=load, sweep=sweep, open=open)
two = lambda **k: dict(left=W(**k), right=W(**k))
TUCK = [(0.10, 0.05, 0.25)] * 2
SKI = [(2.0, 2.75, 1.0)] * 2
P = dict(
    glide=dict(neck=[8, 2, -3, -3, -1, 0], head=-4, tail=(0.25, 0.02), legs=TUCK, **two(flap=0.12, hand=-0.10)),
    up=dict(neck=[8, 2, -3, -3, -1, 0], head=-4, tail=(0.25, 0.02), legs=TUCK, **two(flap=0.85, hand=0.15, load=0.9)),
    down=dict(neck=[8, 2, -3, -3, -1, 0], head=-4, tail=(0.25, 0.02), legs=TUCK, **two(flap=-0.45, hand=-0.25, load=0.7, pitch=0.2)),
    rise=dict(neck=[8, 2, -3, -3, -1, 0], head=-4, tail=(0.25, 0.02), legs=TUCK, **two(flap=0.2, hand=-0.75, load=-0.3, fold=0.35, pitch=-0.15)),
    land=dict(neck=[35, 62, 76, 62, 35, 8], head=-10, tail=(0.62, -0.35), legs=SKI, **two(flap=0.55, hand=0.10, pitch=-0.45, load=1.0)),
    swim=dict(neck=[38, 88, 114, 102, 76, 30], head=-16, tail=(0.18, 0.10), legs=TUCK, **two(flap=0.10, hand=0.0, fold=1.0, pitch=0.0, load=0.0)),
    sail=dict(neck=[38, 88, 114, 102, 76, 30], head=-22, tail=(0.18, 0.10), legs=TUCK, left=dict(W(fold=1.0,load=0),arch=1.0), right=dict(W(fold=1.0,load=0),arch=1.0)),
    arch=dict(neck=[38, 80, 104, 92, 70, 25], head=-18, tail=(0.25, 0.15), legs=TUCK, **two(flap=0.75, hand=0.0, fold=0.72, pitch=0.0, load=0.2)),
    dip=dict(neck=[30, 34, 14, -28, -62, -72], head=-58, tail=(0.2, 0.10), legs=TUCK, **two(flap=0.6, hand=0.0, fold=0.78, pitch=0.0, load=0.1)),
)
names = sys.argv[4:] or list(P)
T.stage(px, px, spp)
for n in names:
    name, _, view = n.partition(":")
    t0 = time.time()
    T.show(B.swan(P[name])[0], np.eye(4))
    az = {"": 40, "side": 90, "back": 165, "front": 15, "top": 60}[view]
    el = {"top": 50}.get(view, 8)
    T.camera_around((0.2, 0, 0.1), 9, math.radians(az), math.radians(el), float(__import__("os").environ.get("ACROSS","2.9")))
    bpy.context.scene.render.filepath = f"{out}/{name}{view}.png"
    bpy.ops.render.render(write_still=True)
    print(n, round(time.time() - t0, 1), "s", flush=True)
