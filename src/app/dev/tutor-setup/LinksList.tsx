"use client";

// Design A of Connections, one list: every service in one panel, whose it is, whether it works and when it was
// last checked, read at a glance without opening anything. What broke says so in its own row, with its button.
import { Group } from "@/app/dashboard/student/_portal/settingsControls";
import { kit } from "@/components/portal-kit/kit";
import { Logo, State } from "./Bits";
import { NAME, seenLine, useLinks, type Found } from "./model";
import s from "./list.module.css";

export default function LinksList({ state }: { state: Found }) {
  const x = useLinks(state);
  const first = x.all.find((l) => l.fix)?.service;
  return (
    <Group>
      <div className={s.head}>
        <h2>Connections</h2>
        <button type="button" className={kit.quiet} disabled={x.checking} onClick={x.check}>
          {x.checking ? "Checking" : "Check now"}
        </button>
      </div>
      {x.all.map((l) => (
        <div key={l.service} className={s.row}>
          <Logo of={l.service} size={36} />
          <div className={s.who}>
            <b>{NAME[l.service]}</b>
            {l.account && <span>{l.account}</span>}
            {l.health === "off" ? (
              <small>
                {l.service === "zoom"
                  ? "Brings in your transcripts"
                  : l.service === "apple"
                    ? "Your sessions on iPhone and Mac"
                    : "Shows your sessions there"}
              </small>
            ) : (
              <small>{[l.plan, seenLine(l)].filter(Boolean).join(". ")}</small>
            )}
          </div>
          {l.health === "off" ? (
            <button
              type="button"
              className={state === "new" && l.service === "zoom" ? kit.go : kit.quiet}
              onClick={() => x.connect(l.service)}
            >
              {l.service === "apple" ? "Turn on" : "Connect"}
            </button>
          ) : (
            <State of={l.health} />
          )}
          {l.fix ? (
            <div className={s.fix}>
              <p>{l.fix.says}</p>
              <button
                type="button"
                className={l.service === first ? kit.go : kit.quiet}
                onClick={() => x.connect(l.service)}
              >
                {l.fix.label}
              </button>
            </div>
          ) : (
            l.health !== "off" &&
            l.health !== "checking" && (
              <button type="button" className={s.drop} onClick={() => x.drop(l.service)}>
                {l.service === "apple" ? "Turn off" : "Disconnect"}
              </button>
            )
          )}
        </div>
      ))}
    </Group>
  );
}
