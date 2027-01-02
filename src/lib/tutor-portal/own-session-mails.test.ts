// The page never says the family gets an email that would not go: not past the most we send in a day.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/integrations/resend/client", () => ({ EMAIL_ON: true }));
vi.mock("@/lib/mail/post", () => ({
  mailsOn: async () =>
    new Map(
      ["added", "canceled", "missed"].flatMap((w) => [
        [`student/own-${w}`, new Date()],
        [`parent/own-${w}`, new Date()],
      ])
    ),
}));

import { ownMailsFor } from "./own-session-mails";
import { MOST_A_DAY } from "./own-session-words";

const people = [
  { id: "leo", email: "leo@example.invalid" },
  { id: "priya", email: "priya@example.invalid" },
  { id: "dana", email: "dana@example.invalid" },
];
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const says = async (presses: number, weeks = 1, parents = ["dana"]) => {
  const own = Array.from({ length: presses }, (_, i) =>
    Array.from({ length: weeks }, (_, w) => ({
      id: `${i}-${w}`,
      tutor_user_id: "priya",
      student_user_id: "leo",
      created_at: ago(i + 1),
      canceled_at: null,
      no_show_at: null,
    }))
  ).flat();
  m.client = memorySupabase({
    tutor_own_sessions: own,
    users: people,
    parent_student_links: parents.map((id) => ({ parent_user_id: id, student_user_id: "leo" })),
    tutor_affiliate_redemptions: [],
  }).client;
  return ownMailsFor("priya", "leo");
};

it("says so once the day is full, for that kind of email only", async () => {
  const goes = { student: true, parents: "sent" };
  expect((await says(MOST_A_DAY - 1)).added).toEqual(goes);
  // a row of weeks is one press
  expect((await says(2, 30)).added).toEqual(goes);
  const full = await says(MOST_A_DAY);
  expect(full.added).toEqual({ student: false, parents: "off" });
  expect(full.canceled).toEqual(goes);
});

it("knows before a move whether any parents' address is saved", async () => {
  expect((await says(0)).moved).toEqual({ student: true, parents: "sent" });
  expect((await says(0, 1, [])).moved).toEqual({ student: true, parents: "none" });
  // the switches and the day's count are for the other emails
  expect((await says(MOST_A_DAY)).moved).toEqual({ student: true, parents: "sent" });
});
