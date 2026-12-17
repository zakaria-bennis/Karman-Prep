"use client";

// The next session on a painting of a place in the light of its hour: the same picture the
// student's Schedule shows for the same session (pictureFor, seeded by its start), brought to life.
import PhotoScene from "@/app/dashboard/student/_portal/SchedulePhoto";
import { pictureFor } from "@/app/dashboard/student/_portal/scenes/photos";
import { skyOf } from "@/app/dashboard/student/_portal/scheduleData";
import type { ReactNode } from "react";
import t from "./tutor.module.css";

export function NextCard({
  at,
  title,
  when,
  children,
}: {
  /** The session's start (or now, with nothing booked). */
  at: number;
  title: string;
  when: string;
  children?: ReactNode;
}) {
  const sky = skyOf(at);
  return (
    <section className={t.next} aria-label={title}>
      <PhotoScene photo={pictureFor(at, sky)} night={sky === "night"} className={t.scene} />
      <div className={t.over}>
        <h2>{title}</h2>
        <p className={t.when}>{when}</p>
        {children && <div className={t.actions}>{children}</div>}
      </div>
    </section>
  );
}
