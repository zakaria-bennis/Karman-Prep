// ============================================================
// Unit tests for the moderation pipeline branching.
//
// Mocks ./providers so we can drive each branch without hitting
// OpenAI. The point is to lock down:
//   · Layer 1 keyword reject short-circuits before Layer 2
//   · Image-only messages now reach Layer 2 (the bug this PR fixes)
//   · Layer 2 high-severity → rejected
//   · Layer 2 medium-severity → approved_with_flag
//   · Layer 2 errors → REJECT (fail-closed)
//   · Empty text + no images → approved without calling provider
// ============================================================

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ModerationInput } from "./types";

// vi.mock() is hoisted to the top of the file by Vitest, so the mock
// fns have to live inside vi.hoisted() (also hoisted) to be in scope
// at mock-factory time.
const { callOpenAIModerationMock, callKarmanClassifierMock } = vi.hoisted(() => ({
  callOpenAIModerationMock: vi.fn(),
  callKarmanClassifierMock: vi.fn(),
}));
vi.mock("./providers", () => ({
  callOpenAIModeration: callOpenAIModerationMock,
}));
vi.mock("./karman-classifier", () => ({
  callKarmanClassifier: callKarmanClassifierMock,
}));

import { WAITING } from "./later";
import { moderateMessage } from "./pipeline";

// Default: Karman is clean unless a specific test overrides it.
// That keeps every Layer 2 test from having to re-stub the Karman
// classifier just to assert OpenAI behavior.
function karmanClean(): void {
  callKarmanClassifierMock.mockResolvedValue({ flagged: false, reason: "clean" });
}

function baseInput(over: Partial<ModerationInput> = {}): ModerationInput {
  return {
    content: "",
    mediaUrls: [],
    senderId: "test-sender",
    senderUuid: "uuid-test-sender",
    channelId: "channel-1",
    messageType: "cohort_message",
    ...over,
  };
}

beforeEach(() => {
  callOpenAIModerationMock.mockReset();
  callKarmanClassifierMock.mockReset();
  karmanClean();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("moderateMessage — Layer 1 (keyword blocklist)", () => {
  it("rejects a message containing a slur without ever reaching the OpenAI call", async () => {
    const r = await moderateMessage(baseInput({ content: "you are a bitch" }));
    expect(r.decision).toBe("rejected");
    if (r.decision === "rejected") {
      expect(r.layer).toBe("keyword");
      expect(r.rejection_message).toContain("breaches Karman");
    }
    expect(callOpenAIModerationMock).not.toHaveBeenCalled();
  });
});

describe("moderateMessage — a sender who may be in danger", () => {
  it("is never told they broke the terms, and the caller is told, though the filter stops it", async () => {
    const r = await moderateMessage(baseInput({ content: "honestly i want to die" }));
    expect(r).toMatchObject({ decision: "rejected", layer: "keyword", danger: true });
    if (r.decision === "rejected") {
      expect(r.rejection_message).toContain("988");
      expect(r.rejection_message).not.toContain("breaches");
    }
  });

  it("is known by OpenAI's check too, held or stopped, and when a check is down", async () => {
    const said = (worstScore: number) => ({
      flagged: true,
      worstCategory: "self-harm",
      worstScore,
      isHighSeverity: false,
    });
    callOpenAIModerationMock.mockResolvedValueOnce(said(0.8));
    expect(await moderateMessage(baseInput({ content: "nobody would miss me" }))).toMatchObject({
      decision: "rejected",
      danger: true,
    });
    callOpenAIModerationMock.mockResolvedValueOnce(said(0.3));
    expect(await moderateMessage(baseInput({ content: "nobody would miss me" }))).toMatchObject({
      decision: "approved_with_flag",
      danger: true,
    });
    callOpenAIModerationMock.mockRejectedValueOnce(new Error("down"));
    expect(await moderateMessage(baseInput({ content: "my uncle is abusing me" }))).toMatchObject({
      decision: "rejected",
      danger: true,
    });
  });

  it("is not every stopped message, nor an ordinary one", async () => {
    expect(await moderateMessage(baseInput({ content: "you are a bitch" }))).not.toHaveProperty(
      "danger"
    );
    callOpenAIModerationMock.mockResolvedValueOnce({ flagged: false });
    expect(await moderateMessage(baseInput({ content: "this passage is killing me" }))).toEqual({
      decision: "approved",
    });
  });
});

describe("moderateMessage — empty input guard", () => {
  it("approves a message with no text AND no images without calling OpenAI", async () => {
    const r = await moderateMessage(baseInput());
    expect(r.decision).toBe("approved");
    expect(callOpenAIModerationMock).not.toHaveBeenCalled();
  });
});

describe("moderateMessage — image moderation (this PR)", () => {
  it("now calls OpenAI for image-only messages instead of bypassing", async () => {
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: false,
      worstCategory: null,
      worstScore: 0,
      isHighSeverity: false,
    });
    const r = await moderateMessage(
      baseInput({ content: "", mediaUrls: ["https://cdn.example.com/a.jpg"] })
    );
    expect(r.decision).toBe("approved");
    expect(callOpenAIModerationMock).toHaveBeenCalledWith("", ["https://cdn.example.com/a.jpg"]);
  });

  it("forwards both text AND images when both are present", async () => {
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: false,
      worstCategory: null,
      worstScore: 0,
      isHighSeverity: false,
    });
    await moderateMessage(
      baseInput({ content: "ok", mediaUrls: ["https://cdn.example.com/a.jpg"] })
    );
    expect(callOpenAIModerationMock).toHaveBeenCalledWith("ok", ["https://cdn.example.com/a.jpg"]);
  });

  it("rejects an image-only message when OpenAI flags it as high severity", async () => {
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: true,
      worstCategory: "sexual/minors",
      worstScore: 0.9,
      isHighSeverity: true,
    });
    const r = await moderateMessage(baseInput({ mediaUrls: ["https://cdn.example.com/vile.jpg"] }));
    expect(r.decision).toBe("rejected");
    if (r.decision === "rejected") {
      expect(r.layer).toBe("ai");
    }
  });
});

