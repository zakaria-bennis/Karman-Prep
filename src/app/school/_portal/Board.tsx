"use client";
/*
 * The class board, projected: one thing at a time, read from the back row. Join is the code, huge, and
 * the same as a square to scan, with each student's name arriving as they come in. Homework and Test
 * fill with names as students finish. Only what someone has done is ever shown with their name: who
 * has not is a number, and no score is shown at all. It reads again every 20 seconds by itself.
 */
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { POP, STILL } from "@/app/dashboard/student/_portal/shellMotion";
import { clock as span } from "@/app/dashboard/student/_portal/progressStats";
import { Ring } from "@/components/portal-kit/kit";
import type { BoardRow } from "./board-rows";
import { BoardRefresh } from "./BoardRefresh";
import { Tray } from "./Tray";
import { useCalm } from "./useCalm";
import b from "./board.module.css";

export interface BoardPiece {
  id: string;
  title: string;
  /** "Due Friday" */
  due: string;
  /** What the tray calls it. */
  tab: string;
  of: number;
  done: { seatId: string; name: string }[];
  /** A full-length test: where each student is. */
  test: BoardRow[] | null;
}

export function Board({
  name,
  code,
  host,
  over,
  square,
  students,
  pieces,
  first,
}: {
  name: string;
  code: string;
  host: string;
  /** The school's time has ended: the code lets nobody in. */
  over: boolean;
  /** The join link as a QR code: its path and how many squares wide. */
  square: { path: string; size: number } | null;
  students: { seatId: string; name: string }[];
  pieces: BoardPiece[];
  /** What it opens on: "join" or a piece's id. */
  first: string;
}) {
  const still = useCalm();
  const [shown, setShown] = useState(first);
  const piece = pieces.find((x) => x.id === shown);
  return (
    <section className={b.board} aria-label={name}>
      <BoardRefresh />
      <header className={b.head}>
        <h1>{name}</h1>
        {pieces.length > 0 && (
          <Tray
            label="Show"
            id="board"
            options={[
              { id: "join", label: "Join" },
              ...pieces.map((x) => ({ id: x.id, label: x.tab })),
            ]}
            value={piece ? shown : "join"}
            onChange={setShown}
          />
        )}
      </header>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={piece?.id ?? "join"}
          className={b.stage}
          initial={still ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={still ? undefined : { opacity: 0, transition: { duration: 0.12 } }}
          transition={still ? STILL : POP}
        >
          {piece ? (
            piece.test ? (
              <Test piece={piece} rows={piece.test} />
            ) : (
              <Work piece={piece} />
            )
          ) : (
            <>
              {over ? (
                <p className={b.count}>This class is closed to new students.</p>
              ) : (
                <div className={b.join}>
                  <div className={b.type}>
                    <p>{host}/join/class</p>
                    <p className={b.code} aria-label={`Join code ${code.split("").join(" ")}`}>
                      {code}
                    </p>
                  </div>
                  {square && (
                    <svg
                      className={b.square}
                      viewBox={`-3 -3 ${square.size + 6} ${square.size + 6}`}
                      role="img"
                      aria-label="The same link, to scan with a phone"
                      shapeRendering="crispEdges"
                    >
                      <path d={square.path} />
                    </svg>
                  )}
                </div>
              )}
              <Names word={students.length === 1 ? "student" : "students"} people={students} />
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

/** Names that arrive one by one, under how many there are when nothing else says it. */
function Names({ people, word }: { people: { seatId: string; name: string }[]; word?: string }) {
  const still = useCalm();
  return (
    <div className={b.names}>
      {word && (
        <p className={b.count}>
          <b>{people.length}</b> {word}
        </p>
      )}
      <ul>
        <AnimatePresence initial={false}>
          {people.map((x) => (
            <motion.li
              key={x.seatId}
              layout={!still}
              initial={still ? false : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={still ? undefined : { opacity: 0, transition: { duration: 0.12 } }}
              transition={still ? STILL : POP}
            >
              {x.name}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}

function Work({ piece }: { piece: BoardPiece }) {
  const n = piece.done.length;
  return (
    <>
      <div className={b.work}>
        <div className={b.what}>
          <h2>{piece.title}</h2>
          <p>{piece.due}</p>
        </div>
        <div className={b.ring}>
          <Ring value={piece.of ? n / piece.of : 0} label={`${n} of ${piece.of} done`}>
            <b>
              {n}
              <small> of {piece.of}</small>
            </b>
            done
          </Ring>
        </div>
      </div>
      <Names people={piece.done} />
    </>
  );
}

/** The three columns; who stopped is counted with who has not started. */
const columns = (rows: readonly BoardRow[]) => [
  {
    state: "waiting",
    title: rows.some((r) => r.state === "stopped") ? "not finished" : "not started",
    list: rows.filter((r) => r.state === "waiting" || r.state === "stopped"),
  },
  { state: "going", title: "working", list: rows.filter((r) => r.state === "going") },
  { state: "done", title: "finished", list: rows.filter((r) => r.state === "done") },
];

function Test({ piece, rows }: { piece: BoardPiece; rows: BoardRow[] }) {
  const still = useCalm();
  // the minutes someone has been going move on between reads
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <>
      <div className={b.what}>
        <h2>{piece.title}</h2>
        <p>{piece.due}</p>
      </div>
      <LayoutGroup>
        <div className={b.columns}>
          {columns(rows).map((c) => (
            <div key={c.state} className={b.column}>
              <p className={b.count}>
                <b>{c.list.length}</b> {c.title}
              </p>
              {/* who has not finished is a number: nobody is named for it in front of the class */}
              <ul>
                {(c.state === "waiting" ? [] : c.list).map((r) => (
                  <motion.li
                    key={r.seatId}
                    layout={!still}
                    layoutId={still ? undefined : r.seatId}
                    transition={still ? STILL : POP}
                  >
                    {r.name}
                    {r.state === "going" && r.at && (
                      <small>
                        {span(Math.max(0, Math.round((now - Date.parse(r.at)) / 60_000)))}
                      </small>
                    )}
                  </motion.li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </LayoutGroup>
    </>
  );
}
