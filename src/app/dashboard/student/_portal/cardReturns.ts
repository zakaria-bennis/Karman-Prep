"use client";

// Which flashcards come back, as the page keeps them (rules: src/lib/vocabulary/returns.ts). An answer counts at
// once on this device and is saved to the account a moment later. One that could not be saved (no connection)
// waits here, under its own student, and goes with the next answer, when the connection is back, or the next
// time the cards open. Nothing on screen ever waits for a save.
import { useCallback, useEffect, useRef, useState } from "react";
import { dayKey } from "@/lib/student/streak";
import type { CardState, CardStates } from "@/lib/vocabulary/returns";
import { loadCardsAction, saveCardsAction } from "@/lib/vocabulary/returns-actions";
import { usePortalData } from "./portalData";

const KEY = "karman:flashcards:returns:v1";
/** Whose cards were read last on this device. */
const WHO = `${KEY}:who`;
/** The design page's cards, which belong to nobody. */
const NOBODY = "nobody";
const SOON = 900;
const BATCH = 100;

type Waiting = Record<string, { state: CardState | null; at: number }>;
interface Box {
  states: CardStates;
  waiting: Waiting;
}

function readBox(who: string): Box {
  try {
    const v = JSON.parse(localStorage.getItem(`${KEY}:${who}`) ?? "null") as Partial<Box> | null;
    return { states: v?.states ?? {}, waiting: v?.waiting ?? {} };
  } catch {
    return { states: {}, waiting: {} };
  }
}
function keepBox(who: string, box: Box) {
  try {
    localStorage.setItem(`${KEY}:${who}`, JSON.stringify(box));
  } catch {
    // storage blocked or full: the answers last for this visit, and are still saved to the account
  }
}
const lastWho = () => {
  try {
    return localStorage.getItem(WHO) ?? NOBODY;
  } catch {
    return NOBODY;
  }
};

/** The states with the answers still waiting laid over them. */
export function withWaiting(states: CardStates, waiting: Waiting): CardStates {
  const out: Record<string, CardState> = { ...states };
  for (const [id, { state }] of Object.entries(waiting)) {
    if (state) out[id] = state;
    else delete out[id];
  }
  return out;
}

export interface Returns {
  today: string;
  /** Null until this device's own copy is read, right after the first paint. */
  states: CardStates | null;
  /** "reading" the account's cards, "read", or "failed" (no connection). */
  account: "reading" | "read" | "failed";
  read: () => void;
  /** Keeps a card's new state; null takes back its only answer. */
  keep: (id: string, state: CardState | null) => void;
}

export function useReturns(): Returns {
  const data = usePortalData();
  const real = !!data;
  // the student's own day, by which the plan counts the cards that are back
  const zone = data?.today.own?.zone;
  const [today] = useState(() => dayKey(new Date(), zone));
  const [states, setStates] = useState<CardStates | null>(null);
  const [account, setAccount] = useState<Returns["account"]>(real ? "reading" : "read");
  const who = useRef(NOBODY);
  const box = useRef<Box>({ states: {}, waiting: {} });
  /** Answers given before the account said whose they are. */
  const early = useRef<Waiting | null>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sending = useRef(false);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    // nobody's answers are never sent, nor any before it is sure whose they are
    if (sending.current || early.current || who.current === NOBODY) return;
    const mine = who.current;
    const batch = Object.entries(box.current.waiting).slice(0, BATCH);
    if (!batch.length) return;
    sending.current = true;
    const kept = await saveCardsAction({
      who: mine,
      cards: batch.map(([id, w]) => ({ id, ...w })),
    }).catch(() => null);
    sending.current = false;
    if (!kept?.ok && !kept?.drop) return;
    // one answered again while this was on its way still waits
    const waiting = { ...box.current.waiting };
    for (const [id, w] of batch) if (waiting[id]?.at === w.at) delete waiting[id];
    box.current = { ...box.current, waiting };
    keepBox(mine, box.current);
    if (Object.keys(waiting).length) timer.current = setTimeout(() => void flush(), SOON);
  }, []);

  const read = useCallback(() => {
    if (!real) return;
    setAccount("reading");
    void loadCardsAction()
      .catch(() => ({ ok: false }) as const)
      .then((got) => {
        if (!got.ok) return setAccount("failed");
        const own = readBox(got.who);
        const waiting = {
          ...own.waiting,
          ...early.current,
          ...(early.current ? {} : box.current.waiting),
        };
        if (early.current && got.who !== who.current) {
          // they were kept under the student before on this device: those are not theirs
          const old = readBox(who.current);
          for (const id of Object.keys(early.current)) delete old.waiting[id];
          keepBox(who.current, old);
        }
        early.current = null;
        who.current = got.who;
        box.current = { states: withWaiting(got.states, waiting), waiting };
        keepBox(got.who, box.current);
        try {
          localStorage.setItem(WHO, got.who);
        } catch {
          // storage blocked: the account is asked again next time
        }
        setStates(box.current.states);
        setAccount("read");
        void flush();
      });
  }, [real, flush]);

  useEffect(() => {
    who.current = real ? lastWho() : NOBODY;
    if (!real) early.current = null;
    box.current = readBox(who.current);
    setStates(box.current.states);
    read();
  }, [real, read]);

  useEffect(() => {
    const back = () => (early.current ? read() : void flush());
    const leaving = () => document.visibilityState === "hidden" && void flush();
    window.addEventListener("online", back);
    document.addEventListener("visibilitychange", leaving);
    return () => {
      window.removeEventListener("online", back);
      document.removeEventListener("visibilitychange", leaving);
      void flush();
    };
  }, [read, flush]);

  const keep = useCallback(
    (id: string, state: CardState | null) => {
      const one = { [id]: { state, at: Date.now() } };
      if (early.current) early.current = { ...early.current, ...one };
      const waiting = real ? { ...box.current.waiting, ...one } : {};
      box.current = { states: withWaiting(box.current.states, one), waiting };
      setStates(box.current.states);
      // before the account has answered, they are kept under whoever used this device last; the server
      // refuses them if that is somebody else
      keepBox(who.current, box.current);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SOON);
    },
    [real, flush]
  );

  return { today, states, account, read, keep };
}
