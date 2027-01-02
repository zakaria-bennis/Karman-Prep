"""Stills of the tern in a pose, to judge it by: python tern_look.py <out folder> <pixels> <samples> [pose:view ...]"""
import math
import os
import sys
import time

import bpy
import numpy as np

import tern_body as B
import tern_stage as T

out, px, spp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
W = lambda flap=0.1, hand=0.0, fold=0.0, pitch=0.05, load=0.8, sweep=0.0: dict(flap=flap, hand=hand, fold=fold, pitch=pitch, load=load, sweep=sweep)
two = lambda **k: dict(left=W(**k), right=W(**k))
LOW = dict(neck=[4, 2, 0, -2, -4, -6], head=-8)
P = dict(
    glide=dict(tail=(0.20, 0.02), **LOW, **two(flap=0.16, hand=-0.22)),
    up=dict(tail=(0.16, 0.02), **LOW, **two(flap=0.95, hand=0.10, load=0.9)),
    down=dict(tail=(0.30, 0.02), **LOW, **two(flap=-0.45, hand=-0.20, load=0.9, pitch=0.2)),
    rise=dict(tail=(0.16, 0.02), **LOW, **two(flap=0.25, hand=-0.80, load=-0.4, fold=0.30, pitch=-0.15)),
    take=dict(tail=(0.5, -0.12), neck=[4, 2, 0, -4, -8, -10], head=-14, gape=0.55, **two(flap=0.5, hand=-0.05, pitch=-0.25, load=1.0)),
)
T.stage(px, px, spp)
for n in sys.argv[4:] or list(P):
    name, _, view = n.partition(":")
    t0 = time.time()
    T.show(B.tern(P[name])[0], np.eye(4))
    az = {"": 40, "side": 90, "back": 165, "front": 15, "top": 60, "under": 60}[view]
    el = {"top": 50, "under": -50}.get(view, 8)
    T.camera_around((0.0, 0, 0.03), 9, math.radians(az), math.radians(el), float(os.environ.get("ACROSS", "2.5")))
    bpy.context.scene.render.filepath = f"{out}/{name}{view}.png"
    bpy.ops.render.render(write_still=True)
    print(n, round(time.time() - t0, 1), "s", flush=True)
