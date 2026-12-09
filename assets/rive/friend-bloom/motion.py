# Option: Bloom. A new friend earned in Rewards: a closed bud of leaves sways and swells, its leaves
# spring open, and the owl pops up from inside, looks left and right, blinks and waves a wing. Then
# it breathes and blinks while the leaves stir behind it.
from rivekit import Scene

s = Scene(FOLDER, 400, 400)  # noqa: F821 (FOLDER is passed in by build.py)

OPEN = 70  # the frame the leaves spring open
a = s.anim("bloom", 210)
a.key("bud", "rotation", (0, 0, "inout"), (14, 0.04), (30, -0.04), (46, 0.03), (58, 0, "out"), (210, 0))
a.key("bud", "scaleY", (0, 1, "inout"), (24, 1.04), (44, 1), (60, 0.93, "back"), (OPEN, 1), (210, 1))
a.key("bud", "scaleX", (0, 1, "inout"), (24, 1.03), (44, 1), (60, 1.05, "back"), (OPEN, 1), (210, 1))
a.key("leafFL", "rotation", (0, -0.157, "hold"), (OPEN - 4, -0.157, "back"), (OPEN + 20, -1.3), (210, -1.3))
a.key("leafFR", "rotation", (0, 0.157, "hold"), (OPEN - 4, 0.157, "back"), (OPEN + 20, 1.3), (210, 1.3))
a.key("leafFC", "scaleY", (0, 1, "hold"), (OPEN - 2, 1, "out"), (OPEN + 18, -0.28), (210, -0.28))
a.key("leafBL", "rotation", (0, -0.244, "hold"), (OPEN, -0.244, "back"), (OPEN + 24, -0.72), (210, -0.72))
a.key("leafBR", "rotation", (0, 0.244, "hold"), (OPEN, 0.244, "back"), (OPEN + 24, 0.72), (210, 0.72))
a.key("owl", "scaleY", (0, 0.5, "hold"), (OPEN + 2, 0.5, "out"), (OPEN + 16, 1.12), (OPEN + 30, 1, "out"), (210, 1))
a.key("owl", "scaleX", (0, 0.5, "hold"), (OPEN + 2, 0.5, "out"), (OPEN + 16, 0.95), (OPEN + 30, 1, "out"), (210, 1))
a.key("owlHead", "rotation", (0, 0, "hold"), (106, 0, "inout"), (118, -0.2), (134, -0.2, "inout"),
      (148, 0.2), (164, 0.2, "inout"), (178, 0), (210, 0))
a.key("owlEyes", "scaleY", (0, 1, "hold"), (182, 1, "in"), (186, 0.08, "out"), (192, 1, "hold"), (210, 1))
a.key("wingR", "rotation", (0, 0, "hold"), (176, 0, "out"), (184, -0.7, "inout"), (192, -0.45, "inout"),
      (200, -0.7, "inout"), (210, 0))
for sp, t0 in (("spark1", OPEN + 6), ("spark2", OPEN + 12), ("spark3", OPEN + 18)):
    a.key(sp, "scaleX", (0, 0, "hold"), (t0, 0, "back"), (t0 + 12, 1, "in"), (t0 + 34, 0), (210, 0))
    a.key(sp, "scaleY", (0, 0, "hold"), (t0, 0, "back"), (t0 + 12, 1, "in"), (t0 + 34, 0), (210, 0))

idle = s.anim("wait", 240, "loop")
idle.key("owlBody", "scaleY", (0, 1), (60, 1.016), (120, 1), (180, 1.016), (240, 1))
idle.key("owlHead", "y", (0, -122), (60, -124), (120, -122), (180, -124), (240, -122))
idle.key("owlEyes", "scaleY", (0, 1, "hold"), (130, 1, "in"), (134, 0.08, "out"), (140, 1, "hold"), (240, 1))
idle.key("leafBL", "rotation", (0, -0.72), (120, -0.68), (240, -0.72))
idle.key("leafBR", "rotation", (0, 0.72), (120, 0.76), (240, 0.72))
idle.key("tuftL", "rotation", (0, 0, "hold"), (190, 0, "out"), (196, -0.2, "inout"), (208, 0), (240, 0))

s.build("bloom", "wait")
