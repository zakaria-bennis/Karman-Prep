// Money, Growth: one week at a time, beside the week before. How far visitors come and where they stop,
// the plan questions one by one, the pricing page, who practices and comes back, trials, and what is
// broken. Counts only; lib/analytics/week.ts reads them, and GET /api/numbers gives the same to Claude.
import Link from "next/link";
import { yearOf } from "@/lib/admin/portal/year";
import { WEEKS_BACK, loadWeeks, type StepRow, type Week } from "@/lib/analytics/week";
import { Seg } from "../_portal/Seg";
import {
  Chip,
  Empty,
  Facts,
  Figure,
  Figures,
  Fold,
  Pane,
  Row,
  Rows,
  money,
  outOf,
  show,
  ui,
} from "../_portal/ui";
import wide from "../_portal/wide.module.css";

const PATH: Array<[keyof Week["site"]["path"], string]> = [
  ["visited", "Visited the site"],
  ["began", "Began the plan questions"],
  ["finished", "Finished them"],
  ["account", "Made an account"],
  ["test_started", "Started a first test"],
  ["checkout_started", "Opened checkout"],
  ["trial_started", "Started a trial"],
  ["paid", "Paid"],
];
const STEP: Record<StepRow["step"], string> = {
  hello: "Welcome",
  role: "Student or parent",
  month: "SAT date",
  score: "Last score",
  goal: "Goal score",
  gap: "Points to go",
  math: "Math class",
  english: "English class",
  time: "Hours a week",
  study: "How they study",
  miss: "After a miss",
  prior: "Earlier prep",
  plan: "Their plan",
  account: "Make an account",
};
const SPEED: Record<string, string> = {
  tab_switch: "Changing tabs",
  quiz_fetch: "Loading a quiz",
  quiz_start: "Starting a quiz",
  next_question: "Next question",
  checkout: "Opening checkout",
};
/** Slower than this is worth fixing. */
const SLOW_MS = 3000;

const long = (s: number | null) =>
  s === null ? "none" : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
const share = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "");
const date = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...yearOf(`${d}T12:00:00Z`),
    timeZone: "UTC",
  });
const NAMED: Record<string, string> = {
  "/": "Home",
  "/onboarding": "Plan questions",
  "/onboarding/first-test": "First test",
  "/pricing": "Pricing",
  "/reserve": "Reserve a seat",
  "/reserve/pay": "Pay for a seat",
  "/checkout/pay": "Pay for a plan",
  "/program": "SAT Program",
  "/private-tutoring": "Private",
  "/for-tutors": "Tutors",
  "/schools": "Schools",
  "/faq": "FAQ",
  "/contact": "Contact",
  "/free-practice-test": "Free practice test",
};
const address = (p: string) => NAMED[p] ?? p;

