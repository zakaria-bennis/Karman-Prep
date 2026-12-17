// The Inspector's image replacement takes only what a new question image takes (question-image.ts):
// an SVG, or a file with no type, is refused before the question is read or anything is uploaded.
import { describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ reads: 0, uploads: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "admin_clerk" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ requireRole: async () => true }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      m.reads++;
      throw new Error("no read is expected");
    },
  }),
}));
vi.mock("@/lib/supabase/queries/quiz", async (real) => ({
  ...(await real<typeof import("@/lib/supabase/queries/quiz")>()),
  uploadQuestionImage: async () => {
    m.uploads++;
    return { publicUrl: "https://example.invalid/x.png" };
  },
}));

import { actionReplaceInspectedQuestionImage } from "./inspector-actions";

const ID = "55555555-5555-4555-8555-555555555555";
const form = (file: File) => {
  const data = new FormData();
  data.set("image", file);
  return data;
};

describe("replacing a question's image in the Inspector", () => {
  it.each([
    ["an SVG", new File(["<svg/>"], "x.svg", { type: "image/svg+xml" })],
    ["a file with no type", new File(["x"], "x", { type: "" })],
    ["an HTML page", new File(["<p>"], "x.html", { type: "text/html" })],
  ])("refuses %s before reading or uploading", async (_name, file) => {
    m.reads = 0;
    m.uploads = 0;
    await expect(actionReplaceInspectedQuestionImage(ID, form(file), null)).rejects.toThrow(
      "Use a PNG, JPEG, GIF or WebP image"
    );
    expect(m.reads).toBe(0);
    expect(m.uploads).toBe(0);
  });

  it("refuses a file over 10 MB", async () => {
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.png", { type: "image/png" });
    await expect(actionReplaceInspectedQuestionImage(ID, form(big), null)).rejects.toThrow(
      "Images must be 10 MB or smaller"
    );
    expect(m.uploads).toBe(0);
  });
});
