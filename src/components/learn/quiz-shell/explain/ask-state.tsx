"use client";
// The ask bar's talk, a question at a time (founder, 2026-12-22): what was asked and answered on each
// question stays while the quiz is open, so going back to one brings its answers back. Whether there is a
// bar at all is the server's word (AskBarOn, set by the student's layout), never worked out here.
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AskResult } from "@/lib/question-ask/ask";
import type { Verdict } from "@/lib/question-ask/doubts";
import type { TalkResult } from "@/lib/voice/talk";

/** What the server has switched on for the explanation: the tutor, talking to it, and Check my work. */
type Switches = {
  on: boolean;
  voice: boolean;
  work: boolean;
  /** What was decided about answers they said looked wrong, and the question it is told under. */
  verdicts: readonly Verdict[];
  toldOn: string | null;
  tell(questionId: string): void;
};
export const QuizSwitches = createContext<Switches>({
  on: false,
  voice: false,
  work: false,
  verdicts: [],
  toldOn: null,
  tell: () => {},
});

const NO_VERDICTS: readonly Verdict[] = [];
/** The student's parts (src/lib/ai/switches.ts), read once by the layout every quiz sits in. */
export function AskBarOn({
  on,
  voice = false,
  work = false,
  verdicts = NO_VERDICTS,
  onSaw,
  children,
}: {
  on: boolean;
  /** This student may also talk. */
  voice?: boolean;
  /** "Check my work" (work/work-state.ts). */
  work?: boolean;
  verdicts?: readonly Verdict[];
  /** Told that they have been on the screen, so they are not said again. */
  onSaw?: (ids: string[]) => Promise<void>;
  children: ReactNode;
}) {
  // told under the first explanation they open, and nowhere else
  const [toldOn, setToldOn] = useState<string | null>(null);
  const told = useRef(false);
  const tell = useCallback(
    (questionId: string) => {
      if (told.current || !verdicts.length) return;
      told.current = true;
      setToldOn(questionId);
      void onSaw?.(verdicts.map((v) => v.id)).catch(() => {});
    },
    [verdicts, onSaw]
  );
  const value = useMemo(
    () => ({ on, voice, work, verdicts, toldOn, tell }),
    [on, voice, work, verdicts, toldOn, tell]
  );
  return <QuizSwitches.Provider value={value}>{children}</QuizSwitches.Provider>;
}

export type AskTurn = {
  from: "student" | "karman";
  text: string;
  /** On an answer: where "This looks wrong" stands. "no": it is not offered there. */
  doubt?: "no" | "sending" | "sent" | "failed";
};
/** "back": the student says the idea in their own words. */
export type AskHow = "ask" | "back";
export type Said = { how: AskHow } & ({ text: string } | { sound: Uint8Array<ArrayBuffer> });
/** What a host does with a question: sent with its run and its shuffle (send-ask.ts askFrom). */
export interface AskHost {
  (questionId: string, said: Said, earlier: AskTurn[]): Promise<AskResult | TalkResult>;
  /** "This looks wrong": whether a person will look at it. */
  looksWrong?: (questionId: string, asked: string, reply: string) => Promise<boolean>;
}

/** Why a turn came to nothing. "away": the AI is switched off, or past the day's spending. */
export type Trouble = "quiet" | "minutes" | "away" | "error";

export type AskAbout = {
  turns: readonly AskTurn[];
  /** Waiting for an answer. */
  asking: boolean;
  /** Questions left today, once the server has said. */
  left: number | null;
  /** The last typed one did not go through: its words, to try again. */
  failed: string | null;
  /** The last spoken one did not, or there is nobody to answer any. */
  trouble: Trouble | null;
  /** The turn whose answer has just come, so it is written out once and not again on coming back. */
  fresh: number | null;
  /** They said the idea back and have it. */
  gotIt: boolean;
  /** This student may talk, and has minutes left this month. */
  voice: boolean;
  ask(question: string, how?: AskHow): void;
  /** A spoken one. Answers with the reply's sound to fetch (use-voice.ts soundOf), or null. */
  talk(sound: Uint8Array<ArrayBuffer>, how?: AskHow): Promise<string | null>;
  /** "This looks wrong" on one of the answers; undefined where it has nowhere to go. */
  doubt?: (turn: number) => void;
  /** What was decided about answers they doubted, when this is the question it is told under. */
  verdicts: readonly Verdict[];
  /** The bar is on the screen. */
  shown(): void;
};

