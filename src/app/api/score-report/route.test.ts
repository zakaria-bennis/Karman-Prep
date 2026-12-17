// After the plan, the claim window admits only the report after the test (review of PR 544).
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  owner: vi.fn(),
  save: vi.fn(async () => ({ ok: true, report: { id: "r1" } })),
}));
vi.mock("@/lib/score-reports/store", () => ({ ownerFor: m.owner, saveReport: m.save }));
vi.mock("@/lib/scholarship/pdf-read", () => ({ looksLikePdf: () => true }));

import { POST } from "./route";

const post = (kind: "before" | "after") => {
  const form = new FormData();
  form.set("kind", kind);
  form.set("file", new File([new Uint8Array([37, 80, 68, 70])], "report.pdf"));
  return POST({ formData: async () => form } as never);
};
const owner = (afterOnly: boolean) => ({
  ok: true,
  owner: {
    studentClerkId: "kid",
    reservationId: null,
    seatIds: [],
    firstName: null,
    lastName: null,
    declaredTotal: null,
    uploadedBy: "kid",
    ...(afterOnly ? { afterOnly: true } : {}),
  },
});

describe("POST /api/score-report after the plan", () => {
  beforeEach(() => m.save.mockClear());

  it("refuses a starting report when only the claim window admits the student", async () => {
    m.owner.mockResolvedValue(owner(true));
    const res = await post("before");
    expect(res.status).toBe(403);
    expect(m.save).not.toHaveBeenCalled();
  });

  it("takes the report after the test", async () => {
    m.owner.mockResolvedValue(owner(true));
    expect((await post("after")).status).toBe(200);
    expect(m.save).toHaveBeenCalledOnce();
  });

  it("still takes a starting report on a live plan", async () => {
    m.owner.mockResolvedValue(owner(false));
    expect((await post("before")).status).toBe(200);
  });

  it("answers 403 when no plan and no claim window admit the student", async () => {
    m.owner.mockResolvedValue({ ok: false, error: "plan" });
    expect((await post("after")).status).toBe(403);
  });
});
