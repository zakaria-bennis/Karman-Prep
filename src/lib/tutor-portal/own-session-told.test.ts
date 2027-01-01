// An outside tutor's move: who in the family is emailed, and what the tutor is told. Made-up people.
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  client: null as unknown,
  send: vi.fn(),
  linked: [] as string[],
  zone: null as string | null,
  named: true,
  ok: true,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/mail/send", () => ({ sendMail: h.send }));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: async () => ({ ok: h.ok }) }));
vi.mock("@/lib/reserve/notify", () => ({ appUrl: () => "https://karmanprep.com" }));
vi.mock("@/lib/bookings/emails", () => ({
  loadBookingPeople: async () => ({
    student: {
      first_name: h.named ? "Leo" : null,
      email: "leo@example.invalid",
      time_zone: "America/New_York",
    },
    tutor: { first_name: h.named ? "Priya" : null, email: "priya@example.invalid" },
    parentEmails: h.linked,
    parentZones: { "Dana@example.invalid": h.zone },
  }),
}));

import { tellMoved } from "./own-session-told";

const saved = (parent_email: string | null) => {
  h.client = memorySupabase({
    tutor_affiliate_redemptions: [{ student_user_id: "s1", removed_at: null, parent_email }],
    mail_log: [],
  }).client;
};
const tell = () =>
  tellMoved({
    tutor: { userId: "t1", zone: "America/Chicago", email: "priya@example.invalid" },
    studentUserId: "s1",
    sessionIds: ["o1", "o2"],
    from: "2027-01-04T22:00:00Z",
    to: "2027-01-05T23:00:00Z",
    minutes: 60,
    joinUrl: null,
  });

beforeEach(() => {
  vi.clearAllMocks();
  h.send.mockResolvedValue(true);
  h.linked = [];
  h.zone = null;
  h.named = true;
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

  it("calls people with no name on file their student and their tutor", async () => {
    h.named = false;
    await tell();
    expect(h.send.mock.calls.map((c) => c[1].subject)).toEqual([
      "New time: Tuesday, January 5 with Your tutor",
      "Your student's session has a new time: Tuesday, January 5",
    ]);
  });

  it("says each one's own time, and names the zone only when theirs is not known", async () => {
    h.linked = ["Dana@example.invalid"];
    const times = () =>
      h.send.mock.calls.map((c) => (c[1] as { peek: string }).peek.replace(/\. It was .*/, ""));
    await tell();
    // Dana's own zone is not saved: Leo's, and it says which
    expect(times()).toEqual(["6:00 to 7:00 PM", "6:00 to 7:00 PM EST"]);
    h.send.mockClear();
    h.zone = "America/Los_Angeles";
    await tell();
    expect(times()).toEqual(["6:00 to 7:00 PM", "3:00 to 4:00 PM"]);
  });

  it("tells the same move again when it is made again: the provider drops a name used twice", async () => {
    await tell();
    await tell();
    const once = h.send.mock.calls.map((c) => (c[2] as { once: string }).once);
    expect(once).toHaveLength(4);
    expect(new Set(once).size).toBe(4);
  });

  it("says so when no parents' address is saved", async () => {
    saved(null);
    expect(await tell()).toEqual({ student: true, parents: "none" });
  });

  it("keeps which sessions they were told of, and nothing when no email went out", async () => {
    const kept = async () =>
      (await (h.client as SupabaseClient).from("mail_log").select("key, user_id")).data;
    h.send.mockResolvedValue(false);
    await tell();
    expect(await kept()).toEqual([]);
    h.send.mockResolvedValue(true);
    await tell();
    expect(await kept()).toEqual([
      { key: "own-moved:o1", user_id: "s1" },
      { key: "own-moved:o2", user_id: "s1" },
    ]);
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
