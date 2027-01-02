import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { guideSchema } from "@/lib/explanations/guide-schema";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import {
  acceptedNow,
  evidenceOf,
  planQuestion,
  put,
  renewedAnswerSet,
  sealOf,
  sha,
  unservable,
  whole,
  type Json,
  type Key,
  type Live,
  type Planned,
  type Repair,
  type SetItem,
} from "../../../scripts/bank/publish-round-core";
import { writtenProblems } from "../../../scripts/bank/guide-rules";
import {
  backwards,
  parseArgs,
  readBackup,
  readSet,
  readySets,
} from "../../../scripts/bank/publish-round-files";
import { SlowBank, unhurried } from "../../../scripts/bank/publish-round-bank";
import { move, type Store } from "../../../scripts/bank/publish-round-write";

// Made-up questions only: nothing of the real bank stands here.
const ID = "11111111-1111-4111-8111-111111111111";
const D = (c: string) => c.repeat(64);
const TEXT = "If 2x = 10, wat is one possible value of x?";
const AT = "2026-12-25T12:00:00.000Z";

function numeric({ sealed = true, list = true } = {}): Live {
  const row: Json = {
    id: ID,
    question_text: TEXT,
    raw_question_text: TEXT,
    question_type: "problem_solving",
    difficulty: "easy",
    difficulty_level: 2,
    answer_format: "numeric_entry",
    subject: "math",
    domain: "algebra",
    topic_cluster: "Algebra",
    hint: "Old hint.",
    correct_answer: "5",
    numeric_tolerance: null,
    explanation_text: "Old words.",
    explanation_per_choice: null,
    explanation_parts: null,
    desmos_strategy: null,
    figure_spec: null,
    source_version: "v",
    source_section: "math",
    source_module: "M1",
    source_question_number: 7,
    source_occurrence: 1,
    is_live: true,
    pool: "practice",
    updated_at: "2026-12-01T00:00:00+00:00",
  };
  const raw: Json = { approved_tags: { catalog_skill_id: "s" }, other: { kept: 1 } };
  if (list)
    raw.numeric_answer_set = {
      version: 1,
      answers: ["5", "-5"],
      question_text_sha256: sha(TEXT),
      raw_question_text_sha256: sha(TEXT),
      source_version: "v",
      source_section: "math",
      source_module: "M1",
      source_question_number: 7,
      source_occurrence: 1,
      answer_key_artifact_sha256: D("a"),
      independent_review_sha256s: [D("b"), D("c")],
      rationale: "Both are right.",
    };
  const live: Live = { row, choices: [], keys: [{ id: "key", raw_model_response: raw }] };
  if (sealed)
    (raw.approved_tags as Json).question_payload_sha256 = catalogQuestionPayloadHash(whole(live));
  return live;
}

function choices(): Live {
  const live = numeric({ sealed: false, list: false });
  Object.assign(live.row, {
    answer_format: "multiple_choice",
    correct_answer: "B",
    question_text: "What is the value of x if 2x = 10?",
  });
  live.choices = ["4", "5", "8", "20"].map((choice_text, i) => ({
    id: `c${i}`,
    question_id: ID,
    letter: "ABCD"[i],
    choice_text,
    choice_table_data: null,
    choice_figure_spec: null,
  }));
  const tags = (live.keys[0].raw_model_response as Json).approved_tags as Json;
  tags.question_payload_sha256 = catalogQuestionPayloadHash(whole(live));
  return live;
}

const guide = (wrong: string[]) => ({
  v: 2,
  parts: { eq: { in: "question", words: "2x = 10" } },
  wrong: wrong.map((answer) => ({ answer, say: "Dividing 10 by 2 gives 5, not this number." })),
  steps: [
    {
      lead: "Divide by 2",
      say: "Divide both sides by 2.",
      math: "x = 5",
      tint: { eq: 1 },
      ...(wrong.length ? { out: wrong } : {}),
    },
  ],
  next: "Divide both sides by the number in front of the letter.",
});

