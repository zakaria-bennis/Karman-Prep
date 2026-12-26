// public.catalog_pool_rows (migration 20261204020000_catalog_pool_rows_sample.sql) over memory-supabase.ts's
// plain rows, step for step as the SQL does it, for tests that count a flow's requests and for the test
// that the one read and the old reads admit the same questions (catalog-pool-rows.test.ts). The SQL
// itself is checked against this on a real Postgres by catalog-pool-rows.pg.test.ts.
import { admissionEvidence } from "@/lib/supabase/queries/catalog-pool-rows";

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;
type Args = Record<string, unknown>;

const PUBLISHABLE = ["publish_ready", "publish_ready_with_verified_repair"];
const DROPPED = [
  "grader_votes",
  "figure_quality",
  "question_bbox",
  "source_regions",
  "explanation_v2",
  "calculator_sources",
  "figure_extraction_model",
];
const LETTERS = ["A", "B", "C", "D"];

const tagA = (r: unknown) =>
  ((r as Row | null)?.approved_tags as Row | undefined)?.catalog_skill_id ?? null;
const tagB = (r: unknown) =>
  (((r as Row | null)?.evidence as Row | undefined)?.approved_tags as Row | undefined)
    ?.catalog_skill_id ?? null;
const text = (v: unknown) =>
  v === null || v === undefined ? null : typeof v === "object" ? JSON.stringify(v) : String(v);
