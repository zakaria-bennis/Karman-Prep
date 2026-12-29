"use client";

// A tutor's setup (founder, 2026-12-29: "very straightforward and direct... textually explain what we're going to
// use it for, and that gives them the ability to connect, and then just guide them through the connect in
// steps"). Zoom, then a calendar. One step is open at a time and checks itself off.
import { useEffect, useRef } from "react";
import { Head } from "@/app/tutor/_portal/Bits";
import { Logo, Mark } from "@/app/tutor/_portal/ConnectionMarks";
import { glass, kit } from "@/components/portal-kit/kit";
import { SERVICE_NAME as NAME } from "@/lib/tutor-connections/health";
import { CALENDAR, STEPS, type At, type Cal, type Off } from "./setup-steps";
import { useSetup } from "./useSetup";
import s from "./setup.module.css";

const CALS: Cal[] = ["google", "microsoft", "apple"];

export default function Setup({ at, off }: { at: At; off: Off }) {
  const x = useSetup(at, off);
  const { place } = x;
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(place);
  // the button just pressed is gone with its panel, so the keyboard goes to the new one's name
  useEffect(() => {
    if (shown.current !== place) title.current?.focus();
    shown.current = place;
  }, [place]);
  const have = [x.zoom && NAME.zoom, x.cal && NAME[x.cal]].filter(Boolean);
  const name =
    place === "calendar"
      ? "Your calendar"
      : place === "done"
        ? have.length
          ? `${have.join(" and ")} ${have.length > 1 ? "are" : "is"} connected`
          : "Nothing is connected yet"
        : NAME[place];
  const heading = (
    <h2 ref={title} tabIndex={-1}>
      {name}
    </h2>
  );

  return (
    <div className={s.page}>
      <Head title="Set up" />
      <section className={`${glass} ${s.panel}`} aria-label={name} key={place}>
        {place === "done" ? (
          <>
            {heading}
            {have.length < 2 && <p>You can do it later in Account.</p>}
            <a className={`${kit.go} ${s.main}`} href="/dev/tutor-setup">
              Go to Today
            </a>
          </>
        ) : place === "calendar" ? (
          <>
            {heading}
            <p>{CALENDAR}</p>
            <div className={s.picks}>
              {CALS.map((c) => (
                <button key={c} type="button" className={kit.quiet} onClick={() => x.choose(c)}>
                  <Logo of={c} size={32} />
                  {NAME[c]}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <div className={s.name}>
              <Logo of={place} size={44} />
              {heading}
            </div>
            <p>{STEPS[place].use}</p>
            <ol className={s.steps}>
              {STEPS[place].steps.map((step, i) => {
                const here = i === x.n;
                const open = here && !x.looking;
                return (
                  <li
                    key={step.title}
                    data-later={i > x.n || undefined}
                    aria-current={here ? "step" : undefined}
                  >
                    <Mark
                      size={24}
                      state={
                        i < x.n
                          ? "on"
                          : here && x.looking
                            ? "looking"
                            : open && step.away
                              ? "off"
                              : "later"
                      }
                    />
                    <div>
                      <h3>
                        {step.title}
                        {i < x.n && <span className={s.hear}>, done</span>}
                      </h3>
                      {here && x.looking && (
                        <p role="status">{step.button ? "Checking" : "Adding"}</p>
                      )}
                      {open && (
                        <div className={s.open}>
                          <p>{step.words}</p>
                          {step.away && <p>Then come back here.</p>}
                          <button type="button" className={`${kit.go} ${s.main}`} onClick={x.press}>
                            {step.button}
                          </button>
                        </div>
                      )}
                      {!step.button && step.words && <p>{step.words}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        )}
        {place !== "done" && (
          <div className={s.foot}>
            {place !== "zoom" && place !== "calendar" && (
              <button type="button" className={kit.quiet} onClick={() => x.choose("calendar")}>
                Another calendar
              </button>
            )}
            <button type="button" className={kit.quiet} onClick={x.skip}>
              Skip for now
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
