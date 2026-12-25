import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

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
vi.mock("@/components/site/SitePage", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));
vi.mock("@/components/site/reserve/ReserveForm", () => ({ default: () => null }));
import { RESERVE } from "@/lib/marketing/reserve-copy";
import ReservePage from "./page";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.useRealTimers());

const family = {
  clerkId: "user_1",
  email: "family@example.com",
  who: "parent",
  firstName: "Sam",
  fullName: "Sam Lee",
  satDate: "",
  goal: "",
};

it("sends a visitor who is not signed in to Get started, and back here after", async () => {
  mocks.profile.mockResolvedValue(null);
  mocks.auth.mockResolvedValue({ userId: null });
  await expect(ReservePage()).rejects.toThrow("redirect:/auth/sign-up?redirect_url=%2Freserve");
  expect(mocks.open).not.toHaveBeenCalled();
});

it("does not send a signed-in account with no email to Get started, which would loop", async () => {
  mocks.profile.mockResolvedValue(null);
  mocks.auth.mockResolvedValue({ userId: "user_no_email" });
  const page = await ReservePage();
  expect(page.props).toMatchObject({ headline: RESERVE.noEmail.headline });
  expect(mocks.redirect).not.toHaveBeenCalled();
  expect(mocks.open).not.toHaveBeenCalled();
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

it("says registration is closed, with only Book a call, once every cohort has closed", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // the June cohort's registration closes March 29, 2027, through midnight Central (CDT)
  vi.setSystemTime(new Date("2027-03-30T05:30:00Z"));
  mocks.profile.mockResolvedValue(family);
  const html = renderToStaticMarkup(await ReservePage());
  expect(html).toContain("Registration is closed for now.");
  expect(html).toContain("Every cohort has closed its registration.");
  expect(html).toMatch(/<a[^>]*href="\/call"[^>]*>.*Book a call/);
  expect(html).not.toContain("Not sure yet");
  expect(mocks.open).not.toHaveBeenCalled();
});

it("still shows the form at 23:30 Central on the last close day", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-03-30T04:30:00Z"));
  mocks.profile.mockResolvedValue(family);
  mocks.open.mockResolvedValue(null);
  const html = renderToStaticMarkup(await ReservePage());
  expect(html).not.toContain("Registration is closed for now.");
  expect(mocks.open).toHaveBeenCalledWith("user_1");
});
