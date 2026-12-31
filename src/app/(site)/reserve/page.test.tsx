import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  profile: vi.fn(),
  open: vi.fn(),
  first: vi.fn(),
  seat: vi.fn(),
  already: vi.fn(),
  paying: vi.fn(),
  form: vi.fn((_props: unknown) => null),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: mocks.auth }));
vi.mock("@/lib/reserve/buyer", () => ({ reserveProfile: mocks.profile }));
vi.mock("@/lib/reserve/hours-first", () => ({
  ownHoursFirst: mocks.first,
  seatHoursFirst: mocks.seat,
}));
vi.mock("@/lib/reserve/service", () => ({ openReservation: mocks.open }));
vi.mock("@/lib/reserve/already", () => ({
  seatAlready: mocks.already,
  parentPaying: mocks.paying,
}));
vi.mock("@/components/site/SitePage", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));
vi.mock("@/components/site/reserve/ReserveForm", () => ({ default: mocks.form }));
import { openPrograms } from "@/lib/reserve/programs";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import Page from "./page";

const ReservePage = (sat?: string) => Page({ searchParams: Promise.resolve({ sat }) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.first.mockResolvedValue(null);
  mocks.seat.mockResolvedValue(null);
  mocks.already.mockResolvedValue(null);
  mocks.paying.mockResolvedValue(null);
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
  // the last cohort's registration closes March 27, 2028, through midnight Central (CDT)
  vi.setSystemTime(new Date("2028-03-28T05:30:00Z"));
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
  vi.setSystemTime(new Date("2028-03-28T04:30:00Z"));
  mocks.profile.mockResolvedValue(family);
  mocks.open.mockResolvedValue(null);
  const html = renderToStaticMarkup(await ReservePage());
  expect(html).not.toContain("Registration is closed for now.");
  expect(mocks.open).toHaveBeenCalledWith("user_1");
});

it("shows a student their Private hours in place of the form, and only the way to use them", async () => {
  const first = {
    headline: "Use your private hours first",
    line: "4 left.",
    button: "Go",
    href: "/s",
  };
  mocks.first.mockResolvedValue(first);
  // an account not set up yet is asked too: a package can be bought before the questions
  for (const who of ["student", null]) {
    mocks.profile.mockResolvedValue({ ...family, who });
    const page = await ReservePage();
    expect(page.props).toEqual(first);
    expect(renderToStaticMarkup(page).match(/<a /g)).toHaveLength(1);
  }
  expect(mocks.open).not.toHaveBeenCalled();
});

it("opens the form for a parent, and when a student's hours cannot be read (payment is refused later)", async () => {
  mocks.open.mockResolvedValue(null);
  mocks.profile.mockResolvedValue(family);
  await ReservePage();
  expect(mocks.first).not.toHaveBeenCalled();
  mocks.profile.mockResolvedValue({ ...family, who: "student" });
  mocks.first.mockRejectedValue(new Error("Synthetic"));
  await ReservePage();
  expect(mocks.open).toHaveBeenCalledTimes(2);
});

it("tells a parent coming back to a seat that its student has hours to use first", async () => {
  mocks.profile.mockResolvedValue(family);
  mocks.open.mockResolvedValue({ id: "r1", filled_by: "parent", student_first_name: "Maya" });
  mocks.seat.mockResolvedValue({ line: "Maya has 4 left." });
  renderToStaticMarkup(await ReservePage());
  expect(mocks.form.mock.calls[0][0]).toMatchObject({ open: { wait: "Maya has 4 left." } });
});

it("tells a student who holds a seat, and a tutor, that there is nothing to reserve", async () => {
  mocks.already.mockResolvedValue(RESERVE.have);
  mocks.profile.mockResolvedValue({ ...family, who: "student" });
  expect((await ReservePage()).props).toMatchObject({ headline: RESERVE.have.headline });
  mocks.profile.mockResolvedValue({ ...family, who: null, staff: true });
  expect((await ReservePage()).props).toMatchObject({ headline: RESERVE.staff.headline });
  expect(mocks.open).not.toHaveBeenCalled();
});

it("says over a parent's form that a seat's bank payment is on its way, and still opens it", async () => {
  mocks.profile.mockResolvedValue(family);
  mocks.open.mockResolvedValue(null);
  mocks.paying.mockResolvedValue("On its way.");
  renderToStaticMarkup(await ReservePage());
  expect(mocks.form.mock.calls[0][0]).toMatchObject({ note: "On its way.", open: null });
});

it("opens on the SAT picked on Pricing, through making an account, and only one on sale", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-30T18:00:00Z"));
  mocks.open.mockResolvedValue(null);
  mocks.profile.mockResolvedValue(family);
  const [, second] = openPrograms(new Date());
  renderToStaticMarkup(await ReservePage(second.id));
  expect(mocks.form.mock.calls[0][0]).toMatchObject({ picked: second.id });
  renderToStaticMarkup(await ReservePage("gone"));
  expect(mocks.form.mock.calls[1][0]).toMatchObject({ picked: undefined });
  mocks.profile.mockResolvedValue(null);
  mocks.auth.mockResolvedValue({ userId: null });
  await expect(ReservePage(second.id)).rejects.toThrow(
    `redirect_url=${encodeURIComponent(`/reserve?sat=${second.id}`)}`
  );
});
