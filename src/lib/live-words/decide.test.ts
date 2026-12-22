import { describe, expect, it } from "vitest";
import { MARKED_COPY, WRITTEN_COPY } from "@/lib/marketing/site-copy";
import { isWordsNote, pagesShowing, planPutLive, staleChanges } from "./decide";
import { REASONS, type LiveChange } from "./slots";

/* the home page's tutors headline, as written today: the tests follow the copy */
const HEAD = WRITTEN_COPY.sections[12].headline;
const note = (over = {}) => ({
  kind: "words",
  pagePath: "/",
  oldText: HEAD,
  newText: "Questions",
  ...over,
});
const change = (over: Partial<LiveChange> = {}): LiveChange => ({
  id: "00000000-0000-4000-8000-000000000001",
  section: 12,
  label: "headline",
  item: -1,
  part: -1,
  codeText: HEAD,
  newText: "Questions",
  ...over,
});
const plan = (n = note(), live: LiveChange[] = [], stale: LiveChange[] = []) =>
  planPutLive(n, live, WRITTEN_COPY, MARKED_COPY, stale);

describe("Put live, decided", () => {
  it("plans a change over the written words", () => {
    expect(plan()).toEqual({
      status: "go",
      slot: { section: 12, label: "headline", item: -1, part: -1 },
      newText: "Questions",
      replacedText: HEAD,
      codeText: HEAD,
    });
  });

  it("plans a change over a live change, keeping the code's words to compare with", () => {
    const n = note({ oldText: "Questions", newText: "Ask us" });
    expect(plan(n, [change()])).toMatchObject({
      status: "go",
      replacedText: "Questions",
      codeText: HEAD,
    });
  });

  it("takes words notes under both names, and nothing else", () => {
    expect(isWordsNote("words")).toBe(true);
    expect(isWordsNote("copy")).toBe(true);
    expect(isWordsNote("comment")).toBe(false);
    expect(plan(note({ kind: "comment" }))).toEqual({
      status: "locked",
      reason: "Only a change of words can go live.",
    });
    expect(plan(note({ newText: null }))).toMatchObject({ status: "locked" });
  });

  it("is locked with the slot's one-line reason", () => {
    expect(plan(note({ pagePath: "/terms" }))).toEqual({ status: "locked", reason: REASONS.legal });
    expect(plan(note({ oldText: WRITTEN_COPY.sections[1].headline }))).toEqual({
      status: "locked",
      reason: REASONS.filled,
    });
    expect(plan(note({ newText: "Ask us 5 things." }))).toMatchObject({ status: "locked" });
  });

  it("is out of date when the page no longer shows the words the note was made over", () => {
    // another change went live on the slot after the note was made
    expect(plan(note(), [change({ newText: "Ask away." })])).toEqual({
      status: "out_of_date",
      reason: REASONS.outOfDate,
    });
    // the note was made over a live change that the code has since made out of date
    const n = note({ oldText: "Questions" });
    expect(plan(n, [], [change({ codeText: "Older." })])).toEqual({
      status: "out_of_date",
      reason: REASONS.outOfDate,
    });
  });

  it("finds the changes the code has moved past", () => {
    const fresh = change();
    const old = change({ id: "00000000-0000-4000-8000-000000000002", codeText: "Older." });
    expect(staleChanges([fresh, old], WRITTEN_COPY)).toEqual([old]);
  });

  it("knows every page that draws a section", () => {
    expect(pagesShowing(12)).toEqual(["/", "/preview/home", "/preview/home-funnel"]);
    expect(pagesShowing(58)).toEqual(["/pricing", "/billing"]);
    expect(pagesShowing(21)).toEqual(["/program"]);
  });
});
