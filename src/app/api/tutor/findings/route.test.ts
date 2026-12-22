// The findings are read only for the tutor's own students and classes: anyone else's id is left out
// of the answer, never read.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const CLASS = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: vi.fn(),
  teachable: vi.fn(async (_: unknown, ids: string[]) => ids.filter((id) => id === "mine")),
  leadsClass: vi.fn(async (_: unknown, id: string) => id === CLASS),
}));
vi.mock("@/lib/tutor-portal/load", () => ({
  people: vi.fn(async (ids: string[]) =>
    ids.map((id) => ({ id: `u-${id}`, clerk_id: id, first_name: "Ana", last_name: null }))
  ),
}));
vi.mock("@/lib/tutor-portal/findings-server", () => ({
  loadFindings: vi.fn(async () => ({ teach: [], habits: [], answers: 0 })),
  loadClassFindings: vi.fn(async () => []),
}));

import { tutorCaller } from "@/lib/tutor-portal/access";
import { loadClassFindings, loadFindings } from "@/lib/tutor-portal/findings-server";
import { GET } from "./route";

const ask = (q: string) => GET(new NextRequest(`http://localhost/api/tutor/findings?${q}`));
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(tutorCaller).mockResolvedValue({ clerkId: "t", userId: "t" } as never);
});

describe("GET /api/tutor/findings", () => {
  it("answers no one who is not a tutor", async () => {
    vi.mocked(tutorCaller).mockResolvedValue(null as never);
    expect((await ask("students=mine")).status).toBe(401);
    expect(loadFindings).not.toHaveBeenCalled();
  });

  it("reads only the tutor's own students and classes", async () => {
    const r = await ask(`students=mine,theirs&classes=${CLASS},${OTHER}`);
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(Object.keys(body.students)).toEqual(["mine"]);
    expect(Object.keys(body.classes)).toEqual([CLASS]);
    expect(loadFindings).toHaveBeenCalledTimes(1);
    expect(loadClassFindings).toHaveBeenCalledTimes(1);
  });

  it("refuses ids that are not ids, and too many", async () => {
    expect((await ask("classes=nope")).status).toBe(400);
    expect((await ask(`students=${Array(13).fill("a").join(",")}`)).status).toBe(400);
  });
});
