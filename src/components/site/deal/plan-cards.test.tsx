import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PRO_TRIAL } from "@/lib/marketing/offer";
import PlanCards from "./PlanCards";
import PricingPage from "./PricingPage";
import { everyPlanData, pricingData } from "./pricing-data";
import { toStudent } from "./to-student";

// next/font is a build step; here a face is only its class and variable names
vi.mock("next/font/local", () => ({
  default: () => ({ className: "font", variable: "font-var" }),
}));

const NOW = new Date("2026-11-13T18:00:00Z");
const { headline: _headline, ...plans } = everyPlanData(NOW);
const words = plans.words;

it("reads its new words from the site's copy, section 58", () => {
  expect(words.fits).toBe("Fits you best");
  expect(words.every).toBe("Every plan");
  expect(words.yours).toBe("You're on {plan}.");
  expect(words.included).toBe("Included in {plan}.");
});

/** One card's markup, from its opening tag to the next card's. */
const card = (html: string, id: string) => {
  const at = html.indexOf(`data-plan="${id}"`);
  const next = html.indexOf("<article", at);
  return html.slice(at, next === -1 ? undefined : next);
};

describe("the plan cards in the Every plan card", () => {
  it("names the plan that fits on its card, and opens on its side", () => {
    const html = renderToStaticMarkup(<PlanCards {...plans} best="pro" inSheet />);
    expect(html).toContain('data-side="self"');
    expect(html).toContain('data-in="sheet"');
    expect(card(html, "pro")).toContain(words.fits);
    expect(card(html, "pro")).toContain("data-best");
    // self-study is one plan: Practice is not sold
    expect(html).not.toContain('data-plan="practice"');
  });

  it("opens on the tutor side for a tutor plan", () => {
    const html = renderToStaticMarkup(<PlanCards {...plans} best="cohort" inSheet />);
    expect(html).toContain('data-side="tutor"');
    expect(card(html, "cohort")).toContain(words.fits);
  });

  it("does not offer a student the plan they are on", () => {
    const html = renderToStaticMarkup(<PlanCards {...plans} best="pro" owned="pro" inSheet />);
    const mine = card(html, "pro");
    expect(mine).toContain("You&#x27;re on Pro.");
    expect(mine).not.toContain("pz-go");
    expect(mine).not.toContain("/checkout");
  });

  it("says Pro comes with the plan held, in place of its button", () => {
    // the self-study side, and the tutor side, as a student holding each plan sees them
    const view = (owned: string | null, best: string) =>
      renderToStaticMarkup(<PlanCards {...plans} best={best} owned={owned} inSheet />);
    const offered = (html: string, id: string) => card(html, id).includes("pz-go");
    const said = (html: string, id: string) =>
      card(html, id).match(/class="pz-yours">([^<]*)</)?.[1];

    // free, and a student on Pro from a school or a tutor: Pro is offered
    expect(offered(view("free", "pro"), "pro")).toBe(true);
    expect(offered(view(null, "pro"), "pro")).toBe(true);
    expect(offered(view("practice", "pro"), "pro")).toBe(true);

    // pro: their own card says so, and a tutor plan is still offered
    expect(said(view("pro", "pro"), "pro")).toBe("You&#x27;re on Pro.");
    expect(offered(view("pro", "cohort"), "cohort")).toBe(true);

    // cohort and private: Pro comes with them, named for the plan held
    for (const id of ["cohort", "private-10", "private-20"]) {
      const name = [...plans.tutor].find((p) => p.id === id)!.name;
      const self = view(id, "pro");
      expect(said(self, "pro")).toBe(`Included in ${name}.`);
      expect(offered(self, "pro")).toBe(false);
      expect(said(view(id, "cohort"), id)).toBe(`You&#x27;re on ${name}.`);
    }
    // a tutor plan is never "included": a Cohort student is not told a Private package is theirs
    expect(card(view("cohort", "cohort"), "private-10")).not.toContain("Included in");
  });

  it("opens Pro on 3 months, with monthly and 12 months beside it", () => {
    const html = card(renderToStaticMarkup(<PlanCards {...plans} best="pro" inSheet />), "pro");
    const pro = plans.self[0];
    expect(plans.self).toHaveLength(1);
    expect(pro.terms?.map((t) => t.label)).toEqual(["Monthly", "3 months", "12 months"]);
    expect(pro.defaultTerm).toBe(1);
    expect(html.match(/role="radio"/g)).toHaveLength(3);
    expect(html).toMatch(/aria-checked="true"[^>]*>3 months</);
    expect(html).toContain("--n:3;--at:1");
    // beside the plan's name, why to pick the term that is picked, and only that one
    expect(html).toMatch(/Pro<\/h2><span aria-live="polite"><em>Recommended<\/em>/);
    expect(html).not.toContain("Best value");
    // the same three months paid by the month, crossed out, and said in words for a screen reader
    expect(html).toMatch(/billed <s aria-hidden="true">\$297<\/s> \$199 every 3 months/);
    expect(html).toContain("Paid by the month, the same time costs $297.");
    expect(html).not.toContain("Launch price");
  });

  it("keeps each plan's own way on: checkout or a seat, and no call before a private package", () => {
    const self = renderToStaticMarkup(<PlanCards {...plans} best="pro" inSheet />);
    expect(card(self, "pro")).toContain('href="/checkout/start?plan=pro&amp;term=quarter"');
    const tutor = renderToStaticMarkup(<PlanCards {...plans} best="cohort" inSheet />);
    expect(card(tutor, "cohort")).toMatch(/href="\/reserve\?sat=[a-z0-9-]+"/);
    expect(card(tutor, "private-10")).toContain('href="/checkout/start?plan=private-10"');
    expect(card(tutor, "private-20")).toContain('href="/checkout/start?plan=private-20"');
    expect(tutor).not.toContain('href="/call"');
  });

  it("hands each button to the page when it has its own way on", () => {
    const html = renderToStaticMarkup(
      <PlanCards {...plans} best="cohort" onPick={() => {}} inSheet />
    );
    expect(card(html, "cohort")).toContain('<button type="button" class="btn pz-go"');
    expect(card(html, "cohort")).not.toContain('href="/reserve"');
  });
});

