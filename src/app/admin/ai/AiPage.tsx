"use client";

// The AI, on one page. A part is a row: who has it is said at its right, and it opens to the switch and what
// it has cost. An answer a student doubted opens as it does on Today (./AnswerBody.tsx).
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Say, Seg } from "@/app/dashboard/student/_portal/settingsControls";
import settings from "@/app/dashboard/student/_portal/settings.module.css";
import { kit, Panel, Pill } from "@/components/portal-kit/kit";
import type { AiPage as Data } from "@/lib/admin/portal/ai";
import { AI_PARTS, canTry, WHO_WORDS, type AiPart, type Who } from "@/lib/ai/parts";
import { Sheet, useAsk } from "../_portal/client";
import { Follows, OpenList, OpenRow, op, useSwitches } from "../_portal/opens";
import { BarChart, Empty, Figure, Figures, Pane, Row, Rows, show, ui, when } from "../_portal/ui";
import { switchAi } from "./actions";
import AnswerBody from "./AnswerBody";
import { dollars, each, OTHER_JOBS, PART_DOES, PART_NAMES } from "./words";
import a from "./ai.module.css";

const WHO: readonly Who[] = ["off", "staff", "everyone"];
const dayName = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

export default function AiPage({ data }: { data: Data }) {
  const { cost } = data;
  return (
    <div className={ui.stack}>
      {!!data.answers?.length && <Doubted list={data.answers} />}
      <Pane title="Cost">
        {cost ? (
          <>
            <Figures n={4}>
              <Figure
                label="Today"
                value={dollars(cost.today)}
                note={`Stops at ${dollars(data.cap)}`}
                tone={cost.today >= data.cap ? "bad" : undefined}
              />
              <Figure label="Last 30 days" value={dollars(cost.all.micros)} />
              <Figure label="Answers" value={show(cost.all.calls)} note="In 30 days" />
              <Figure
                label="Failed"
                value={show(cost.all.failed)}
                note="In 30 days"
                tone={cost.all.failed * 20 > cost.all.calls ? "warn" : undefined}
              />
            </Figures>
            {cost.all.micros > 0 && (
              <BarChart
                label="What the AI cost each day, the last 30 days"
                bars={cost.days.map((d) => ({ label: dayName(d.day), value: d.micros }))}
                format={dollars}
              />
            )}
          </>
        ) : (
          <Say tone="problem">The cost didn&rsquo;t load.</Say>
        )}
      </Pane>
      <Follows>
        <Parts data={data} />
      </Follows>
      {!data.answers?.length && (
        <Panel title="Marked wrong">
          {data.answers ? (
            <Empty title="No answers to check" />
          ) : (
            <Say tone="problem">Answers students marked as wrong didn&rsquo;t load.</Say>
          )}
        </Panel>
      )}
      {cost && (
        <Pane title="Other AI">
          <Rows line label="Other AI, the last 30 days">
            {OTHER_JOBS.map(([job, name]) => {
              const c = cost.byJob[job];
              return (
                <Row
                  key={job}
                  title={name}
                  detail={c ? `${show(c.calls)} in 30 days` : "Not used in 30 days"}
                  end={c ? dollars(c.micros) : undefined}
                />
              );
            })}
          </Rows>
        </Pane>
      )}
    </div>
  );
}

function Parts({ data }: { data: Data }) {
  if (!data.switches)
    return (
      <Panel title="For students">
        <Say tone="problem">The switches didn&rsquo;t load, so they can&rsquo;t be changed.</Say>
      </Panel>
    );
  return <Switches start={data.switches} data={data} />;
}

