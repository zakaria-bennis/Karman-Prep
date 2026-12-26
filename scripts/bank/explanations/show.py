# Prints questions from a skill's snapshot (for the orchestrator's gold examples only; 20-question cap).
#   python3 scripts/bank/explanations/show.py <skill> <id-prefix> [...]
import json, os, sys
DATA = os.path.join(os.environ.get("KARMAN_BANK_DATA") or os.path.expanduser("~/Karman-Prep-bank-fixes-2026-12-01/explanations-data"), "explanations")
skill, *pre = sys.argv[1:]
d = json.load(open(f"{DATA}/.snapshot/{skill}.json"))
for q in d:
    if not any(q["id"].startswith(p) for p in pre):
        continue
    print("=====", q["id"], "level", q["difficulty_level"], "key", q["correct_answer"], q["answer_format"])
    for k in ["passage_intro", "passage", "passage_a", "passage_b", "figure_table_data", "figure_chart_data", "figure_spec"]:
        if q.get(k):
            print(k.upper(), json.dumps(q[k], ensure_ascii=False) if not isinstance(q[k], str) else q[k])
    print("Q", q["question_text"])
    for c in sorted(q["answer_choices"], key=lambda c: c["letter"]):
        print(c["letter"], c["choice_text"])
