import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Subject } from "@/data/curriculum";

const mocks = vi.hoisted(() => ({
  safeAuth: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: mocks.safeAuth }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({ from: () => ({ upsert: mocks.upsert }) }),
}));

import { initUserProgress, markNodeComplete, markNodeInProgress } from "./actions";

beforeEach(() => {
  mocks.safeAuth.mockReset().mockResolvedValue({ userId: "user_1" });
  mocks.upsert.mockReset().mockResolvedValue({ error: null });
});

describe("learn node actions validate their inputs", () => {
  it("rejects an unknown subject before touching auth or the database", async () => {
    const bad = "science" as Subject;
    await expect(initUserProgress(bad)).rejects.toThrow();
    await expect(markNodeComplete("ma-01", bad)).rejects.toThrow();
    await expect(markNodeInProgress("ma-01", bad)).rejects.toThrow();
    expect(mocks.safeAuth).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("rejects a malformed node id", async () => {
    for (const nodeId of ["", "ma-1", "xx-01", "ma-01,rw-02", "ma-01 "]) {
      await expect(markNodeComplete(nodeId, "math")).rejects.toThrow();
      await expect(markNodeInProgress(nodeId, "math")).rejects.toThrow();
    }
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("accepts a real node id", async () => {
    await markNodeInProgress("ma-01", "math");
    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "user_1", node_id: "ma-01", status: "in_progress" })
    );
  });
});
