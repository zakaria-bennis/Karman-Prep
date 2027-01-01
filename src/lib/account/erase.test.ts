import { beforeEach, describe, expect, it, vi } from "vitest";

const said: string[] = [];
const told: string[] = [];
let rpcError: Record<string, { message: string } | null> = {};
let signIn: unknown = null;
let reports: { id: string; storage_path: string; student_clerk_id: string }[] = [];
let photos: Record<string, { name: string }[][]> = {};
let removeError: { message: string } | null = null;
let schedules: { status: string }[] = [];
/** The Stripe customers whose payments go on. */
let charging: string[] = [];
/** Seats that name them as a parent: by account, and by the email typed. */
let named: { stripe_customer_id: string }[] = [];
let typed: { stripe_customer_id: string }[] = [];
let pattern = "";

const from: number[] = [];
const rowsOf: Record<string, unknown[]> = {};
const db = {
  rpc: async (fn: string, a: { p_check: boolean }) => {
    said.push((fn === "erase_staff" ? "staff " : "") + (a.p_check ? "check" : "rows"));
    return { error: rpcError[a.p_check ? "check" : "rows"] ?? null };
  },
  from: (table: string) => ({
    update: (row: object) => ({
      eq: async () => {
        if (table === "guarantee_claims") said.push(`${table}: ${JSON.stringify(row)}`);
        return { error: null };
      },
    }),
    select: () => ({
      contains: () =>
        Object.assign(Promise.resolve({ data: named, error: null }), {
          is: async () => ({ data: [], error: null }),
        }),
      ilike: async (_: string, p: string) => ((pattern = p), { data: typed, error: null }),
      eq: () =>
        table.endsWith("_messages")
          ? {
              neq: () => ({
                order: () => ({ range: async () => ({ data: rowsOf[table] ?? [], error: null }) }),
              }),
            }
          : Object.assign(
              Promise.resolve({
                data: table === "score_reports" ? reports : (rowsOf[table] ?? []),
                error: null,
              }),
              { maybeSingle: async () => ({ data: rowsOf.users?.[0] ?? null, error: null }) }
            ),
    }),
  }),
  storage: {
    from: (bucket: string) => ({
      list: async (folder: string, { offset }: { offset: number }) => (
        from.push(offset),
        { data: photos[folder]?.shift() ?? [], error: null }
      ),
      remove: async (paths: string[]) => {
        said.push(`${bucket}: ${paths.join(" ")}`);
        return { error: removeError };
      },
    }),
  },
};
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => db }));
vi.mock("./deleted-told", () => ({
  whoToTell: async () => (told.push("read"), null),
  tellDeleted: async () => void told.push(`told after ${said.at(-1)}`),
}));
vi.mock("@/lib/apply/store", () => ({
  removeFilesOfTutor: async (id: string, email: string) => {
    said.push(`application: ${id} ${email}`);
    if (removeError) throw new Error(removeError.message);
  },
}));
vi.mock("@/lib/recordings/erase", () => ({
  removeRecordings: async (_: unknown, id: string) => said.push(`recordings: ${id}`),
}));
vi.mock("@/lib/score-reports/store", () => ({ BUCKET: "score-reports" }));
vi.mock("@/lib/scholarship/storage", () => ({
  getPrivateFileStore: () => ({ delete: async (k: string) => said.push(`claim: ${k}`) }),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  findCustomer: async () => ({ id: "cus_1" }),
  stripe: {
    subscriptions: { list: async () => ({ data: [] }) },
    subscriptionSchedules: {
      list: async ({ customer }: { customer: string }) => ({
        data: charging.includes(customer) ? [{ status: "active" }] : schedules,
      }),
    },
  },
}));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({
    users: {
      deleteUser: async () => {
        said.push("sign-in");
        if (signIn) throw signIn;
      },
    },
  }),
}));

vi.mock("@/lib/tutor-calendar/connection", () => ({
  disconnectCalendar: async () => said.push("calendar"),
}));
vi.mock("@/lib/tutor-calendar/sign-in", () => ({ offeredCalendars: () => ["google"] }));
vi.mock("@/lib/tutor-calendar/sync", () => ({
  syncTutorCalendar: async () => said.push("calendar out"),
}));

import { pictureFolder } from "@/lib/chat/own-picture";
import { CannotErase, erasePerson } from "./erase";

beforeEach(() => {
  said.length = 0;
  rpcError = {};
  signIn = null;
  removeError = null;
  told.length = 0;
  from.length = 0;
  rowsOf.chat_messages = [];
  schedules = [];
  charging = [];
  named = [];
  typed = [];
  reports = ["a.pdf", "deleted", "deleted/r3"].map((storage_path, i) => ({
    id: `r${i + 1}`,
    storage_path,
    student_clerk_id: "user_1",
  }));
  photos = { user_1: [[{ name: "1.png" }]], [pictureFolder("user_1")]: [[{ name: "2.png" }]] };
  rowsOf.users = [{ clerk_id: "user_1", email: "a_b@example.com" }];
  rowsOf.guarantee_claims = [{ status: "approved" }];
  rowsOf.scholarship_claims = [{ report_storage_driver: "r2", report_storage_key: "k" }];
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
});