describe("moderateMessage — Layer 2 outcomes", () => {
  it("rejects HIGH severity", async () => {
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: true,
      worstCategory: "harassment/threatening",
      worstScore: 0.7,
      isHighSeverity: true,
    });
    const r = await moderateMessage(baseInput({ content: "..." }));
    expect(r.decision).toBe("rejected");
  });

  it("approves with flag on LOW-confidence non-HIGH categories (score < 0.5)", async () => {
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: true,
      worstCategory: "harassment",
      worstScore: 0.35,
      isHighSeverity: false,
    });
    const r = await moderateMessage(baseInput({ content: "..." }));
    expect(r.decision).toBe("approved_with_flag");
  });

  it("REJECTS high-confidence non-HIGH categories (score ≥ 0.5) — school audience threshold", async () => {
    // Real-world case from prod: `sexual (0.93)` had been delivered
    // because `sexual` (vs `sexual/minors`) isn't on the always-HIGH
    // list. For a 14-18 audience that's clearly wrong.
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: true,
      worstCategory: "sexual",
      worstScore: 0.93,
      isHighSeverity: false,
    });
    const r = await moderateMessage(baseInput({ content: "..." }));
    expect(r.decision).toBe("rejected");
  });

  it("uses score = 0.5 as the inclusive cutoff (exactly 0.5 rejects)", async () => {
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: true,
      worstCategory: "harassment",
      worstScore: 0.5,
      isHighSeverity: false,
    });
    const r = await moderateMessage(baseInput({ content: "..." }));
    expect(r.decision).toBe("rejected");
  });

  it("still rejects HIGH-category flags regardless of score (e.g. sexual/minors at 0.2)", async () => {
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: true,
      worstCategory: "sexual/minors",
      worstScore: 0.2,
      isHighSeverity: true,
    });
    const r = await moderateMessage(baseInput({ content: "..." }));
    expect(r.decision).toBe("rejected");
  });

  it("approves a clean text message", async () => {
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: false,
      worstCategory: null,
      worstScore: 0,
      isHighSeverity: false,
    });
    const r = await moderateMessage(baseInput({ content: "hi friend" }));
    expect(r.decision).toBe("approved");
  });
});