/** Drawn only once the switches are there: what is on is kept from the first time it is drawn. */
function Switches({ start, data }: { start: NonNullable<Data["switches"]>; data: Data }) {
  const { at, problem, turn: put } = useSwitches<Who>(start);
  const who = at as Record<AiPart, Who>;
  const turn = (part: AiPart, next: Who) => put(part, next, () => switchAi({ part, who: next }));
  // every student has it the moment it is saved, so that one way is asked first. The name stays while the
  // sheet leaves.
  const [about, setAbout] = useState<AiPart | null>(null);
  const { asking, ask, shut, sure } = useAsk();
  const answered = useRef(false);
  return (
    <Panel title="For students">
      {problem && <Say tone="problem">{problem}</Say>}
      <OpenList label="Parts of the AI">
        {AI_PARTS.map((part, i) => (
          <OpenRow
            key={part}
            id={part}
            i={i}
            title={PART_NAMES[part]}
            detail={PART_DOES[part]}
            end={
              who[part] !== "off" && !data.ready.includes(part) ? (
                <Pill tone="warn">No key</Pill>
              ) : (
                <Pill tone={who[part] === "everyone" ? "good" : "calm"}>
                  {WHO_WORDS[who[part]]}
                </Pill>
              )
            }
          >
            <div className={`${settings.settings} ${a.who}`}>
              <Seg
                label={`Who has ${PART_NAMES[part]}`}
                value={who[part]}
                options={WHO.filter((w) => w !== "staff" || canTry(part)).map((w) => ({
                  value: w,
                  label: WHO_WORDS[w],
                }))}
                onChange={(w) => {
                  if (w !== "everyone") return turn(part, w);
                  answered.current = false;
                  setAbout(part);
                  ask();
                }}
              />
            </div>
            <Waits part={part} who={who} ready={data.ready} />
            <Used part={part} data={data} />
          </OpenRow>
        ))}
      </OpenList>
      {about && (
        <Sheet open={asking} close={shut} title={`${PART_NAMES[about]}, for everyone?`}>
          <p className={ui.note}>
            {data.ready.includes(about)
              ? "Every student whose plan has it gets it right away."
              : "The server has no key for it yet. Once it does, every student whose plan has it gets it."}
          </p>
          <div className={op.buttons}>
            <button
              type="button"
              className={kit.go}
              onClick={() =>
                sure(() => {
                  // the sheet is still there while it slides away: a second press is not a second answer
                  if (answered.current) return;
                  answered.current = true;
                  shut();
                  turn(about, "everyone");
                })
              }
            >
              Turn it on for everyone
            </button>
            <button type="button" className={kit.quiet} onClick={shut}>
              Not now
            </button>
          </div>
        </Sheet>
      )}
    </Panel>
  );
}

/** Why a part that is switched on is still not there. */
function Waits({
  part,
  who,
  ready,
}: {
  part: AiPart;
  who: NonNullable<Data["switches"]>;
  ready: AiPart[];
}) {
  if (who[part] === "off") return null;
  if (!ready.includes(part))
    return <Say tone="problem">The server has no key for this, so it stays off.</Say>;
  if (part === "voice" && WHO.indexOf(who.tutor) < WHO.indexOf(who.voice))
    return <Say>It works only for people who also have “{PART_NAMES.tutor}”.</Say>;
  return null;
}

function Used({ part, data }: { part: AiPart; data: Data }) {
  if (part === "voice")
    return data.spoken ? (
      <dl className={op.facts}>
        <div>
          <dt>Spoken questions in 30 days</dt>
          <dd>{show(data.spoken)}</dd>
        </div>
        <div>
          <dt>Cost</dt>
          <dd>On Cloudflare&rsquo;s bill</dd>
        </div>
      </dl>
    ) : null;
  const c = data.cost?.byJob[part];
  if (!c) return null;
  return (
    <dl className={op.facts}>
      <div>
        {/* one call to the model each: a remix is written, solved and checked, so it takes three or more */}
        <dt>{part === "remix" ? "AI steps in 30 days" : "Used in 30 days"}</dt>
        <dd>{show(c.calls)}</dd>
      </div>
      <div>
        <dt>Cost</dt>
        <dd>{dollars(c.micros)}</dd>
      </div>
      <div>
        <dt>Each</dt>
        <dd>{each(c.micros, c.calls)}</dd>
      </div>
      {part === "remix" && (
        <div>
          <dt>One new question</dt>
          <dd>Takes 3 steps or more</dd>
        </div>
      )}
      {c.failed > 0 && (
        <div>
          <dt>Failed</dt>
          <dd>{show(c.failed)}</dd>
        </div>
      )}
    </dl>
  );
}

function Doubted({ list }: { list: NonNullable<Data["answers"]> }) {
  const router = useRouter();
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [now] = useState(() => Date.now());
  const left = list.filter((n) => !gone.has(n.id));
  if (!left.length) return null;
  return (
    <Panel title="Marked wrong">
      <OpenList label="Answers students marked as wrong">
        {left.map((n, i) => (
          <OpenRow key={n.id} id={n.id} i={i} title={n.title} detail={when(n.at, now)}>
            <AnswerBody
              need={n}
              onGone={() => {
                setGone((s) => new Set(s).add(n.id));
                router.refresh();
              }}
            />
          </OpenRow>
        ))}
      </OpenList>
    </Panel>
  );
}
