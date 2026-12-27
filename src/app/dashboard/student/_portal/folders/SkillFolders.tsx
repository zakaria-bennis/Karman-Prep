"use client";
// A domain's skills in folders (founder, 2026-12-25). A folder is a stack of its skills' cards beside its name; pressed,
// the cards leave the stack and each takes its place in its own row. The motion is in motion.ts. On a subject's Skills page
// (LibrarySkills.tsx) and on a domain's page (Library.tsx).
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import kit from "@/components/portal-kit/kit.module.css";
import { standingOf } from "@/lib/play/mastery";
import { inFolders, nameInFolder } from "@/lib/skills/folders";
import { CardPic } from "../cards/CardPic";
import { TOP, type Domain, type Skill } from "../skills72";
import { runFolders, type Folders } from "./motion";
import { keepOpen, leftOpen } from "./left-open";
import s from "./skillFolders.module.css";

export function SkillFolders({
  domain,
  still,
  shut = false,
  onStart,
  onSkill,
}: {
  domain: Domain;
  still: boolean;
  /** A fresh arrival finds every folder closed, not the first one open. */
  shut?: boolean;
  onStart: (skill: Skill, from: Element) => void;
  onSkill: (skill: Skill) => void;
}) {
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
    <div ref={host} className={s.folders}>
      {folders.map((f, at) => {
        const shown = open.includes(f.name);
        const top = f.skills.filter((x) => x.level === TOP).length;
        const count = `${f.skills.length} skills${top ? `, ${top} Platinum` : ""}`;
        return (
          <section key={f.name} className={s.folder} data-part="folder">
            <h4 className={s.heading}>
              <button
                type="button"
                className={s.head}
                data-part="head"
                aria-expanded={shown}
                aria-controls={`${id}${at}`}
                aria-label={`${f.name}, ${count}`}
                onClick={() => press(at)}
              >
                <span className={s.slot} />
                <span className={s.title} data-part="title">
                  <b>{f.name}</b>
                  <small>{count}</small>
                </span>
                <span className={s.pill} aria-hidden="true">
                  <span className={s.words}>
                    <i data-part="word">Open</i>
                    <i data-part="word">Close</i>
                  </span>
                  <svg viewBox="0 0 18 18" data-part="chevron">
                    <path d="M3.5 6.5 9 12l5.5-5.5" />
                  </svg>
                </span>
              </button>
            </h4>
            <div id={`${id}${at}`} className={s.body} data-part="body" inert={!shown}>
              <ul className={s.list} data-part="list">
                {f.skills.map((x) => (
                  <li key={x.name} data-part="row">
                    <button
                      type="button"
                      className={s.row}
                      data-skill={x.name}
                      onClick={() => onSkill(x)}
                    >
                      <span className={s.slot} />
                      <span className={s.text} data-part="fade">
                        <b>{nameInFolder(f.name, x.name)}</b>
                        <small>{standingOf(x)}</small>
                      </span>
                    </button>
                    <span data-part="fade">
                      <button
                        type="button"
                        className={`${kit.quiet} ${s.start}`}
                        aria-label={`Start ${x.name}`}
                        onClick={(e) => onStart(x, e.currentTarget)}
                      >
                        Start
                      </button>
                    </span>
                  </li>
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
                  <CardPic skill={x.name} level={x.level} atRisk={x.atRisk} />
                </span>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
