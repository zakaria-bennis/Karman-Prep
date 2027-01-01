import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { OpenProgram } from "@/lib/reserve/programs";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  profile: vi.fn(),
  open: vi.fn(),
  reserveForm: vi.fn((_: { programs: OpenProgram[] }) => null),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/live-words/load", () => ({ liveWords: async () => {} }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: mocks.auth }));
vi.mock("@/lib/reserve/buyer", () => ({ reserveProfile: mocks.profile }));
vi.mock("@/lib/reserve/service", () => ({ openReservation: mocks.open }));
vi.mock("@/components/site/reserve/ReserveForm", () => ({ default: mocks.reserveForm }));
vi.mock("@/components/site/SitePage", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));
vi.mock("@/components/site/display-font", () => ({ fraunces: { variable: "" } }));
// the drawn pieces have nothing to do with dates
vi.mock("@/components/site/program/PortalWeeks", () => ({ default: () => null }));
vi.mock("@/components/site/program/StartSwitch", () => ({ default: () => null }));
import ProgramPage from "./page";
import ReservePage from "../reserve/page";
import { faqItems } from "@/components/site/company/FaqSections";
import { pricingData } from "@/components/site/deal/pricing-data";
import { karmanFacts } from "@/lib/chat-assistant/facts";

beforeEach(() => vi.useFakeTimers({ toFake: ["Date"] }));
afterEach(() => vi.useRealTimers());

async function visit(at: string) {
  vi.setSystemTime(new Date(at));
  const html = renderToStaticMarkup(await ProgramPage());
  const ld = JSON.parse(
    html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)?.[1] ?? "null"
  );
  const clock = [...html.matchAll(/<b>(\d+)<\/b>/g)].map((m) => Number(m[1]));
  return { html: html.replaceAll("&#x27;", "'"), ld, clock };
}

/** The opening's and the end's main buttons, as words and address. */
const mainButtons = (html: string) =>
  [...html.matchAll(/<a class="btn[^"]*" href="([^"]*)"><span class="lb">([^<]*)</g)].map((m) => [
    m[2],
    m[1],
  ]);

it("sells the seat at the opening and at the end alike, for everyone", async () => {
  const { html } = await visit("2026-12-29T18:00:00Z");
  expect(mainButtons(html)).toEqual([
    ["Reserve a seat", "/reserve"],
    ["Reserve a seat", "/reserve"],
  ]);
});

it("offers a call in both places when no cohort is open", async () => {
  const { html } = await visit("2028-03-28T05:30:00Z");
  expect(mainButtons(html)).toEqual([
    ["Book a call", "/call"],
    ["Book a call", "/call"],
  ]);
});

describe("the Program page names the cohort still open", () => {
  it("in December: no January, the March 1 cohort", async () => {
    const { html, ld, clock } = await visit("2026-12-29T18:00:00Z");
    expect(html).not.toContain("January 4");
    expect(html).toContain("Classes start the week of March 1.");
    expect(html).toContain(
      "Can't start in March? The next cohorts start the weeks of April 5 and June 28."
    );
    expect(clock).toHaveLength(4);
    expect(clock.some((n) => n > 0)).toBe(true);
    expect(clock[0]).toBe(55); // to the end of February 22, Central
    expect(ld.hasCourseInstance).toEqual({
      "@type": "CourseInstance",
      courseMode: "Online",
      courseWorkload: "PT18H",
      startDate: "2027-03-01",
      endDate: "2027-05-02",
    });
    expect(ld.description).toContain("Classes start the week of March 1.");
  });

  it("once the March 1 cohort closes: April 5 is sold, with the two after it", async () => {
    const { html, ld } = await visit("2027-02-23T18:00:00Z");
    expect(html).toContain("Classes start the week of April 5.");
    expect(html).toContain("The next cohorts start the weeks of June 28 and July 19.");
    expect(ld.hasCourseInstance.startDate).toBe("2027-04-05");
  });

  it("after the last published SAT's class closes: Reserve's closed words, no clock, no course instance", async () => {
    // the last cohort's registration closes March 27, 2028, through midnight Central (CDT)
    const { html, ld, clock } = await visit("2028-03-28T05:30:00Z");
    expect(html).toContain("Registration is closed for now.");
    expect(html).toContain("Every cohort has closed its registration.");
    expect(html).toContain('href="/call"');
    expect(html).not.toContain("Registration closes in");
    expect(html).not.toContain("Classes start");
    expect(clock).toEqual([]);
    expect(ld.hasCourseInstance).toBeUndefined();
    expect(ld.description).not.toContain("Classes start");
  });
});

it("names the same cohort as Reserve, Pricing, the home page, the FAQ and the assistant, for the same moment", async () => {
  mocks.auth.mockResolvedValue({ userId: "user_1" });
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
  for (const at of [
    "2026-12-09T18:00:00Z",
    "2027-02-23T05:59:00Z", // the last minute of February 22, Central
    "2027-02-23T06:00:00Z", // the first of February 23
  ]) {
    const { html } = await visit(at);
    mocks.reserveForm.mockClear();
    renderToStaticMarkup(await ReservePage({ searchParams: Promise.resolve({}) }));
    const sold = mocks.reserveForm.mock.calls[0][0].programs[0];
    const week = sold.starts.replace(/, \d{4}$/, ""); // "the week of March 1"
    expect(html).toContain(`Classes start ${week}.`);
    const first = `The ${week.replace(/^the /, "")}.`; // "The week of March 1."
    const faq = faqItems(new Date()).find(([q]) => q === "When does the next cohort start?")?.[1];
    expect(faq?.startsWith(first)).toBe(true);
    expect(karmanFacts(new Date())).toContain(`A: ${first}`);
    expect(`the week of ${pricingData(new Date()).tutor[0].cohorts?.[0].starts}`).toBe(week);
  }
});