const repair = (over: Partial<Repair> = {}): Repair => ({
  id: ID,
  kind: "typo",
  field: "question_text",
  old: "wat",
  new: "what",
  sure: true,
  guide: [],
  ...over,
});

function item(live: Live, over: Partial<SetItem> = {}): SetItem {
  const picks = live.choices.length > 0;
  const keep = ["id", "question_text", "answer_format", "subject", "topic_cluster", "hint"];
  return {
    id: ID,
    set: "old-000-m",
    question: {
      ...Object.fromEntries(
        [...keep, "difficulty_level", "figure_spec"].map((k) => [k, live.row[k] ?? null])
      ),
      answer_choices: structuredClone(live.choices),
    },
    key: String(live.row.correct_answer),
    accepted: picks ? undefined : ["5", "-5"],
    written: {
      solved: picks ? "B" : "5",
      hint: "Look at the number in front of the letter.",
      guide: guide(picks ? ["A", "C", "D"] : []),
    },
    repairs: [repair()].filter(() => !picks),
    held: null,
    ...over,
  };
}
const plan = (i: SetItem, l: Live | null) => planQuestion(i, l, "test", AT);
function written(i: SetItem, l: Live): Planned {
  const p = plan(i, l);
  if (p.outcome !== "write") throw new Error(`${p.reason}: ${p.detail}`);
  return p;
}
const reason = (i: SetItem, l: Live | null) => {
  const p = plan(i, l);
  return p.outcome === "skip" ? p.reason : "written";
};

describe("one repair on a copy", () => {
  it("goes in where the old words stand once", () => {
    const on = { a: [{ t: "one wat two" }] };
    put(on, "a[0].t", "wat", "$& what");
    expect(on.a[0].t).toBe("one $& what two");
  });
  it("is refused where the old words are gone, or stand twice", () => {
    expect(() => put({ t: "one" }, "t", "wat", "what")).toThrow("0 times");
    expect(() => put({ t: "wat wat" }, "t", "wat", "what")).toThrow("2 times");
  });
  it("changes a value only when it is the stored one, and takes null as nothing", () => {
    const on: Json = { spec: { n: 5, title: "x" } };
    put(on, "spec.n", 5, 6);
    put(on, "spec.title", "x", null);
    put(on, "spec.note", null, "new");
    expect(on).toEqual({ spec: { n: 6, note: "new" } });
    expect(() => put(on, "spec.n", 5, 7)).toThrow("another one");
    expect(() => put(on, "nothing.n", 5, 7)).toThrow("no such place");
  });
});

