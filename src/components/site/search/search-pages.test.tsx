// @vitest-environment jsdom
// The search pages do one job each and lead into the funnel (founder, 2026-12-24): a score is measured, a
// goal is set, and both reach the plan-finder without going into the address.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUILT_COUNTRIES, countryAt } from "@/lib/marketing/search/countries";
import { takeOver } from "@/lib/onboarding/from-page";
import CollegeList from "./CollegeList";
import CountryHub from "./CountryHub";
import CountrySections from "./CountrySections";
import Programs from "./Programs";
import Worth from "./Worth";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));

// 168 colleges and sixty programs are slow to search by role on a busy machine
vi.setConfig({ testTimeout: 30_000 });

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const type = (value: string) =>
  fireEvent.change(screen.getAllByLabelText("Your SAT score")[0], { target: { value } });
const goOn = () => {
  const plan = screen.getByRole("link", { name: "Get your study plan" });
  expect(plan).toHaveAttribute("href", "/onboarding");
  // jsdom cannot change pages; the press still runs
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  return takeOver();
};

describe("the college list", () => {
  it("puts the score in its place and carries it, and the college's average, to the plan-finder", () => {
    render(<CollegeList />);
    type("1280");
    fireEvent.click(screen.getByRole("button", { name: /Rice University/ }));
    expect(
      screen.getByText(/The average at Rice University is 1553. That's 280 points/)
    ).toBeInTheDocument();
    expect(goOn()).toEqual({ score: "1280", goal: "1560" });
    expect(takeOver()).toEqual({});
  });

  it("finds a short name, and says why a college is not on the list", () => {
    render(<CollegeList />);
    const find = (value: string) =>
      fireEvent.change(screen.getByLabelText("Find a college"), { target: { value } });
    find("MIT");
    expect(screen.getByRole("button", { name: /Massachusetts Institute/ })).toBeInTheDocument();
    find("UCLA");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText(/doesn't consider SAT scores/)).toBeInTheDocument();
  });

  it("never passes on the number the page opened with as the visitor's own score", () => {
    render(<CollegeList />);
    expect(goOn()).toEqual({});
  });

  it("opens on a score given before, and says when one is not an SAT score", () => {
    localStorage.setItem("karman:known", JSON.stringify({ score: "1340" }));
    render(<CollegeList />);
    expect(screen.getAllByLabelText("Your SAT score")[0]).toHaveValue("1340");
    type("9999");
    expect(screen.getByText(/run from 400 to 1600/)).toBeInTheDocument();
    // what was measured stays on the last real score
    expect(within(screen.getByRole("table")).getByText("1340")).toBeInTheDocument();
  });
});

describe("a country page", () => {
  const pakistan = countryAt("pakistan")!;

  it("measures the score against the programs at home first, then any field", () => {
    render(<Programs slug="pakistan" lang="en" home={pakistan.en.home} today="2026-12-24" />);
    type("1250");
    expect(screen.getByText(/Your score reaches 3 of these 10. The next one is 150/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /IBA Karachi BBA/ }));
    expect(screen.getByText("IBA Karachi, BBA: 210 points to go.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Engineering" }));
    // a goal belongs to the list it was picked in
    expect(screen.queryByText("IBA Karachi, BBA: 210 points to go.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Rutgers Engineering/ }));
    expect(
      screen.getByText("Rutgers, Engineering: 150 points to the start of its range.")
    ).toBeInTheDocument();
    expect(goOn()).toEqual({ score: "1250", goal: "1400" });
  });

  it("aims for the top of a range once inside it, and rounds an average up to a real score", () => {
    render(
      <Programs slug="kenya" lang="en" home={countryAt("kenya")!.en.home} today="2026-12-24" />
    );
    fireEvent.click(screen.getByRole("button", { name: /^Harvard/ }));
    expect(goOn().goal).toBe("1560");
    fireEvent.click(screen.getByRole("button", { name: "Business" }));
    type("1300");
    fireEvent.click(screen.getByRole("button", { name: /Purdue Daniels Business/ }));
    expect(
      screen.getByText(/Purdue, Daniels Business: you're in the range. 110 more points/)
    ).toBeInTheDocument();
    expect(goOn()).toEqual({ score: "1300", goal: "1410" });
  });

  it("reads what a score is worth from the same number", () => {
    render(
      <>
        <Programs slug="kenya" lang="en" home={undefined} today="2026-12-24" />
        <Worth lang="en" />
      </>
    );
    type("1290");
    expect(screen.getAllByText("10 more points: $10,000 a year")).toHaveLength(2);
    expect(screen.getByText("$8,000 a year")).toBeInTheDocument();
    // with no score high enough, grades alone still pay at Mississippi and nothing does at Alabama
    type("1000");
    expect(screen.getByText("$9,500 a year")).toBeInTheDocument();
    expect(screen.getByText("Not yet")).toBeInTheDocument();
    type("1600");
    expect(screen.getAllByText("The top of its table")).toHaveLength(2);
  });

  it("shows a date with no center there, and drops a test that has been given", () => {
    const { rerender } = render(
      <CountrySections country={countryAt("tunisia")!} lang="en" today="2026-12-24" />
    );
    const row = (name: string) => screen.queryByRole("row", { name: new RegExp(`^${name}`) });
    expect(row("May 1")).toHaveTextContent("No center listed");
    expect(row("May 1")!.querySelector("[data-label]")).toBeNull();
    expect(row("June 5")!.querySelector("[data-label]")).not.toBeNull();
    rerender(<CountrySections country={countryAt("tunisia")!} lang="en" today="2027-03-07" />);
    expect(row("March 6")).toBeNull();
    expect(row("June 5")).toHaveTextContent("May 22, 4:59 a.m.");
  });

  it("drops a deadline and the advice built on a date once they have passed", () => {
    const { rerender } = render(
      <CountrySections country={pakistan} lang="en" today="2027-01-27" />
    );
    expect(screen.getByText(/applications close January 27/)).toBeInTheDocument();
    expect(screen.getByText(/build around March 6/)).toBeInTheDocument();
    rerender(<CountrySections country={pakistan} lang="en" today="2027-03-07" />);
    expect(screen.queryByText(/applications close January 27/)).toBeNull();
    expect(screen.queryByText(/build around March 6/)).toBeNull();
  });

  it("names the page each program's link opens", () => {
    const { container } = render(
      <CountrySections country={countryAt("kenya")!} lang="en" today="2026-12-24" />
    );
    const kensap = [
      ...container.querySelectorAll('.spp-more a[href="https://kensap.org/impact/"]'),
    ];
    expect(kensap).toHaveLength(8);
    for (const a of kensap) expect(a).toHaveTextContent("Read it on KenSAP's page");
  });

  it("shows the late deadline and its price, then that registration is closed", () => {
    const kenya = countryAt("kenya")!;
    const { rerender } = render(<CountrySections country={kenya} lang="en" today="2027-02-21" />);
    const march = () => screen.getByRole("row", { name: /^March 6/ });
    expect(march()).toHaveTextContent("Late, $38 more: February 24, 7:59 a.m.");
    rerender(<CountrySections country={kenya} lang="en" today="2027-02-25" />);
    expect(march()).toHaveTextContent("Registration closed");
  });

  it("is marked as French, and links to its English version", () => {
    const { container } = render(
      <CountrySections country={countryAt("morocco")!} lang="fr" today="2026-12-24" />
    );
    expect(container.firstElementChild).toHaveAttribute("lang", "fr");
    const switchTo = within(screen.getByRole("navigation", { name: "Langue" }));
    expect(switchTo.getByRole("link", { name: "English" })).toHaveAttribute(
      "href",
      "/sat-prep/morocco"
    );
    expect(switchTo.getByRole("link", { name: "Français" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(screen.getByRole("link", { name: "Mon plan d'étude" })).toBeInTheDocument();
    cleanup();
    render(<CountrySections country={countryAt("algeria")!} lang="fr" today="2026-12-24" />);
    expect(screen.getByRole("columnheader", { name: /heure d'Alger/ })).toBeInTheDocument();
  });

  // Italy, Vietnam and South Korea wait for the founder's yes (HELD_PAGES): built and tested, and on no list
  const built = (slug: string) => BUILT_COUNTRIES.find((c) => c.slug === slug)!;

  it("leaves a country that waits for a yes off the list of countries", () => {
    render(<CountryHub />);
    const to = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(to).toContain("/sat-prep/kenya");
    expect(to.filter((href) => /italy|vietnam|korea/.test(href ?? ""))).toEqual([]);
  });

  it("calls a minimum a floor in Italy, in both languages, and switches between them", () => {
    const { container } = render(
      <CountrySections country={built("italy")} lang="it" today="2026-12-27" />
    );
    expect(container.firstElementChild).toHaveAttribute("lang", "it");
    const switchTo = within(screen.getByRole("navigation", { name: "Lingua" }));
    expect(switchTo.getByRole("link", { name: "English" })).toHaveAttribute(
      "href",
      "/sat-prep/italy"
    );
    expect(switchTo.getByRole("link", { name: "Italiano" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(screen.getByRole("columnheader", { name: /ora di Roma/ })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /^1º maggio/ })).toHaveTextContent(
      "17 aprile, ore 5:59"
    );
    expect(
      screen.getByText(/È una soglia di accesso, non il punteggio con cui si entra/)
    ).toBeVisible();
    expect(screen.getByText("Verificato il 27 dicembre 2026.")).toBeInTheDocument();
    fireEvent.change(screen.getAllByLabelText("Il tuo punteggio SAT")[0], {
      target: { value: "1100" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Luiss/ }));
    expect(screen.getByText("Luiss: mancano 100 punti.")).toBeInTheDocument();
    // a deadline leaves the page the day after it
    expect(screen.getByText(/entro il 10 febbraio 2027/)).toBeInTheDocument();
    cleanup();
    render(<CountrySections country={built("italy")} lang="en" today="2027-02-11" />);
    expect(screen.queryByText(/by February 10, 2027/)).toBeNull();
    expect(screen.getByText(/before noon on June 3, 2027/)).toBeInTheDocument();
  });

  it("shows Vietnam's deadlines on Hanoi's clock, and no list of money nobody confirmed", () => {
    render(<CountrySections country={built("vietnam")} lang="vi" today="2026-12-27" />);
    expect(screen.getByRole("navigation", { name: "Ngôn ngữ" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /giờ Hà Nội/ })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /^6 tháng 3/ })).toHaveTextContent(
      "20 tháng 2, 11:59 sáng"
    );
    expect(screen.getByRole("heading", { name: "Điểm của bạn đáng giá bao nhiêu" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Các khoản hỗ trợ khác nên biết" })).toBeNull();
    expect(screen.getAllByText(/9\.500 USD/).length).toBeGreaterThan(0);
    cleanup();
    render(<CountrySections country={built("vietnam")} lang="en" today="2026-12-27" />);
    expect(screen.queryByRole("heading", { name: "More money to know about" })).toBeNull();
    expect(screen.getByRole("row", { name: /^June 5/ })).toHaveTextContent(
      "Six days before the graduation exam, expected on June 11 and 12."
    );
    expect(screen.getByText("Checked on December 27, 2026.")).toBeInTheDocument();
  });

  it("asks where the score is going in South Korea, and marks each test day against that deadline", () => {
    const { container } = render(
      <CountrySections country={built("south-korea")} lang="en" today="2026-12-27" />
    );
    const ask = within(screen.getByRole("group", { name: "Where is your SAT score going?" }));
    const sheet = () => container.querySelector<HTMLElement>(".spg-sheet:not([hidden])")!;
    const marks = () =>
      [...sheet().querySelectorAll(".spg-days li")].map(
        (li) =>
          `${li.querySelector("b")!.textContent} ${li.getAttribute("data-mark") ?? li.getAttribute("data-kind")}`
      );
    // it opens on the university abroad: every test day in order, the CSAT's day among them
    expect(ask.getByRole("button", { name: "A university abroad" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(marks()).toEqual([
      "Mar 6 before",
      "May 1 before",
      "Jun 5 before",
      "Aug 28 before",
      "Sep 18 before",
      "Oct 9 before",
      "Nov 6 after",
      "Nov 18 exam",
      "Dec 4 after",
    ]);
    expect(within(sheet()).getAllByText("expected")).toHaveLength(5);
    expect(within(sheet()).getByText("CSAT (수능)")).toBeVisible();
    // a Korean schooled abroad: June 5 is the last before last year's date, and the page says whose arithmetic it is
    fireEvent.click(ask.getByRole("button", { name: "Yonsei, as a Korean schooled abroad" }));
    expect(marks().filter((m) => m.endsWith("before"))).toEqual([
      "Mar 6 before",
      "May 1 before",
      "Jun 5 before",
    ]);
    expect(within(sheet()).getByText(/not Yonsei's rule/)).toBeVisible();
    expect(within(sheet()).getByText("9893")).toBeVisible();
    // from a high school in Korea: no day is marked, no code is given, and no score is called a way in
    fireEvent.click(
      ask.getByRole("button", { name: "A Korean university, from a high school in Korea" })
    );
    expect(marks().filter((m) => /before|after/.test(m))).toEqual([]);
    expect(within(sheet()).queryByText("Where to send it")).toBeNull();
    expect(sheet().querySelector(".spg-key")).toBeNull();
    expect(
      within(sheet()).getByText(/No score on this page opens Yonsei, Korea University or KAIST/)
    ).toBeVisible();
    // every answer is in the page as it arrives, for a search engine
    expect(container.querySelectorAll(".spg-sheet")).toHaveLength(5);
    // no list of scores at home: the picker opens on the programs abroad, and still leads to the plan
    expect(
      within(screen.getByRole("group", { name: "What do you want to study?" }))
        .getAllByRole("button", { pressed: true })
        .map((b) => b.textContent)
    ).toEqual(["Computing"]);
    expect(screen.getByRole("link", { name: "Get your study plan" })).toHaveAttribute(
      "href",
      "/onboarding"
    );
    expect(screen.getByRole("link", { name: "Take the free practice test" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "More money to know about" })).toBeNull();
    // a deadline leaves the day after it, and a test that has been given leaves the row of days
    fireEvent.click(ask.getByRole("button", { name: "A U.S. campus in Songdo" }));
    expect(within(sheet()).getByText(/until April 1, 2027/)).toBeVisible();
    cleanup();
    const later = render(
      <CountrySections country={built("south-korea")} lang="en" today="2027-04-02" />
    );
    fireEvent.click(screen.getByRole("button", { name: "A U.S. campus in Songdo" }));
    const then = later.container.querySelector<HTMLElement>(".spg-sheet:not([hidden])")!;
    expect(within(then).queryByText(/until April 1, 2027/)).toBeNull();
    expect(within(then).getByText(/printed no dates for 2028 when we checked/)).toBeVisible();
    expect(then.querySelector(".spg-days li b")!.textContent).toBe("May 1");
    // none of the days left is before a deadline that has passed
    expect(then.querySelectorAll('.spg-key li[data-mark="before"]')).toHaveLength(0);
  });

  it("writes South Korea's page in Korean, on Seoul's clock, with the switch between the two", () => {
    const { container } = render(
      <CountrySections country={built("south-korea")} lang="ko" today="2026-12-27" />
    );
    expect(container.firstElementChild).toHaveAttribute("lang", "ko");
    const switchTo = within(screen.getByRole("navigation", { name: "언어" }));
    expect(switchTo.getByRole("link", { name: "English" })).toHaveAttribute(
      "href",
      "/sat-prep/south-korea"
    );
    expect(switchTo.getByRole("link", { name: "한국어" })).toHaveAttribute("aria-current", "page");
    // a College Board deadline ends in the early afternoon in Seoul
    expect(screen.getByRole("columnheader", { name: /서울 시간/ })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /^3월 6일/ })).toHaveTextContent("2월 20일 오후 1:59");
    expect(screen.getByRole("row", { name: /^5월 1일/ })).toHaveTextContent("4월 17일 오후 12:59");
    const sheet = () => container.querySelector<HTMLElement>(".spg-sheet:not([hidden])")!;
    fireEvent.click(screen.getByRole("button", { name: "국내 고교에서 국내 대학으로" }));
    expect(
      within(sheet()).getByText(/연세대·고려대·KAIST의 문을 열어 주지는 않아요/)
    ).toBeVisible();
    expect(within(sheet()).getByText("수능")).toBeVisible();
    expect(sheet().querySelector(".spg-days li b")!.textContent).toBe("3월 6일");
    expect(screen.getByText("2026년 12월 27일에 확인했어요.")).toBeInTheDocument();
    expect(screen.getAllByText(/9,500달러/).length).toBeGreaterThan(0);
    cleanup();
    render(<CountrySections country={built("south-korea")} lang="en" today="2026-12-27" />);
    expect(screen.getByRole("row", { name: /^March 6/ })).toHaveTextContent(
      "February 20, 1:59 p.m."
    );
  });
});