describe("erasePerson", () => {
  it("asks first, then files, then rows, then the sign-in", async () => {
    expect(await erasePerson("u")).toEqual({ signInGone: true });
    expect(said).toEqual([
      "check",
      // before the files: should it be refused, nothing is lost yet
      `guarantee_claims: {"reason":"deleted","standing":{}}`,
      "recordings: u",
      "score-reports: a.pdf",
      "claim: k",
      `chat-media: ${pictureFolder("user_1")}/2.png`,
      "chat-media: user_1/1.png",
      "rows",
      "sign-in",
    ]);
    // who to tell is read before the rows go, and told after
    expect(told).toEqual(["read", "told after rows"]);
  });

  it("a tutor's own rows go another way, with what they had as a student; a photo a student still sees stays", async () => {
    rowsOf.users = [{ clerk_id: "user_1", role: "tutor", email: "theo@example.com" }];
    rowsOf.chat_messages = [{ media_urls: ["user_1/1.png"] }];
    photos.user_1 = [[{ name: "1.png" }, { name: "3.png" }], [{ name: "4.png" }]];
    expect(await erasePerson("u")).toEqual({ signInGone: true });
    expect(said).toEqual([
      "staff check",
      "calendar",
      "calendar out",
      `guarantee_claims: {"reason":"deleted","standing":{}}`,
      "application: u theo@example.com",
      "recordings: u",
      "score-reports: a.pdf",
      "claim: k",
      "staff rows",
      `chat-media: ${pictureFolder("user_1")}/2.png`,
      "chat-media: user_1/3.png",
      "chat-media: user_1/4.png",
      "sign-in",
    ]);
    // each page is read past the ones that stay
    expect(from).toEqual([0, 0, 0, 1, 1]);
  });

  it("a tutor stays while their own calendar has not let go, and the next press finishes", async () => {
    rowsOf.users = [{ clerk_id: "user_1", role: "tutor", email: "theo@example.com" }];
    rowsOf.tutor_calendars = [{ id: "cal" }];
    await expect(erasePerson("u")).rejects.toThrow(/did not let go/);
    expect(said).toEqual(["staff check", "calendar", "calendar out"]);
    rowsOf.tutor_calendars = [];
    expect(await erasePerson("u")).toEqual({ signInGone: true });
  });

  it("says in words what is still open in a tutor's pay, and deletes nothing", async () => {
    rowsOf.users = [{ clerk_id: "user_1", role: "tutor", email: "theo@example.com" }];
    for (const [code, words] of [
      ["pay", /still owed pay/],
      ["status", /status has not gone out/],
      ["missed", /student missed a session/],
      ["undecided", /waits on Today/],
    ] as const) {
      said.length = 0;
      rpcError = { check: { message: `erase_person: ${code}` } };
      await expect(erasePerson("u")).rejects.toThrow(words);
      expect(said).toEqual(["staff check"]);
    }
  });

  it("a tutor stays, and it is said, when a file of their application could not be deleted", async () => {
    rowsOf.users = [{ clerk_id: "user_1", role: "tutor", email: "theo@example.com" }];
    removeError = { message: "down" };
    vi.spyOn(console, "error").mockImplementation(() => {});
    const why = await erasePerson("u").catch((e: unknown) => e);
    expect(why).toBeInstanceOf(CannotErase);
    expect((why as Error).message).toMatch(/could not all be deleted/);
    expect(said).not.toContain("staff rows");
    expect(said).not.toContain("sign-in");
  });

  it("deletes nothing while a plan still charges, and says why", async () => {
    rpcError = { check: { message: "erase_person: plan" } };
    await expect(erasePerson("u")).rejects.toThrow(/still charges/);
    expect(said).toEqual(["check"]);
  });

  it("deletes nothing while a guarantee claim waits", async () => {
    rowsOf.guarantee_claims = [{ status: "submitted" }];
    await expect(erasePerson("u")).rejects.toThrow(/claim waiting/);
    expect(said).toEqual(["check"]);
  });

  it("asks Stripe about the Cohort's payments still to come", async () => {
    schedules = [{ status: "not_started" }];
    await expect(erasePerson("u")).rejects.toBeInstanceOf(CannotErase);
    expect(said).toEqual(["check"]);
    schedules = [{ status: "completed" }];
    await expect(erasePerson("u")).resolves.toEqual({ signInGone: true });
  });

  it("waits for the payments of a seat that names them as a parent, and says what to do", async () => {
    charging = ["cus_seat"];
    const seat = [{ stripe_customer_id: "cus_seat" }];
    for (const by of ["account", "email"]) {
      named = by === "account" ? seat : [];
      typed = by === "email" ? seat : [];
      said.length = 0;
      const refused = erasePerson("u");
      await expect(refused).rejects.toBeInstanceOf(CannotErase);
      await expect(refused).rejects.toThrow(/payments still to come.*stop the payments in Stripe/);
      expect(said).toEqual(["check"]);
    }
    expect(pattern).toBe("a\\_b@example.com");
    charging = [];
    await expect(erasePerson("u")).resolves.toEqual({ signInGone: true });
  });

  it("keeps the rows when a file could not be deleted, so it can be tried again", async () => {
    removeError = { message: "down" };
    await expect(erasePerson("u")).rejects.toThrow(/down/);
    expect(said).not.toContain("rows");
  });

  it("is finished when the sign-in is already gone, and says so when it is not", async () => {
    signIn = { status: 404 };
    expect(await erasePerson("u")).toEqual({ signInGone: true });
    signIn = { status: 500 };
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await erasePerson("u")).toEqual({ signInGone: false });
  });
});
