import { describe, expect, it } from "vitest";
import type { StudioNote } from "@/lib/page-studio/types";
import { byOthers } from "./words";

const note = (id: string, over: Partial<StudioNote> = {}): StudioNote => ({
  id,
  createdAt: "2026-12-17T10:00:00Z",
  authorName: "Sara",
  byHelper: true,
  clientKey: `key-${id}`,
  pageKey: "home",
  pagePath: "/",
  persona: "visitor",
  viewport: "phone",
  kind: "copy",
  category: "copy",
  selector: "h2",
  elementLabel: "heading",
  elementText: "Old words",
  oldText: "Old words",
  newText: "New words",
  body: "",
  status: "sent",
  prUrl: null,
  sentAt: null,
  messages: [],
  ...over,
});

describe("byOthers: the founder's list of his helpers' word changes", () => {
  it("lists them newest first, each with who made it", () => {
    const list = byOthers([note("1"), note("2", { authorName: "Lina" })]);
    expect(list.map((x) => [x.note.serverId, x.by])).toEqual([
      ["2", "Lina"],
      ["1", "Sara"],
    ]);
  });

  it("keeps a change made without a browser key, and names an unnamed helper", () => {
    const [x] = byOthers([note("3", { clientKey: null, authorName: " " })]);
    expect(x.note.key).toBe("3");
    expect(x.by).toBe("A helper");
  });
});
