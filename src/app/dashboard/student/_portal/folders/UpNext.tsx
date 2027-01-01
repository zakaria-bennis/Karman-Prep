// The skill to do next, on top of a subject's skills page (founder's pick, 2026-12-28: "B, a row on top"), with the
// page's one yellow Start; on a computer the six after it stand beside it, joined in the order they are learned
// (src/lib/skills/order.ts). It is the study plan's own set when there is one (src/lib/skills/next-set.ts). A card
// opens its skill's page, as on the shelves below.
import { useRef } from "react";
import { after } from "@/lib/skills/order";
import type { NextSet } from "@/lib/skills/next-set";
import { CardPic } from "../cards/CardPic";
import { GoButton } from "../GoButton";
import lib from "../library.module.css";
import type { Domain, Section, Skill } from "../skills72";
import { useSetWord } from "../useSetWord";
import s from "./upNext.module.css";

const AFTER = 6;

export function UpNext({
  section,
  domains,
  next,
  wide,
  onStart,
  onSkill,
}: {
  section: Section;
  domains: Domain[];
  next: NextSet;
  wide: boolean;
  onStart: (skill: Skill, from: Element) => void;
  onSkill: (domain: Domain, skill: Skill) => void;
}) {
  const start = useRef<HTMLDivElement>(null);
  const go = useSetWord()(next.name);
  const at = new Map(domains.flatMap((d) => d.skills.map((skill) => [skill.name, { d, skill }])));
  const now = at.get(next.name);
  if (!now) return null;
  const levels = Object.fromEntries([...at].map(([name, { skill }]) => [name, skill.level]));
  const rest = wide
    ? after(section, next.skillId, levels, AFTER).flatMap((x) => at.get(x.name) ?? [])
    : [];
  const card = ({ skill }: { skill: Skill }) => (
    <CardPic skill={skill.name} level={skill.level} atRisk={skill.atRisk} eager />
  );
  return (
    <section className={`${lib.glass} ${s.strip}`} aria-label="Up next">
      <div className={s.now}>
        <button type="button" className={s.first} onClick={() => onSkill(now.d, now.skill)}>
          {card(now)}
          <span>
            <small>Up next</small>
            <b>{next.name}</b>
          </span>
        </button>
        {/* the quiz opens out of the button that was pressed */}
        <div ref={start} className={s.go}>
          <GoButton
            label={go.label}
            onDone={() => {
              onStart(now.skill, start.current!);
              // the offer opens over the page, so nothing is on its way
              return go.out ? false : undefined;
            }}
          >
            {go.word}
          </GoButton>
        </div>
      </div>
      {rest.length > 0 && (
        <ol className={s.rest} aria-label="After that">
          {rest.map((x) => (
            <li key={x.skill.name}>
              <button type="button" onClick={() => onSkill(x.d, x.skill)}>
                {card(x)}
                <b>{x.skill.name}</b>
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
