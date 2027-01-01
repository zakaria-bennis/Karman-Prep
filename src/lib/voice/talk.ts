import "server-only";
/*
 * One spoken turn: the student's words are written out and asked as if they had typed them (the ask bar's
 * own checks, limits and memory: question-ask/ask.ts), and the reply waits to be read out.
 */
import { later } from "@/lib/ai/later";
import { noteVoice, withinCap } from "@/lib/ai/ledger";
import { hearCost, sayCost } from "@/lib/ai/spend";
import { aiOn } from "@/lib/ai/switches";
import { getPlan } from "@/lib/plans";
import { askAboutQuestion, type AskResult } from "@/lib/question-ask/ask";
import { takeAsk } from "@/lib/question-ask/limit";
import { MAX_ASK, type AskInput } from "@/lib/question-ask/model";
import { speech, type Speech } from "./cloudflare";
import { HEAR_MODEL, SAY_MODEL } from "./models";
import {
  UNANSWERED_A_DAY,
  aloud,
  monthlySeconds,
  secondsForEveryone,
  spokenSeconds,
} from "./settings";
import { keepReply, takeReply, takeTurn } from "./turns";

export type TalkResult =
  | {
      ok: true;
      /** What was heard. */
      heard: string;
      reply: string;
      left: number;
      gotIt?: boolean;
      urgent?: true;
      /** Fetches the reply's sound, once; null when there will be none. */
      say: string | null;
    }
  /** "minutes": the month's are used up. "quiet": nothing was heard. */
  | { ok: false; why: Exclude<AskResult, { ok: true }>["why"] | "minutes" | "quiet" };

/** What Whisper writes when nobody spoke. */
const NOTHING = /^[\s.…,!?-]*$|^\W*(?:thank you|thanks for watching|you|bye)\W*$/i;

export async function talk(
  studentId: string,
  input: Omit<AskInput, "question">,
  sound: { wav: Uint8Array; seconds: number },
  deps: { speech?: Speech; ask?: typeof askAboutQuestion } = {}
): Promise<TalkResult> {
  if (!(await aiOn("voice", studentId))) return { ok: false, why: "off" };
  // past the day's spending nothing would be answered, so nothing is heard either
  if (!(await withinCap())) return { ok: false, why: "off" };
  const { speech: s = speech, ask = askAboutQuestion } = deps;
  // a plan that could not be read counts as Free
  const plan = await getPlan(studentId)
    .then((p) => p.planId)
    .catch(() => "free" as const);
  const most = { student: monthlySeconds(plan), everyone: secondsForEveryone(process.env) };
  const turn = await takeTurn(studentId, sound.seconds, most);
  if (!turn.ok) return { ok: false, why: turn.why === "limit" ? "minutes" : "error" };
  // the day's recordings with no answer are counted too: this one is, until it has its answer
  const tried = await takeAsk(`talk:${studentId}`, UNANSWERED_A_DAY);
  if (!tried.ok) {
    await turn.giveBack();
    return { ok: false, why: "error" };
  }

  const words = await s.hear(sound.wav);
  later(noteVoice(HEAR_MODEL, hearCost(sound.seconds), words !== null));
  const heard = words?.slice(0, MAX_ASK) ?? null;
  if (heard === null || NOTHING.test(heard)) {
    await turn.unanswered();
    return { ok: false, why: heard === null ? "error" : "quiet" };
  }
  const answer = await ask(studentId, { ...input, question: heard });
  if (!answer.ok) {
    await turn.unanswered();
    return answer;
  }
  await tried.giveBack();
  const seconds = Math.ceil(sound.seconds) + spokenSeconds(answer.reply);
  const kept = await keepReply(turn.id, answer.reply.slice(0, 1200), Math.min(600, seconds));
  return { ...answer, heard, say: kept ? turn.id : null };
}

/** The sound of a reply the student was just given. */
export async function sayReply(
  studentId: string,
  id: string,
  s: Speech = speech
): Promise<ReadableStream | null> {
  if (!(await aiOn("voice", studentId))) return null;
  const reply = await takeReply(studentId, id);
  if (!reply) return null;
  const said = aloud(reply);
  const sound = await s.say(said);
  later(noteVoice(SAY_MODEL, sound ? sayCost(said.length) : 0, sound !== null));
  return sound;
}
