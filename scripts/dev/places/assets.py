"""Downloads real scanned models and photographed skies from Poly Haven (all CC0: free, no credit needed).

    python scripts/dev/places/assets.py <1k|2k|4k> <id> ...        into $PLACE_ASSETS/<id>/
    python scripts/dev/places/assets.py list <models|textures|hdris> [word ...]

They stay out of the repository: they are large, and only the finished picture is served.
"""
import json
import os
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.realpath(os.environ.get("PLACE_ASSETS", "/tmp/place-assets"))
AGENT = {"User-Agent": "asset-fetch/1.0"}


def ask(url, timeout=60):
    return urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=timeout)


def fetch(url, to):
    if os.path.exists(to):
        return
    os.makedirs(os.path.dirname(to), exist_ok=True)
    with ask(url, 300) as src, open(to + ".part", "wb") as out:
        while block := src.read(1 << 20):
            out.write(block)
    os.rename(to + ".part", to)


def one(asset, res):
    files = json.loads(ask("https://api.polyhaven.com/files/" + asset).read())
    base = os.path.join(ROOT, asset)
    if "blend" in files:
        blend = (files["blend"].get(res) or files["blend"]["1k"])["blend"]
        jobs = [(blend["url"], os.path.join(base, asset + ".blend"))]
        jobs += [(v["url"], os.path.join(base, k)) for k, v in blend.get("include", {}).items()]
    else:
        jobs = [(files["hdri"][res]["hdr"]["url"], os.path.join(base, asset + ".hdr"))]
    for url, to in jobs:
        if not os.path.realpath(to).startswith(base + os.sep):
            raise ValueError("a file outside its own folder: " + to)
        fetch(url, to)
    return asset, sum(os.path.getsize(to) for _, to in jobs) // 1_000_000


if __name__ == "__main__":
    if sys.argv[1] == "list":
        every = json.loads(ask("https://api.polyhaven.com/assets?t=" + sys.argv[2]).read())
        for name, a in sorted(every.items()):
            words = " ".join([name, *a.get("categories", []), *a.get("tags", [])]).lower()
            if all(w.lower() in words for w in sys.argv[3:]):
                print(name, a.get("polycount", ""), a.get("dimensions", ""), "|".join(a.get("categories", [])))
    else:
        with ThreadPoolExecutor(6) as pool:
            for name, mb in pool.map(lambda a: one(a, sys.argv[1]), sys.argv[2:]):
                print(name, mb, "MB", flush=True)
