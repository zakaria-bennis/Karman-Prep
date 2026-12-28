// How a question from the ask bar reaches Karman, typed (POST /api/play/ask) or as a recording
// (/api/play/talk), and how work reaches its check (/api/play/work). Every host of the bar sends through
// here. None is a server action: those wait for each other, and the student's next answer would too.
import { actionAnswerLooksWrong } from "@/app/learn/question-ask-actions";
import type { AskResult } from "@/lib/question-ask/ask";
import type { PhoneLook } from "@/lib/quiz/check-work/by-phone";
import type { WorkResult } from "@/lib/quiz/check-work/work";
import type { TalkResult } from "@/lib/voice/talk";
import type { WorkHost } from "../work/work-state";
import type { AskHost } from "./ask-state";

/** Longer than the server ever waits for the AI (40 seconds), so a dead connection ends and can be tried again. */
const MOST_MS = 55_000;
async function post<T>(to: string, body: FormData | object): Promise<T> {
  const form = body instanceof FormData;
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), MOST_MS);
  try {
    const res = await fetch(to, {
      method: "POST",
      ...(form ? {} : { headers: { "content-type": "application/json" } }),
      body: form ? body : JSON.stringify(body),
      signal: stop.signal,
    });
    return (await res.json()) as T;
  } finally {
    clearTimeout(late);
  }
}

export const askFrom = (from: {
  runId?: string | null;
  remixId?: string;
  seed?: string;
}): AskHost => {
  const runId = from.runId ?? undefined;
  const ask: AskHost = async (questionId, said, earlier) => {
    const about = {
      ...from,
      runId,
      questionId,
      how: said.how,
      earlier: earlier.map((t) => ({ from: t.from, text: t.text })),
    };
    if ("text" in said) return post<AskResult>("/api/play/ask", { ...about, question: said.text });
    const form = new FormData();
    form.set("about", JSON.stringify(about));
    form.set("sound", new Blob([said.sound], { type: "audio/wav" }));
    return post<TalkResult>("/api/play/talk", form);
  };
  ask.looksWrong = (questionId, asked, reply) =>
    actionAnswerLooksWrong({ ...from, runId, questionId, asked, reply });
  return ask;
};

/** "Check my work" on a question of this run, or of this remix. A photo taken with the student's phone comes
 *  by a code (GET and POST /api/play/photo). */
export const checkWorkFrom = (from: { runId?: string | null; remixId?: string }): WorkHost => {
  const about = { ...from, runId: from.runId ?? undefined };
  return {
    check: (questionId, work) =>
      post<WorkResult>("/api/play/work", { ...about, questionId, ...work }),
    async openCode(questionId, work) {
      const res = await fetch("/api/play/photo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...about, questionId, ...work }),
      });
      return res.ok ? ((await res.json()) as { id: string; code: string }) : null;
    },
    async lookAt(id) {
      const res = await fetch(`/api/play/photo?id=${id}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`status ${res.status}`);
      return (await res.json()) as PhoneLook;
    },
  };
};
