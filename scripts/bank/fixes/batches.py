# Fixes job: builds reader batches (20 questions at most each) and reader prompts in .work/ from
# items.json and the live rows in .live/. Two readers per batch (A and B) get the same prompt and
# work independently; agree.py compares them. Read only.
#   python3 scripts/bank/fixes/batches.py
import json, os

BANK = os.environ.get("KARMAN_BANK_DATA") or os.path.expanduser("~/Karman-Prep-bank-fixes-2026-12-01/explanations-data")  # real question text stays out of the public repo
F = BANK + "/fixes"
P = "scripts/bank/fixes/prompts"
W = F + "/.work"
ROOT = os.getcwd()
os.makedirs(W, exist_ok=True)
items = json.load(open(F + "/items.json"))
FIELDS = ("passage_intro", "passage", "passage_a", "passage_b", "question_text")


def view(qid, with_expl=True):
    q = json.load(open(f"{F}/.live/{qid}.json"))
    v = {"id": qid, "skill": (q.get("skill72") or {}).get("skill_id")}
    for k in FIELDS:
        if q.get(k):
            v[k] = q[k]
    if q.get("figure_table_data"):
        v["figure_table_data"] = q["figure_table_data"]
    v["choices"] = {c["letter"]: c["choice_text"] for c in q["answer_choices"]}
    v["correct_answer"] = q["correct_answer"]
    if with_expl:
        v["explanation_text"] = q["explanation_text"]
        v["hint"] = q["hint"]
    return v


def chunks(xs, n):
    k = -(-len(xs) // n)
    size = -(-len(xs) // k)
    return [xs[i : i + size] for i in range(0, len(xs), size)]


batches = []
for i, ch in enumerate(chunks(items["typos"], 20), 1):
    b = f"t{i:02d}"
    json.dump([{"note": t["note"], **view(t["id"])} for t in ch], open(f"{W}/{b}.json", "w"), indent=1)
    batches.append((b, "typos", len(ch)))
for i, ch in enumerate(chunks(items["dupes"], 10), 1):
    b = f"d{i:02d}"
    json.dump(
        [{"pair": [d["a"], d["b"]], "note": d["note"], "a": view(d["a"], False), "b": view(d["b"], False)} for d in ch],
        open(f"{W}/{b}.json", "w"),
        indent=1,
    )
    batches.append((b, "dupes", len(ch)))
json.dump([{"note": t["note"], **view(t["id"])} for t in items["noblank"]], open(f"{W}/n01.json", "w"), indent=1)
batches.append(("n01", "noblank", len(items["noblank"])))

for b, kind, n in batches:
    tmpl = open(f"{P}/{kind}.md").read()
    for r in "AB":
        out = f"{F}/readers/{b}.{r}.jsonl"
        open(f"{W}/{b}.{r}.prompt.md", "w").write(
            tmpl.replace("{{BATCH}}", f"{W}/{b}.json").replace("{{OUT}}", out).replace("{{ROOT}}", ROOT)
        )
json.dump(batches, open(f"{W}/index.json", "w"))
print(batches)
