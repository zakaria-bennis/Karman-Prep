import { describe, expect, it } from "vitest";
import { MARKED_COPY, SITE_COPY, WRITTEN_COPY } from "@/lib/marketing/site-copy";
import { copyWithFills, FILLED_START, parseCopy } from "@/lib/marketing/site-copy-format";
import {
  applyLive,
  findSlot,
  maxLength,
  pageLock,
  pagePath,
  REASONS,
  slotsOf,
  slotText,
  withSlot,
  wordsLock,
  type LiveChange,
  helperLock,
  slotLock,
} from "./slots";

/* the tests follow the written copy: the home page's tutors headline */
const HEAD = WRITTEN_COPY.sections[12].headline;

const find = (path: string, text: string, live: LiveChange[] = []) =>
  findSlot(path, text, WRITTEN_COPY, MARKED_COPY, live);

const change = (over: Partial<LiveChange>): LiveChange => ({
  id: "00000000-0000-4000-8000-000000000001",
  section: 12,
  label: "headline",
  item: -1,
  part: -1,
  codeText: HEAD,
  newText: "Questions",
  ...over,
});

describe("the marked copy", () => {
  it("is the written copy with each ${...} value marked, and the written words are unchanged", () => {
    expect(SITE_COPY).not.toContain(FILLED_START);
    expect(MARKED_COPY.sections[1].headline).toContain(FILLED_START);
    expect(MARKED_COPY.sections[1].headline.replace(/[\u0001\u0002]/g, "")).toBe(
      WRITTEN_COPY.sections[1].headline
    );
    expect(MARKED_COPY.sections[12].headline).toBe(WRITTEN_COPY.sections[12].headline);
  });

  it("locks every slot of a label whose filled value is empty or holds a |, so indexes never slip", () => {
    const empty = "";
    const piped = "x | y";
    const c = copyWithFills`## 70 Test\nrows: ${empty} | b\nbands: ${piped} | z\nplain: a | b\n`;
    const written = parseCopy(c.text).sections[70];
    const marked = parseCopy(c.marked).sections[70];
    const slots = slotsOf(70, marked, written);
    const locked = (label: string) =>
      slots.filter((x) => x.label === label).map((x) => /[\u0001\u0002]/.test(x.marked));
    expect(locked("rows")).toEqual([true, true]); // the empty value: "b" would read as item 0
    expect(locked("bands")).toEqual([true, true, false]); // the value's own "|", then a plain "z"
    expect(slots.filter((x) => x.label === "plain").map((x) => x.marked)).toEqual(["a", "b"]);
  });
});

describe("reading and writing one slot", () => {
  it("reads and replaces a whole value, a list item and one side of a pair", () => {
    expect(slotText("Hello", -1, -1)).toBe("Hello");
    expect(slotText("a | b | c", 1, -1)).toBe("b");
    expect(slotText("q1 = a1 | q2 = a2", 1, 0)).toBe("q2");
    expect(slotText("q1 = a1 | q2 = a2", 1, 1)).toBe("a2");
    expect(slotText("a | b", 5, -1)).toBeUndefined();
    expect(withSlot("Hello", -1, -1, "Hi")).toBe("Hi");
    expect(withSlot("a | b | c", 1, -1, "B")).toBe("a | B | c");
    expect(withSlot("q1 = a1 | q2 = a2", 1, 1, "A2")).toBe("q1 = a1 | q2 = A2");
    expect(withSlot("a | b", 5, -1, "x")).toBe("a | b");
  });
});

describe("which pages can change live", () => {
  it("refuses legal pages, the guarantee and pages built once", () => {
    expect(pageLock("/terms")).toBe(REASONS.legal);
    expect(pageLock("/privacy?x=1")).toBe(REASONS.legal);
    expect(pageLock("/guarantee")).toBe(REASONS.guarantee);
    expect(pageLock("/about")).toBe(REASONS.builtOnce);
    expect(pageLock("/schools")).toBe(REASONS.builtOnce);
    expect(pageLock("/dashboard/student")).toBe(REASONS.builtOnce);
    expect(pageLock("/")).toBeNull();
    expect(pageLock("/program/#reserve")).toBeNull();
    expect(pagePath("/pricing/?term=month")).toBe("/pricing");
  });
});