export async function Growth({ now, back }: { now: number; back: number }) {
  const read = await loadWeeks(back, now).catch((err) => {
    console.error("[admin/growth]", err instanceof Error ? err.message : err);
    return null;
  });
  if (!read)
    return (
      <Pane>
        <Empty title="The numbers did not load">Nothing is lost. Try again in a minute.</Empty>
      </Pane>
    );
  const { week, last } = read;
  const { site, money: cash } = week;
  const was = (n: number | undefined) => `${show(n ?? 0)} the week before`;
  const steps = site.steps.filter((s) => s.reached > 0);
  const most = Math.max(0, ...steps.map((s) => s.stopped));
  const price = site.pricing;
  const next: Array<[string, number]> = [
    ["Left the site", price.left],
    ["Began the free program", price.free],
    ["Began a payment", price.payment],
    ["Opened another page", price.page],
  ];
  const slow = site.speed.filter((s) => s.ms > SLOW_MS);
  const broken = site.missing.length + site.errors.length + slow.length > 0;
  const link = (b: number) => `/admin/money?tab=growth${b ? `&week=${b}` : ""}`;

  return (
    <div className={ui.cols}>
      <Pane
        title={`${date(week.from)} to ${date(week.to)}`}
        wide
        action={
          <Seg label="Week">
            {back < WEEKS_BACK && (
              <Link href={link(back + 1)} scroll={false}>
                Week before
              </Link>
            )}
            {back > 0 && (
              <Link href={link(back - 1)} scroll={false}>
                Week after
              </Link>
            )}
          </Seg>
        }
      >
        <Figures n={4}>
          <Figure
            label="Visitors"
            value={show(site.path.visited ?? 0)}
            note={was(last.site.path.visited)}
          />
          <Figure
            label="Began the questions"
            value={show(site.path.began ?? 0)}
            note={was(last.site.path.began)}
          />
          <Figure
            label="New students"
            value={show(site.students.fresh)}
            note={was(last.site.students.fresh)}
          />
          <Figure
            label="Practiced"
            value={show(site.students.practiced)}
            note={was(last.site.students.practiced)}
          />
        </Figures>
        <Figures n={4}>
          <Figure
            label="First test in a day"
            value={outOf(site.students.freshDone, site.students.fresh)}
            note="Of new students"
          />
          <Figure
            label="Came back"
            value={outOf(site.students.cameBack, site.students.before)}
            note="Of last week's new students"
          />
          <Figure
            label="Trials that paid"
            value={
              !cash ? show(null) : cash.trialsEnded ? outOf(cash.trialsPaid, cash.trialsEnded) : "0"
            }
            note={cash ? `${show(cash.trialsStarted)} started` : "Not read"}
          />
          <Figure
            label="Paying customers"
            value={show(cash?.customers)}
            note={cash ? was(last.money?.customers) : "Not read"}
          />
        </Figures>
        <div className={wide.under}>
          <Facts
            items={[
              { label: "Money in", value: cash ? money(cash.moneyIn) : show(null) },
              { label: "Canceled", value: show(cash?.canceled) },
              { label: "Visits", value: show(site.visits) },
            ]}
          />
        </div>
      </Pane>

      <Pane title="How far they come">
        {site.path.visited ? (
          <Rows line="close" label="How far visitors come">
            {PATH.map(([key, label]) => (
              <Row
                key={key}
                title={label}
                detail={
                  key === "visited"
                    ? "Without those who refused cookies"
                    : `${share(site.path[key] ?? 0, site.path.visited ?? 0) || "0%"} of visitors`
                }
                end={show(site.path[key] ?? 0)}
              />
            ))}
          </Rows>
        ) : (
          <Empty title="No visitors counted">Each step shows here from the first visit.</Empty>
        )}
      </Pane>

      <Pane title="Plan questions">
        {steps.length ? (
          <Rows label="Plan questions, one by one">
            {steps.map((s) => (
              <Row
                key={s.step}
                title={STEP[s.step]}
                detail={[
                  `${show(s.reached)} reached`,
                  `${show(s.answered)} ${s.step === "account" ? "made one" : "went on"}`,
                  ...(s.seconds !== null ? [`${long(s.seconds)} to answer`] : []),
                  ...(s.stopped && s.leaveSeconds !== null
                    ? [`left after ${long(s.leaveSeconds)}`]
                    : []),
                ].join(", ")}
                end={
                  s.stopped ? (
                    <Chip tone={s.stopped === most ? "warn" : undefined}>
                      {show(s.stopped)} stopped
                    </Chip>
                  ) : undefined
                }
              />
            ))}
          </Rows>
        ) : (
          <Empty title="Nobody yet">Every question shows who reached it and who stopped.</Empty>
        )}
      </Pane>

      <Pane title="Pricing page">
        {price.visits ? (
          <>
            <Figures n={2}>
              <Figure label="Visits that opened it" value={show(price.visits)} />
              <Figure label="Looked at for" value={long(price.seconds)} note="The middle visit" />
            </Figures>
            <Rows line="close" label="What came after the pricing page">
              {next.map(([label, n]) => (
                <Row key={label} title={label} detail={share(n, price.visits)} end={show(n)} />
              ))}
            </Rows>
            <Facts
              items={[
                { label: "Under 10 s", value: show(price.under10) },
                { label: "10 to 30 s", value: show(price.under30) },
                { label: "30 to 60 s", value: show(price.under60) },
                { label: "Over a minute", value: show(price.longer) },
              ]}
            />
          </>
        ) : (
          <Empty title="Not opened">How long it is read, and what comes next, show here.</Empty>
        )}
      </Pane>

      <Pane title="Where they come from">
        {site.sources.length ? (
          <Rows line="close" label="Where visitors come from">
            {site.sources.map((s) => (
              <Row
                key={s.source}
                title={s.source}
                detail={`${show(s.accounts)} made an account`}
                end={show(s.visitors)}
              />
            ))}
          </Rows>
        ) : (
          <Empty title="No visitors counted">The sites that send people show here.</Empty>
        )}
      </Pane>

      <Pane title="Last page of a visit">
        {site.lastPages.length ? (
          <Rows line="close" label="The last page of each visit">
            {site.lastPages.map((p) => (
              <Row key={p.path} title={address(p.path)} end={show(p.visits)} />
            ))}
          </Rows>
        ) : (
          <Empty title="No visits counted">The page people leave from shows here.</Empty>
        )}
      </Pane>

      <Pane title="Problems">
        {broken ? (
          <Rows label="Problems people met">
            {site.errors.map((e) => (
              <Row
                key={`e${e.page}`}
                title={address(e.page)}
                detail="Something broke"
                end={show(e.times)}
              />
            ))}
            {site.missing.map((m) => (
              <Row
                key={`m${m.path}`}
                title={m.path}
                detail="This page does not exist"
                end={show(m.times)}
              />
            ))}
            {slow.map((s) => (
              <Row
                key={`s${s.what}`}
                title={SPEED[s.what] ?? address(s.what)}
                detail="Slow to open"
                end={`${(s.ms / 1000).toFixed(1)} s`}
              />
            ))}
          </Rows>
        ) : (
          <Empty title="Nothing broke">Broken, missing and slow pages show here.</Empty>
        )}
      </Pane>

      {site.portal.length > 0 && (
        <Fold title="Inside the portals" wide>
          <Rows label="Time in each part of the portals">
            {site.portal.map((p) => (
              <Row
                key={p.part}
                title={p.part}
                detail={`Opened ${show(p.opens)} times`}
                end={`${show(p.minutes)} min`}
              />
            ))}
          </Rows>
        </Fold>
      )}
    </div>
  );
}
