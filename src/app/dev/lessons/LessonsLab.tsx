"use client";

// Every lesson in its player, one at a time (dev only; page.tsx).
import { useEffect, useState } from "react";
import { GRAMMAR } from "@/lib/lessons/grammar";
import { playableFor } from "@/lib/lessons/playable";
import type { Playable } from "@/lib/lessons/steps";
import { SKILLS72 } from "@/lib/skills/ids72";
import { LessonPlayer } from "@/app/dashboard/student/_portal/lesson/LessonPlayer";
import shell from "@/app/dashboard/student/_portal/shell.module.css";
import { FigureGallery } from "./FigureGallery";

export default function LessonsLab({
  first,
  step,
  night,
  gallery,
}: {
  first: string;
  /** Opens on this step: "part:step". */
  step: string | null;
  night: boolean;
  gallery: string | null;
}) {
  const [id, setId] = useState(first);
  const [dark, setDark] = useState(night);
  const [lesson, setLesson] = useState<Playable | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-kp-mode", dark ? "dark" : "light");
    document.documentElement.setAttribute("data-kp-look", "lit");
  }, [dark]);

  useEffect(() => {
    let live = true;
    setLesson(null);
    playableFor(id).then((l) => {
      if (!live) return;
      if (l && step) {
        // one step alone, to look at it
        const [part, n] = step.split(":");
        const own = l.parts.find((p) => p.id === part);
        const one = own?.steps[Number(n)];
        if (own && one) l = { ...l, id: `${l.id}-look`, parts: [{ ...own, steps: [one] }] };
      }
      setLesson(l);
      setOpen(!!l && !gallery);
    });
    return () => {
      live = false;
    };
  }, [id, step, gallery]);

  return (
    <div
      className={shell.shell}
      data-mode={dark ? "dark" : "light"}
      style={{
        minHeight: "100dvh",
        padding: 16,
        background: dark
          ? "linear-gradient(160deg, #1d2547 0%, #2c2b4f 45%, #3d2f3f 100%)"
          : "linear-gradient(160deg, #a9cfe9 0%, #e9dcc0 55%, #c9b98f 100%)",
      }}
    >
      {/* out of sight under the player, whose glass would show it as a smudge */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          marginBottom: 12,
          visibility: open ? "hidden" : "visible",
        }}
      >
        <select
          value={id}
          onChange={(e) => setId(e.target.value)}
          aria-label="Lesson"
          style={{ padding: "8px 10px", borderRadius: 10, maxWidth: "100%" }}
        >
          {GRAMMAR.map((g) => (
            <option key={g.id} value={g.id}>
              G · {g.name}
            </option>
          ))}
          {SKILLS72.map((s) => (
            <option key={s.id} value={s.id}>
              {s.section === "Math" ? "M" : "RW"} · {s.name}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setOpen(true)} style={{ padding: "8px 12px" }}>
          Open
        </button>
        <button type="button" onClick={() => setDark((d) => !d)} style={{ padding: "8px 12px" }}>
          {dark ? "Light" : "Dark"}
        </button>
      </div>
      {gallery && <FigureGallery section={gallery} />}
      {open && lesson && <LessonPlayer lesson={lesson} onClose={() => setOpen(false)} />}
    </div>
  );
}