describe("the plan of one question", () => {
  it("binds the answer list to the repaired text, with the same answers", () => {
    const live = numeric();
    const p = written(item(live), live);
    const after = String(p.move.to.row.question_text);
    expect(after).toBe(TEXT.replace("wat", "what"));
    const raw = p.move.to.key!.raw_model_response;
    const list = evidenceOf(raw)!.numeric_answer_set as Json;
    expect(list.answers).toEqual(["5", "-5"]);
    expect(list.question_text_sha256).toBe(sha(after));
    // the text as it was scanned is not touched, so its hash stays
    expect(list.raw_question_text_sha256).toBe(sha(TEXT));
    expect(acceptedNow({ ...live.row, ...p.move.to.row }, raw)).toEqual(["5", "-5"]);
    expect(p.answers).toBe(true);
    const [record] = evidenceOf(raw)!.explanation_replacements as Json[];
    expect(record.previous_numeric_answer_set).toEqual({
      question_text_sha256: sha(TEXT),
      raw_question_text_sha256: sha(TEXT),
    });
    expect((raw as Json).other).toEqual({ kept: 1 });
  });
  it("binds both hashes to the text where no scanned text is kept", () => {
    const next = renewedAnswerSet({ answers: ["1"] }, { question_text: "t" });
    expect(next.raw_question_text_sha256).toBe(sha("t"));
  });
  it("leaves a question alone whose answer list did not match before", () => {
    const live = numeric();
    const raw = live.keys[0].raw_model_response as Json;
    (raw.numeric_answer_set as Json).question_text_sha256 = D("f");
    expect(reason(item(live), live)).toBe("the answer list did not match before");
  });
  it("renews the seal over the finished question", () => {
    const live = numeric();
    const p = written(item(live), live);
    const after = { ...live, row: { ...live.row, ...p.move.to.row }, keys: [p.move.to.key!] };
    expect(sealOf(p.move.to.key!.raw_model_response)).not.toBe(
      sealOf(live.keys[0].raw_model_response)
    );
    expect(unservable(after)).toBeNull();
    // the text or the guide alone would not do
    expect(unservable({ ...after, row: { ...after.row, hint: "x" } })).toBe("the seal differs");
    expect(unservable({ ...after, row: { ...after.row, explanation_parts: null } })).toBe(
      "the seal differs"
    );
  });
  it("leaves an unsealed question unsealed, and one with a broken seal alone", () => {
    const open = numeric({ sealed: false });
    const p = written(item(open), open);
    expect(p.sealed).toBe(false);
    expect(sealOf(p.move.to.key!.raw_model_response)).toBeNull();
    const broken = numeric();
    broken.row.desmos_strategy = "changed behind the seal";
    expect(reason(item(broken), broken)).toBe("the seal did not match before");
  });
  it("makes a new seal for a text that was changed after its approval, only when told to", () => {
    const broken = numeric();
    broken.row.desmos_strategy = "changed behind the seal";
    const p = planQuestion(item(broken), broken, "test", AT, true);
    if (p.outcome !== "write") throw new Error(p.reason);
    expect(p.move.stale).toBe(true);
    expect(p.notes).toContain("gets a new seal: students are given it again");
    expect(sealOf(p.move.to.key!.raw_model_response)).not.toBe(
      sealOf(broken.keys[0].raw_model_response)
    );
    // a seal that holds is no reason to mark anything
    const held = planQuestion(item(numeric()), numeric(), "test", AT, true);
    expect(held.outcome === "write" && "stale" in held.move).toBe(false);
  });
  it("repairs a choice in its own table", () => {
    const live = choices();
    const fix = repair({ field: "answer_choices[3].choice_text", old: "20", new: "\\(20\\)" });
    const p = written(item(live, { repairs: [fix] }), live);
    expect(p.move.from.choices).toEqual({ c3: { choice_text: "20" } });
    expect(p.move.to.choices).toEqual({ c3: { choice_text: "\\(20\\)" } });
    expect(p.move.to.row).not.toHaveProperty("question_text");
  });
  it("moves the explanation with its repair, and checks it against the repaired text", () => {
    const live = numeric();
    const old = repair({ old: "2x = 10", new: "3x = 15" });
    expect(reason(item(live, { repairs: [old] }), live)).toBe("the explanation fails its check");
    const both = { ...old, guide: [{ path: "parts.eq.words", old: "2x", new: "3x" }] };
    expect(reason(item(live, { repairs: [both] }), live)).toBe("the explanation fails its check");
    both.guide = [{ path: "parts.eq.words", old: "2x = 10", new: "3x = 15" }];
    expect(reason(item(live, { repairs: [both] }), live)).toBe("written");
  });
  it("finds a hint whose light a repair has put out", () => {
    const live = numeric();
    const { question, written: w } = item(live);
    const spots = [{ in: "question", words: "wat is" }];
    const found = (text: string) =>
      writtenProblems(
        { ...question, question_text: text } as never,
        "5",
        { ...w, guide: { ...(w!.guide as Json), hints: [{ say: "Read the question.", spots }] } },
        ["5", "-5"]
      ).filter((x) => x.includes("lights nothing"));
    // until claude/three-hints is in, the shape itself refuses a guide with hints
    if (guideSchema.safeParse({ ...guide([]), hints: [{ say: "Read.", spots }] }).success) {
      expect(found(TEXT)).toEqual([]);
      expect(found(TEXT.replace("wat", "what"))).toHaveLength(1);
    } else
      expect(
        reason(item(live, { written: { ...w, guide: { ...guide([]), hints: [] } } }), live)
      ).toBe("the explanation fails its check");
  });
  it("leaves out what is not sure and what is in the bank already", () => {
    const live = numeric();
    const repairs = [
      repair({ sure: false }),
      repair({ live: "2026-12-24", old: "gone", new: "there" }),
    ];
    const p = written(item(live, { repairs }), live);
    expect([p.repairs, p.unsure]).toEqual([0, 1]);
    expect(p.move.to.row).not.toHaveProperty("question_text");
    const must = [repair({ sure: false, kind: "must" })];
    expect(reason(item(live, { repairs: must }), live)).toBe("a must repair is not sure");
  });
  it("does not repair the choices, or move a text, by halves", () => {
    const live = choices();
    const one = repair({ field: "answer_choices[0].choice_text", old: "4", new: "4 cm" });
    const two = { ...one, field: "answer_choices[1].choice_text", old: "5", new: "5 cm" };
    const half = "its repairs belong together and one is not sure";
    expect(reason(item(live, { repairs: [one, { ...two, sure: false }] }), live)).toBe(half);
    const long = repair({ old: "2x = 10", new: "2x = 10, where x is a positive integer" });
    const other = repair({ sure: false, field: "passage", old: null, new: "x" });
    expect(reason(item(live, { repairs: [long, other] }), live)).toBe(half);
  });
  it("skips what is held, changed, hidden behind other work, or needs its own step", () => {
    const live = numeric();
    expect(reason(item(live, { held: "two right answers" }), live)).toBe("held");
    expect(reason(item(live, { written: null }), live)).toBe("no guide");
    expect(reason(item(live), null)).toBe("not in the bank");
    expect(reason(item(live, { key: "6" }), live)).toBe("changed since it was written for");
    const other = numeric();
    other.row.question_text = "Another text";
    expect(reason(item(live), other)).toBe("changed since it was written for");
    const level = repair({ field: "difficulty_level", old: 2, new: 3 });
    expect(reason(item(live, { repairs: [level] }), live)).toBe("a repair needs its own step");
    const cluster = repair({
      field: "topic_cluster",
      old: "Algebra",
      new: "Geometry & Trigonometry",
    });
    expect(reason(item(live, { repairs: [cluster] }), live)).toBe("a repair needs its own step");
    const twice = { ...live, keys: [...live.keys, ...live.keys] };
    expect(reason(item(live), twice)).toBe("more than one key entry");
  });
});