describe("moderateMessage — Karman bullying classifier (Layer 2.5)", () => {
  it("rejects when Karman flags even if OpenAI says clean", async () => {
    // The class of bug the classifier exists to catch: OpenAI's
    // safety categories don't trip on "nobody actually likes you",
    // but Karman's school-audience prompt does.
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: false,
      worstCategory: null,
      worstScore: 0,
      isHighSeverity: false,
    });
    callKarmanClassifierMock.mockResolvedValueOnce({
      flagged: true,
      reason: "put-down directed at another student",
    });
    const r = await moderateMessage(baseInput({ content: "nobody actually likes you" }));
    expect(r.decision).toBe("rejected");
    if (r.decision === "rejected") {
      expect(r.layer).toBe("karman");
      expect(r.reason).toContain("put-down");
    }
  });

  it("has Karman's check look at a picture sent with no words", async () => {
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: false,
      worstCategory: null,
      worstScore: 0,
      isHighSeverity: false,
    });
    callKarmanClassifierMock.mockResolvedValueOnce({
      flagged: true,
      category: "sexual",
      reason: "nudity",
    });
    const r = await moderateMessage(
      baseInput({ content: "", mediaUrls: ["https://cdn.example.com/a.jpg"] })
    );
    expect(callKarmanClassifierMock).toHaveBeenCalledWith("", ["https://cdn.example.com/a.jpg"]);
    expect(r.decision).toBe("rejected");
    if (r.decision === "rejected") expect(r.reason).toBe("Karman: sexual: nudity");
  });
});

// ============================================================
// Nothing is waved through. A sender who was approved a moment ago
// is checked again in full, images above all.
// ============================================================

describe("moderateMessage — every send is checked", () => {
  const clean = { flagged: false, isHighSeverity: false, worstCategory: null, worstScore: 0 };

  it("checks a second message from the same sender in full", async () => {
    callOpenAIModerationMock.mockResolvedValue(clean);
    await moderateMessage(baseInput({ content: "hello" }));
    await moderateMessage(baseInput({ content: "hello again" }));
    expect(callOpenAIModerationMock).toHaveBeenCalledTimes(2);
    expect(callKarmanClassifierMock).toHaveBeenCalledTimes(2);
  });

  it("checks an image sent right after a clean message, and rejects it when flagged", async () => {
    callOpenAIModerationMock.mockResolvedValueOnce(clean);
    await moderateMessage(baseInput({ content: "hello" }));
    callOpenAIModerationMock.mockResolvedValueOnce({
      flagged: true,
      isHighSeverity: true,
      worstCategory: "sexual/minors",
      worstScore: 0.97,
    });
    const r = await moderateMessage(baseInput({ mediaUrls: ["https://cdn.example.com/b.jpg"] }));
    expect(callOpenAIModerationMock).toHaveBeenLastCalledWith("", [
      "https://cdn.example.com/b.jpg",
    ]);
    expect(r.decision).toBe("rejected");
  });
});

// ============================================================
// Academic dishonesty: reported on its own layer.
// ============================================================

describe("moderateMessage — academic dishonesty", () => {
  const clean = { flagged: false, isHighSeverity: false, worstCategory: null, worstScore: 0 };

  it("rejects on the integrity layer when the classifier says cheating", async () => {
    callOpenAIModerationMock.mockResolvedValue(clean);
    callKarmanClassifierMock.mockResolvedValue({
      flagged: true,
      category: "cheating",
      reason: "asks for a bare answer",
    });
    const r = await moderateMessage(baseInput({ content: "just tell me the answer to 14" }));
    expect(r.decision).toBe("rejected");
    if (r.decision === "rejected") {
      expect(r.layer).toBe("integrity");
      expect(r.rejection_message).toMatch(/not for passing answers/);
    }
  });

  it("keeps other conduct flags on the karman layer", async () => {
    callOpenAIModerationMock.mockResolvedValue(clean);
    callKarmanClassifierMock.mockResolvedValue({
      flagged: true,
      category: "conduct",
      reason: "a put-down",
    });
    const r = await moderateMessage(baseInput({ content: "nobody likes you" }));
    expect(r.decision).toBe("rejected");
    if (r.decision === "rejected") expect(r.layer).toBe("karman");
  });
});

// ============================================================
// Staff: the two student-only rules are not held against a tutor.
// ============================================================

