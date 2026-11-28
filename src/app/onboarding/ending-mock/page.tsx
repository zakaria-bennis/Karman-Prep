// /onboarding/ending-mock: mock-ups of the plan-finder's last screen, for the founder to pick from
// (2026-11-28: ending on the price felt "way too harsh"; give something back first). ?v=now|a|b|c.
// The student here has 1050, wants 1400 and has 14 weeks. Not linked from anywhere; 404 in production.
import { notFound } from "next/navigation";
import SitePage from "@/components/site/SitePage";
import { litFonts } from "@/components/site/home/fonts";
import { FREE_PLAN } from "@/lib/marketing/offer";
import { planSummary, recommendPlan } from "@/lib/onboarding/recommend-plan";
import "./ending.css";

export const dynamic = "force-dynamic";

export default async function EndingMockPage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { v = "now" } = await searchParams;
  const rec = recommendPlan({
    weeksToTest: 14,
    goalScore: 1400,
    baselineScore: 1050,
    hoursPerWeek: 5,
    independence: "with_checkins",
    pace: "average",
    priorPrep: "first_time",
  });
  const plan = planSummary(rec.planId);
  const facts = `${rec.signals.join(" with ")}.`;
  return (
    <SitePage kind="lit" bare noTheme route={[0.3, 0.42]} className={litFonts}>
      <div className="ob">
        <div className="ob-in">
          <div className="rs-start">
            {v === "a" ? (
              <div className="ob-plan em">
                <p className="em-kicker">Your starting point</p>
                <h1>From 1050 to 1400</h1>
                <div className="em-bar" aria-hidden="true">
                  <i />
                  <b>1050</b>
                  <b>1400</b>
                </div>
                <p className="ob-facts">{facts}</p>
                <ul className="em-list">
                  <li>That is about 25 points a week.</li>
                  <li>Most of it comes from your weakest skills, so we find those first.</li>
                  <li>A free placement exam shows exactly which ones.</li>
                </ul>
                <a className="btn" href="#">
                  <span className="lb">Take the free placement exam</span>
                </a>
                <p className="ob-also">
                  The plan that fits: <b>{plan.name}</b>. {rec.why.split(". ")[0]}.{" "}
                  <a className="ob-quiet" href="#">
                    See the plan
                  </a>
                </p>
              </div>
            ) : v === "b" ? (
              <div className="ob-plan em">
                <p className="em-kicker">Thanks. Here is something for your time.</p>
                <h1>A free full-length practice test</h1>
                <p>
                  It is on us, with no card. You get a score and the skills that cost you the most
                  points, so you know where you stand before you spend anything.
                </p>
                <ul className="em-list">
                  <li>{FREE_PLAN.fullLengthTests} full-length practice test</li>
                  <li>{FREE_PLAN.questionLimit} practice questions</li>
                  <li>Your weakest skills, ranked</li>
                </ul>
                <a className="btn" href="#">
                  <span className="lb">Start my free test</span>
                </a>
                <p className="ob-also">
                  For {facts.toLowerCase()} we would suggest <b>{plan.name}</b>.{" "}
                  <a className="ob-quiet" href="#">
                    Book a free placement call
                  </a>
                </p>
              </div>
            ) : v === "c" ? (
              <div className="ob-plan em">
                <p className="em-kicker">Your plan</p>
                <h1>{rec.headline}</h1>
                <p className="ob-facts">{facts}</p>
                <p>{rec.why}</p>
                <a className="btn" href="#">
                  <span className="lb">{plan.action}</span>
                </a>
                <p className="em-free">
                  The call is free. We look at your answers together and tell you honestly what
                  fits. The price comes up only if you ask.
                </p>
                <p className="ob-ways">
                  <a className="ob-quiet" href="#">
                    Start free instead
                  </a>
                  <a className="ob-quiet" href="#">
                    See prices
                  </a>
                </p>
              </div>
            ) : (
              <div className="ob-plan">
                <h1>{rec.headline}</h1>
                <p className="ob-price num">{plan.price}</p>
                <p>{rec.why}</p>
                <p className="ob-facts">{facts}</p>
                <a className="btn" href="#">
                  <span className="lb">{plan.action}</span>
                </a>
                {rec.alsoConsidered ? (
                  <p className="ob-also">
                    Also fits: <b>{planSummary(rec.alsoConsidered.planId).name}</b>:{" "}
                    {rec.alsoConsidered.reason}
                  </p>
                ) : null}
                <p className="ob-ways">
                  <a className="ob-quiet" href="/pricing">
                    See every plan
                  </a>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </SitePage>
  );
}
