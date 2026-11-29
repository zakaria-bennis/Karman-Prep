"use client";
/*
 * A full-length test, live: three columns of plain glass (not started, in progress, finished), each
 * under its name and a pill of its count, and each student's piece moves across as they go, on a spring. It reads again every 20 seconds while the page
 * is in view, so it can stay up on the classroom screen.
 */
import { LayoutGroup, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { chosen } from "@/app/dashboard/student/_portal/sound";
import { span } from "@/components/portal-kit/format";
import { Panel, Pill, type Tone } from "@/components/portal-kit/kit";
import { useCalm } from "./useCalm";
import type { BoardRow } from "./board";
import b from "./board.module.css";

const COLUMNS: { state: BoardRow["state"]; title: string; tone: Tone }[] = [
  { state: "waiting", title: "Not started", tone: "calm" },
  { state: "going", title: "In progress", tone: "warn" },
  { state: "done", title: "Finished", tone: "good" },
];

function minutes(iso: string | null, now: number): string {
  if (!iso) return "";
  return span(Math.max(0, Math.round((now - Date.parse(iso)) / 60000)));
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
    <Panel
      title="Test day"
      action={<Pill tone="bad">Live</Pill>}
      className={`${b.board} ${big ? b.big : ""}`}
    >
      <LayoutGroup>
        <div className={b.columns}>
          {COLUMNS.map((c) => {
            const list = rows.filter((r) => r.state === c.state);
            return (
              <div key={c.state} className={b.column}>
                <h3>
                  {c.title} <Pill tone={c.tone}>{list.length}</Pill>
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
    </Panel>
  );
}
