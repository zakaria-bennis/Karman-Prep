// What a student is charged for, and what is paid for: two counts, and the second is never given back.
import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
const sent = vi.hoisted(() => ({ mails: [] as { text: string }[], db: null as unknown }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => sent.db }));
vi.mock("@/lib/integrations/resend/client", () => ({ resend: {}, FROM: "x@example.com" }));
vi.mock("@/lib/integrations/resend/send-checked-email", () => ({
  sendCheckedEmail: async (_: unknown, mail: { text: string }) => void sent.mails.push(mail),
}));
import { ALERTS_A_DAY, alertUrgent } from "@/lib/chat-assistant/alert";
import { takePaid } from "./limit";

let next = 1;
/** The table numbers its own rows. */
function counted() {
  const db = memorySupabase({ question_ask_log: [] });
  const from = db.client.from.bind(db.client);
  db.client.from = ((table: string) => {
    const q = from(table as never) as unknown as { insert: (row: object) => unknown };
    const insert = q.insert.bind(q);
    q.insert = (row) => insert({ id: next++, ...row });
    return q;
  }) as never;
  return db.client as unknown as SupabaseClient;
}

describe("takePaid", () => {
  it("lets a photo be turned and sent again, and stops one sent again and again", async () => {
    const db = counted();
    let paid = 0;
    for (let i = 0; i < 40; i++) {
      const taken = await takePaid("work:s", 3, new Date(), db);
      if (!taken.ok) {
        expect(taken.why).toBe("limit");
        break;
      }
      paid++;
      await taken.giveBack();
    }
    expect(paid).toBe(9);
    expect((await takePaid("work:other", 3, new Date(), db)).ok).toBe(true);
  });

  it("charges the student for what they got, as before", async () => {
    const db = counted();
    const all = [];
    for (let i = 0; i < 4; i++) all.push((await takePaid("s", 3, new Date(), db)).ok);
    expect(all).toEqual([true, true, true, false]);
  });
});

describe("the email that a student may be in danger", () => {
  it("goes at once, a few times a day for one student, and never holds back another's", async () => {
    vi.stubEnv("MODERATION_ALERT_EMAIL", "team@example.com");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    sent.db = counted();
    for (let i = 0; i < 20; i++) await alertUrgent("one", ["words"]);
    expect(sent.mails).toHaveLength(ALERTS_A_DAY);
    expect(sent.mails[0].text).toBe("words");
    expect(sent.mails[ALERTS_A_DAY - 1].text).toContain("look at their account now");
    await alertUrgent("two", ["words"]);
    expect(sent.mails).toHaveLength(ALERTS_A_DAY + 1);
  });

  it("goes when the count cannot be read", async () => {
    vi.stubEnv("MODERATION_ALERT_EMAIL", "team@example.com");
    vi.spyOn(console, "error").mockImplementation(() => {});
    sent.mails = [];
    sent.db = {
      from: () => {
        throw new Error("down");
      },
    };
    for (let i = 0; i < 8; i++) await alertUrgent("one", ["words"]);
    expect(sent.mails).toHaveLength(8);
  });
});
