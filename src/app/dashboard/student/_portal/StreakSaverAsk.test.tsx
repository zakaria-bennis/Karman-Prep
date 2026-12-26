// @vitest-environment jsdom
// The streak saver's question never comes up over the first tour (2026-12-25): it waits until the tour is over.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("./portalData", () => ({ usePortalData: () => ({}), useStreak: () => 4 }));
vi.mock("./play/readPlay", () => ({
  readPlay: async () => ({ ok: true, value: { day: "2026-12-24", held: 2 } }),
}));
vi.mock("@/app/learn/play-actions", () => ({ actionSpendSaver: vi.fn() }));
vi.mock("./flame/StreakFlame", () => ({ StreakFlame: () => null }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));
vi.mock("@/lib/painting/motion", async (actual) => ({
  ...(await actual<typeof import("@/lib/painting/motion")>()),
  prefersStill: () => true,
}));

import { StreakSaverAsk } from "./StreakSaverAsk";
import { markTourDone, restartTour } from "./tour/tourStore";

afterEach(cleanup);
const asks = () => screen.queryByRole("dialog", { name: "Keep your streak?" });

it("waits for a new student's tour", async () => {
  restartTour();
  await act(async () => void render(<StreakSaverAsk tours />));
  expect(asks()).toBeNull();
  act(() => markTourDone());
  expect(asks()).toBeTruthy();
});

it("asks at once a student who gets no tour", async () => {
  restartTour();
  await act(async () => void render(<StreakSaverAsk />));
  expect(asks()).toBeTruthy();
});
