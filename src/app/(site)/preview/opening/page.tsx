// Three different home page openings for the founder to pick from (2026-12-22: neither the old nor the new one
// said that students gain points because of how Karman works as a whole). /preview/opening?o=1, 2 or 3. Linked
// from nowhere and kept out of search. Once one is picked it moves to the home page, its words to site-copy.ts
// (section 1), and this folder goes.
import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import SitePage from "@/components/site/SitePage";
import ClaimPill from "@/components/site/home/ClaimPill";
import Flock from "@/components/site/home/Flock";
import { HeadWords } from "@/components/site/home/Head";
import { litFonts } from "@/components/site/home/fonts";
import { pageMeta } from "@/components/site/meta";
import { Btn } from "@/components/site/parts";
import { ROUTES } from "@/components/site/routes";
import { liveWords } from "@/lib/live-words/load";
import { TRACK_RECORD } from "@/lib/marketing/offer";
import { section } from "@/lib/marketing/site-copy";
import "./opening.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  ...pageMeta("/preview/opening", "Karman Prep: three openings", "Three openings to pick from."),
  robots: { index: false, follow: false },
};

const at = (i: number) => ({ "--at": i }) as CSSProperties;

function Points({ plus = false }: { plus?: boolean }) {
  return (
    <span className="keep">
      <ClaimPill>
        <span className="num">
          {plus ? "+" : ""}
          {TRACK_RECORD.averageGain}
        </span>{" "}
        points
      </ClaimPill>
    </span>
  );
}

function Go() {
  const claim = section(1);
  return (
    <>
      <div className="go-row">
        <Btn label={claim.button} href={ROUTES.start} />
      </div>
      <p className="fine when-out">{claim["button note"]}</p>
    </>
  );
}

/** 1. One wrong answer, followed through the practice, the study plan and the tutor. */
function WrongAnswer() {
  return (
    <>
      <div className="say">
        <h1>
          <HeadWords text="Our students gain" /> <Points />{" "}
          <HeadWords text="on average. It starts with a wrong answer." from={5} />
        </h1>
        <p className="lede">
          Miss a question, and your study plan, your practice and your tutor all find out. Nobody
          lets it go until you get it right.
        </p>
        <Go />
      </div>
      <ol className="op-trail">
        <li style={at(0)}>
          <b>Today, in practice</b>
          <p className="op-q">
            Halley&rsquo;s <u>Comet which</u> last passed Earth in 1986, returns every 76 years.
          </p>
          <ul className="op-picks">
            <li data-wrong="">
              <Cross />
              Comet which
            </li>
            <li data-right="">
              <Tick />
              Comet, which
            </li>
          </ul>
        </li>
        <li style={at(1)}>
          <b>Tomorrow, in your study plan</b>
          <ul className="op-rows">
            <li>
              Lesson: commas around extra details <span>10 min</span>
            </li>
            <li>
              Practice: 10 questions like it <span>10 min</span>
            </li>
          </ul>
        </li>
        <li style={at(2)}>
          <b>Thursday, with your tutor</b>
          <p>&ldquo;Let&rsquo;s start with the comet question from Monday.&rdquo;</p>
        </li>
      </ol>
    </>
  );
}

const CHAT: { from: "practice" | "plan" | "tutor" | "you"; name: string; text: string }[] = [
  {
    from: "practice",
    name: "Practice",
    text: "Two comma questions wrong today. The other eight were perfect.",
  },
  { from: "plan", name: "Study plan", text: "On it. Ten-minute comma lesson tomorrow." },
  { from: "tutor", name: "Tutor", text: "Saw that. We'll start there on Thursday." },
  { from: "practice", name: "Practice", text: "And I'll ask again next week, just to be sure." },
  { from: "you", name: "You", text: "you guys know I can read this right" },
];

/** 2. The three of them in a group chat about the student. */
function GroupChat() {
  return (
    <>
      <div className="say">
        <h1>
          <HeadWords text="Your tutor, your study plan and your practice have a group chat about you." />
        </h1>
        <p className="lede">
          When you miss a question, all three know what to do next. That&rsquo;s how our students
          gain <strong>{TRACK_RECORD.averageGain} points</strong> on average.
        </p>
        <Go />
      </div>
      <div className="op-chat">
        <header>
          <span className="op-faces" aria-hidden="true">
            <Face of="practice" />
            <Face of="plan" />
            <Face of="tutor" />
          </span>
          <b>Your 1500</b>
        </header>
        <ol>
          {CHAT.map((m, i) => (
            <li key={m.text} data-from={m.from} style={at(i)}>
              {m.from === "you" ? null : <Face of={m.from} />}
              <div>
                {m.from === "you" ? null : <b>{m.name}</b>}
                <p>{m.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

const CAMPS: [string, string][] = [
  ["Find it", "A 30-minute level check shows what's costing you points."],
  ["Learn it", "Lessons, and live classes with a teacher you can stop and ask."],
  ["Practice it", "Your study plan picks the questions, a little every day."],
  ["Keep it", "It comes back a week later, and your tutor goes over what doesn't stick."],
];

/** 3. The number first, and the route up to it drawn across the mountains. */
function Route() {
  return (
    <>
      <div className="say">
        <h1>
          <HeadWords text="Our average student goes up" /> <Points />
        </h1>
        <p className="lede">
          No tricks. Everything you get wrong goes through these four, until you stop getting it
          wrong.
        </p>
        <Go />
      </div>
      <div className="op-route">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 116.7L100 -16.7" />
        </svg>
        <ol>
          {CAMPS.map(([name, text], i) => (
            <li key={name} style={at(i)}>
              <i aria-hidden="true" />
              <b>{name}</b>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

const Tick = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12.5l4.5 4.500L19 7.5" />
  </svg>
);
const Cross = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 7l10 10M17 7L7 17" />
  </svg>
);

const FACES: Record<string, ReactNode> = {
  practice: <path d="M5 19l1-4L16.5 4.500a2 2 0 0 1 3 3L9 18z" />,
  plan: <path d="M5 7h14v12H5zM5 11h14M9 4v4M15 4v4" />,
  tutor: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c.8-3.6 3.6-5 7-5s6.2 1.4 7 5" />,
};
const Face = ({ of }: { of: string }) => (
  <span className="op-face" data-of={of} aria-hidden="true">
    <svg viewBox="0 0 24 24">{FACES[of]}</svg>
  </span>
);

const OPENINGS = [WrongAnswer, GroupChat, Route];

export default async function OpeningPage({
  searchParams,
}: {
  searchParams: Promise<{ o?: string }>;
}) {
  await liveWords();
  const n = Math.min(Math.max(Number((await searchParams).o) || 1, 1), OPENINGS.length);
  const Opening = OPENINGS[n - 1];
  return (
    <SitePage kind="home" className={litFonts}>
      <section className="claim op" id="claim" data-o={n}>
        <Flock />
        <div className="mist" aria-hidden="true" />
        <Opening />
      </section>
    </SitePage>
  );
}
