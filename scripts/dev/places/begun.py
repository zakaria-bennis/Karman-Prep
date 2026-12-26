"""Which places are begun on the family branches and not joined yet, and how far each is.

    git fetch origin && python scripts/dev/places/begun.py
"""
import re
import subprocess

JOINED = "origin/claude/sleepy-knuth-s5t3cm"
FAMILIES = "place-river place-lake place-clouds place-coast places-deserts places-meadows places-winter places-streams place-forest"
git = lambda *a: subprocess.run(["git", *a], capture_output=True, text=True).stdout  # noqa: E731
files = lambda ref, *folders: set(git("ls-tree", "-r", "--name-only", ref, *folders).split("\n"))  # noqa: E731
today = git("show", f"{JOINED}:src/lib/places/today.ts").split("PLACE_NAMES = [")[1].split("]")[0]
joined, rows = set(re.findall(r'"([a-z-]+)"', today)), {}
for family in FAMILIES.split():
    ref = f"origin/claude/{family}"
    have = files(ref, "src/lib/places/", "public/places/", "scripts/dev/")
    found = {f.split("/")[3] for f in have if f.startswith("src/lib/places/") and f.endswith("/scene.ts")}
    found |= {f.split("/")[2] for f in have if f.endswith("/day.webp")}
    found |= {m[1] for f in have if (m := re.match(r"scripts/dev/([a-z-]+)-scene\.py$", f))}
    for place in sorted(found - joined - {"coast"}):
        what = [word for word, file in {
            "scene.ts": f"src/lib/places/{place}/scene.ts",
            "stills": f"public/places/{place}/still-day.webp",
            "script": f"scripts/dev/{place}-scene.py",
        }.items() if file in have]
        if f"public/places/{place}/day.webp" in have:
            wide = re.search(r'"width": (\d+)', git("show", f"{ref}:public/places/{place}/plate.json"))
            what.insert(0, f"pictures {wide[1] if wide else '?'} wide")
        last = git("log", "-1", "--format=%ct %h %s", ref, "--", f"src/lib/places/{place}", f"public/places/{place}", f"scripts/dev/{place}-scene.py")
        when, words = last.strip().split(" ", 1)
        rows[place] = max(rows.get(place, (0,)), (int(when), f"{family} | {place} | {', '.join(what)} | {words[:120]}"))
print("\n".join(sorted(row for _, row in rows.values())))
print(len(joined), "joined,", len(rows), "begun")