/** A bank in memory. `fail` names the writes that go wrong, and how. */
function bank(start: Live, fail: Record<string, "refuse" | "throw" | "lose"> = {}) {
  const now = structuredClone(start);
  const log: string[] = [];
  const act = async (name: string, guard: boolean, change: () => void) => {
    log.push(name);
    const how = fail[name];
    delete fail[name];
    if (how === "throw") throw new Error("network");
    if (how === "refuse" || !guard) return 0;
    change();
    if (how === "lose") throw new Error("the answer was lost");
    return 1;
  };
  const store: Store = {
    read: async () => structuredClone(now),
    row: (_id, set, at) =>
      act("row", now.row.updated_at === at, () =>
        Object.assign(now.row, set, { updated_at: `${log.length}` })
      ),
    choice: (id, set, old) => {
      const c = now.choices.find((x) => x.id === id)!;
      const same = Object.entries(old).every(([k, v]) => c[k] === v);
      return act("choice", same, () => Object.assign(c, set));
    },
    key: (old: Key, next: Key) =>
      act(
        "key",
        sealOf(now.keys[0].raw_model_response) === sealOf(old.raw_model_response),
        () => (now.keys[0] = structuredClone(next))
      ),
  };
  return { now, log, store };
}
const same = (a: Live, b: Live) =>
  expect({ ...a, row: { ...a.row, updated_at: 0 } }).toEqual({
    ...b,
    row: { ...b.row, updated_at: 0 },
  });