describe("matching a clicked text to its slot", () => {
  it("finds a plain headline, a line under one, a list item and a side of a pair", () => {
    expect(find("/", HEAD)).toMatchObject({
      ok: true,
      slot: { section: 12, label: "headline", item: -1, part: -1 },
    });
    expect(find("/private-tutoring", WRITTEN_COPY.sections[31].text)).toMatchObject({
      ok: true,
      slot: { section: 31, label: "text" },
    });
    expect(find("/pricing", "A handwritten explanation for every question")).toMatchObject({
      ok: true,
      slot: { section: 58, label: "pro bullets", item: 4, part: -1 },
    });
    expect(find("/", "Doing original research in their own field.")).toMatchObject({
      ok: true,
      slot: { section: 12, label: "credentials", item: 0, part: 1 },
    });
  });

  it("folds whitespace before comparing, as the studio does", () => {
    expect(find("/", `  ${HEAD.replace(/ /g, "\n   ")} `)).toMatchObject({ ok: true });
  });

  it("refuses words that aren't in site-copy.ts", () => {
    expect(find("/", "Words that are nowhere")).toEqual({ ok: false, reason: REASONS.notInCopy });
    expect(find("/", "   ")).toEqual({ ok: false, reason: REASONS.notInCopy });
  });

  it("refuses words that appear twice on the page", () => {
    // "A full practice test every week" is a bullet on both the Cohort and the Private 10 card
    expect(find("/pricing", "A full practice test every week")).toEqual({
      ok: false,
      reason: REASONS.ambiguous,
    });
  });

  it("refuses the header and footer", () => {
    expect(find("/pricing", "Get your study plan")).toEqual({ ok: false, reason: REASONS.site });
  });

  it("refuses words filled from offer.ts, a {token}, the guarantee, claims and shared sections", () => {
    expect(find("/", WRITTEN_COPY.sections[1].headline)).toEqual({
      ok: false,
      reason: REASONS.filled,
    });
    expect(find("/program", WRITTEN_COPY.sections[21].starts)).toEqual({
      ok: false,
      reason: REASONS.token,
    });
    expect(find("/", WRITTEN_COPY.sections[10].headline)).toMatchObject({ ok: false });
    expect(find("/program", WRITTEN_COPY.sections[24].headline)).toEqual({
      ok: false,
      reason: REASONS.guarantee,
    });
    expect(find("/", WRITTEN_COPY.sections[9].headline)).toEqual({
      ok: false,
      reason: REASONS.claims,
    });
    expect(find("/", WRITTEN_COPY.sections[14].headline)).toEqual({
      ok: false,
      reason: REASONS.claims,
    });
    // the opening's small line says where the average comes from
    expect(find("/", WRITTEN_COPY.sections[1]["button note"])).toEqual({
      ok: false,
      reason: REASONS.claimWords,
    });
    // section 6 is also on the Research page, which is built once
    expect(find("/", WRITTEN_COPY.sections[6].headline)).toEqual({
      ok: false,
      reason: REASONS.sharedSection,
    });
    // section 33 is also on the private tutoring start page, which is built once
    expect(find("/private-tutoring", WRITTEN_COPY.sections[33].headline)).toEqual({
      ok: false,
      reason: REASONS.sharedSection,
    });
  });

  it("matches the words a live change shows, and no longer the words it replaced", () => {
    const live = [change({})];
    expect(find("/", "Questions", live)).toMatchObject({
      ok: true,
      written: HEAD,
      current: "Questions",
    });
    expect(find("/", HEAD, live)).toEqual({
      ok: false,
      reason: REASONS.notInCopy,
    });
    // a change whose code words have moved on shows nothing: the written words are matched
    const stale = [change({ codeText: "Older words." })];
    expect(find("/", HEAD, stale)).toMatchObject({ ok: true });
  });
});

