// The scholarship's upload: a request of its own, taken only from our pages, from the student themselves,
// with every field and a PDF. Invented numbers only.
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ who: vi.fn(), limit: vi.fn(), submit: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/portal/own-student", () => ({ ownStudent: m.who }));
vi.mock("@/lib/security/rate-limit", () => ({ withinLimit: m.limit }));
vi.mock("@/lib/scholarship/service", () => ({
  ScholarshipError: class extends Error {},
  submitClaim: m.submit,
}));

import { ScholarshipError } from "@/lib/scholarship/service";
import { POST } from "./route";

const COHORT = "11111111-1111-4111-8111-111111111111";
const send = (over: Record<string, string | File | null> = {}, origin = "https://karman.test") => {
  const form = new FormData();
  const all = {
    cohortId: COHORT,
    declaredTotalScore: "1400",
    declaredTestDate: "2026-10-03",
    confirm: "on",
    report: new File(["%PDF-1.7"], "report.pdf", { type: "application/pdf" }),
    ...over,
  };
  for (const [k, v] of Object.entries(all)) if (v !== null) form.set(k, v);
  return POST(
    new Request("https://karman.test/api/scholarship", {
      method: "POST",
      headers: { origin, host: "karman.test" },
      body: form,
    })
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  m.who.mockResolvedValue({ ok: true, student: { id: "u", clerkId: "c-leo" } });
  m.limit.mockResolvedValue(true);
  m.submit.mockResolvedValue({});
});

it("keeps the report under the signed-in student", async () => {
  expect(await (await send()).json()).toEqual({ ok: true });
  expect(m.submit).toHaveBeenCalledWith(
    expect.objectContaining({
      clerkId: "c-leo",
      cohortId: COHORT,
      declaredTotalScore: 1400,
      fileName: "report.pdf",
    })
  );
});

it("refuses other sites, strangers, a stream of files and a form that is not whole", async () => {
  expect((await send({}, "https://elsewhere.test")).status).toBe(403);
  m.who.mockResolvedValueOnce({ ok: false, error: "Sign in again to make changes." });
  expect((await send()).status).toBe(401);
  m.limit.mockResolvedValueOnce(false);
  expect((await send()).status).toBe(429);
  const unfit: Record<string, string | File | null>[] = [
    { report: null },
    { report: new File(["x"], "photo.png", { type: "image/png" }) },
    { declaredTotalScore: "1405" },
    { confirm: null },
  ];
  for (const bad of unfit) {
    const res = await send(bad);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBeTruthy();
  }
  expect(m.submit).not.toHaveBeenCalled();
});

it("says the scholarship's own reason, and never an inner error", async () => {
  m.submit.mockRejectedValueOnce(new ScholarshipError("That file isn't a PDF."));
  expect((await (await send()).json()).error).toBe("That file isn't a PDF.");
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  m.submit.mockRejectedValueOnce(new Error("bucket secret"));
  const res = await send();
  expect(res.status).toBe(500);
  expect(JSON.stringify(await res.json())).not.toContain("secret");
});