describe("writing one question", () => {
  const live = choices();
  const fix = repair({ field: "answer_choices[3].choice_text", old: "20", new: "\\(20\\)" });
  const m = written(item(live, { repairs: [fix] }), live).move;
  const go = (b: ReturnType<typeof bank>, partly = false) =>
    move(b.store, partly ? backwards(m) : m, { partly, wait: 0 });

  it("writes the row first, then the choices and the key, and can be taken back", async () => {
    const b = bank(live);
    expect((await go(b)).state).toBe("written");
    expect(b.log).toEqual(["row", "choice", "key"]);
    expect(unservable(b.now)).toBeNull();
    expect((await go(b)).why).toContain("already");
    expect((await go(b, true)).state).toBe("written");
    same(b.now, live);
  });
  it.each(["choice", "key"])("puts everything back when the %s is not written", async (name) => {
    for (const how of ["refuse", "throw"] as const) {
      const b = bank(live, { [name]: how });
      expect((await go(b)).state).toBe("put back");
      same(b.now, live);
    }
  });
  it("gives a question with an old seal back to students, and can take that back", async () => {
    const old = numeric();
    old.row.desmos_strategy = "changed behind the seal";
    const p = planQuestion(item(old), old, "test", AT, true);
    if (p.outcome !== "write") throw new Error(p.reason);
    const b = bank(old);
    expect(unservable(b.now)).toBe("the seal differs");
    expect((await move(b.store, p.move, { wait: 0 })).state).toBe("written");
    expect(unservable(b.now)).toBeNull();
    const back = await move(b.store, backwards(p.move), { partly: true, wait: 0 });
    expect(back.state).toBe("written");
    same(b.now, old);
  });
  it("sees that a write went through although its answer was lost", async () => {
    for (const name of ["row", "choice", "key"]) {
      const b = bank(live, { [name]: "lose" });
      const { state } = await go(b);
      // a lost row answer stops the rest, so that one is put back
      expect(state).toBe(name === "row" ? "put back" : "written");
      expect(unservable(b.now)).toBeNull();
    }
  });
  it("writes nothing over somebody else's work", async () => {
    const taken = bank(live, { row: "refuse" });
    expect((await go(taken)).state).toBe("untouched");
    same(taken.now, live);
    const other = structuredClone(live);
    other.row.hint = "Somebody else's hint.";
    const b = bank(other);
    expect((await go(b)).state).toBe("untouched");
    expect(b.log).toEqual([]);
    // nor when taking back
    const later = bank(live);
    await go(later);
    later.now.row.hint = "Written after us.";
    expect((await go(later, true)).state).toBe("untouched");
    expect(later.now.row.hint).toBe("Written after us.");
  });
  it("takes back a question that was cut off half way", async () => {
    const b = bank(live);
    Object.assign(b.now.row, m.to.row);
    expect(unservable(b.now)).toBe("the seal differs");
    expect((await go(b, true)).state).toBe("written");
    same(b.now, live);
  });
});

