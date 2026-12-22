import { describe, expect, it } from "vitest";
import { messageInput, warnInput } from "./schemas";

const ID = "22222222-2222-4222-8222-222222222222";

describe("a held message", () => {
  it("is a class message or a direct one, by its id", () => {
    expect(messageInput.safeParse({ kind: "chat", id: ID }).success).toBe(true);
    expect(messageInput.safeParse({ kind: "video", id: ID }).success).toBe(false);
    expect(messageInput.safeParse({ kind: "dm", id: "" }).success).toBe(false);
  });
});

describe("a warning", () => {
  it("needs words, and is medium unless said otherwise", () => {
    const r = warnInput.safeParse({ userId: ID, reason: "  Please keep it kind " });
    expect(r.success && r.data).toEqual({
      userId: ID,
      reason: "Please keep it kind",
      severity: "medium",
    });
    expect(warnInput.safeParse({ userId: ID, reason: " " }).success).toBe(false);
  });
});
