"""Builds a Rive project (scene.rml) from a drawing (art.svg) and a motion list.

Each option folder holds art.svg (drawn by hand, every moving part a named <g> whose transform puts
its pivot at the group's origin) and motion.py (calls into this module). Run
`python3 assets/rive/tools/build.py <folder>`: it converts the drawing with `rive svg`, gives the
named parts ids, writes rive/scene.rml with the timelines and a state machine (intro once, then the idle
loop), and checks it with `rive --verify` and `rive inspect`.
"""

import re
import subprocess
from pathlib import Path

EASE = {
    # name: cubic-bezier points, the same numbers CSS takes
    "out": (0.16, 1, 0.3, 1),
    "soft": (0.25, 0.1, 0.25, 1),
    "inout": (0.45, 0, 0.55, 1),
    "in": (0.5, 0, 0.75, 0),
    "back": (0.34, 1.56, 0.64, 1),
}


class Anim:
    def __init__(self, scene, name, frames, loop):
        self.scene, self.name, self.frames, self.loop = scene, name, frames, loop
        self.id = scene.new_id()
        self.tracks = []  # (object name, property, [(frame, value, ease)])

    def key(self, obj, prop, *keys):
        self.scene.used.add(obj)
        self.tracks.append((obj, prop, list(keys)))
        return self

    def rml(self):
        out = [
            f'    <LinearAnimation loopValue="{self.loop}" duration="{self.frames}" '
            f'name="{self.name}" id="{self.id}">'
        ]
        by_obj = {}
        for obj, prop, keys in self.tracks:
            by_obj.setdefault(obj, []).append((prop, keys))
        for obj, props in by_obj.items():
            out.append(f'        <KeyedObject objectId="{self.scene.ids[obj]}">')
            for prop, keys in props:
                out.append(f'            <KeyedProperty property="{prop}">')
                for k in keys:
                    frame, value = k[0], k[1]
                    ease = k[2] if len(k) > 2 else "inout"
                    if ease in ("hold", "linear"):
                        out.append(
                            f'                <KeyFrameDouble frame="{frame}" value="{value:.4f}" '
                            f'interpolationType="{ease}"/>'
                        )
                    else:
                        x1, y1, x2, y2 = EASE[ease]
                        out.append(
                            f'                <KeyFrameDouble frame="{frame}" value="{value:.4f}" '
                            f'interpolationType="cubic"><CubicEaseInterpolator x1="{x1}" y1="{y1}" '
                            f'x2="{x2}" y2="{y2}"/></KeyFrameDouble>'
                        )
                out.append("            </KeyedProperty>")
            out.append("        </KeyedObject>")
        out.append("    </LinearAnimation>")
        return "\n".join("    " + line for line in out)


class Scene:
    def __init__(self, folder, width, height):
        self.folder = Path(folder)
        self.width, self.height = width, height
        self.next = 10
        self.ids = {}
        self.used = set()
        self.anims = []
        self.trims = {}  # effect name: shape names whose strokes it trims

    def trim(self, name, *shapes):
        """One TrimPath shared by the strokes of these shapes (a GroupEffect), keyed by `name`:
        its `end` runs 0 to 1 to draw the lines on."""
        self.trims[name] = shapes
        return name

    def new_id(self):
        self.next += 1
        return f"0:{self.next}"

    def anim(self, name, frames, loop="oneShot"):
        a = Anim(self, name, frames, loop)
        self.anims.append(a)
        return a

    def build(self, intro, idle):
        f = self.folder
        subprocess.run(
            ["rive", "svg", str(f / "art.svg"), "--fragment", "--force", "--quiet",
             f"--out={f / 'art.rml'}"],
            check=True,
        )
        art = (f / "art.rml").read_text()
        body = art.split("\n", 1)[1].rsplit("</Artboard>", 1)[0]  # drop the artboard wrapper
        for name in sorted(self.used - set(self.trims)):
            self.ids[name] = self.new_id()
            pat = re.compile(r'(<(?:Node|Shape)\b[^>]*? )(name="' + re.escape(name) + r'")')
            body, n = pat.subn(r'\1\2 id="' + self.ids[name] + '"', body, count=1)
            if n != 1:
                raise SystemExit(f"{f.name}: no part named {name!r} in art.svg")
        effects = []
        for name, shapes in self.trims.items():
            gid, tid = self.new_id(), self.new_id()
            self.ids[name] = tid
            effects.append(
                f'        <GroupEffect name="{name}" id="{gid}">'
                f'<TrimPath start="0" end="0" modeValue="sequential" name="{name}Trim" id="{tid}"/>'
                "</GroupEffect>"
            )
            for shape in shapes:
                m = re.search(r'name="' + re.escape(shape) + r'"[^>]*>.*?</Stroke>', body, re.S)
                if not m:
                    raise SystemExit(f"{f.name}: no stroked shape named {shape!r}")
                seg = m.group(0).replace(
                    "</Stroke>", f'    <TargetEffect targetId="{gid}" name="{name}"/>\n                </Stroke>', 1
                )
                body = body[: m.start()] + seg + body[m.end():]
        body = "\n".join(effects) + "\n" + body
        sm, layer, s_intro, s_idle, style = (self.new_id() for _ in range(5))
        anims = "\n".join(a.rml() for a in self.anims)
        intro_id = next(a.id for a in self.anims if a.name == intro)
        idle_id = next(a.id for a in self.anims if a.name == idle)
        scene = f"""<Rive version="1" kind="fragment">
    <Artboard defaultStateMachineId="{sm}" styleId="{style}" width="{self.width}" height="{self.height}" name="{f.name}" id="0:1">
        <LayoutComponentStyle name="Artboard Style" id="{style}"/>
{body}
{anims}
        <StateMachine name="Play" id="{sm}">
            <StateMachineLayer name="Moves" id="{layer}">
                <AnyState x="0" y="-120"/>
                <ExitState x="400" y="-120"/>
                <EntryState x="0" y="0"><StateTransition stateToId="{s_intro}"/></EntryState>
                <AnimationState x="200" y="0" animationId="{intro_id}" id="{s_intro}">
                    <StateTransition stateToId="{s_idle}" enableExitTime="true" exitTimeIsPercetange="true" exitTime="100"/>
                </AnimationState>
                <AnimationState x="400" y="0" animationId="{idle_id}" id="{s_idle}"/>
            </StateMachineLayer>
        </StateMachine>
    </Artboard>
</Rive>
"""
        proj = f / "rive"  # the Rive project: only scene.rml and rive.yaml, so art.rml is not compiled twice
        proj.mkdir(exist_ok=True)
        (proj / "scene.rml").write_text(scene)
        (proj / "rive.yaml").write_text(
            f"name: {f.name}\noutput:\n  dir: ../../../../public/rive\nlogs:\n"
            f"  file: ../../build/{f.name}.log\n  problems: ../../build/{f.name}.problems.log\n"
        )
        v = subprocess.run(["rive", str(proj), "--verify"], capture_output=True, text=True)
        if v.returncode:
            raise SystemExit(v.stdout + v.stderr)
        r = subprocess.run(["rive", "inspect", str(proj), "--summary"], capture_output=True, text=True)
        probs = [l for l in r.stdout.splitlines() if "error" in l or "warning" in l]
        if probs:
            print("\n".join(probs))
        print(f"built {f.name}")
