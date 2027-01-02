"use client";

// What the Homework page shows, read after it is on the screen (/api/tutor/homework): every student's homework,
// then what is chosen for the ones with none, a few at a time beside each other.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { LIST_MAX, OFFERS_MAX } from "@/app/api/tutor/homework/most";
import type { HomeworkReply } from "@/app/api/tutor/homework/route";
import { hasHomework, type StudentHomework } from "@/lib/tutor-portal/homework-list";
import { chunks, dayIn } from "@/lib/tutor-portal/paged";

const ask = async (what: "list" | "offers", ids: readonly string[]): Promise<HomeworkReply> => {
  const r = await fetch(`/api/tutor/homework?${new URLSearchParams({ [what]: ids.join(",") })}`);
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as HomeworkReply;
};

/** The list read with the page (firstHomework.ts). It is for the first picture only: once the list has been read
 *  again it is let go, so a later visit never opens on homework that has changed since. */
export const FirstHomework = createContext<{ list: readonly StudentHomework[] | null }>({
  list: null,
});

const byId = (all: readonly StudentHomework[]) => new Map(all.map((h) => [h.clerkId, h]));

/** No homework now, by the student's own day. */
export const without = (h: StudentHomework, now: number): boolean =>
  !hasHomework(
    h.items.map((x) => ({ dueOn: x.dueOn, done: x.state === "done" || x.state === "late" })),
    dayIn(h.zone, now)
  );

export function useHomework(
  clerkIds: readonly string[],
  /** Of them, the ones no homework is set for now: nothing is chosen for these. */
  off: readonly string[]
) {
  const key = clerkIds.join(",");
  const offKey = off.join(",");
  /** By Clerk id. Null until it is read. */
  const first = useContext(FirstHomework);
  const [list, setList] = useState<ReadonlyMap<string, StudentHomework> | null>(() =>
    first.list ? byId(first.list) : null
  );
  const [failed, setFailed] = useState(false);
  /** By Clerk id; a student missing here is still being read. */
  const [offers, setOffers] = useState<HomeworkReply["offers"]>({});
  // the newest read wins, whatever order the answers come in
  const turn = useRef(0);

  const read = useCallback(async () => {
    const mine = ++turn.current;
    setFailed(false);
    try {
      const ids = key.split(",").filter(Boolean);
      const got = await Promise.all(chunks(ids, LIST_MAX).map((some) => ask("list", some)));
      if (mine !== turn.current) return;
      const all = got.flatMap((r) => r.list);
      first.list = null;
      setList(byId(all));
      const off = new Set(offKey.split(","));
      const none = all
        .filter((h) => !off.has(h.clerkId) && without(h, Date.now()))
        .map((h) => h.clerkId);
      await Promise.all(
        chunks(none, OFFERS_MAX).map(async (some) => {
          const said = await ask("offers", some)
            .then((r) => r.offers)
            .catch(() => ({}) as HomeworkReply["offers"]);
          if (mine !== turn.current) return;
          setOffers((was) => ({
            ...was,
            ...Object.fromEntries(some.map((id) => [id, said[id] ?? null])),
          }));
        })
      );
    } catch {
      if (mine === turn.current) setFailed(true);
    }
  }, [key, offKey, first]);
  useEffect(() => {
    const mine = turn;
    void read();
    return () => {
      mine.current++;
    };
  }, [read]);

  return { list, failed, offers, read };
}
