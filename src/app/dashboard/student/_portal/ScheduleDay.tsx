"use client";

// The day's report on a Private student's Schedule: the one their parents get, with the skills improved in
// place of the share right. Today first, with arrows to the days before. The list of work comes from the page's own data; what was answered is read from the server, a day at a
// time.
import { useCallback, useEffect, useRef, useState } from "react";
import { DayReport } from "@/components/day-report/DayReport";
import { kit } from "@/components/portal-kit/kit";
import { dayView } from "@/lib/parent/today";
import { TOP_LEVEL } from "@/lib/play/mastery";
import type { PortalData } from "@/lib/portal/data";
import { actionMyDay, type MyDay } from "@/lib/portal/my-day-actions";
import { centralDay } from "@/lib/dates/test-day";
import { useStill } from "@/lib/painting/useStill";
import styles from "./schedule.module.css";

export default function ScheduleDay({ data }: { data: PortalData }) {
  const still = useStill();
  const [read, setRead] = useState<MyDay | "failed" | null>(null);
  /** The day asked for, until its answer is here; null is today. */
  const [coming, setComing] = useState<string | null>(null);
  const newest = useRef(0);
  const wanted = useRef<string | null>(null);
  /** `again`: the day already on the page, which stays up while it is read. */
  const open = useCallback((day: string | null, again = false) => {
    const mine = ++newest.current;
    wanted.current = day;
    if (!again) setComing(day);
    actionMyDay({ day })
      .catch(() => null)
      .then((got) => {
        // an answer to an earlier press never lands over a later one
        if (mine !== newest.current) return;
        setRead((was) => got ?? (again && was ? was : "failed"));
        setComing(null);
      });
  }, []);
  // read again when the page's own data is: work finished meanwhile counts at once
  useEffect(() => open(wanted.current, true), [open, data]);

  const today = data.student.today ?? centralDay();
  const page =
    read && read !== "failed"
      ? { report: read.report, today: read.today, work: dayView(data, today, read.report.day) }
      : read;
  return (
    <div className={`${kit.kit} ${styles.day}`} data-arrive>
      <DayReport
        page={page}
        coming={coming}
        now={today}
        nowWork={dayView(data, today)}
        student={data.student}
        raised={
          read && read !== "failed"
            ? read.raised.filter((name) => data.skills[name]?.level === TOP_LEVEL)
            : []
        }
        improved={read && read !== "failed" ? read.improved : 0}
        name={null}
        still={still}
        piece={styles.dayPiece}
        onDay={open}
        onRetry={() => {
          setRead(null);
          open(wanted.current);
        }}
      />
    </div>
  );
}
