// section() with live words held for "the request". React's cache() keeps nothing outside a server
// render; here it is stood in by one shared value, which is what it gives within one request.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => {
  const react = await orig<typeof import("react")>();
  const memo = new Map<unknown, unknown>();
  return {
    ...react,
    cache: (fn: () => unknown) => () => {
      if (!memo.has(fn)) memo.set(fn, fn());
      return memo.get(fn);
    },
  };
});

import { section, WRITTEN_COPY } from "@/lib/marketing/site-copy";
import { EMPTY_SNAPSHOT, holdLiveWords, withLiveWords } from "./request";
import type { LiveChange } from "./slots";

const HEAD = WRITTEN_COPY.sections[12].headline;

const change = (over: Partial<LiveChange> = {}): LiveChange => ({
  id: "00000000-0000-4000-8000-000000000001",
  section: 12,
  label: "headline",
  item: -1,
  part: -1,
  codeText: WRITTEN_COPY.sections[12].headline,
  newText: "Questions",
  ...over,
});
const hold = (...changes: LiveChange[]) =>
  holdLiveWords({
    bySection: new Map(
      changes.map((c) => [c.section, changes.filter((x) => x.section === c.section)])
    ),
  });

beforeEach(() => holdLiveWords(EMPTY_SNAPSHOT));

describe("section() with live words", () => {
  it("shows the written words when nothing is live", () => {
    expect(section(12).headline).toBe(HEAD);
    expect(section(12)).toBe(WRITTEN_COPY.sections[12]); // the same object, nothing copied
  });

  it("shows a live change in its section, and only there", () => {
    hold(change());
    expect(section(12).headline).toBe("Questions");
    expect(section(12).credentials).toBe(WRITTEN_COPY.sections[12].credentials);
    expect(section(13)).toBe(WRITTEN_COPY.sections[13]);
    expect(WRITTEN_COPY.sections[12].headline).toBe(HEAD);
  });

  it("changes one item of a list and one side of a pair", () => {
    hold(
      change({
        section: 12,
        label: "credentials",
        item: 0,
        part: 0,
        codeText: "PhD students",
        newText: "Doctoral students",
      })
    );
    expect(section(12).credentials.startsWith("Doctoral students = Doing original research")).toBe(
      true
    );
  });

  it("lets the code's words win once they changed after the change was made", () => {
    hold(change({ codeText: "Words the code no longer has." }));
    expect(section(12).headline).toBe(HEAD);
  });

  it("never throws: a broken snapshot gives the written words", () => {
    holdLiveWords({
      bySection: {
        get: () => {
          throw new Error("broken");
        },
      } as never,
    });
    expect(withLiveWords(12, WRITTEN_COPY.sections[12])).toBe(WRITTEN_COPY.sections[12]);
  });
});
