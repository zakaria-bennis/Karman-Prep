// Made-up numbers for /dev/admin-ai.
import { dayStop } from "@/lib/ai/day-stop";
import { ALL_OFF, AI_PARTS } from "@/lib/ai/parts";
import { costOfDays, type AiPage, type SpendRow } from "@/lib/admin/portal/ai";
import { addDayKey } from "@/lib/dates/calendar-days";
import { dayKey } from "@/lib/student/streak";

const stop = (students: number | null) => dayStop({}, students);

export function sampleAi(kind = "usual"): AiPage {
  const now = Date.now();
  const today = dayKey(now);
  if (kind === "failed")
    return { switches: null, ready: [], cost: null, stop: stop(null), spoken: null, answers: null };
  if (kind === "new")
    return {
      switches: ALL_OFF,
      ready: [...AI_PARTS],
      cost: costOfDays([], today),
      stop: stop(0),
      spoken: 0,
      answers: [],
    };
  const spent: SpendRow[] = Array.from({ length: 30 }, (_, i) => {
    const day = addDayKey(today, -i);
    const n = 40 + ((i * 37) % 90);
    return [
      { day, job: "tutor", calls: n, failed: i % 9 ? 0 : 2, micros: n * 1700 },
      ...(i % 9
        ? []
        : [{ day, job: "tutor", model: "deepseek-flash blank", calls: 1, failed: 1, micros: 500 }]),
      { day, job: "work", calls: n >> 2, failed: 0, micros: (n >> 2) * 1900 },
      { day, job: "remix", calls: n >> 3, failed: i % 5 ? 0 : 1, micros: (n >> 3) * 21_000 },
      { day, job: "site-ask", calls: n >> 1, failed: 0, micros: (n >> 1) * 900 },
      { day, job: "message-check", calls: n * 4, failed: 0, micros: n * 4 * 560 },
      { day, job: "voice", calls: 14, failed: 0, micros: 7 * 15_200 },
    ];
  }).flat();
  return {
    switches: {
      ...ALL_OFF,
      tutor: "everyone",
      work: "everyone",
      remix: "staff",
      voice: "everyone",
    },
    ready: AI_PARTS.filter((p) => p !== "voice"),
    cost: costOfDays(spent, today),
    stop: stop(5000),
    spoken: 212,
    answers: [
      {
        kind: "answer",
        id: "answer:1",
        title: "Circle equations",
        detail: "A student says Karman’s answer is wrong",
        at: new Date(now - 3 * 3_600_000).toISOString(),
        reportId: "11111111-1111-4111-8111-111111111111",
        asked: "Why is the radius 12? I got 6.",
        reply:
          "The radius is 12, because the equation has 36 on the right side and you take the number next to it. Try writing the center first.",
        questionId: "22222222-2222-4222-8222-222222222222",
        remixId: "33333333-3333-4333-8333-333333333333",
      },
      {
        kind: "answer",
        id: "answer:2",
        title: "Boundaries between sentences",
        detail: "A student says Karman’s answer is wrong",
        at: new Date(now - 30 * 3_600_000).toISOString(),
        reportId: "11111111-1111-4111-8111-111111111112",
        asked: "Isn't C also a full sentence?",
        reply: "No. C has no verb of its own, so it cannot stand alone.",
        questionId: "22222222-2222-4222-8222-222222222223",
        remixId: null,
      },
    ],
  };
}
