import { expect, it, vi } from "vitest";
import { fetchPlanFonts } from "./plan-fonts";

it("fetching the cards' faces ahead asks for both, and a failure is quiet", async () => {
  const load = vi.fn(() => Promise.reject(new Error("offline")));
  vi.stubGlobal("document", { fonts: { load } });
  fetchPlanFonts();
  await Promise.resolve();
  expect(load.mock.calls).toEqual([["italic 600 1em fraunces"], ["1em youngSerif"]]);
  vi.unstubAllGlobals();
});
