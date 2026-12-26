"use client";
import { useState } from "react";
import { DayBars, Panel, Ring } from "@/components/portal-kit/kit";
import { AssignButton, AssignRoom } from "@/app/school/_portal/AssignRoom";
import { QUIET as QUIET_BTN } from "@/app/school/_portal/btn";
import { Head, initials } from "@/app/school/_portal/bits";
import People from "@/app/school/_portal/People";
import { Pieces } from "@/app/school/_portal/Pieces";
import s from "@/app/school/_portal/school.module.css";
import t from "@/app/school/_portal/today.module.css";
import {
  ANSWERED,
  CLASS,
  DAYS,
  GROUPS,
  KIT,
  LETTERS,
  NEEDS,
  PIECES,
  PROBLEMS,
  QUIET,
  STEADY,
  seatOf,
  type Problem,
} from "./samples";
import l from "./looks.module.css";

const start = (p: Problem, seatIds?: string[]) => ({ classId: "p2", skillId: p.skillId, seatIds });

function Week() {
  return (
    <Panel label="This week" className={`${t.side} ${s.now}`}>
      <Ring value={ANSWERED / CLASS.length} label="20 of 24 practiced this week">
        <b>
          20<small> of 24</small>
        </b>
        practiced
      </Ring>
      <DayBars
        label="Students who practiced on each of the last seven days"
        bars={DAYS.map((value, i) => ({ name: LETTERS[i], value }))}
      />
    </Panel>
  );
}
const Needs = () => (
  <Panel title="Needs you">
    <People people={NEEDS} letters={LETTERS} />
  </Panel>
);
const Homework = () => (
  <Panel title="Homework">
    <div className={l.pieces}>
      <Pieces pieces={PIECES} />
    </div>
  </Panel>
);

/** The class as a square each, the ones who miss it in coral. */
function Many({ p }: { p: Problem }) {
  return (
    <div className={l.many}>
      <p>
        <b>{p.who.length}</b> of {CLASS.length} students miss this
      </p>
      <span aria-hidden="true">
        {CLASS.map((name, i) => (
          <i key={name} data-miss={i < p.who.length || undefined} />
        ))}
      </span>
    </div>
  );
}

function One() {
  return (
    <>
      <Panel title="Teach this week">
        <ul className={l.three}>
          {PROBLEMS.map((p, i) => (
            <li key={p.skillId}>
              <h3>{p.name}</h3>
              <Many p={p} />
              <p className={l.says}>{p.says}</p>
              <AssignButton tone={i ? "quiet" : "go"} start={start(p)} hears={`Assign ${p.name}`} />
            </li>
          ))}
        </ul>
      </Panel>
      <div className={t.today}>
        <Week />
        <Needs />
        <Homework />
      </div>
    </>
  );
}

function Two() {
  const [on, setOn] = useState(0);
  const p = PROBLEMS[on];
  return (
    <div className={l.two}>
      <Week />
      <Panel title="Teach this week" className={l.lesson}>
        <div className={l.tabs} role="group" aria-label="Skill">
          {PROBLEMS.map((x, i) => (
            <button key={x.skillId} type="button" aria-pressed={i === on} onClick={() => setOn(i)}>
              <b>{x.name}</b>
              <small>{x.who.length} of 24 miss this</small>
            </button>
          ))}
        </div>
        <p className={l.asks}>{p.asks}</p>
        <ol className={l.picks}>
          {p.choices.map((c, i) => (
            <li
              key={c.text}
              data-right={c.right}
              data-most={(!c.right && c.picked > 5) || undefined}
            >
              <u style={{ width: `${(c.picked / ANSWERED) * 100}%` }} />
              <i>{"ABCD"[i]}</i>
              <span>{c.text}</span>
              <small>
                {c.right ? "Right answer, " : ""}
                {c.picked} {c.picked === 1 ? "student" : "students"}
              </small>
            </li>
          ))}
        </ol>
        <p className={l.says}>{p.says}</p>
        <div className={l.acts}>
          <AssignButton start={start(p)} hears={`Assign ${p.name}`} />
          <button type="button" className={QUIET_BTN}>
            Show on the board
          </button>
        </div>
      </Panel>
      <div className={l.stack}>
        <Needs />
        <Homework />
      </div>
    </div>
  );
}

const Faces = ({ who }: { who: string[] }) => (
  <ul className={l.faces}>
    {who.map((name) => (
      <li key={name}>
        <i aria-hidden="true">{initials(name)}</i>
        {name.split(" ")[0]}
      </li>
    ))}
  </ul>
);

function Three() {
  return (
    <div className={l.groups}>
      <Week />
      <Panel title="Groups this week">
        <ul className={l.three}>
          {GROUPS.map(({ problem: p, who }, i) => (
            <li key={p.skillId}>
              <h3>{p.name}</h3>
              <p className={l.says}>{p.says}</p>
              <Faces who={who} />
              <AssignButton
                tone={i ? "quiet" : "go"}
                label={`Assign to these ${who.length}`}
                start={start(p, who.map(seatOf))}
              />
            </li>
          ))}
        </ul>
        <div className={l.rest}>
          <section>
            <h3>Quiet</h3>
            <Faces who={QUIET} />
            <button type="button" className={QUIET_BTN}>
              Nudge {QUIET.length}
            </button>
          </section>
          <section>
            <h3>On track</h3>
            <Faces who={STEADY} />
          </section>
        </div>
      </Panel>
      <Homework />
    </div>
  );
}

export function Looks({ look }: { look: "1" | "2" | "3" }) {
  return (
    <AssignRoom kit={KIT}>
      <div className={s.page}>
        <Head title="Today" />
        {look === "1" ? <One /> : look === "2" ? <Two /> : <Three />}
      </div>
    </AssignRoom>
  );
}
