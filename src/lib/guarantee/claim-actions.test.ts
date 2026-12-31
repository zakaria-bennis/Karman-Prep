// Who may read a guarantee, send its claim and decide one.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  own: null as { id: string; clerkId: string } | null,
  admin: null as { clerkId: string } | null,
  load: vi.fn(),
  send: vi.fn(),
  decide: vi.fn(),
  finish: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/admin-guard", () => ({ adminOrNull: async () => m.admin }));
vi.mock("@/lib/portal/own-student", () => {
  const who = async () =>
    m.own ? { ok: true, student: m.own } : { ok: false, error: "Sign in again." };
  return { ownStudent: who, viewedStudent: who };
});
vi.mock("./claim-store", () => ({
  loadGuarantee: m.load,
  sendGuaranteeClaim: m.send,
  decideGuaranteeClaim: m.decide,
  finishGuaranteeClaim: m.finish,
}));
import {
  actionDecideGuaranteeClaim,
  actionFinishGuaranteeClaim,
  actionGuarantee,
  actionSendGuaranteeClaim,
} from "./claim-actions";

const ID = "00000000-0000-4000-8000-0000000000c1";
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(m, { own: { id: "u1", clerkId: "clerk_1" }, admin: { clerkId: "admin" } });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("a student", () => {
  it("reads their own standing, and is told when it could not be read", async () => {
    m.load.mockResolvedValueOnce({ plan: "cohort" });
    expect(await actionGuarantee({})).toEqual({ ok: true, view: { plan: "cohort" } });
    m.load.mockRejectedValueOnce(new Error("down"));
    expect(await actionGuarantee({})).toMatchObject({ ok: false });
    m.own = null;
    expect(await actionGuarantee({})).toMatchObject({ ok: false });
    expect(m.load).toHaveBeenCalledTimes(2);
  });

  it("sends only a well-formed claim, and hears why one was not saved", async () => {
    expect(await actionSendGuaranteeClaim({ reportId: "x" })).toMatchObject({ ok: false });
    expect(await actionSendGuaranteeClaim({ reportId: ID, result: "full" })).toMatchObject({
      ok: false,
    });
    expect(m.send).not.toHaveBeenCalled();
    m.send.mockResolvedValueOnce({ ok: false, why: "work" });
    expect(await actionSendGuaranteeClaim({ reportId: ID })).toEqual({ ok: false, why: "work" });
    m.send.mockResolvedValueOnce({ ok: false, why: "save" });
    expect(await actionSendGuaranteeClaim({ reportId: ID })).toHaveProperty("error");
    m.send.mockResolvedValueOnce({ ok: true });
    expect(await actionSendGuaranteeClaim({ reportId: ID })).toEqual({ ok: true });
  });
});

describe("the decision", () => {
  it("is an admin's, with a reason to refuse and a choice to approve", async () => {
    m.decide.mockResolvedValue({ ok: true });
    for (const bad of [
      { id: ID, decision: "refused", reason: "" },
      { id: ID, decision: "approved" },
      { id: ID, decision: "approved", remedy: "cash" },
    ])
      expect((await actionDecideGuaranteeClaim(bad)).ok).toBe(false);
    m.admin = null;
    const good = { id: ID, decision: "approved", remedy: "free" };
    expect((await actionDecideGuaranteeClaim(good)).ok).toBe(false);
    expect(m.decide).not.toHaveBeenCalled();
    m.admin = { clerkId: "admin" };
    expect(await actionDecideGuaranteeClaim(good)).toEqual({ ok: true });
    expect(m.decide).toHaveBeenCalledWith(good, "admin");
  });

  it("is finished by an admin only, for a claim that is named", async () => {
    m.finish.mockResolvedValue({ ok: true });
    expect((await actionFinishGuaranteeClaim({ id: "x" })).ok).toBe(false);
    m.admin = null;
    expect((await actionFinishGuaranteeClaim({ id: ID })).ok).toBe(false);
    expect(m.finish).not.toHaveBeenCalled();
    m.admin = { clerkId: "admin" };
    expect(await actionFinishGuaranteeClaim({ id: ID })).toEqual({ ok: true });
    expect(m.finish).toHaveBeenCalledWith(ID);
  });
});
