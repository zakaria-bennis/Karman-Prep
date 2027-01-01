"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cut, two, useClock } from "@/app/dashboard/student/_portal/homeworkMotion";
import { Say } from "@/app/dashboard/student/_portal/settingsControls";
import { Empty, Panel, Pill, glass, kit, type Tone } from "@/components/portal-kit/kit";
import {
  NEED_WORDS,
  centralMoment,
  needOf,
  type WorkshopNeed,
} from "@/lib/admin/portal/workshop-rules";
import type { AdminWorkshop, WorkshopsData } from "@/lib/admin/portal/workshops";
import { Avatar } from "../_portal/ui";
import { Sheet } from "../_portal/client";
import { DayTile, Follows, OpenList, OpenRow, op, usePress } from "../_portal/opens";
import ui from "../_portal/admin.module.css";
import { addWorkshop, callOffWorkshop, saveRecording } from "./actions";
import WorkshopFields, { HostField, type Host } from "./WorkshopFields";
import w from "./workshops.module.css";

const TONE: Record<WorkshopNeed, Tone> = {
  off: "calm",
  both: "warn",
  host: "warn",
  link: "warn",
  ready: "good",
  live: "good",
  recording: "warn",
  done: "calm",
};
const said = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", ...o });
const clock = (iso: string) => said(iso, { hour: "numeric", minute: "2-digit" });
const long = (iso: string) => said(iso, { weekday: "long", month: "long", day: "numeric" });
const short = (iso: string) => said(iso, { weekday: "short", hour: "numeric", minute: "2-digit" });
const coming = (n: number) => (n === 1 ? "1 student" : `${n} students`);
const whichOf = (e: AdminWorkshop) => (e.id ? { id: e.id } : { key: e.key! });
/** A Sunday keeps its key when it is saved for the first time and gets its row: it stays open then. */
const idOf = (e: AdminWorkshop) => e.key ?? e.id!;

