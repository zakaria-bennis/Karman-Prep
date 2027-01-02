// The words of the not-found page are drawn here only for the address the middleware named as unknown.
import { beforeEach, expect, it, vi } from "vitest";
import { LOST_HEADER } from "@/lib/routes/known";

const sent = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => sent.headers }));
vi.mock("../not-found", () => ({ default: () => null }));

import NotFound from "../not-found";
import Missing from "./page";

const at = (...missing: string[]) => Missing({ params: Promise.resolve({ missing }) });
beforeEach(() => {
  sent.headers = new Headers();
});

it("draws the words when the middleware named this very address", async () => {
  sent.headers.set(LOST_HEADER, "/pricing/x");
  expect((await at("pricing", "x"))?.type).toBe(NotFound);
});

it("gives the 404 itself otherwise, also when a visitor sent the note", async () => {
  await expect(at("pricing", "x")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  sent.headers.set(LOST_HEADER, "/somewhere");
  await expect(at("clerk_179")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
});
