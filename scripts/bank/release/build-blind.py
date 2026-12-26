"""Blind packets: the question as it would read AFTER the agreed repair. No key, no explanation, no hold reason."""
import json,collections as C,os,importlib.util,sys,io,contextlib
R="/Users/zakariabennis/Karman-Prep-bank-release-2026-12-01/"; D=R+"data/"
spec=importlib.util.spec_from_file_location("bp",R+"build-plan.py")
bp=importlib.util.module_from_spec(spec)
with contextlib.redirect_stdout(io.StringIO()): spec.loader.exec_module(bp)
dec=json.load(open(R+"out/decisions.json")); done=set(bp.blind)
todo=[i for i,d in dec.items() if d["outcome"]=="repair agreed, waiting for blind solve" and i not in done]
man=bp.man; items=[]
for i in todo:
    b=dec[i]["batch"]; A={r["id"]:r for r in json.load(open(R+f"out/{b}-readerA.json"))}
    reps=bp.overrides.get(i,{}).get("repairs",A[i]["repairs"]); F,CH,bad=bp.apply_repairs(i,reps); t=bp.text[i]
    assert not bad
    items.append({"id":i,"answer_format":t["answer_format"],**{f:F.get(f,t[f]) for f in ["passage_intro","passage","passage_a","passage_b","question_text"]},
      "choices":[{"letter":c["letter"],"text":CH.get(c["letter"],c["choice_text"]),**({"table":c["choice_table_data"]} if c["choice_table_data"] else {})} for c in sorted(bp.ch[i],key=lambda c:c["letter"] or "")],
      "figure":{k:F.get(k,t[k]) for k in ["figure_kind","figure_table_data","figure_chart_data","figure_graph_data","figure_geometry_data","figure_spec"] if t[k] is not None},
      **({"figure_svg":t["figure_svg"]} if t["figure_svg"] and len(t["figure_svg"])<6000 else {})})
n0=len([f for f in os.listdir(R+"work/packets") if f.startswith("blind")])
for k in range(0,len(items),20):
    json.dump(items[k:k+20],open(R+f"work/packets/blind{n0+k//20:02d}.json","w"),indent=1,ensure_ascii=False); print(f"blind{n0+k//20:02d}",len(items[k:k+20]))