const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The function's answer for `args`, from `tables` (read when called). */
export function memoryPoolRows(tables: () => Tables) {
  return (args: Args): unknown[] => {
    const t = tables();
    const catalog = (args.p_catalog ?? []) as {
      id: string;
      subject: string;
      domain: string;
      clusters: string[];
    }[];
    const groups = (args.p_groups ?? []) as { id: string; kind: string }[];
    const onlyIds = args.p_only_ids as string[] | null;
    const min = Number(args.p_min ?? 1);
    const max = Number(args.p_max ?? 7);
    const practiceSet = args.p_practice_set === true;
    const perGroup = (args.p_per_group as number | null) ?? null;
    const from = (args.p_from as string | null) ?? "80000000-0000-4000-8000-000000000000";
    const scan = Math.max(1, (args.p_scan as number | null) ?? (perGroup ? 3 * perGroup : 1));
    const singleKey = args.p_single_key === true;
    const student = (args.p_student as string | null) ?? null;

    const questions = new Map((t.quiz_questions ?? []).map((q) => [q.id as string, q]));
    const keys = t.answer_key_entries ?? [];
    // the tables' indexes: key rows by question and by either tag, tags by Library skill
    const keysOf = new Map<string, Row[]>();
    const taggedWith = new Map<string, string[]>();
    for (const k of keys) {
      const id = k.question_id as string | null;
      if (!id) continue;
      keysOf.set(id, [...(keysOf.get(id) ?? []), k]);
      for (const tag of new Set([
        text(tagA(k.raw_model_response)),
        text(tagB(k.raw_model_response)),
      ]))
        if (tag) taggedWith.set(tag, [...(taggedWith.get(tag) ?? []), id]);
    }
    const tagged72 = new Map<string, string[]>();
    for (const s of t.question_skills72 ?? [])
      tagged72.set(s.skill_id as string, [
        ...(tagged72.get(s.skill_id as string) ?? []),
        s.question_id as string,
      ]);
    const cheap = (id: string) => {
      const q = questions.get(id);
      return (
        !!q &&
        q.is_live === true &&
        PUBLISHABLE.includes(q.publish_status as string) &&
        q.pool === "practice" &&
        q.servable !== false &&
        (!practiceSet || q.practice_plan === true) &&
        (q.difficulty_level as number) >= min &&
        (q.difficulty_level as number) <= max
      );
    };
    // the first `scan` from `from`, the lowest ids only when the skill runs out above it; a key row
    // a question has twice for the skill takes two places (the SQL reads key rows, not questions)
    const window = (ids: string[]) => {
      const sorted = ids.filter(cheap).sort(byId);
      return [...sorted.filter((id) => id >= from), ...sorted.filter((id) => id < from)].slice(
        0,
        scan
      );
    };
    const cand: { group: string | null; kind: string; id: string; pos: number | null }[] = [];
    for (const g of groups) {
      const ids =
        g.kind === "tag72"
          ? (tagged72.get(g.id) ?? [])
          : g.kind === "catalog"
            ? (taggedWith.get(g.id) ?? [])
            : [];
      if (perGroup === null)
        for (const id of ids) cand.push({ group: g.id, kind: g.kind, id, pos: null });
      else window(ids).forEach((id, n) => cand.push({ group: g.id, kind: g.kind, id, pos: n + 1 }));
    }
    for (const id of onlyIds ?? []) cand.push({ group: null, kind: "ids", id, pos: null });
    // one row a question and group: its first place in the window
    const seen = new Set<string>();
    const distinct = cand.filter((c) => {
      const key = `${c.group}|${c.kind}|${c.id}`;
      return seen.has(key) ? false : (seen.add(key), true);
    });

    type Keyed = {
      group: string | null;
      id: string;
      pos: number | null;
      skill: string;
      total: number;
      r: unknown;
    };
    const keyed: Keyed[] = [];
    for (const c of distinct) {
      const rows = keysOf.get(c.id) ?? [];
      for (const k of rows)
        for (const cs of catalog) {
          const a = text(tagA(k.raw_model_response));
          const b = text(tagB(k.raw_model_response));
          if (cs.id !== a && cs.id !== b) continue;
          if (c.kind === "catalog" && cs.id !== c.group) continue;
          keyed.push({
            group: c.group,
            id: c.id,
            pos: c.pos,
            skill: cs.id,
            total: rows.length,
            r: k.raw_model_response,
          });
        }
    }
    const skillRows = new Map<string, number>();
    for (const k of keyed) {
      const key = `${k.group}|${k.id}|${k.skill}`;
      skillRows.set(key, (skillRows.get(key) ?? 0) + 1);
    }
    const answered = new Set<string>();
    if (student) {
      const runs = new Set(
        (t.quiz_runs ?? []).filter((r) => r.student_id === student).map((r) => r.id)
      );
      for (const r of t.quiz_run_responses ?? [])
        if (runs.has(r.run_id)) answered.add(r.question_id as string);
    }
    const admitted = keyed
      .filter((k) => {
        if (skillRows.get(`${k.group}|${k.id}|${k.skill}`) !== 1) return false;
        if (singleKey && k.total !== 1) return false;
        const r = k.r as Row | null;
        const evidence = r?.kind === "independently_confirmed_generated" ? r?.evidence : r;
        if ((evidence as Row | null | undefined)?.student_publication_allowed !== true)
          return false;
        const cs = catalog.find((c) => c.id === k.skill)!;
        const q = questions.get(k.id)!;
        return (
          cheap(k.id) &&
          q.subject === cs.subject &&
          q.domain === cs.domain &&
          cs.clusters.includes(q.topic_cluster as string)
        );
      })
      .map((k) => ({
        ...k,
        group: k.group ?? k.skill,
        level: questions.get(k.id)!.difficulty_level as number,
        seen: answered.has(k.id),
      }));
    // by place in the window (nulls, outside a window, last as in SQL), then id
    const byPlace = (
      x: { pos: number | null; id: string },
      y: { pos: number | null; id: string }
    ) => (x.pos ?? Infinity) - (y.pos ?? Infinity) || byId(x.id, y.id);
    // rank within (group, level), never-answered first; then place within the group
    const rank = new Map<Keyed, number>();
    const byLevel = new Map<string, typeof admitted>();
    for (const a of admitted) {
      const key = `${a.group}|${a.level}`;
      byLevel.set(key, [...(byLevel.get(key) ?? []), a]);
    }
    for (const list of byLevel.values())
      list
        .sort((x, y) => Number(x.seen) - Number(y.seen) || byPlace(x, y))
        .forEach((a, i) => rank.set(a, i + 1));
    const byGroup = new Map<string, typeof admitted>();
    for (const a of admitted) byGroup.set(a.group, [...(byGroup.get(a.group) ?? []), a]);
    const picked: typeof admitted = [];
    for (const list of byGroup.values()) {
      list.sort((x, y) => rank.get(x)! - rank.get(y)! || x.level - y.level || byPlace(x, y));
      picked.push(...(perGroup === null ? list : list.slice(0, perGroup)));
    }
    picked.sort((x, y) => byId(x.group, y.group) || byId(x.skill, y.skill) || byId(x.id, y.id));
    return picked.map((p) => {
      const q = { ...questions.get(p.id)! };
      delete q.servable;
      for (const key of DROPPED) delete q[key];
      const choices = (t.answer_choices ?? [])
        .filter((c) => c.question_id === p.id)
        .map((c) => ({ ...c }))
        .sort(
          (x, y) =>
            LETTERS.indexOf(x.letter as string) - LETTERS.indexOf(y.letter as string) ||
            byId(x.id as string, y.id as string)
        );
      return {
        group_id: p.group,
        skill_id: p.skill,
        key_rows: p.total,
        evidence: admissionEvidence(p.r),
        question: { ...q, answer_choices: choices },
      };
    });
  };
}
