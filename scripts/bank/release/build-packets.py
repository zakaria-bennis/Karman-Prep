import json,collections as C,re,os
R="/Users/zakariabennis/Karman-Prep-bank-release-2026-12-01/"; D=R+"data/"
meta={r["id"]:r for r in json.load(open(D+"meta.json")) if r["origin"]=="original"}
text={r["id"]:r for r in json.load(open(D+"text.json"))}
ch=C.defaultdict(list)
for c in json.load(open(D+"choices.json")): ch[c["question_id"]].append(c)
keys=C.defaultdict(list)
for k in json.load(open(D+"keys.json")): keys[k["question_id"]].append(k)
dd=json.load(open(D+"held_dedupe.json")); fz=json.load(open(D+"held_fuzzy.json")); seal=json.load(open(D+"held_seal.json")); cat=json.load(open(D+"held_catalog.json"))
THIN_CAT={"ma-skill-probability-and-conditional-probability","ma-skill-circles","ma-skill-equivalent-expressions","rw-skill-rhetorical-synthesis","ma-skill-systems-of-two-linear-equations-in-two-variables","ma-skill-right-triangles-and-trigonometry","rw-skill-cross-text-connections","rw-skill-command-of-evidence","rw-skill-unnecessary-punctuation-within-a-sentence","rw-skill-plurals-possessives-and-contractions","rw-skill-lists-and-series","ma-skill-lines-angles-and-triangles","ma-skill-nonlinear-functions","ma-skill-one-variable-data-distributions-and-measures-of-center-and-spread","ma-skill-inference-from-sample-statistics-and-margin-of-error","ma-skill-evaluating-statistical-claims-observational-studies-and-experiments"}
prob=[i for i in meta if not meta[i]["is_live"] and meta[i]["subject"]=="math" and re.search(r"probab",((text[i]["question_text"] or "")+(text[i]["passage"] or "")),re.I)]
sealed=[i for i in dd if dd[i][0]=="unique" and fz[i][0]<0.7 and seal.get(i)=="sealed" and cat[i] in THIN_CAT and i not in prob]
order={c:n for n,c in enumerate(sorted(THIN_CAT))}
sealed.sort(key=lambda i:(meta[i]["subject"],cat[i],i))
print("prob",len(prob),"sealed thin",len(sealed), C.Counter(cat[i] for i in sealed))
def item(i,with_key=True):
    t=text[i]; m=meta[i]
    o={"id":i,"section":m["subject"],"answer_format":t["answer_format"],
       "passage_intro":t["passage_intro"],"passage":t["passage"],"passage_a":t["passage_a"],"passage_b":t["passage_b"],
       "question_text":t["question_text"],
       "choices":[{"letter":c["letter"],"text":c["choice_text"],**({"table":c["choice_table_data"]} if c["choice_table_data"] else {}),**({"figure":c["choice_figure_spec"]} if c["choice_figure_spec"] else {})} for c in sorted(ch[i],key=lambda c:c["letter"] or "")],
       "figure":{k:t[k] for k in ["figure_kind","figure_table_data","figure_chart_data","figure_graph_data","figure_geometry_data","figure_spec","figure_quality"] if t[k] is not None},
       "has_figure_svg":bool(t["figure_svg"]),"has_image":bool(t["image_url"] or t["image_storage_path"])}
    if t["figure_svg"] and len(t["figure_svg"])<6000: o["figure_svg"]=t["figure_svg"]
    if with_key:
        o["stored_correct_answer"]=t["correct_answer"]; o["choice_marked_correct"]=[c["letter"] for c in ch[i] if c["is_correct"]]
        o["key_entries"]=[{k:e[k] for k in ["printed_answer","selected_official_answer","status","acceptable_answers","review_reason"]} for e in keys[i]]
        o["hold"]={"import_status":m["import_status"],"publish_status":m["publish_status"],"archived":bool(m["archived_at"]),"flag_type":m["import_flag_type"],"reason":m["import_flag_reason"],"answer_key_status":m["answer_key_status"],"verification":m["answer_verification_status"]}
        o["difficulty_level"]=m["difficulty_level"]; o["explanation_text"]=t["explanation_text"]
        o["legacy_catalog_skill"]=cat.get(i)
        j=dd[i][1] or (fz[i][1] if i in fz and fz[i][0]>=0.3 else None)
        if j:
            tj=text[j]; o["nearest_live_question"]={"id":j,"similarity":"exact" if dd[i][1] else round(fz[i][0],2),"passage":tj["passage"],"question_text":tj["question_text"],"choices":[{"letter":c["letter"],"text":c["choice_text"]} for c in sorted(ch[j],key=lambda c:c["letter"] or "")],"correct_answer":tj["correct_answer"],"has_figure":bool(tj["figure_kind"] or tj["figure_svg"] or tj["figure_spec"])}
    return o
os.makedirs(R+"work/packets",exist_ok=True)
batches=[prob]+[sealed[k:k+20] for k in range(0,len(sealed),20)]
man={}
for n,b in enumerate(batches):
    name=f"batch{n:02d}"; json.dump([item(i) for i in b],open(R+f"work/packets/{name}.json","w"),indent=1,ensure_ascii=False); man[name]=b
json.dump(man,open(R+"work/packets/manifest.json","w"),indent=1)
print({k:len(v) for k,v in man.items()})
# account for prob 13
for i in prob: print(i, meta[i]["publish_status"], meta[i]["import_status"], bool(meta[i]["archived_at"]), dd[i], round(fz.get(i,[1])[0],2) if i in fz else "-", seal.get(i,"no record"), (meta[i]["import_flag_reason"] or "")[:70], meta[i]["source_pdf"])
