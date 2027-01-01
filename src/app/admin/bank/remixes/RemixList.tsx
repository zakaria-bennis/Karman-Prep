"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import lib from "@/app/dashboard/student/_portal/library.module.css";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { SLIDE, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { Empty, Panel, Pill, kit, type Tone } from "@/components/portal-kit/kit";
import { WANTED, type Level } from "@/lib/remix/aim";
import type { AdminRemix, RemixPair } from "@/lib/admin/portal/remixes";
import { useStill } from "@/lib/painting/useStill";
import { Avatar } from "../../_portal/ui";
import { First } from "../../_portal/First";
import { OpenList, OpenRow, op, usePress } from "../../_portal/opens";
import ui from "../../_portal/admin.module.css";
import AsStudent from "../AsStudent";
import { pullRemix, putRemixBack, remixPair } from "./actions";
import { yearOf } from "@/lib/admin/portal/year";
import r from "./remixes.module.css";

const VIEWS = [
  ["all", "Latest", (x: AdminRemix) => x.latest],
  ["told", "Reported", (x: AdminRemix) => x.problems.length > 0],
  ["out", "Taken out", (x: AdminRemix) => x.status === "pulled"],
] as const;
type View = (typeof VIEWS)[number][0];

const STAND: Record<AdminRemix["status"], [string, Tone]> = {
  ready: ["In use", "good"],
  pulled: ["Taken out", "warn"],
  making: ["Being written", "calm"],
  failed: ["Not used", "calm"],
};
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    ...yearOf(iso),
    hour: "numeric",
    minute: "2-digit",
  });

export default function RemixList({
  list,
  all,
  first,
}: {
  list: AdminRemix[];
  all: number;
  first: string | null;
}) {
  const still = useStill();
  const [view, setView] = useState<View>("all");
  const shown = useMemo(() => {
    const fits = VIEWS.find(([k]) => k === view)![2];
    // one opened from Today is listed however old it is
    return list.filter((x) => fits(x) || (view === "all" && x.id === first));
  }, [list, view, first]);
  return (
    <Panel
      title="Remixes"
      action={
        <div className={`${lib.filter} ${r.views}`} role="group" aria-label="Show">
          {VIEWS.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}>
              {view === k && (
                <motion.span
                  layoutId="remix-view"
                  className={lib.lens}
                  transition={still ? STILL : SLIDE}
                />
              )}
              <span>{label}</span>
            </button>
          ))}
        </div>
      }
    >
      {shown.length === 0 ? (
        <Empty
          title={
            view === "told" ? "Nothing reported" : view === "out" ? "None taken out" : "None yet"
          }
        >
          {view === "all"
            ? "When a student asks for another question like one they missed, it shows here."
            : undefined}
        </Empty>
      ) : (
        <OpenList key={view} label="Remixes" first={first}>
          {shown.map((x, i) => (
            <OpenRow
              key={x.id}
              id={x.id}
              i={i}
              lead={<Avatar name={x.askedBy} />}
              title={x.skill}
              detail={`${x.askedBy}, ${when(x.at)}`}
              end={
                <>
                  {x.answered > 0 && (
                    <span className={r.did}>
                      {x.right} of {x.answered} right
                    </span>
                  )}
                  <Pill
                    tone={x.problems.length && x.status === "pulled" ? "bad" : STAND[x.status][1]}
                  >
                    {x.problems.length && x.status === "pulled" ? "Reported" : STAND[x.status][0]}
                  </Pill>
                </>
              }
            >
              <Pair remix={x} />
            </OpenRow>
          ))}
        </OpenList>
      )}
      {view === "all" && <First n={shown.length} of={all} />}
    </Panel>
  );
}

