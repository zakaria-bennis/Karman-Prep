"""Builds plan.json (with text, outside the repo) and decisions.json (ids only) from the reader outputs.
Rules: both readers must give the same verdict and the same 72-skill; a repair goes in only when both readers'
repairs produce the same final text for every field, and (stage 2) a blind solver matched the key."""
import json,collections as C,re,glob,os,sys
R="/Users/zakariabennis/Karman-Prep-bank-release-2026-12-01/"; D=R+"data/"
meta={r["id"]:r for r in json.load(open(D+"meta.json")) if r["origin"]=="original"}
text={r["id"]:r for r in json.load(open(D+"text.json"))}
ch=C.defaultdict(list)
for c in json.load(open(D+"choices.json")): ch[c["question_id"]].append(c)
seal=json.load(open(D+"held_seal.json"))
man=json.load(open(R+"work/packets/manifest.json"))
overrides=json.load(open(R+"work/overrides.json")) if os.path.exists(R+"work/overrides.json") else {}
blind={}
for f in glob.glob(R+"out/blind*.json"):
    for r in json.load(open(f)): blind[r["id"]]=r
def norm_ans(a): return re.sub(r"[\s$\\{}]|frac|dfrac","",str(a or "")).lower().replace(")(",")/(")
def apply_repairs(i,reps):
    """returns (fields{f:after}, choices{letter:after}, problems[])"""
    t=text[i]; F={}; CH={}; bad=[]
    for x in reps:
        f=x["field"]
        if f.startswith("choice:"):
            L=f.split(":")[1]; cur=CH.get(L, next((c["choice_text"] for c in ch[i] if c["letter"]==L),None))
            if cur is None or cur.count(x["before"])!=1: bad.append(f"{f}: before not found once"); continue
            CH[L]=cur.replace(x["before"],x["after"])
        elif f in ("question_text","passage","passage_a","passage_b","passage_intro"):
            cur=F.get(f,t[f])
            if cur is None or cur.count(x["before"])!=1: bad.append(f"{f}: before not found once"); continue
            F[f]=cur.replace(x["before"],x["after"])
        elif f=="figure_table_data":
            cur=json.dumps(F.get(f,t[f]),ensure_ascii=False); b=json.dumps(x["before"],ensure_ascii=False); a=json.dumps(x["after"],ensure_ascii=False)
            if cur.count(b)!=1: bad.append(f"{f}: before not found once"); continue
            F[f]=json.loads(cur.replace(b,a))
        else: bad.append(f"{f}: field not handled by the apply script")
    return F,CH,bad
plan=[]; dec={}
for b,ids in man.items():
    fa,fb=R+f"out/{b}-readerA.json",R+f"out/{b}-readerB.json"
    if not (os.path.exists(fa) and os.path.exists(fb)): continue
    A={r["id"]:r for r in json.load(open(fa))}; B={r["id"]:r for r in json.load(open(fb))}
    for i in ids:
        a,c=A.get(i),B.get(i); m=meta[i]
        d={"batch":b,"a":a and a["verdict"],"b":c and c["verdict"],"skill_a":a and a["skill72"],"skill_b":c and c["skill72"],"record":seal.get(i,"no review record"),"outcome":None,"why":""}
        dec[i]=d
        if i in overrides and overrides[i].get("exclude"): d["outcome"]="not released"; d["why"]=overrides[i]["exclude"]; continue
        if not a or not c: d["outcome"]="not reviewed"; continue
        va,vb=a["verdict"],c["verdict"]
        if i in overrides and overrides[i].get("verdict"): va=vb=overrides[i]["verdict"]; d["why"]=overrides[i].get("why","")+" "
        if "duplicate_of_live" in (va,vb): d["outcome"]="duplicate of a live question"; continue
        if "broken" in (va,vb): d["outcome"]="broken"; d["why"]+=(a["notes"] if a["verdict"]=="broken" else c["notes"])[:0]; continue
        if va!=vb: d["outcome"]="readers split"; continue
        if not (a["stored_key_correct"] and c["stored_key_correct"]): d["outcome"]="key in doubt"; continue
        if a["skill72"]!=c["skill72"]: d["outcome"]="readers split on skill"; continue
        if seal.get(i)!="sealed": d["outcome"]="good, but no review record (needs the reviewed import path)"; continue
        ra=overrides.get(i,{}).get("repairs",a["repairs"]); rb=overrides.get(i,{}).get("repairs",c["repairs"])
        Fa,Ca,ba=apply_repairs(i,ra); Fb,Cb,bb=apply_repairs(i,rb)
        if va=="release_after_repair":
            if ba or bb: d["outcome"]="repair not machine-applicable"; d["why"]+="; ".join(ba+bb); continue
            if Fa!=Fb or Ca!=Cb: d["outcome"]="readers' repairs differ"; continue
            if not Fa and not Ca: d["outcome"]="repair not machine-applicable"; d["why"]+="no repair text"; continue
            bl=blind.get(i)
            if not bl: d["outcome"]="repair agreed, waiting for blind solve"; continue
            if norm_ans(bl["answer"])!=norm_ans(text[i]["correct_answer"]) and not bl.get("matches_key_checked"): d["outcome"]="blind solver did not match the key"; d["why"]+=f'blind {bl["answer"]}'; continue
        else: Fa,Ca={},{}
        d["outcome"]="release as is" if va=="release_as_is" else "release after repair"
        plan.append({"id":i,"group":"as_is" if va=="release_as_is" else "repair","note":f'{b}; held: {(m["import_flag_reason"] or "no reason stored")[:80]}',
          "skill72":a["skill72"],"readers":{"a":a["skill72"],"b":c["skill72"],"confidence":round((a.get("skill_confidence",0.8)+c.get("skill_confidence",0.8))/2,3)},
          "fields":{f:{"before":text[i][f],"after":v} for f,v in Fa.items()},
          "choices":{next(x["id"] for x in ch[i] if x["letter"]==L):{"letter":L,"before":next(x["choice_text"] for x in ch[i] if x["letter"]==L),"after":v} for L,v in Ca.items()},
          "hold":{"import_status":m["import_status"],"publish_status":m["publish_status"],"import_flag_type":m["import_flag_type"],"import_flag_reason":m["import_flag_reason"],"archived":bool(m["archived_at"])}})
json.dump(plan,open(R+"plan.json","w"),indent=1,ensure_ascii=False); json.dump(dec,open(R+"out/decisions.json","w"),indent=1)
print(len(plan),"rows in plan"); print(C.Counter(d["outcome"] for d in dec.values()).most_common())
for i,d in dec.items():
    if d["outcome"] not in ("release as is","release after repair","repair agreed, waiting for blind solve","duplicate of a live question"): print(i[:8],d["batch"],d["outcome"],"|",d["why"][:150])
