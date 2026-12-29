"use client";
// A class page of the school portal, as a piece of the Schools page: the answer in a line, then every student
// by name, standing in groups. Another question moves the same names into other groups, as it does in the
// portal (school/_portal/ClassGroups.tsx). Nothing else opens, so the names are not buttons here.
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { View } from "./class-sample";

/** So many names stand under each other before a group takes another column. */
const TALL = 4;

const still = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ||
  !!document.getElementById("ks")?.classList.contains("still-motion");

export default function ClassView({ name, views }: { name: string; views: readonly View[] }) {
  const [at, setAt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  /** Where each name stood before the press, from the panel's own corner. */
  const from = useRef<Map<string, DOMRect> | null>(null);
  const names = () => [...(box.current?.querySelectorAll<HTMLElement>("li[data-id]") ?? [])];

  const ask = (i: number) => {
    if (i === at) return;
    from.current = still()
      ? null
      : new Map(names().map((el) => [el.dataset.id!, el.getBoundingClientRect()]));
    setAt(i);
  };
  // each name slides from where it stood; one that was not there fades in
  useLayoutEffect(() => {
    const before = from.current;
    from.current = null;
    if (!before) return;
    for (const el of names()) {
      const was = before.get(el.dataset.id!);
      const now = el.getBoundingClientRect();
      el.animate?.(
        was
          ? [{ translate: `${was.left - now.left}px ${was.top - now.top}px` }, { translate: "0 0" }]
          : [{ opacity: 0 }, { opacity: 1 }],
        { duration: 520, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
      );
    }
  }, [at]);

  const view = views[at];
  const wide = (k: number) => Math.max(1, Math.ceil(k / TALL));
  return (
    <div className="cv" ref={box}>
      <div className="cv-top">
        <b>{name}</b>
        <div className="cv-tray" role="group" aria-label="Show">
          {views.map((v, i) => (
            <button key={v.id} type="button" aria-pressed={i === at} onClick={() => ask(i)}>
              {v.label}
            </button>
          ))}
        </div>
      </div>
      <div className="cv-said" role="status">
        <h3>{view.head}</h3>
        <p>{view.line}</p>
      </div>
      <div
        className="cv-groups"
        data-by={view.id}
        style={
          {
            "--columns": view.groups.reduce((k, g) => k + wide(g.pieces.length), 0),
          } as CSSProperties
        }
      >
        {view.groups.map((g) => (
          <section key={g.name} style={{ "--wide": wide(g.pieces.length) } as CSSProperties}>
            <h4>
              {g.name} <span>{g.pieces.length}</span>
            </h4>
            <ul>
              {g.pieces.map((p) => (
                <li key={p.id} data-id={p.id}>
                  <span>{p.name}</span>
                  {p.says ? <b>{p.says}</b> : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
