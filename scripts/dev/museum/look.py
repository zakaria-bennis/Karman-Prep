"""Stills to judge by: blender -b -P look.py -- <out folder> <width> <samples> <view ...>
A view is "open", or a stop such as 3."""
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from hall import *

out, width, samples, *views = sys.argv[sys.argv.index("--") + 1:]
clear()
hall()
c = camera()
s = engine(int(width), int(width) * 3 // 4, int(samples))
s.render.image_settings.file_format = "JPEG"
s.render.image_settings.quality = 93
for v in views:
    t0 = time.time()
    if v == "open":
        c.matrix_world, c.data.angle = eye(0.05, 0, -4.4, EYE, 1.12), math.radians(62)
    else:
        c.matrix_world, c.data.angle = eye(int(v)), math.radians(52)
    bpy.context.view_layer.update()
    s.render.filepath = os.path.join(out, f"look-{v}{os.environ.get('MUSEUM_HOUR', '')}.jpg")
    bpy.ops.render.render(write_still=True)
    print("DREW", v, round(time.time() - t0, 1), flush=True)
