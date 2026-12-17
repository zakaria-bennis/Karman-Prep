import { describe, expect, it } from "vitest";
import type { FormItemRow } from "./rebuild";
import { replaceFormsSql } from "./replace-sql";

// Invented ids only.
const Q1 = "00000000-0000-4000-8000-000000000001";
const Q2 = "00000000-0000-4000-8000-000000000002";
const forms = [{ form: 1, level: "standard", seed: "s:1", report: { note: "invented" } }];
const items: FormItemRow[] = [
  { form: 1, section: "math", module: "module1", position: 0, question_id: Q1, trial: false },
  { form: 1, section: "math", module: "module1", position: 1, question_id: Q2, trial: true },
];

describe("the swap as one SQL call", () => {
  it("is exactly one statement: one call of the function", () => {
    const sql = replaceFormsSql(forms, items);
    expect(sql.startsWith("select public.exam_forms_replace(")).toBe(true);
    expect(sql.match(/exam_forms_replace\(/g)).toHaveLength(1);
    // the CLI refuses a file with several statements, and one statement is one transaction
    expect(sql.match(/;\s*$/gm)).toHaveLength(1);
    expect(sql.trimEnd().endsWith(") as result;")).toBe(true);
  });

  it("carries the payloads exactly as JSON", () => {
    const sql = replaceFormsSql(forms, items);
    const formsJson = /\$exam_forms\$([\s\S]*)\$exam_forms\$::jsonb/.exec(sql)![1];
    const itemsJson = /\$exam_items\$([\s\S]*)\$exam_items\$::jsonb/.exec(sql)![1];
    expect(JSON.parse(formsJson)).toEqual(forms);
    expect(JSON.parse(itemsJson)).toEqual(items);
  });

  it("adds the Practice plan's ids for a restore, and only uuids", () => {
    expect(replaceFormsSql(forms, items, [Q1, Q2])).toContain(`'{${Q1},${Q2}}'::uuid[]`);
    expect(() => replaceFormsSql(forms, items, [Q1, "x'); drop table t; --"])).toThrow(/uuid/);
  });

  it("refuses a payload that could close its quote early", () => {
    const sneaky = [{ ...forms[0], report: { text: "$exam_forms$; drop table t; --" } }];
    expect(() => replaceFormsSql(sneaky, items)).toThrow(/refusing/);
  });

  it("refuses items for an exam not being replaced, and ids that are not uuids", () => {
    expect(() => replaceFormsSql(forms, [{ ...items[0], form: 2 }])).toThrow(/not being replaced/);
    expect(() => replaceFormsSql(forms, [{ ...items[0], question_id: "q1" }])).toThrow(/uuid/);
    expect(() => replaceFormsSql([], [])).toThrow(/no exams/);
  });
});
