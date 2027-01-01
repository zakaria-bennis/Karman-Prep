"use client";
// A domain's skills on shelves, one shelf for each folder (founder's pick, 2026-12-27): each card stands large with its
// name, its level and its own Start right under it. A computer shows every shelf at once. On a phone a folder is a bar
// that folds down: pressed, its cards leave the small stack beside its name and each takes its place on the shelf (the
// motion is in motion.ts). On a subject's Skills page (LibrarySkills.tsx) and on a domain's page (Library.tsx).
import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { standingOf } from "@/lib/play/mastery";
import { inFolders, nameInFolder } from "@/lib/skills/folders";
import { CardPic } from "../cards/CardPic";
import lib from "../library.module.css";
import type { Domain, Skill } from "../skills72";
import { runFolders, type Folders } from "./motion";
import { keepOpen, leftOpen } from "./left-open";
import { useSetWord } from "../useSetWord";
import { useWide } from "./useWide";
import s from "./skillShelves.module.css";

interface Props {
  domain: Domain;
  still: boolean;
  /** A fresh arrival on a phone finds every folder closed, not the first one open. */
  shut?: boolean;
  onStart: (skill: Skill, from: Element) => void;
  onSkill: (skill: Skill) => void;
}

export function SkillShelves(props: Props) {
  return useWide() ? <Shelves {...props} /> : <Bars {...props} />;
}

const Pic = ({ skill }: { skill: Skill }) => (
  <CardPic skill={skill.name} level={skill.level} atRisk={skill.atRisk} />
);

/** One skill: its card, its name and level, and Start. On a phone the card itself is drawn by the folder, over its place. */
function Cell({
  folder,
  skill,
  card,
  onStart,
  onSkill,
}: { folder: string; skill: Skill; card: boolean } & Pick<Props, "onStart" | "onSkill">) {
  const go = useSetWord()(skill.name);
  return (
    <li data-part="cell">
      <div className={s.cell}>
        <button
          type="button"
          className={s.skill}
          data-skill={skill.name}
          onClick={() => onSkill(skill)}
        >
          <span className={s.place} data-part="place">
            {card && <Pic skill={skill} />}
          </span>
          <span className={s.text} data-part="fade">
            <b>{nameInFolder(folder, skill.name)}</b>
            <small>{standingOf(skill)}</small>
          </span>
        </button>
        <span className={s.go} data-part="fade">
          <button
            type="button"
            className={`${kit.quiet} ${s.start}`}
            aria-label={go.label}
            onClick={(e) => onStart(skill, e.currentTarget)}
          >
            {go.word}
          </button>
        </span>
      </div>
    </li>
  );
}

function Shelves({ domain, onStart, onSkill }: Props) {
  return (
    <div className={s.shelves}>
      {inFolders(domain.name, domain.skills).map((f) => (
        <section
          key={f.name}
          className={`${lib.glass} ${s.shelf}`}
          style={{ "--n": f.skills.length } as CSSProperties}
          aria-label={f.name}
        >
          <h3>{f.name}</h3>
          <ul className={s.list}>
            {f.skills.map((x) => (
              <Cell
                key={x.name}
                folder={f.name}
                skill={x}
                card
                onStart={onStart}
                onSkill={onSkill}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Bars({ domain, still, shut = false, onStart, onSkill }: Props) {
  const id = useId();
  const folders = useMemo(() => inFolders(domain.name, domain.skills), [domain]);
  const [open, setOpen] = useState(() => leftOpen(domain.name) ?? (shut ? [] : [folders[0].name]));
  const host = useRef<HTMLDivElement>(null);
  const moving = useRef<Folders | null>(null);

  useLayoutEffect(() => {
    if (!host.current) return;
    const now = runFolders(host.current, { still });
    moving.current = now;
    return () => now.stop();
  }, [still]);

  const press = (at: number) => {
    const { name } = folders[at];
    const opens = !open.includes(name);
    const next = opens ? [...open, name] : open.filter((x) => x !== name);
    setOpen(next);
    keepOpen(domain.name, next);
    moving.current?.toggle(at, opens);
  };

  return (
    <section className={`${lib.glass} ${s.panel}`} aria-label="Skills">
      <div
        ref={host}
        className={s.folders}
        // the widest stack's room, so the names stand on one line
        style={{ "--most": Math.max(...folders.map((f) => f.skills.length)) } as CSSProperties}
      >
        {folders.map((f, at) => {
          const shown = open.includes(f.name);
          const count = `${f.skills.length} skills`;
          return (
            <section
              key={f.name}
              className={s.folder}
              data-part="folder"
              style={{ "--n": f.skills.length } as CSSProperties}
            >
              <h3 className={s.heading}>
                <button
                  type="button"
                  className={s.head}
                  data-part="head"
                  aria-expanded={shown}
                  aria-controls={`${id}${at}`}
                  aria-label={`${f.name}, ${count}`}
                  onClick={() => press(at)}
                >
                  <span className={s.slot} data-part="slot" />
                  <span className={s.title} data-part="title">
                    <b>{f.name}</b>
                    <small>{count}</small>
                  </span>
                  {/* right while it is closed, down while it is open, like any folder (founder, 2026-12-27) */}
                  <svg
                    className={s.chevron}
                    viewBox="0 0 18 18"
                    data-part="chevron"
                    aria-hidden="true"
                  >
                    <path d="M6.5 3.5 12 9l-5.5 5.5" />
                  </svg>
                </button>
              </h3>
              <div id={`${id}${at}`} className={s.body} data-part="body" inert={!shown}>
                <ul className={s.list} data-part="list">
                  {f.skills.map((x) => (
                    <Cell
                      key={x.name}
                      folder={f.name}
                      skill={x}
                      card={false}
                      onStart={onStart}
                      onSkill={onSkill}
                    />
                  ))}
                </ul>
              </div>
              <div className={s.cards} aria-hidden="true">
                {f.skills.map((x, i) => (
                  <span
                    key={x.name}
                    className={s.card}
                    data-part="card"
                    style={{ zIndex: f.skills.length - i }}
                  >
                    <Pic skill={x} />
                  </span>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