type Talk = Pick<AskAbout, "asking" | "failed" | "trouble" | "fresh" | "gotIt"> & {
  turns: AskTurn[];
};
const NONE: Talk = {
  turns: [],
  asking: false,
  failed: null,
  trouble: null,
  fresh: null,
  gotIt: false,
};
/** As many of the earlier turns as the server takes (question-ask/model.ts MAX_EARLIER). */
const EARLIER = 6;

/** The ask bar for one question; undefined when it is off or the host has nowhere to send it. */
export function useAskAbout(questionId: string | undefined, host: AskHost | undefined) {
  const { on, voice, verdicts, toldOn, tell } = useContext(QuizSwitches);
  const [talks, setTalks] = useState<Record<string, Talk>>({});
  const [left, setLeft] = useState<number | null>(null);
  const [talkedOut, setTalkedOut] = useState(false);
  const busy = useRef(new Set<string>());
  const hostRef = useRef(host);
  hostRef.current = host;
  const latest = useRef(talks);
  latest.current = talks;
  const send = useCallback(async (id: string, said: Said): Promise<string | null> => {
    const go = hostRef.current;
    const typed = "text" in said ? said.text.trim() : null;
    if (!go || typed === "" || busy.current.has(id)) return null;
    busy.current.add(id);
    const before = latest.current[id] ?? NONE;
    const put = (change: (t: Talk) => Partial<Talk>) =>
      setTalks((all) => {
        const t = all[id] ?? NONE;
        return { ...all, [id]: { ...t, ...change(t) } };
      });
    put((t) => ({
      // spoken words are shown once they have been heard
      turns: typed === null ? t.turns : [...t.turns, { from: "student", text: typed }],
      asking: true,
      failed: null,
      trouble: null,
      fresh: null,
    }));
    /** Taken back: typed words return to the bar. */
    const drop = (failed: string | null, trouble: Trouble | null) =>
      put((t) => ({
        turns: typed === null ? t.turns : t.turns.slice(0, -1),
        asking: false,
        failed,
        trouble: typed === null || trouble === "away" ? trouble : null,
      }));
    try {
      const r = await go(
        id,
        typed === null ? said : { how: said.how, text: typed },
        before.turns.slice(-EARLIER)
      );
      if (r.ok) {
        setLeft(r.left);
        const heard: AskTurn[] = "heard" in r ? [{ from: "student", text: r.heard }] : [];
        put((t) => {
          const reply: AskTurn = { from: "karman", text: r.reply };
          if (r.urgent) reply.doubt = "no";
          const turns: AskTurn[] = [...t.turns, ...heard, reply];
          return { turns, asking: false, fresh: turns.length - 1, gotIt: t.gotIt || !!r.gotIt };
        });
        return "say" in r ? r.say : null;
      }
      if (r.why === "limit") {
        setLeft(0);
        drop(null, null);
      } else {
        if (r.why === "minutes") setTalkedOut(true);
        drop(
          typed,
          r.why === "off" ? "away" : r.why === "minutes" || r.why === "quiet" ? r.why : "error"
        );
      }
    } catch {
      drop(typed, "error");
    } finally {
      busy.current.delete(id);
    }
    return null;
  }, []);
  const doubt = useCallback(async (id: string, i: number) => {
    const turns = latest.current[id]?.turns ?? [];
    const [asked, answer] = [turns[i - 1], turns[i]];
    const go = hostRef.current?.looksWrong;
    if (!go || !asked || answer?.from !== "karman") return;
    if (answer.doubt && answer.doubt !== "failed") return;
    const now = (state: AskTurn["doubt"]) =>
      setTalks((all) => {
        const t = all[id] ?? NONE;
        return {
          ...all,
          [id]: { ...t, turns: t.turns.map((x, n) => (n === i ? { ...x, doubt: state } : x)) },
        };
      });
    now("sending");
    now((await go(id, asked.text, answer.text).catch(() => false)) ? "sent" : "failed");
  }, []);
  const here = on && !!host;
  const canDoubt = !!host?.looksWrong;
  return useMemo<AskAbout | undefined>(() => {
    if (!here || !questionId) return undefined;
    return {
      ...(talks[questionId] ?? NONE),
      left,
      voice: voice && !talkedOut,
      ask: (text, how = "ask") => void send(questionId, { text, how }),
      talk: (sound, how = "ask") => send(questionId, { sound, how }),
      ...(canDoubt ? { doubt: (turn: number) => void doubt(questionId, turn) } : {}),
      verdicts: toldOn === questionId ? verdicts : NO_VERDICTS,
      shown: () => tell(questionId),
    };
  }, [
    here,
    questionId,
    talks,
    left,
    voice,
    talkedOut,
    send,
    canDoubt,
    doubt,
    toldOn,
    verdicts,
    tell,
  ]);
}