function Pair({ remix }: { remix: AdminRemix }) {
  const router = useRouter();
  const [pair, setPair] = useState<RemixPair | null | "reading">("reading");
  const { busy, problem, press } = usePress();
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    remixPair({ remixId: remix.id }).then(
      (p) => on && setPair(p),
      () => on && setPair(null)
    );
    return () => {
      on = false;
    };
  }, [remix.id]);
  if (pair === "reading")
    return (
      <div className={r.pair}>
        <div className={`${op.wait} ${r.tall}`} role="status" aria-label="Loading" />
        <div className={`${op.wait} ${r.tall}`} />
      </div>
    );
  if (!pair) return <Say tone="problem">This didn&rsquo;t load. Close it and try again.</Say>;
  const out = remix.status === "pulled";
  return (
    <>
      {remix.problems.length > 0 && (
        <ul className={r.told} aria-label="What students said">
          {remix.problems.map((p, i) => (
            <li key={i}>
              <Avatar name={p.who} />
              <p>
                <b>{p.said}</b>
                <small>{p.who}</small>
              </p>
            </li>
          ))}
        </ul>
      )}
      <div className={r.pair}>
        <section aria-label="The new one">
          <h3>New</h3>
          {pair.remix ? (
            <AsStudent {...pair.remix} />
          ) : (
            <p className={r.none}>
              {remix.status === "making"
                ? "Still being written."
                : "Three tries did not pass the checks, so no student saw it."}
            </p>
          )}
        </section>
        <section aria-label="The one it came from">
          <h3>From</h3>
          {pair.source ? (
            <AsStudent {...pair.source} />
          ) : (
            <p className={r.none}>The first question could not be read.</p>
          )}
        </section>
      </div>
      {pair.record && <Checks record={pair.record} answer={pair.key} level={pair.level} />}
      <div className={op.buttons}>
        {(remix.status === "ready" || out) && (
          <button
            type="button"
            className={out ? kit.go : kit.danger}
            aria-busy={(out && busy !== null) || undefined}
            disabled={!out && busy !== null}
            onClick={() =>
              press(
                "move",
                () => (out ? putRemixBack : pullRemix)({ remixId: remix.id }),
                (m) => {
                  setSaid(m ?? null);
                  router.refresh();
                }
              )
            }
          >
            {out ? "Put it back" : "Take it out"}
          </button>
        )}
        <Link className={kit.quiet} href={`/admin/bank/${pair.sourceId}`}>
          Open the first one
        </Link>
      </div>
      {problem ? <Say tone="problem">{problem}</Say> : said ? <Say tone="done">{said}</Say> : null}
    </>
  );
}

/** What the two readers said of it before any student saw it (record, kept with each one). */
function Checks({
  record,
  answer,
  level,
}: {
  record: NonNullable<RemixPair["record"]>;
  level: number;
  answer: string | null;
}) {
  const { solved, judged, tries } = record;
  const same =
    solved.answer.trim().charAt(0).toUpperCase() === (answer ?? "").charAt(0).toUpperCase();
  const checks: Array<[boolean, string]> = [
    [
      same,
      `Solved without the answer: got ${solved.answer}${same ? ", the right one" : `, not ${answer}`}`,
    ],
    [!solved.also_defensible.length, "Only one answer can be right"],
    [judged.same_idea, "Tests the same idea"],
    // the first ones were made before a remix was written for a mistake
    ...(judged.same_trap === undefined
      ? []
      : [[judged.same_trap, "Catches the same mistake"] as [boolean, string]]),
    [
      judged.difficulty === WANTED[level as Level],
      judged.difficulty === "same"
        ? "As hard as the first"
        : `It is ${judged.difficulty}${level ? ", as asked" : ""}`,
    ],
    [!judged.too_close, "Not a copy"],
    [judged.explanation_right, "The explanation is right"],
  ];
  const notes = [...solved.problems, ...judged.problems];
  return (
    <section className={r.checks} aria-label="Checks">
      <h3>
        Checks <small>{tries === 1 ? "First try" : `Try ${tries}`}</small>
      </h3>
      <ul>
        {checks.map(([ok, words]) => (
          <li key={words} data-ok={ok}>
            <svg
              viewBox="0 0 20 20"
              width="20"
              height="20"
              role="img"
              aria-label={ok ? "Yes" : "No"}
            >
              <circle cx="10" cy="10" r="9" />
              <path d={ok ? "M6 10.300l2.700 2.700L14 7.500" : "M7 7l6 6M13 7l-6 6"} />
            </svg>
            {words}
          </li>
        ))}
      </ul>
      {notes.length > 0 && <p className={op.quote}>{notes.join("\n")}</p>}
      {solved.work && (
        <details className={ui.sub}>
          <summary>
            <span>How it was solved</span>
          </summary>
          <p className={op.quote}>{solved.work}</p>
        </details>
      )}
    </section>
  );
}