describe("moderateMessage — a tutor or admin sending", () => {
  const clean = { flagged: false, isHighSeverity: false, worstCategory: null, worstScore: 0 };

  it("lets a tutor explain an answer", async () => {
    callOpenAIModerationMock.mockResolvedValue(clean);
    callKarmanClassifierMock.mockResolvedValue({
      flagged: true,
      category: "cheating",
      reason: "gives the answer",
    });
    const r = await moderateMessage(
      baseInput({ content: "It is B, because the radius is squared", staff: true })
    );
    expect(r.decision).toBe("approved");
  });

  it("lets a tutor share a link, with staff known only later", async () => {
    callOpenAIModerationMock.mockResolvedValue(clean);
    callKarmanClassifierMock.mockResolvedValue({
      flagged: true,
      category: "contact",
      reason: "a meeting link",
    });
    const r = await moderateMessage(
      baseInput({ content: "Class link is in the calendar", staff: Promise.resolve(true) })
    );
    expect(r.decision).toBe("approved");
  });

  it("still stops a tutor for sexual content or other conduct", async () => {
    callOpenAIModerationMock.mockResolvedValue(clean);
    for (const category of ["sexual", "conduct"] as const) {
      callKarmanClassifierMock.mockResolvedValue({ flagged: true, category, reason: "no" });
      const r = await moderateMessage(baseInput({ content: "something", staff: true }));
      expect(r.decision).toBe("rejected");
    }
  });

  it("holds a student to both rules", async () => {
    callOpenAIModerationMock.mockResolvedValue(clean);
    callKarmanClassifierMock.mockResolvedValue({
      flagged: true,
      category: "contact",
      reason: "a handle",
    });
    const r = await moderateMessage(baseInput({ content: "add me", staff: false }));
    expect(r.decision).toBe("rejected");
  });
});

// ============================================================
// No answer from a check (founder, 2026-12-31: "Deliver words, hold photos").
// ============================================================

describe("moderateMessage — a check that gives no answer", () => {
  const clean = { flagged: false, isHighSeverity: false, worstCategory: null, worstScore: 0 };
  const picture = { mediaUrls: ["https://cdn.example.com/a.jpg"] };
  const waiting = { decision: "approved_with_flag", reason: WAITING };
  const down = () => Promise.reject(new Error("down"));
  const ask = (input: Parameters<typeof baseInput>[0]) => moderateMessage(baseInput(input));
  beforeEach(() => {
    callOpenAIModerationMock.mockReset().mockResolvedValue(clean);
    callKarmanClassifierMock.mockReset().mockImplementation(down);
  });

  it("the AI check down: clean words go out, marked to be checked again", async () => {
    expect(await ask({ content: "study sesh?" })).toEqual({
      decision: "approved",
      unchecked: true,
    });
  });

  it("the AI check down: a photo waits, with words or without", async () => {
    expect(await ask({ content: "", ...picture })).toEqual(waiting);
    expect(await ask({ content: "is this right?", ...picture })).toEqual(waiting);
  });

  it("the AI check down: a word on the list is stopped, as ever", async () => {
    expect(await ask({ content: "fuck this" })).toMatchObject({ layer: "keyword" });
  });

  it("the AI check down: what the second check finds is stopped, and what it doubts waits", async () => {
    const found = { flagged: true, isHighSeverity: false, worstCategory: "sexual" };
    callOpenAIModerationMock.mockResolvedValue({ ...found, worstScore: 0.9 });
    expect(await ask({ content: "..." })).toMatchObject({ decision: "rejected", layer: "ai" });
    callOpenAIModerationMock.mockResolvedValue({ ...found, worstScore: 0.3 });
    expect(await ask({ content: "..." })).toEqual(waiting);
  });

  it("both down: words wait too", async () => {
    callOpenAIModerationMock.mockImplementation(down);
    expect(await ask({ content: "study sesh?" })).toEqual(waiting);
  });

  it("only the second check down: clean words wait, and what the AI check finds is stopped", async () => {
    callOpenAIModerationMock.mockImplementation(down);
    callKarmanClassifierMock.mockResolvedValue({ flagged: false, reason: "fine" });
    expect(await ask({ content: "hi" })).toEqual(waiting);
    callKarmanClassifierMock.mockResolvedValue({
      flagged: true,
      category: "conduct",
      reason: "a put-down",
    });
    expect(await ask({ content: "hi" })).toMatchObject({ decision: "rejected", layer: "karman" });
  });

  it("words of danger are told of at once, and never left looking sent", async () => {
    // the second check finds nothing: they go out, and the team is told
    expect(await ask({ content: "my dad hits me" })).toEqual({
      decision: "approved",
      unchecked: true,
      danger: true,
    });
    callOpenAIModerationMock.mockImplementation(down);
    const r = await ask({ content: "my dad hits me" });
    expect(r).toMatchObject({ decision: "rejected", danger: true });
    expect(r.decision === "rejected" && r.rejection_message).toContain("988");
  });
});