describe("founder only, and closed to everyone", () => {
  const slot = (section: number, label: string, item = -1, part = -1) => ({
    section,
    label,
    item,
    part,
  });
  it("closes prices, official and the automated-answers line to everyone", () => {
    expect(slotLock(slot(1, "button"), "Start free", "Start free")).toBe(REASONS.claimWords);
    expect(
      slotLock(slot(31, "second button"), "Schedule a free call", "Schedule a free call")
    ).toBe(REASONS.claimWords);
    expect(wordsLock("Official tests", "Plain words here.", "x")).toMatch(/guarantee/);
    expect(find("/", WRITTEN_COPY.sections[13].note)).toMatchObject({ ok: false });
  });

  it("keeps the Program value table, Pricing and plan words for the founder", () => {
    expect(helperLock(slot(29, "headline"), "What the seat is worth.", "Worth it.")).toBe(
      REASONS.founderOnly
    );
    expect(helperLock(slot(58, "headline"), "Choose a plan.", "Pick one.")).toBe(
      REASONS.founderOnly
    );
    expect(helperLock(slot(22, "headline"), "x", "y")).toBe(REASONS.founderOnly);
    expect(helperLock(slot(12, "credentials", 2, 0), "Published writers", "Writers")).toBe(
      REASONS.founderOnly
    );
    expect(helperLock(slot(23, "student"), "Maya", "Ava")).toBe(REASONS.founderOnly);
    expect(helperLock(slot(23, "sample"), "A sample student.", "Our student.")).toBe(
      REASONS.founderOnly
    );
    // words that say when, how often or how many, written or new
    expect(helperLock(slot(21, "clock label"), "Registration closes in", "Ends in")).toBe(
      REASONS.founderOnly
    );
    expect(helperLock(slot(12, "credentials", 1, 1), "They got through the MCAT.", "Smart.")).toBe(
      REASONS.founderOnly
    );
    // a sample figure, and the countdown's units
    expect(helperLock(slot(29, "rows", 4, 1), "40 of 40 cards", "All the cards")).toBe(
      REASONS.founderOnly
    );
    expect(helperLock(slot(21, "clock", 0), "days", "weeks")).toBe(REASONS.founderOnly);
    // the ask bar's label stays open to helpers
    expect(
      helperLock(slot(13, "label"), "Ask Karman a question", "Ask Karman anything")
    ).toBeNull();
  });
});

describe("checking new words", () => {
  const was = "Go on. Ask us the hard ones.";
  it("takes plain words of a similar length", () => {
    expect(wordsLock("Ask us the hard questions.", was, was)).toBeNull();
    expect(wordsLock("  Ask us   anything. ", was, was)).toBeNull();
  });

  it("refuses empty words, the same words and words much longer than the old ones", () => {
    for (const sign of ["\u200b", "\u202e", "\u2066", "\u3164"])
      expect(wordsLock(`Ask us ${sign}anything.`, was, was)).toMatch(/hidden sign/);
    expect(wordsLock("   ", was, was)).toMatch(/Write the new words/);
    expect(wordsLock(was, was, was)).toMatch(/already the words/);
    expect(maxLength(was)).toBe(Math.ceil(was.length * 1.4));
    expect(maxLength("Hi")).toBe(12);
    expect(wordsLock("a".repeat(maxLength(was) + 1), was, was)).toMatch(/characters or fewer/);
    expect(wordsLock("a".repeat(maxLength(was)), was, was)).toBeNull();
  });

  it("refuses long dashes, middle dots, markup, list marks and control characters", () => {
    expect(wordsLock("Ask us — anything", was, was)).toMatch(/long dashes/);
    expect(wordsLock("Ask us – anything", was, was)).toMatch(/long dashes/);
    expect(wordsLock("Ask us -- anything", was, was)).toMatch(/long dashes/);
    expect(wordsLock("Ask · anything", was, was)).toMatch(/middle dots/);
    expect(wordsLock("Ask <b>us</b>", was, was)).toMatch(/Plain words/);
    expect(wordsLock("Ask | us", was, was)).toMatch(/Plain words/);
    expect(wordsLock("Ask = us", was, was)).toMatch(/Plain words/);
    expect(wordsLock("Ask ${x}", was, was)).toMatch(/Plain words/);
    expect(wordsLock("Ask\u0007us", was, was)).toMatch(/Plain words/);
  });

  it("refuses numbers and new promises or results claims", () => {
    expect(wordsLock("Ask us 3 things", was, was)).toMatch(/Numbers/);
    expect(wordsLock("We guarantee answers", was, was)).toMatch(/guarantee/);
    expect(wordsLock("Your money back", was, was)).toMatch(/guarantee/);
    expect(wordsLock("Gain more", was, was)).toMatch(/guarantee/);
  });
});

describe("laying live changes over the written words", () => {
  const written = { headline: HEAD, asks: "q1 = a1 | q2 = a2" };

  it("replaces the slot and keeps everything else", () => {
    const out = applyLive(written, [
      change({}),
      change({ label: "asks", item: 1, part: 1, codeText: "a2", newText: "A two" }),
    ]);
    expect(out).toEqual({ headline: "Questions", asks: "q1 = a1 | q2 = A two" });
    expect(written.headline).toBe(HEAD); // never mutated
  });

  it("shows the code's words when they changed after the change was made", () => {
    expect(applyLive(written, [change({ codeText: "Something older." })])).toBe(written);
  });

  it("skips a change that fails the checks new words get (a row written around the studio)", () => {
    expect(applyLive(written, [change({ newText: "<script>x</script>" })])).toBe(written);
    expect(applyLive(written, [change({ newText: "" })])).toBe(written);
    expect(applyLive(written, [change({ label: "nothere" })])).toBe(written);
  });
});