export default function Workshops({ ahead, past, hosts }: WorkshopsData) {
  const now = useClock();
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const next = ahead.find((e) => !e.cancelled) ?? null;
  return (
    <div className={ui.stack}>
      {next && <Next event={next} now={now} />}
      <Panel
        title="Coming up"
        action={
          <button type="button" className={kit.go} onClick={() => setAdding(true)}>
            Add one
          </button>
        }
      >
        {added && <Say tone="done">{added}</Say>}
        {ahead.length === 0 ? (
          <Empty title="None on the calendar">
            The Sundays appear here about a month ahead. You can add one any day.
          </Empty>
        ) : (
          <OpenList label="Coming workshops">
            {ahead.map((e, i) => {
              const need = needOf(e, now);
              return (
                <OpenRow
                  key={idOf(e)}
                  id={idOf(e)}
                  i={i}
                  lead={<DayTile iso={e.startsAt} dim={e.cancelled} />}
                  title={<span data-off={e.cancelled || undefined}>{e.title}</span>}
                  detail={[
                    short(e.startsAt),
                    e.hostName,
                    e.people.length ? coming(e.people.length) : null,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  under
                  end={<Pill tone={TONE[need]}>{NEED_WORDS[need]}</Pill>}
                >
                  <Ahead event={e} hosts={hosts} />
                </OpenRow>
              );
            })}
          </OpenList>
        )}
      </Panel>
      {past.length > 0 && (
        <Follows>
          <Panel title="Past">
            <OpenList label="Past workshops">
              {past.map((e, i) => {
                const need = needOf(e, now);
                return (
                  <OpenRow
                    key={idOf(e)}
                    id={idOf(e)}
                    i={i}
                    lead={<DayTile iso={e.startsAt} dim={e.cancelled} />}
                    title={<span data-off={e.cancelled || undefined}>{e.title}</span>}
                    detail={
                      [e.hostName, e.people.length ? `${e.people.length} signed up` : null]
                        .filter(Boolean)
                        .join(", ") || "Nobody signed up"
                    }
                    under
                    end={<Pill tone={TONE[need]}>{NEED_WORDS[need]}</Pill>}
                  >
                    <Past event={e} />
                  </OpenRow>
                );
              })}
            </OpenList>
          </Panel>
        </Follows>
      )}
      <Sheet open={adding} close={() => setAdding(false)} title="Add a workshop">
        <Add
          hosts={hosts}
          onAdded={(m) => {
            setAdding(false);
            setAdded(m);
          }}
        />
      </Sheet>
    </div>
  );
}

/** The next one: what it is, how long until it starts, and who is coming. */
function Next({ event: e, now }: { event: AdminWorkshop; now: number }) {
  const c = cut(Date.parse(e.startsAt) - now);
  const live = Date.parse(e.startsAt) <= now;
  const need = needOf(e, now);
  return (
    <section className={`${glass} ${w.next}`} aria-label="The next workshop">
      <div className={w.what}>
        <small>
          {long(e.startsAt)}, {clock(e.startsAt)} Central
        </small>
        <h2>{e.title}</h2>
        <p>
          {e.hostName ? `Taught by ${e.hostName}` : "Nobody teaches it yet"}
          <Pill tone={TONE[need]}>{NEED_WORDS[need]}</Pill>
        </p>
        {e.joinUrl && (
          <a
            className={live ? kit.go : kit.quiet}
            href={e.joinUrl}
            target="_blank"
            rel="noreferrer"
          >
            {live ? "Join on Zoom" : "Open the Zoom link"}
          </a>
        )}
      </div>
      <dl className={w.count} suppressHydrationWarning>
        {live ? (
          <div>
            <dd>Now</dd>
            <dt>On air</dt>
          </div>
        ) : (
          (
            [
              [c.days, "days"],
              [c.hours, "hours"],
              [c.minutes, "min"],
            ] as const
          ).map(([n, word]) => (
            <div key={word}>
              <dd suppressHydrationWarning>{two(n)}</dd>
              <dt>{word}</dt>
            </div>
          ))
        )}
      </dl>
      <div className={w.who}>
        <b>{e.people.length}</b>
        <span>signed up</span>
        {e.people.length > 0 && (
          <ul aria-label="Some of them">
            {e.people.slice(-5).map((p) => (
              <li key={p.id}>
                <Avatar name={p.name} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function Names({ people }: { people: AdminWorkshop["people"] }) {
  const [all, setAll] = useState(false);
  if (!people.length) return null;
  const shown = all ? people : people.slice(0, 8);
  return (
    <section className={w.names}>
      <h3>{coming(people.length)}</h3>
      <ul className={op.names}>
        {shown.map((p) => (
          <li key={p.id}>
            <Link href={`/admin/people/${p.id}`}>
              <Avatar name={p.name} />
              <span>
                <b>{p.name}</b>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {people.length > shown.length && (
        <button type="button" className={kit.quiet} onClick={() => setAll(true)}>
          {people.length - shown.length} more
        </button>
      )}
    </section>
  );
}

function Ahead({ event: e, hosts }: { event: AdminWorkshop; hosts: Host[] }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const { busy, problem, press } = usePress();
  const move = (off: boolean) =>
    press(
      "off",
      () => callOffWorkshop({ which: whichOf(e), off }),
      () => {
        setAsking(false);
        router.refresh();
      }
    );
  if (e.cancelled)
    return (
      <>
        <p className={op.quote}>
          It is off every student&rsquo;s calendar.
          {e.people.length > 0 && ` ${coming(e.people.length)} had signed up.`}
        </p>
        <div className={op.buttons}>
          <button
            type="button"
            className={kit.go}
            aria-busy={busy !== null || undefined}
            onClick={() => move(false)}
          >
            Put it back
          </button>
        </div>
        {problem && <Say tone="problem">{problem}</Say>}
        <Names people={e.people} />
      </>
    );
  return (
    <>
      <WorkshopFields
        which={whichOf(e)}
        title={e.title}
        hostId={e.hostId}
        joinUrl={e.joinUrl}
        hosts={hosts}
        onSaved={() => router.refresh()}
      >
        <button type="button" className={kit.quiet} onClick={() => setAsking(true)}>
          Call it off
        </button>
      </WorkshopFields>
      <Names people={e.people} />
      <Sheet open={asking} close={() => setAsking(false)} title="Call it off?">
        <p>
          {e.title}, {long(e.startsAt)}. It leaves every student&rsquo;s calendar.
          {e.people.length > 0 &&
            ` ${coming(e.people.length)} signed up, and Karman emails them that it is off.`}
        </p>
        <div className={op.buttons}>
          <button
            type="button"
            className={kit.danger}
            disabled={busy !== null}
            onClick={() => move(true)}
          >
            Yes, call it off
          </button>
          <button type="button" className={kit.quiet} onClick={() => setAsking(false)}>
            Keep it
          </button>
        </div>
        {problem && <Say tone="problem">{problem}</Say>}
      </Sheet>
    </>
  );
}

function Past({ event: e }: { event: AdminWorkshop }) {
  const router = useRouter();
  const [link, setLink] = useState(e.recordingUrl ?? "");
  const [done, setDone] = useState<string | null>(null);
  const { busy, problem, press } = usePress();
  if (e.cancelled) return <p className={op.quote}>This one was called off.</p>;
  return (
    <>
      <form
        className={ui.stack}
        onSubmit={(ev) => {
          ev.preventDefault();
          void press(
            "save",
            () => saveRecording({ id: e.id, recordingUrl: link }),
            (m) => {
              setDone(m ?? "Saved.");
              router.refresh();
            }
          );
        }}
      >
        <label className={ui.field}>
          <span>Recording link</span>
          <input
            className={ui.input}
            value={link}
            inputMode="url"
            autoComplete="off"
            placeholder="Paste it here"
            onChange={(ev) => {
              setDone(null);
              setLink(ev.target.value);
            }}
          />
        </label>
        <div className={op.buttons}>
          <button
            className={kit.go}
            disabled={link === (e.recordingUrl ?? "")}
            aria-busy={busy !== null || undefined}
          >
            Save
          </button>
          {e.recordingUrl && (
            <a className={kit.quiet} href={e.recordingUrl} target="_blank" rel="noreferrer">
              Watch it
            </a>
          )}
        </div>
        {problem ? (
          <Say tone="problem">{problem}</Say>
        ) : done ? (
          <Say tone="done">{done}</Say>
        ) : null}
      </form>
      <Names people={e.people} />
    </>
  );
}

function Add({ hosts, onAdded }: { hosts: Host[]; onAdded: (message: string) => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [day, setDay] = useState("");
  const [time, setTime] = useState("17:00");
  const [minutes, setMinutes] = useState(60);
  const [host, setHost] = useState("");
  const [link, setLink] = useState("");
  const { busy, problem, press } = usePress();
  const at = day ? centralMoment(day, time) : null;
  // why the button is gray
  const left = [
    !title.trim() && "a topic",
    at === null && "a day and time",
    !host && "who teaches it",
  ].filter((x) => x !== false);
  return (
    <form
      className={ui.stack}
      onSubmit={(ev) => {
        ev.preventDefault();
        void press(
          "add",
          () => addWorkshop({ title, day, time, minutes, hostId: host, joinUrl: link }),
          (m) => {
            router.refresh();
            onAdded(m ?? "Added.");
          }
        );
      }}
    >
      <div className={op.fields}>
        <label className={ui.field} data-wide>
          <span>Topic</span>
          <input className={ui.input} value={title} onChange={(ev) => setTitle(ev.target.value)} />
        </label>
        <label className={ui.field}>
          <span>Day</span>
          <input
            className={ui.input}
            type="date"
            value={day}
            onChange={(ev) => setDay(ev.target.value)}
          />
        </label>
        <label className={ui.field}>
          <span>Starts, Central time</span>
          <input
            className={ui.input}
            type="time"
            value={time}
            onChange={(ev) => setTime(ev.target.value)}
          />
        </label>
        <label className={ui.field}>
          <span>How long</span>
          <select
            className={ui.select}
            value={minutes}
            onChange={(ev) => setMinutes(Number(ev.target.value))}
          >
            {[30, 45, 60, 90, 120].map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </select>
        </label>
        <HostField value={host} hosts={hosts} onChange={setHost} />
        <label className={ui.field} data-wide>
          <span>Zoom link, if you have it</span>
          <input
            className={ui.input}
            value={link}
            inputMode="url"
            autoComplete="off"
            onChange={(ev) => setLink(ev.target.value)}
          />
        </label>
      </div>
      <div className={op.buttons}>
        <button
          className={kit.go}
          disabled={left.length > 0}
          aria-busy={busy !== null || undefined}
        >
          Add it
        </button>
        {left.length > 0 && left.length < 3 && (
          <span className={w.reads}>Still needs {left.join(" and ")}.</span>
        )}
        {at !== null && left.length === 0 && (
          <span className={w.reads}>
            {long(new Date(at).toISOString())}, {clock(new Date(at).toISOString())}
          </span>
        )}
      </div>
      {problem && <Say tone="problem">{problem}</Say>}
    </form>
  );
}
