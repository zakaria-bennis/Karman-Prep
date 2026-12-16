import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import PlanCards from "./PlanCards";
import PricingPage from "./PricingPage";
import { everyPlanData, pricingData } from "./pricing-data";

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
});

/** One card's markup, from its opening tag to the next card's. */
const card = (html: string, id: string) => {
  const at = html.indexOf(`data-plan="${id}"`);
  const next = html.indexOf("<article", at);
  return html.slice(at, next === -1 ? undefined : next);
};

describe("the plan cards in the Every plan card", () => {
  it("names the plan that fits on its card, and opens on its side", () => {
    const html = renderToStaticMarkup(<PlanCards {...plans} best="practice" inSheet />);
    expect(html).toContain('data-side="self"');
    expect(html).toContain('data-in="sheet"');
    expect(card(html, "practice")).toContain(words.fits);
    expect(card(html, "practice")).toContain("data-best");
    expect(card(html, "pro")).not.toContain(words.fits);
    // only the fitting plan is marked, not the Pricing page's own picks
    expect(card(html, "pro")).not.toContain("data-best");
  });

  it("opens on the tutor side for a tutor plan", () => {
    const html = renderToStaticMarkup(<PlanCards {...plans} best="cohort" inSheet />);
    expect(html).toContain('data-side="tutor"');
    expect(card(html, "cohort")).toContain(words.fits);
  });

  it("does not offer a student the plan they are on", () => {
    const html = renderToStaticMarkup(<PlanCards {...plans} best="pro" owned="practice" inSheet />);
    const mine = card(html, "practice");
    expect(mine).toContain("You&#x27;re on Practice.");
    expect(mine).not.toContain("pz-go");
    expect(mine).not.toContain("/checkout");
    expect(card(html, "pro")).toContain("pz-go");
  });

  it("keeps each plan's own way on: checkout, a seat, or the free call", () => {
    const self = renderToStaticMarkup(<PlanCards {...plans} best="pro" inSheet />);
    expect(card(self, "pro")).toContain('href="/checkout/start?plan=pro&amp;term=quarter"');
    const tutor = renderToStaticMarkup(<PlanCards {...plans} best="cohort" inSheet />);
    expect(card(tutor, "cohort")).toContain('href="/reserve"');
    expect(card(tutor, "private-10")).toContain('href="/call"');
    expect(card(tutor, "private-20")).toContain('href="/call"');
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
  it("keeps the call form on the Private page, and its own picks marked", () => {
    const html = renderToStaticMarkup(<PricingPage {...pricingData(NOW)} />);
    expect(html).toContain('class="pg-hero pz"');
    expect(html).toContain('class="pz pz-plans" data-side="tutor"');
    expect(card(html, "private-10")).toContain('href="/private-tutoring#call"');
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
    expect(html).toContain('data-plan="practice"');
    expect(html).toContain('data-plan="pro"');
  });
});
