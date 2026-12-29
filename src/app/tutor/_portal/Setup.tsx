"use client";

// A tutor's setup (founder, 2026-12-29: "very straightforward and direct... textually explain what we're going to
// use it for, and that gives them the ability to connect, and then just guide them through the connect in
// steps"). Zoom, then a calendar. One step is open at a time and checks itself off.
import { useEffect, useRef, useState } from "react";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { glass, kit } from "@/components/portal-kit/kit";
import { SERVICE_NAME as NAME } from "@/lib/tutor-connections/health";
import { Head } from "./Bits";
import { actionAppleLink } from "./connection-actions";
import { Logo, Mark } from "./ConnectionMarks";
import type { Go } from "./go";
import { CALENDAR, STEPS, type Step } from "./setup-steps";
import { useTutor } from "./tutorData";
import { useSetup } from "./useSetup";
import { useWayBack } from "./wayBack";
import s from "./setup.module.css";

export default function Setup({
  at,
  onGo,
}: {
  /** The service to open on, or anything else for the first thing not done. */
  at: string;
  onGo: Go;
}) {
  const { readOnly } = useTutor();
  const x = useSetup(at);
  const { place } = x;
  const back = useWayBack(true);
  const [wrong, setWrong] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(place);
  // the button just pressed is gone with its panel, so the keyboard goes to the new one's name
  useEffect(() => {
    if (shown.current !== place) title.current?.focus();
    shown.current = place;
  }, [place]);

  if (x.lost)
    return (
      <div className={s.page}>
        <Head title="Set up" />
        <section className={`${glass} ${s.panel}`} aria-label="Not loaded">
          <p>This didn&apos;t load. Check the connection and try again.</p>
          <button
            type="button"
            className={`${kit.quiet} ${s.main}`}
            disabled={x.checking}
            onClick={x.check}
          >
            Try again
          </button>
        </section>
      </div>
    );

  const have = x.connected.map((c) => NAME[c.service]);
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
  const subscribe = async () => {
    setBusy(true);
    setWrong(null);
    const r = await actionAppleLink({ do: "show" }).catch(() => null);
    setBusy(false);
    if (!r?.ok || !r.value) return setWrong(r && !r.ok ? r.error : "That didn't work. Try again.");
    x.press();
    window.location.assign(r.value.open);
  };
  const buttonOf = (step: Step) => {
    const look = `${kit.go} ${s.main}`;
    return step.href ? (
      <a
        className={look}
        href={readOnly ? undefined : step.href}
        // without an href a screen reader reads plain text: still a link, disabled
        role={readOnly ? "link" : undefined}
        aria-disabled={readOnly || undefined}
        {...(step.href.startsWith("http")
          ? { target: "_blank", rel: "noreferrer", onClick: x.press }
          : {})}
      >
        {step.button}
      </a>
    ) : (
      <button
        type="button"
        className={look}
        disabled={readOnly || busy}
        onClick={() => void subscribe()}
      >
        {step.button}
      </button>
    );
  };
  // said by the one it is about, not by another opened after it
  const problem = (place === "apple" && wrong) || (place === at && back?.text);

  return (
    <div className={s.page}>
      <Head title="Set up" />
      <section className={`${glass} ${s.panel}`} aria-label={name} key={place}>
        {place === "done" ? (
          <>
            {heading}
            {x.appleWaits ? (
              <p>Waiting for Apple</p>
            ) : (
              x.left && <p>You can do it later in Account.</p>
            )}
            <button
              type="button"
              className={`${kit.go} ${s.main}`}
              onClick={() => onGo({ page: "today" })}
            >
              Go to Today
            </button>
          </>
        ) : place === "calendar" ? (
          <>
            {heading}
            <p>{CALENDAR}</p>
            <div className={s.picks}>
              {x.cals.map((c) => (
                <button
                  key={c.service}
                  type="button"
                  className={kit.quiet}
                  disabled={c.health === "soon"}
                  onClick={() => x.choose(c.service)}
                >
                  <Logo of={c.service} size={32} />
                  {NAME[c.service]}
                  {c.health === "soon" && <small>Coming soon</small>}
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
                const open = here && !x.looking && !x.unsure;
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
                            : open && place === "zoom" && i > 0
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
                          {place === "apple" && x.appleWaits && (
                            <p role="status">Waiting for Apple</p>
                          )}
                          {problem && <Say tone="problem">{problem}</Say>}
                          {buttonOf(step)}
                        </div>
                      )}
                      {here && x.unsure && (
                        <div className={s.open}>
                          <p role="status">Couldn&apos;t check</p>
                          <button
                            type="button"
                            className={`${kit.quiet} ${s.main}`}
                            onClick={x.check}
                          >
                            Check now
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
            {place !== "zoom" && place !== "calendar" && x.cals.length > 1 && (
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
