"use client";
// Where the score can take them (founder, 2026-11-28: "give them a reason behind the actual exam"):
// colleges whose admitted students average the score they have now, and the ones that come into range
// as it rises, set beside what Karman's guarantee promises from that starting score. The college
// figures are public and named with their source (college-sat.ts); the promise is the guarantee's own
// (GUARANTEE.bands in offer.ts). A score in range is never called an admission.
import { useEffect, useRef, useState } from "react";
import { collegesBetween, statesNear, type CollegeSat } from "@/lib/marketing/college-sat";
import { GUARANTEE, MARCH_PROGRAM, PRIVATE_PACKAGES, TRACK_RECORD } from "@/lib/marketing/offer";
import { schoolByLogo } from "@/lib/marketing/schools";
import s from "./exam.module.css";
import r from "./reach.module.css";

interface Step {
  key: string;
  score: number;
  /** "Today", or the points added. */
  title: string;
  /** A plain fact about this step (the founder's own figure). */
  fact?: string;
  /** Which promise reaches this score, when one does. */
  promise?: string;
  colleges: CollegeSat[];
}

/** The school's own logo, cut out with nothing behind it (as on the home page); nothing when none
 *  is on file. A one-color logo turns white on the dark glass; a few have their own night file. */
function Logo({ college }: { college: CollegeSat }) {
  const school = college.logo ? schoolByLogo(college.logo) : undefined;
  if (!school) return null;
  const day = `/site/schools/${school.logo}.svg`;
  return (
    <span className={r.logo} data-night={school.night ?? "same"} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG logos */}
      <img src={day} alt="" decoding="async" loading="lazy" draggable={false} />
      {school.night === "file" ? (
        // eslint-disable-next-line @next/next/no-img-element -- small static SVG logos
        <img
          src={`/site/schools/night/${school.logo}.svg`}
          alt=""
          decoding="async"
          loading="lazy"
          draggable={false}
        />
      ) : null}
    </span>
  );
}

const cap = (n: number) => Math.min(GUARANTEE.topScore, n);

export function stepsFor(total: number, near: readonly string[]): Step[] {
  const band = GUARANTEE.bands.find((b) => total <= b.upTo) ?? null;
  const p20 = PRIVATE_PACKAGES.find((p) => p.id === "private-20");
  const marks: Omit<Step, "colleges">[] = [{ key: "now", score: total, title: "Today" }];
  if (band) {
    marks.push({
      key: "cohort",
      score: cap(total + band.cohort),
      title: `+${band.cohort}`,
      promise: `Promised on the ${MARCH_PROGRAM.planName}`,
    });
    marks.push({
      key: "private",
      score: cap(total + band.private),
      title: `+${band.private}`,
      promise: `Promised on ${p20?.name ?? "private tutoring"}`,
    });
  } else marks.push({ key: "200", score: cap(total + 200), title: "+200" });
  marks.push({
    key: "300",
    score: cap(total + 300),
    title: "+300",
    fact: `${TRACK_RECORD.gain300} of our students get here`,
  });
  const steps: Step[] = [];
  let from = 0;
  for (const mark of marks) {
    if (steps.some((x) => x.score === mark.score)) continue;
    // today's colleges are the ones just at or under the score; each later step adds the new ones
    const colleges =
      mark.key === "now"
        ? collegesBetween(total - 120, total + 20, near)
        : collegesBetween(from, mark.score + 20, near);
    from = mark.score + 20;
    steps.push({ ...mark, colleges });
  }
  return steps.filter((x) => x.key === "now" || x.colleges.length > 0);
}

export function ExamReach({ total }: { total: number }) {
  // the nearby colleges come first: the browser's time zone is the only thing that says where
  // the student is, and it is read after the page is drawn so server and browser agree
  const [near, setNear] = useState<string[]>([]);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    setNear(statesNear(Intl.DateTimeFormat().resolvedOptions().timeZone ?? null));
  }, []);
  // each step slides in from the side as it scrolls into view, and they end lined up
  useEffect(() => {
    const rows = [...(list.current?.children ?? [])];
    if (!("IntersectionObserver" in window))
      return rows.forEach((r) => r.setAttribute("data-in", ""));
    const seen = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute("data-in", "");
          seen.unobserve(entry.target);
        }),
      { threshold: 0.25 }
    );
    rows.forEach((row) => seen.observe(row));
    return () => seen.disconnect();
  }, [near]);
  const steps = stepsFor(total, near);
  if (steps.every((x) => x.colleges.length === 0)) return null;
  const promised = steps.some((x) => x.promise);
  return (
    <div className={`${s.block} ${s.rise}`}>
      <h2 className={s.label}>
        Where this score can take you{" "}
        <span className={r.unit}>Average SAT of admitted students</span>
      </h2>
      <ol className={r.stairs} ref={list}>
        {steps.map((step, i) => (
          <li
            key={step.key}
            style={{ "--i": i } as React.CSSProperties}
            data-promise={step.promise ? true : undefined}
          >
            <div className={r.mark}>
              <b>{step.score}</b>
              <span>{step.title}</span>
              {step.promise ? <em>{step.promise}</em> : null}
              {step.fact ? <em>{step.fact}</em> : null}
            </div>
            <ul className={r.chips}>
              {step.colleges.length === 0 ? (
                <li className={r.none}>You are here.</li>
              ) : (
                step.colleges.map((c) => (
                  <li key={c.id}>
                    <Logo college={c} />
                    <strong>{c.name}</strong>
                    <span>
                      <i>averages </i>
                      {c.sat}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </li>
        ))}
      </ol>
      {promised ? (
        <a className={r.promise} href="/guarantee" target="_blank" rel="noreferrer">
          Our guarantee
        </a>
      ) : null}
    </div>
  );
}
