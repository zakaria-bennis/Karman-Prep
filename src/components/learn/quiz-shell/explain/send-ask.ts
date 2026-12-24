// How a question from the ask bar reaches Karman: typed ones through the server action, spoken ones as a
// recording (POST /api/play/talk). Every host of the bar sends through here.
import { actionAskAboutQuestion } from "@/app/learn/question-ask-actions";
import { actionCheckWork } from "@/app/learn/check-work-actions";
import type { TalkResult } from "@/lib/voice/talk";
import type { WorkHost } from "../work/work-state";
import type { AskHost } from "./ask-state";

export const askFrom =
  (from: { runId?: string | null; remixId?: string; seed?: string }): AskHost =>
  async (questionId, said, earlier) => {
    const about = { ...from, runId: from.runId ?? undefined, questionId, how: said.how, earlier };
    if ("text" in said) return actionAskAboutQuestion({ ...about, question: said.text });
    const form = new FormData();
    form.set("about", JSON.stringify(about));
    form.set("sound", new Blob([said.sound], { type: "audio/wav" }));
    const res = await fetch("/api/play/talk", { method: "POST", body: form });
    return (await res.json()) as TalkResult;
  };

/** "Check my work" on a question of this run, or of this remix. */
export const checkWorkFrom =
  (from: { runId?: string | null; remixId?: string }): WorkHost =>
  (questionId, work) =>
    actionCheckWork({ ...from, runId: from.runId ?? undefined, questionId, ...work });
