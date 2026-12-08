import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  open: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: mocks.auth }));
vi.mock("@/lib/reserve/service", () => ({ openReservation: mocks.open }));
vi.mock("@/components/site/SitePage", () => ({ default: () => null }));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));
vi.mock("@/components/site/reserve/ReserveForm", () => ({ default: () => null }));
import ReservePage from "./page";

beforeEach(() => {
  vi.clearAllMocks();
});

it("sends a visitor who is not signed in to Get started, and back here after", async () => {
  mocks.auth.mockResolvedValue({ userId: null });
  await expect(ReservePage()).rejects.toThrow("redirect:/auth/sign-up?redirect_url=%2Freserve");
  expect(mocks.open).not.toHaveBeenCalled();
});