describe("the Pricing page around the same cards", () => {
  it("sends a private package straight to checkout, and keeps its own picks marked", () => {
    const html = renderToStaticMarkup(<PricingPage {...pricingData(NOW)} />);
    expect(html).toContain('class="pg-hero pz"');
    expect(html).toContain('class="pz pz-plans" data-side="tutor"');
    expect(card(html, "private-10")).toContain('href="/checkout/start?plan=private-10"');
    expect(card(html, "private-10")).toContain("Buy Private 10");
    expect(card(html, "cohort")).toContain("data-best");
    expect(html).not.toContain(words.fits);
    expect(html).not.toContain("pz-yours");
  });
});

describe("the Every plan card", () => {
  it("opens on the Pricing page's cards, titled in the site's words", async () => {
    const { EveryPlan } = await import("@/components/plans/EveryPlan");
    const html = renderToStaticMarkup(
      <EveryPlan
        plans={everyPlanData(NOW)}
        best="pro"
        owned="free"
        open
        onClose={() => {}}
        portal
      />
    );
    expect(html).toContain('data-side="true"');
    expect(html).toContain(`aria-label="${words.every}"`);
    expect(html).toContain('class="kp-plans');
    expect(html).toContain('data-plan="pro"');
  });
});

it("speaks to the student where the student reads the plans, and to the parent elsewhere", () => {
  const mine = JSON.stringify(toStudent(everyPlanData(NOW)).tutor);
  expect(mine).toContain("at your level");
  expect(mine).not.toContain("your student");
  expect(JSON.stringify(plans.tutor)).toContain("at your student's level");
});

it("names the free days on the Pro card, but not to whoever has a plan or is in the trial's own pop-up", () => {
  const line = `Your first ${PRO_TRIAL.days} days are free.`;
  const said = (more: object) =>
    renderToStaticMarkup(<PlanCards {...plans} start={{ side: "self" }} {...more} />).includes(
      line
    );
  expect(said({})).toBe(true);
  expect(said({ only: "pro" })).toBe(false);
  expect(said({ owned: "pro" })).toBe(false);
});

it("opens the cohort's card on the class for the SAT already picked, and on the first one otherwise", () => {
  const cohorts = plans.tutor.find((p) => p.cohorts)!.cohorts!;
  const last = cohorts.at(-1)!;
  const goes = (satDate?: string) =>
    /href="[^"]*\?sat=([^"]+)"/.exec(
      renderToStaticMarkup(<PlanCards {...plans} satDate={satDate} />)
    )![1];
  expect(cohorts.length).toBeGreaterThan(1);
  expect(goes(last.satDate)).toBe(last.id);
  expect(goes("not-sure")).toBe(cohorts[0].id);
  expect(goes()).toBe(cohorts[0].id);
});