describe("the files", () => {
  const dir = mkdtempSync(join(tmpdir(), "round-"));
  const save = (path: string, v: unknown) => writeFileSync(join(dir, path), JSON.stringify(v));
  it("takes only the sets that are ready, with what belongs to each question", () => {
    save("ledger.json", [{ set: "dec-01-m", state: "seen on screen, ready" }]);
    save("ledger-old.json", [
      { set: "old-000-m", state: "ready" },
      { set: "old-001-m", state: "waiting" },
      { set: "preview-old-000-m", state: "ready" },
      { set: "old-002-m", state: "not ready" },
    ]);
    expect(readySets(dir, "*")).toEqual(["dec-01-m", "old-000-m"]);
    expect(readySets(dir, "old-*,x")).toEqual(["old-000-m"]);
    const at = "batches/old-000-m";
    for (const d of ["questions", "guides"]) mkdirSync(join(dir, at, d), { recursive: true });
    const live = numeric();
    const { question, written: w } = item(live);
    save(`${at}/questions/${ID}.json`, question);
    save(`${at}/guides/${ID}.json`, w);
    save(`${at}/keys.json`, { [ID]: "5" });
    save(`${at}/accepted.json`, { [ID]: ["5", "-5"] });
    save(`${at}/repairs.json`, { repairs: [{ ...repair(), why: "a letter", source: null }] });
    const [got] = readSet(dir, "old-000-m");
    expect(reason(got, live)).toBe("written");
    save(`${at}/repairs.json`, { repairs: [], hold: [{ id: ID, why: "unclear" }] });
    expect(readSet(dir, "old-000-m")[0].held).toBe("unclear");
  });
  it("keeps a backup that takes the question back", async () => {
    const live = choices();
    const p = written(item(live), live);
    save("before.json", { batch: "one", at: AT, questions: [{ before: live, move: p.move }] });
    const [saved] = readBackup(dir).questions;
    rmSync(dir, { recursive: true });
    const b = bank(live);
    await move(b.store, p.move, { wait: 0 });
    expect(b.now.row.explanation_parts).not.toBeNull();
    await move(b.store, backwards(saved.move), { partly: true, wait: 0 });
    same(b.now, saved.before);
  });
});

describe("the command line", () => {
  const all = ["f", "--write", "--batch", "one", "--ids", ID, "--backup", "b"];
  it("is dry unless everything is there", () => {
    expect(parseArgs(["f"]).write).toBe(false);
    expect(parseArgs([...all, "--live-commit", "abcdef1"]).write).toBe(true);
  });
  it("refuses to write without a batch, a list, a backup or the site's commit", () => {
    expect(() => parseArgs(["f", "--write"])).toThrow("--batch");
    expect(() => parseArgs(all)).toThrow("--live-commit");
    const without = (flag: string) => {
      const i = all.indexOf(flag);
      return [...all.slice(0, i), ...all.slice(i + 2), "--live-commit", "abcdef1"];
    };
    for (const flag of ["--batch", "--ids", "--backup"])
      expect(() => parseArgs(without(flag))).toThrow("--write needs");
    expect(() => parseArgs(["--undo", "b", "--write", "--batch", "one"])).toThrow("--ids");
    expect(() => parseArgs(["f", "--wrte"])).toThrow("no such option");
    expect(() => parseArgs(["f", "--reseal"])).toThrow("--reseal needs");
    expect(parseArgs(["f", "--reseal", "--ids", ID]).reseal).toBe(true);
    expect(() => parseArgs(["f", "--ids", "abc"])).toThrow();
  });
});

describe("the brakes on large reads", () => {
  afterEach(() => vi.useRealTimers());
  const reading = (ms: number) => () =>
    new Promise<string>((done) => setTimeout(() => done("rows"), ms));

  it("stops at the first read that takes the bank more than five seconds", async () => {
    vi.useFakeTimers();
    const slow = expect(unhurried(reading(5200))).rejects.toBeInstanceOf(SlowBank);
    await vi.advanceTimersByTimeAsync(5200);
    await slow;
  });
  it("lets a quick read through", async () => {
    vi.useFakeTimers();
    const quick = unhurried(reading(300));
    await vi.advanceTimersByTimeAsync(300);
    expect(await quick).toBe("rows");
  });
});
