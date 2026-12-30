// Applying to teach: what each call lets through. The database and the mail are stood in for.
import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  saveAbout: vi.fn(),
  isOpen: vi.fn(),
  uploadLink: vi.fn(),
  filesOf: vi.fn(),
  submit: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/apply/store", () => store);
const mail = vi.hoisted(() => ({ sendMail: vi.fn(), tellFounder: vi.fn() }));
vi.mock("@/lib/mail/send", () => ({ sendMail: mail.sendMail }));
vi.mock("@/lib/reserve/notify", () => ({
  appUrl: () => "https://karman.test",
  later: (work: () => Promise<unknown>) => work(),
  referenceOf: (id: string) => id.slice(0, 8).toUpperCase(),
  tellFounder: mail.tellFounder,
}));
const limit = vi.hoisted(() => ({ within: vi.fn(), take: vi.fn() }));
vi.mock("@/lib/question-ask/limit", () => ({ takeAsk: limit.take }));
vi.mock("@/lib/security/rate-limit", () => ({
  actionIp: async () => "ip",
  withinLimit: limit.within,
}));

import { applicationUpload, sendApplication, startApplication } from "./actions";

const own = {
  id: "45b38c27-511e-4fc5-93ca-235f0a75bba9",
  key: "63316f65-75f0-40ee-a7c9-36cc22a746ea",
};
const about = { name: "Dana Reyes", email: "dana@example.org", phone: "", adult: "yes" };
const teaching = {
  occupation: "PhD student",
  subjects: "Both",
  score: "1580",
  experience: "I taught algebra for two years.",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  limit.within.mockResolvedValue(true);
  limit.take.mockResolvedValue({ ok: true });
  store.saveAbout.mockResolvedValue(own);
  store.isOpen.mockResolvedValue(true);
  store.uploadLink.mockResolvedValue("https://files.test/x");
  store.filesOf.mockResolvedValue(new Set(["resume", "video"]));
  store.submit.mockResolvedValue({
    id: own.id,
    name: "Dana Reyes",
    email: "dana@example.org",
    phone: null,
    occupation: "PhD student",
    subjects: "Both",
    sat_score: 1580,
  });
  mail.sendMail.mockResolvedValue(true);
});

describe("the first step", () => {
  it("makes the application, and keeps to the one this browser began", async () => {
    expect(await startApplication(about, null)).toEqual({ ok: true, own });
    await startApplication(about, own);
    expect(store.saveAbout.mock.calls.map((c) => c[1])).toEqual([null, own]);
  });

  it("one address, or one connection, begins only so many in a day", async () => {
    for (const key of ["apply:dana@example.org", "apply-from:"]) {
      limit.take.mockImplementation(async (k: string) =>
        k.startsWith(key) ? { ok: false, why: "limit" } : { ok: true }
      );
      expect(await startApplication(about, null)).toEqual({ ok: false, error: "many" });
    }
    expect(store.saveAbout).not.toHaveBeenCalled();
    limit.take.mockResolvedValue({ ok: false, why: "error" });
    expect(await startApplication(about, null)).toEqual({ ok: true, own });
  });

  it("says what to fix, and saves nothing for a bot, a flood or a bad answer", async () => {
    expect(await startApplication({ ...about, email: "dana" })).toMatchObject({
      ok: false,
      fields: { email: expect.any(String) },
    });
    expect(await startApplication({ ...about, website: "x" })).toEqual({
      ok: false,
      error: "server",
    });
    limit.within.mockResolvedValue(false);
    expect(await startApplication(about)).toEqual({ ok: false, error: "many" });
    expect(store.saveAbout).not.toHaveBeenCalled();
  });
});

describe("a file", () => {
  const video = { kind: "video" as const, size: 1000, type: "video/mp4" };

  it("gets a place to go while the application is open", async () => {
    expect(await applicationUpload(own, video)).toEqual({ ok: true, url: "https://files.test/x" });
    store.isOpen.mockResolvedValue(false);
    expect(await applicationUpload(own, video)).toEqual({ ok: false, error: "gone" });
  });

  it("is refused by its kind and size before any link is made", async () => {
    expect(await applicationUpload(own, { ...video, type: "text/html" })).toMatchObject({
      fields: { video: expect.any(String) },
    });
    expect(await applicationUpload(own, { ...video, size: 60_000_000 })).toMatchObject({
      fields: { video: expect.any(String) },
    });
    expect(store.uploadLink).not.toHaveBeenCalled();
  });
});

describe("sending it", () => {
  it("is refused without the video: it is required", async () => {
    store.filesOf.mockResolvedValue(new Set(["resume"]));
    const r = await sendApplication(own, teaching, null);
    expect(r).toEqual({ ok: false, fields: { video: expect.any(String) } });
    expect(store.submit).not.toHaveBeenCalled();
  });

  it("tells the founder and the applicant once", async () => {
    expect(await sendApplication(own, teaching, 61.6)).toEqual({ ok: true, reference: "45B38C27" });
    expect(store.submit).toHaveBeenCalledWith(own, expect.objectContaining({ score: 1580 }), 62);
    expect(mail.tellFounder.mock.calls[0][1].join("\n")).toContain(
      `https://karman.test/admin/applications/${own.id}`
    );
    expect(mail.sendMail.mock.calls[0][0]).toBe("dana@example.org");
    // a second press finds it already sent
    store.submit.mockResolvedValue(null);
    expect(await sendApplication(own, teaching, 61)).toEqual({ ok: false, error: "gone" });
    expect(mail.sendMail).toHaveBeenCalledTimes(1);
  });

  it("still counts as sent when the confirmation email fails", async () => {
    mail.sendMail.mockRejectedValue(new Error("mail is down"));
    expect(await sendApplication(own, teaching, null)).toMatchObject({ ok: true });
  });
});
