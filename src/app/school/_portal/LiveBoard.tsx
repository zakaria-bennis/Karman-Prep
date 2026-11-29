"use client";
/*
 * A full-length test, live: three columns (not started, in progress, finished) and each student's
 * piece of glass moves across as they go, on a spring. It reads again every 20 seconds while the page
 * is in view, so it can stay up on the classroom screen.
 */
import { LayoutGroup, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { chosen } from "@/app/dashboard/student/_portal/sound";
import { useCalm } from "./useCalm";
import type { BoardRow } from "./board";
import b from "./board.module.css";

const COLUMNS: { state: BoardRow["state"]; title: string }[] = [
  { state: "waiting", title: "Not started" },
  { state: "going", title: "In progress" },
  { state: "done", title: "Finished" },
];

function minutes(iso: string | null, now: number): string {
  if (!iso) return "";
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export default function LiveBoard({ rows, big }: { rows: BoardRow[]; big?: boolean }) {
  const router = useRouter();
  const still = useCalm();
  const [now, setNow] = useState(() => Date.now());
  const done = rows.filter((r) => r.state === "done").length;
  const [seen, setSeen] = useState(done);
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setNow(Date.now());
      router.refresh();
    }, 20_000);
    return () => window.clearInterval(t);
  }, [router]);
  // a small chord when someone finishes while the board is up
  useEffect(() => {
    if (done > seen) chosen();
    setSeen(done);
  }, [done, seen]);
  return (
    <section className={b.board} data-big={big || undefined} aria-label="Test day">
      <header className={b.top}>
        <h2>Test day</h2>
        <span className={b.live}>
          <i aria-hidden="true" />
          Live
        </span>
      </header>
      <LayoutGroup>
        <div className={b.columns}>
          {COLUMNS.map((c) => {
            const list = rows.filter((r) => r.state === c.state);
            return (
              <div key={c.state} className={b.column} data-state={c.state}>
                <h3>
                  {c.title} <b>{list.length}</b>
                </h3>
                <ul>
                  {list.map((r) => (
                    <motion.li
                      key={r.seatId}
                      layout={!still}
                      layoutId={still ? undefined : r.seatId}
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className={b.person}
                    >
                      <span className={b.initial} aria-hidden="true">
                        {r.name.slice(0, 1)}
                      </span>
                      <span className={b.name}>{r.name}</span>
                      <span className={b.meta}>
                        {r.state === "done"
                          ? (r.total ?? "Done")
                          : r.state === "going"
                            ? minutes(r.at, now)
                            : ""}
                      </span>
                    </motion.li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </LayoutGroup>
    </section>
  );
}
