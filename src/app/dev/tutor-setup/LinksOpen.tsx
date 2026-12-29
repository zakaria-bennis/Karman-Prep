"use client";

// Design B of Connections, open one: the services at the left, each with its state, and everything known about the
// open one at the right. On a phone it opens under its own name. Opens on whatever needs the tutor.
import { useState } from "react";
import { glass, kit } from "@/components/portal-kit/kit";
import { Logo, Mark, State } from "./Bits";
import { NAME, SAY, useLinks, ZOOM_CHECKS, type Found, type Link, type Links } from "./model";
import s from "./open.module.css";

function Detail({ l, x }: { l: Link; x: Links }) {
  const facts = [
    l.account && ["Account", l.account],
    l.service === "apple" && l.health !== "off" && ["Account", "Apple doesn't tell us"],
    l.plan && ["Plan", l.plan === "Paid plan" ? "Paid" : l.plan],
    l.service === "apple"
      ? l.health !== "off" && ["Apple last looked", l.checked ?? "Not yet"]
      : l.checked && [
          l.health === "unsure"
            ? "Last good check"
            : l.fix && l.service !== "zoom"
              ? "Last worked"
              : "Checked",
          l.checked,
        ],
    l.sent && ["Last session sent", l.sent],
  ].filter((f): f is [string, string] => !!f);
  return (
    <div className={s.detail}>
      <header>
        <Logo of={l.service} size={48} />
        <div>
          <h3>{NAME[l.service]}</h3>
          <State of={l.health} />
        </div>
      </header>
      {l.fix && <p className={s.says}>{l.fix.says}</p>}
      {l.health === "unsure" && (
        <p>{NAME[l.service]} didn&apos;t answer. Nothing is known to be wrong.</p>
      )}
      {l.health === "off" && (
        <p>
          {l.service === "zoom"
            ? SAY.zoom
            : l.service === "apple"
              ? `Your sessions on your iPhone, iPad and Mac. ${SAY.apple}`
              : SAY.calendar}
        </p>
      )}
      {facts.length > 0 && (
        <dl>
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>
                {v[0].toUpperCase() === v[0] || v.includes("@")
                  ? v
                  : v[0].toUpperCase() + v.slice(1)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {l.service === "zoom" && (l.health === "ok" || l.health === "fix") && (
        <ul>
          {ZOOM_CHECKS.slice(1).map((c) => (
            <li key={c.key}>
              <Mark state={l.off.includes(c.key) ? "off" : "on"} />
              {c.label}
            </li>
          ))}
        </ul>
      )}
      {l.service === "apple" && l.health !== "off" && <p>{SAY.apple}</p>}
      <div className={s.acts}>
        {l.fix || l.health === "off" ? (
          <button type="button" className={kit.go} onClick={() => x.connect(l.service)}>
            {l.fix?.label ?? (l.service === "apple" ? "Turn on" : `Connect ${NAME[l.service]}`)}
          </button>
        ) : (
          l.service !== "apple" && (
            <button type="button" className={kit.quiet} disabled={x.checking} onClick={x.check}>
              {x.checking ? "Checking" : "Check now"}
            </button>
          )
        )}
        {l.health !== "off" && l.health !== "checking" && (
          <button type="button" className={kit.quiet} onClick={() => x.drop(l.service)}>
            {l.service === "apple" ? "Turn off" : "Disconnect"}
          </button>
        )}
      </div>
    </div>
  );
}

export default function LinksOpen({ state }: { state: Found }) {
  const x = useLinks(state);
  const [open, setOpen] = useState(
    () => (x.all.find((l) => l.health === "fix" || l.health === "unsure") ?? x.all[0]).service
  );
  const shown = x.all.some((l) => l.service === open) ? open : x.all[0].service;
  return (
    <section className={`${glass} ${s.panel}`} data-wide aria-label="Connections">
      <h2>Connections</h2>
      {x.all.map((l) => (
        <div key={l.service} className={s.one}>
          <button
            type="button"
            aria-expanded={l.service === shown}
            onClick={() => setOpen(l.service)}
          >
            <Logo of={l.service} size={32} />
            <b>{NAME[l.service]}</b>
            <State of={l.health} />
          </button>
          {l.service === shown && <Detail l={l} x={x} />}
        </div>
      ))}
    </section>
  );
}
