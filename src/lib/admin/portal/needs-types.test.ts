import { describe, expect, it } from "vitest";
import { inOrder, type Need } from "./needs-types";

const broken = (id: string, at: string, late = false): Need => ({
  kind: "broken",
  id: `broken:${id}`,
  title: id,
  detail: "",
  at,
  late,
  said: "",
  page: "/admin",
});
const chat = (id: string, at: string): Need => ({
  kind: "chat",
  id: `chat:${id}`,
  title: id,
  detail: "",
  at,
  from: "dm",
  messageId: id,
  said: "",
  why: null,
});

describe("what waits on the founder", () => {
  it("puts the pressing kind first, then late ones, then the one that waited longest", () => {
    const list = [
      chat("c", "2026-12-01T00:00:00Z"),
      broken("new", "2026-12-20T00:00:00Z"),
      broken("old", "2026-12-10T00:00:00Z"),
      broken("late", "2026-12-21T00:00:00Z", true),
    ];
    expect(inOrder(list, new Map()).map((n) => n.title)).toEqual(["late", "old", "new", "c"]);
  });

  it("leaves out what he marked done, until it happens again after that", () => {
    const n = broken("x", "2026-12-20T00:00:00Z");
    const done = (at: string) => new Map([[n.id, at]]);
    // the database writes a moment with an offset, not a Z: they are compared as moments
    expect(inOrder([n], done("2026-12-20T09:00:00+00:00"))).toEqual([]);
    expect(inOrder([n], done("2026-12-19T09:00:00+00:00"))).toEqual([n]);
  });
});
