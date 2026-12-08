import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  profile: vi.fn(),
  open: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: mocks.auth }));
vi.mock("@/lib/reserve/buyer", () => ({ reserveProfile: mocks.profile }));
vi.mock("@/lib/reserve/service", () => ({ openReservation: mocks.open }));
vi.mock("@/components/site/SitePage", () => ({ default: () => null }));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));
vi.mock("@/components/site/reserve/ReserveForm", () => ({ default: () => null }));
import ReservePage from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

it("sends a visitor who is not signed in to Get started, and back here after", async () => {
  mocks.profile.mockResolvedValue(null);
  mocks.auth.mockResolvedValue({ userId: null });
  await expect(ReservePage()).rejects.toThrow("redirect:/auth/sign-up?redirect_url=%2Freserve");
  expect(mocks.open).not.toHaveBeenCalled();
});

it("does not send a signed-in account with no email to Get started, which would loop", async () => {
  mocks.profile.mockResolvedValue(null);
  mocks.auth.mockResolvedValue({ userId: "user_no_email" });
  await expect(ReservePage()).rejects.toThrow("the signed-in account has no email");
  expect(mocks.redirect).not.toHaveBeenCalled();
  expect(mocks.open).not.toHaveBeenCalled();
  expect(console.error).toHaveBeenCalledTimes(1);
});

it("shows the form to a signed-in account with an email", async () => {
  mocks.profile.mockResolvedValue({
    clerkId: "user_1",
    email: "family@example.com",
    who: "parent",
    firstName: "Sam",
    fullName: "Sam Lee",
    satDate: "",
    goal: "",
  });
  mocks.open.mockResolvedValue(null);
  const page = await ReservePage();
  expect(page).toBeTruthy();
  expect(mocks.redirect).not.toHaveBeenCalled();
  expect(mocks.open).toHaveBeenCalledWith("user_1");
});
