// An outside tutor's move: who in the family is emailed, and what the tutor is told. Made-up people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  client: null as unknown,
  send: vi.fn(),
  linked: [] as string[],
  ok: true,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/mail/send", () => ({ sendMail: h.send }));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: async () => ({ ok: h.ok }) }));
vi.mock("@/lib/reserve/notify", () => ({ appUrl: () => "https://karmanprep.com" }));
vi.mock("@/lib/bookings/emails", () => ({
  fullName: (u: { first_name: string }) => u.first_name,
  loadBookingPeople: async () => ({
    student: { first_name: "Leo", email: "leo@example.invalid" },
    tutor: { first_name: "Priya" },
    parentEmails: h.linked,
  }),
}));

import { tellMoved } from "./own-session-told";

const saved = (parent_email: string | null) => {
  h.client = memorySupabase({
    tutor_affiliate_redemptions: [{ student_user_id: "s1", removed_at: null, parent_email }],
  }).client;
};
const tell = () =>
  tellMoved({
    tutor: { userId: "t1", zone: "America/Chicago", email: "priya@example.invalid" },
    studentUserId: "s1",
    sessionId: "o1",
    from: "2027-01-04T22:00:00Z",
    to: "2027-01-05T23:00:00Z",
    minutes: 60,
    moved: 1,
    joinUrl: null,
  });

beforeEach(() => {
  vi.clearAllMocks();
  h.send.mockResolvedValue(true);
  h.linked = [];
  h.ok = true;
  saved("dana@example.invalid");
});

describe("telling the family about a move", () => {
  it("emails the student and the parents, each once, with replies to the tutor", async () => {
    h.linked = ["Dana@example.invalid"];
    expect(await tell()).toEqual({ student: true, parents: "sent" });
    expect(h.send.mock.calls.map((c) => c[0])).toEqual([
      "leo@example.invalid",
      "dana@example.invalid",
    ]);
    expect(h.send.mock.calls[1][2]).toMatchObject({ replyTo: "priya@example.invalid" });
    expect(h.send.mock.calls[1][1].subject).toBe(
      "Leo's session has a new time: Tuesday, January 5"
    );
  });

  it("says so when no parents' address is saved", async () => {
    saved(null);
    expect(await tell()).toEqual({ student: true, parents: "none" });
  });

  it("never says someone was told who was not", async () => {
    h.send.mockResolvedValue(false);
    expect(await tell()).toEqual({ student: false, parents: "failed" });
    h.send.mockRejectedValue(new Error("refused"));
    expect(await tell()).toEqual({ student: false, parents: "failed" });
    h.ok = false;
    expect(await tell()).toEqual({ student: false, parents: "failed" });
  });
});
