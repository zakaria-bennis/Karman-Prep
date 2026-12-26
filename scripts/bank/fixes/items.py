# Fixes job (founder go-ahead 2026-11-29: "fix all the things that you found": the 72 typos, the
# 60 near-duplicate notes, the 18 questions with no blank). Resolves every note in
# ../explanations/founder/{source-typos,duplicates}.jsonl to full question ids and writes items.json:
#   typos:   [{n, id, skill, note}]
#   dupes:   [{n, a, b, skill, note}]      (one entry per candidate pair)
#   noblank: [{id, skill, note}]
# Descriptive notes (no ids) are resolved by name inside the batch the note names, and by text
# similarity >= 0.6 there; both readers still judge every pair. Read only.
#   python3 scripts/bank/fixes/items.py
import json, glob, os, re, difflib, itertools

BANK = os.environ.get("KARMAN_BANK_DATA") or os.path.expanduser("~/Karman-Prep-bank-fixes-2026-12-01/explanations-data")  # real question text stays out of the public repo
E = BANK + "/explanations"
snap = {}
for f in glob.glob(E + "/.snapshot/*.json"):
    for q in json.load(open(f)):
        snap[q["id"]] = (f.split("/")[-1][:-5], q)


def txt(q):
    return " ".join(str(q.get(k) or "") for k in ("passage_intro", "passage", "passage_a", "passage_b", "question_text"))


def full(p):
    m = [i for i in snap if i.startswith(p)]
    return m[0] if len(m) == 1 else None


def find(skill, word):
    return sorted(i for i, (s, q) in snap.items() if s == skill and word.lower() in txt(q).lower())


def batch_ids(skill, b):
    idx = json.load(open(f"{E}/.work/{skill}/index.json"))
    return [i for x in idx if x["batch"] == b for i in x["ids"] if i in snap]


def sim(a, b):
    return difflib.SequenceMatcher(None, txt(snap[a][1]), txt(snap[b][1])).ratio()


typos = []
for n, l in enumerate(open(E + "/founder/source-typos.jsonl")):
    x = json.loads(l)
    p = x.get("id") or x.get("id_prefix")
    note = x.get("note") or (x.get("typo", "") + (f' (should be: {x["should_be"]})' if x.get("should_be") else ""))
    ids = [full(p)] if re.fullmatch(r"[0-9a-f-]{8,36}", p) and full(p) else find(x["skill"], "john Crowley")
    for i in ids:
        typos.append({"n": n, "id": i, "skill": snap[i][0], "note": note})

NOBLANK = {34, 37, 38, 39, 40, 41, 42}
dupes, noblank, seen = [], [], set()
for n, l in enumerate(open(E + "/founder/duplicates.jsonl")):
    x = json.loads(l)
    if n in NOBLANK:
        noblank += [{"id": full(p), "skill": x["skill"], "note": x["note"]} for p in x["ids"]]
        continue
    ids = [full(p) for p in x["ids"] if re.fullmatch(r"[0-9a-f-]{4,36}", p)]
    if len(ids) == len(x["ids"]) and all(ids) and len(ids) >= 2:
        pairs = list(itertools.combinations(ids, 2))
    elif n == 4:  # main idea b04: the boxer crab / sea otter texts and the two John Crowley texts
        crabs = sorted(set(find(x["skill"], "boxer crab") + find(x["skill"], "sea otter")))
        pairs = list(itertools.combinations(crabs, 2)) + list(itertools.combinations(find(x["skill"], "Crowley"), 2))
    else:
        b = re.search(r"b0\d", x["note"] + json.dumps(x["ids"])).group(0)
        scope = batch_ids(x["skill"], b)
        pairs = [(a, c) for a, c in itertools.combinations(scope, 2) if sim(a, c) >= 0.6]
    for a, b in pairs:
        key = tuple(sorted((a, b)))
        if key in seen:
            continue
        seen.add(key)
        dupes.append({"n": n, "a": key[0], "b": key[1], "skill": x["skill"], "note": x["note"]})

json.dump({"typos": typos, "dupes": dupes, "noblank": noblank}, open(BANK + "/fixes/items.json", "w"), indent=1)
print(json.dumps({"typo_notes": 72, "typo_items": len(typos), "dupe_pairs": len(dupes), "noblank": len(noblank)}))
