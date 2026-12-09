# Option: Paper. Karman folded from paper, standing side-on: his facets fold open one by one from
# the legs up to the ears, then he lifts his head, swishes his tail and gives a small bow. Then his
# tail sways and his ear flicks while the screen waits.
from rivekit import Scene

s = Scene(FOLDER, 400, 400)  # noqa: F821 (FOLDER is passed in by build.py)

ORDER = (
    ["b9", "b10", "b7", "b8", "b11", "b12", "b13", "b14"]  # legs, far ones first
    + ["b4", "b2", "b6", "b3", "b1", "b5", "b15"]  # body, belly up
    + ["t1", "t2", "t3", "t4", "t5", "t6", "t7"]  # tail, root to tip
    + ["h5", "h4", "h3", "h2", "h1", "h6", "h9", "e1", "e2", "e4", "e3", "h7", "h8"]  # head, ears last
)
a = s.anim("fold", 204)
for i, facet in enumerate(ORDER):
    t0 = 4 + i * 3
    axis = "scaleX" if i % 2 == 0 else "scaleY"  # alternate the fold, like creases opening both ways
    a.key(facet, axis, (0, 0, "hold"), (t0, 0, "back"), (t0 + 16, 1), (204, 1))
a.key("shadow", "opacity", (0, 0, "soft"), (60, 1), (204, 1))
a.key("shadow", "scaleX", (0, 0.3, "out"), (60, 1), (204, 1))
a.key("head", "rotation", (0, 0, "hold"), (120, 0, "inout"), (136, -0.16), (154, -0.16, "inout"),
      (168, 0.22), (178, 0.22, "out"), (196, 0), (204, 0))
a.key("tail", "rotation", (0, 0, "hold"), (126, 0, "inout"), (140, -0.34), (154, 0.2), (168, -0.08),
      (182, 0, "out"), (204, 0))
a.key("earF", "rotation", (0, 0, "hold"), (136, 0, "out"), (142, 0.3), (156, 0), (204, 0))
a.key("all", "scaleY", (0, 1, "hold"), (164, 1, "out"), (172, 0.97), (186, 1), (204, 1))

idle = s.anim("wait", 240, "loop")
idle.key("body", "scaleY", (0, 1), (60, 1.012), (120, 1), (180, 1.012), (240, 1))
idle.key("tail", "rotation", (0, 0), (70, -0.08), (160, 0.05), (240, 0))
idle.key("head", "rotation", (0, 0), (90, -0.04), (180, 0.01), (240, 0))
idle.key("eye", "scaleY", (0, 1, "hold"), (118, 1, "in"), (122, 0.1, "out"), (128, 1, "hold"), (240, 1))
idle.key("earF", "rotation", (0, 0, "hold"), (186, 0, "out"), (192, 0.28, "inout"), (206, 0), (240, 0))

s.build("fold", "wait")
