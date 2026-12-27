import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";

const { state } = vi.hoisted(() => ({
  state: {
    user: "admin-1" as string | null,
    admin: true,
    imports: vi.fn(),
    pictures: vi.fn(),
  },
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: state.user }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ requireRole: async () => state.admin }));
vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: async () => ({
    env: { IMPORTS: { get: state.imports }, R2: { get: state.pictures } },
  }),
}));
vi.mock("@/lib/supabase/server", () => {
  const row = { data: { pdf_storage_path: "pdf-inbox/job/source.pdf" }, error: null };
  const query = {} as Record<string, () => unknown>;
  for (const step of ["select", "eq", "order", "limit"]) query[step] = () => query;
  query.maybeSingle = async () => row;
  return { createAdminClient: () => ({ from: () => query }) };
});

import { GET } from "./route";

const ask = () => GET(new Request("https://karmanprep.com/api/admin/source-pdf?file=a.pdf"));

beforeEach(() => {
  state.user = "admin-1";
  state.admin = true;
  state.imports.mockReset().mockResolvedValue({
    arrayBuffer: async () => new TextEncoder().encode("%PDF-made-up").buffer,
  });
  state.pictures.mockReset();
});

it("reads an import file from the private storage, never from the public picture storage", async () => {
  const res = await ask();
  expect(res.status).toBe(200);
  expect(await res.text()).toBe("%PDF-made-up");
  expect(state.imports).toHaveBeenCalledWith("pdf-inbox/job/source.pdf");
  expect(state.pictures).not.toHaveBeenCalled();
});

it("does not fall back to the public storage when the file is missing", async () => {
  state.imports.mockResolvedValue(null);
  expect((await ask()).status).toBe(502);
  expect(state.pictures).not.toHaveBeenCalled();
});

it("reads nothing for a visitor or for someone who is not an admin", async () => {
  state.user = null;
  expect((await ask()).status).toBe(401);
  state.user = "student-1";
  state.admin = false;
  expect((await ask()).status).toBe(403);
  expect(state.imports).not.toHaveBeenCalled();
});

it("has a storage of its own in the Worker's settings", () => {
  expect(readFileSync("wrangler.toml", "utf8")).toMatch(
    /binding = "IMPORTS"\nbucket_name = "karmanprep-imports"/
  );
});
