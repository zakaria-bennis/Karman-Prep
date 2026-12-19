# Fixes job: compares the two independent readers of every batch and writes what they agree on to
# agreed.json, and everything else to held.json (the short list for the founder). Read only.
#   typos:   both "fix" and the corrected question (every field, after each reader's edits) is
#            identical; every edit's old text occurs exactly once; and every quotation in the new
#            explanation or hint that matched the old question text still matches the new text.
#   dupes:   same verdict (and the same "keep" for "same"); a question kept in one pair is never
#            hidden in another; variants go to variant-pairs.json.
#   noblank: both readers chose the same skill; only rw-inferring-from-findings is moved (founder's
#            go-ahead); agreement on any other skill is held.
#   python3 scripts/bank/fixes/agree.py
import json, os, re

BANK = os.environ.get("KARMAN_BANK_DATA") or os.path.expanduser("~/Karman-Prep-bank-fixes-2026-12-01/explanations-data")  # real question text stays out of the public repo
F = BANK + "/fixes"
TEXT = ("passage_intro", "passage", "passage_a", "passage_b", "question_text")
index = json.load(open(F + "/.work/index.json"))


def lines(p):
    return [json.loads(l) for l in open(p) if l.strip()] if os.path.exists(p) else None


def live(i):
    return json.load(open(f"{F}/.live/{i}.json"))


def norm(s):
    s = (s or "").replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    return re.sub(r"\s+", " ", s).strip().lower()


def apply_edits(q, edits):
    out = {k: q.get(k) for k in TEXT + ("explanation_text", "hint")}
    out["choices"] = {c["letter"]: c["choice_text"] for c in q["answer_choices"]}
    for e in edits:
        f = e["field"]
        cur = out["choices"].get(e.get("letter")) if f == "choice" else out.get(f)
        if cur is None or cur.count(e["old"]) != 1:
            return None, f"old text not found exactly once in {f}{e.get('letter', '')}: {e['old'][:40]!r}"
        new = cur.replace(e["old"], e["new"])
        if f == "choice":
            out["choices"][e["letter"]] = new
        else:
            out[f] = new
    return out, None


def qtext(d):
    return norm(" ".join([d.get(k) or "" for k in TEXT] + list(d["choices"].values())))


def quote_problem(q, new):
    old = {k: q.get(k) for k in TEXT}
    old["choices"] = {c["letter"]: c["choice_text"] for c in q["answer_choices"]}
    ot, nt = qtext(old), qtext(new)
    for fld in ("explanation_text", "hint"):
        for m in re.finditer(r"“(.+?)”", new.get(fld) or ""):
            parts = [p for p in (norm(x) for x in re.split(r"…|\.\.\.", m.group(1))) if len(p) >= 4]
            if parts and all(p in ot for p in parts) and not all(p in nt for p in parts):
                return f"{fld} quote no longer matches: {m.group(1)[:50]!r}"
            # a quote that matched neither before nor after is the explanation's own wording
            if parts and not all(p in nt for p in parts) and any(p in ot for p in parts):
                return f"{fld} quote partly broken: {m.group(1)[:50]!r}"
    return None


agreed = {"text_fixes": [], "hides": [], "moves": []}
held = {"typos": [], "dupes": [], "noblank": []}
variants, counts = [], {}
missing = []
for b, kind, n in index:
    A, B = lines(f"{F}/readers/{b}.A.jsonl"), lines(f"{F}/readers/{b}.B.jsonl")
    if A is None or B is None:
        missing.append(b)
        if A is None and B is None: continue
        continue
    if kind == "typos":
        bi = {x["id"]: x for x in B}
        for a in A:
            b2 = bi.get(a["id"])
            q = live(a["id"])
            rec = {"id": a["id"], "A": a, "B": b2}
            if not b2:
                held["typos"].append({**rec, "why": "reader B gave no line"})
                continue
            if a["decision"] == b2["decision"] == "hold":
                held["typos"].append({**rec, "why": "both readers hold"})
                continue
            if a["decision"] != b2["decision"]:
                held["typos"].append({**rec, "why": "readers disagree (fix vs hold)"})
                continue
            ra, ea = apply_edits(q, a["edits"])
            rb, eb = apply_edits(q, b2["edits"])
            if ea or eb:
                held["typos"].append({**rec, "why": ea or eb})
                continue
            if ra != rb:
                diff = [k for k in ra if ra[k] != rb[k]]
                held["typos"].append({**rec, "why": f"readers' corrected text differs in {diff}"})
                continue
            qp = quote_problem(q, ra)
            if qp:
                held["typos"].append({**rec, "why": qp})
                continue
            agreed["text_fixes"].append({"id": a["id"], "edits": a["edits"], "reason": a["reason"]})
    elif kind == "dupes":
        for a, b2 in zip(A, B):
            assert sorted(a["pair"]) == sorted(b2["pair"]), b
            key = (a["verdict"], a.get("keep") if a["verdict"] == "same" else None)
            if key != (b2["verdict"], b2.get("keep") if b2["verdict"] == "same" else None):
                held["dupes"].append({"pair": a["pair"], "A": a, "B": b2, "why": "readers disagree"})
                continue
            counts[a["verdict"]] = counts.get(a["verdict"], 0) + 1
            if a["verdict"] == "same":
                hide = [x for x in a["pair"] if x != a["keep"]][0]
                agreed["hides"].append({"id": hide, "keep": a["keep"], "reason": a["reason"]})
            elif a["verdict"] == "variant":
                variants.append({"pair": sorted(a["pair"]), "reason": a["reason"]})
    else:
        bi = {x["id"]: x for x in B}
        for a in A:
            b2 = bi.get(a["id"])
            q = live(a["id"])
            cur = (q.get("skill72") or {}).get("skill_id")
            if not b2 or a["skill"] != b2["skill"]:
                held["noblank"].append({"id": a["id"], "A": a, "B": b2, "why": "readers disagree"})
            elif a["skill"] == cur:
                counts["noblank_stay"] = counts.get("noblank_stay", 0) + 1
            elif a["skill"] == "rw-inferring-from-findings":
                agreed["moves"].append({"id": a["id"], "current_skill": cur, "proposed_skill": a["skill"], "reason": a["reason"]})
            else:
                held["noblank"].append({"id": a["id"], "A": a, "B": b2, "why": f"both chose {a['skill']} (only moves to inferring from findings were approved)"})

# a kept question is never hidden elsewhere; one question hidden once
kept = {h["keep"] for h in agreed["hides"]}
ok, seen = [], set()
for h in agreed["hides"]:
    if h["id"] in kept or h["id"] in seen:
        held["dupes"].append({"pair": [h["id"], h["keep"]], "why": "chain: kept in another pair or hidden twice", "A": h})
    else:
        ok.append(h)
        seen.add(h["id"])
agreed["hides"] = ok

json.dump(agreed, open(F + "/agreed.json", "w"), indent=1, ensure_ascii=False)
json.dump(held, open(F + "/held.json", "w"), indent=1, ensure_ascii=False)
json.dump(variants, open(F + "/variant-pairs.json", "w"), indent=1)
print(json.dumps({"missing_batches": missing, "text_fixes": len(agreed["text_fixes"]), "hides": len(agreed["hides"]),
                  "moves": len(agreed["moves"]), "variants": len(variants), "verdicts": counts,
                  "held": {k: len(v) for k, v in held.items()}}))
