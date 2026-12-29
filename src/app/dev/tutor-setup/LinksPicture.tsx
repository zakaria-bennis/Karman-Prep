"use client";

// Design C of Connections, the picture: Zoom, Karman and the calendar joined by a line each. A whole green line works, a
// broken one doesn't, and what mends it stands under the picture.
import { glass, kit } from "@/components/portal-kit/kit";
import { Logo } from "./Bits";
import { NAME, seenLine, useLinks, type Found, type Link, type Service } from "./model";
import { Wires, type Wire } from "./Wires";
import s from "./picture.module.css";

const WIRE: Record<Link["health"], Wire> = {
  off: "off",
  waiting: "off",
  ok: "on",
  unsure: "unsure",
  fix: "broken",
  checking: "joining",
};

export default function LinksPicture({ state }: { state: Found }) {
  const x = useLinks(state);
  const of = (service: Service) => x.all.find((l) => l.service === service);
  const zoom = of("zoom")!;
  const cal = x.all.find(
    (l) => (l.service === "google" || l.service === "microsoft") && l.health !== "off"
  );
  const apple = of("apple")!;
  // Apple stands in the picture when it is the only calendar
  const main = cal ?? (apple.health !== "off" ? apple : null);
  const under = (l: Link) => (
    <div className={s.under}>
      {l.account}
      <small>
        {l.health === "unsure" && (
          <>
            Couldn&apos;t check just now
            <br />
          </>
        )}
        {seenLine(l)}
      </small>
      {!l.fix && l.health !== "checking" && (
        <button
          type="button"
          className={`${kit.quiet} ${s.drop}`}
          onClick={() => x.drop(l.service)}
        >
          {l.service === "apple" ? "Turn off" : "Disconnect"}
        </button>
      )}
    </div>
  );
  const needs: { l: Link; says: string; label: string }[] = x.all.flatMap((l) => {
    if (l.fix) return [{ l, says: l.fix.says, label: l.fix.label }];
    if (l.health !== "off" || l === main) return [];
    return [
      {
        l,
        says:
          l.service === "zoom"
            ? "Brings in the transcript of each session."
            : l.service === "apple"
              ? "Your sessions on your iPhone, iPad and Mac."
              : "Your sessions, always up to date.",
        label: l.service === "apple" ? "Turn on" : "Connect",
      },
    ];
  });
  return (
    <div className={s.links} data-wide>
      <section className={`${glass} ${s.panel}`} aria-label="Connections">
        <div className={s.head}>
          <h2>Connections</h2>
          {state !== "new" && (
            <button type="button" className={kit.quiet} disabled={x.checking} onClick={x.check}>
              {x.checking ? "Checking" : "Check now"}
            </button>
          )}
        </div>
        <Wires
          names={{ zoom: "Zoom", cal: main ? NAME[main.service] : "Your calendar" }}
          zoom={{
            service: "zoom",
            wire: WIRE[zoom.health],
            under: zoom.health === "off" ? null : under(zoom),
          }}
          cal={{
            service: main?.service ?? "google",
            choices: main ? undefined : ["google", "microsoft", "apple"],
            wire: main ? WIRE[main.health] : "off",
            under: main && under(main),
          }}
        />
        {(needs.length > 0 || (apple !== main && apple.health !== "off")) && (
          <ul className={s.needs}>
            {needs.map(({ l, says, label }, i) => (
              <li key={l.service}>
                <Logo of={l.service} size={32} />
                <p>
                  <b>{NAME[l.service]}</b>
                  <br />
                  {says}
                </p>
                <button
                  type="button"
                  className={i === 0 && (l.fix || state === "new") ? kit.go : kit.quiet}
                  onClick={() => x.connect(l.service)}
                >
                  {label}
                </button>
              </li>
            ))}
            {apple !== main && apple.health !== "off" && (
              <li>
                <Logo of="apple" size={32} />
                <p>
                  <b>Apple Calendar</b>
                  <br />
                  {seenLine(apple)}
                </p>
                <button type="button" className={kit.quiet} onClick={() => x.drop("apple")}>
                  Turn off
                </button>
              </li>
            )}
          </ul>
        )}
      </section>
    </div>
  );
}
