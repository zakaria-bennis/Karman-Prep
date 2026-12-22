#!/usr/bin/env python3
"""Cuts the filmed world behind the portals and the quiz (src/lib/film, public/film).

Two steps, both with ffmpeg:

  slow <raw dir> <masters dir>   each raw clip, cropped and graded, slowed to half speed or less.
                                 Frames in between are made by motion interpolation, so slow
                                 motion stays smooth. About five minutes a clip.
  pack <masters dir>             the masters, packed small into public/film, with the still
                                 pictures the backdrop shows before the film plays.

The raw clips are the Pexels downloads named in public/film/CREDITS.md (2560x1440), kept outside
the repository. Nothing here is generated: every frame comes from filmed footage.
"""
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "film")
MCI = "minterpolate=fps={f}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"

# name, Pexels id, start (s), length (s), how it is slowed, crop, grade, left edge of the phone's slice
#   mci2 / mci4: half / quarter speed, in-between frames interpolated
#   half60:      half speed from a 60 fps clip, no interpolation needed
#   native:      as filmed (already a slow orbit);  to30: as filmed, 25 fps made 30
CLIPS = [
    ("day/01", "31052139", 3, 16, "mci2", "", "eq=saturation=1.3:contrast=1.06", 656),
    ("day/02", "37275832", 0, 16, "mci2", "", "", 656),
    ("day/03", "40950811", 0, 16, "mci2", "", "eq=saturation=1.12", 656),
    ("day/04", "39324372", 0, 32, "native", "", "", 720),
    ("day/05", "39303372", 0, 12.9, "mci2", "", "", 760),
    ("day/06", "28615732", 0, 16, "half60", "", "eq=saturation=1.15", 800),
    # the sky only: the town under it is cropped away
    ("night/01", "39138277", 0, 16, "half60", "crop=1660:934:450:0", "", 900),
    ("night/02", "38430620", 0, 16, "mci2", "", "", 900),
    ("night/03", "35997189", 0, 32, "to30", "", "hqdn3d=0:0:5:5", 500),
    # cropped above the houses at the foot of the mountain
    ("night/04", "11860943", 0, 8.1, "mci4", "crop=1840:1035:330:0", "hqdn3d=0:0:5:5", 900),
    (
        "night/05",
        "39086426",
        0,
        5.2,
        "mci4",
        "",
        "eq=gamma=1.3:saturation=1.5,colorchannelmixer=rr=0.85:bb=1.22",
        1000,
    ),
]


def master(masters, name, size):
    return os.path.join(masters, f"{name.replace('/', f'-{size}-')}.mp4")


def run(args):
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode:
        sys.exit(r.stderr[-1500:])


def slow(raw, masters):
    os.makedirs(masters, exist_ok=True)
    for name, clip, start, length, how, crop, grade, phone_x in CLIPS:
        chain = [crop] if crop else []
        chain.append("scale=1920:1080:flags=lanczos")
        if grade:
            chain.append(grade)
        if how == "mci2":
            chain += [MCI.format(f=60), "setpts=2*PTS"]
        elif how == "mci4":
            chain += [MCI.format(f=100), "setpts=4*PTS"]
        elif how == "half60":
            chain += ["setpts=2*PTS"]
        elif how == "to30":
            chain += [MCI.format(f=30)]
        chain += ["fps=30", "setsar=1"]
        graph = (
            ",".join(chain)
            + ",split[a][b];[a]scale=1600:900:flags=lanczos,format=yuv420p[d];"
            + f"[b]crop=608:1080:{phone_x}:0,format=yuv420p[p]"
        )
        common = ["-an", "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-g", "60"]
        run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y"]
            + ["-ss", str(start), "-t", str(length), "-i", os.path.join(raw, f"{clip}.mp4")]
            + ["-filter_complex", graph]
            + ["-map", "[d]", *common, "-crf", "24", "-maxrate", "2400k", "-bufsize", "4800k"]
            + [master(masters, name, "desktop")]
            + ["-map", "[p]", *common, "-crf", "25", "-maxrate", "1300k", "-bufsize", "2600k"]
            + [master(masters, name, "phone")]
        )
        print("slowed", name, flush=True)


def pack(masters):
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for name, *_ in CLIPS:
        for size, rate in (("desktop", 1500), ("phone", 800)):
            src = master(masters, name, size)
            out = os.path.join(OUT, f"{name.replace('/', f'-{size}-')}.mp4")
            run(
                ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-an"]
                + ["-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-pix_fmt", "yuv420p"]
                + ["-crf", "27", "-maxrate", f"{rate}k", "-bufsize", f"{rate * 2}k", "-g", "60"]
                + ["-movflags", "+faststart", out]
            )
            total += os.path.getsize(out)
            # the backdrop's still picture is the first frame of each film's first place
            if name.endswith("/01"):
                still = os.path.join(OUT, f"{name.split('/')[0]}-{size}.webp")
                frame = still + ".png"
                run(
                    ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", out]
                    + ["-frames:v", "1", frame]
                )
                # sharp writes the WebP: not every ffmpeg build can
                run(
                    ["node", "-e", "require('sharp')(process.argv[1]).webp({quality:60}).toFile(process.argv[2])"]
                    + [frame, still]
                )
                os.remove(frame)
                total += os.path.getsize(still)
        print("packed", name, flush=True)
    print(f"public/film: {total / 1048576:.1f} MB")


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "slow":
        slow(sys.argv[2], sys.argv[3])
    elif len(sys.argv) == 3 and sys.argv[1] == "pack":
        pack(sys.argv[2])
    else:
        sys.exit(__doc__)
