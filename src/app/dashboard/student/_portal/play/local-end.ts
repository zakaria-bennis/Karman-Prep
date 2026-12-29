// The made-up ending of a local play: a strategy quiz (its coins come from the server) and the design page's
// plays, with no student signed in.
import type { EndView } from "./end-view";
import type { PlayRequest } from "./usePlay";

/** The skill each of the made-up Daily 10's questions is said to be on. */
const SKILLS = [
  "Central ideas",
  "Percentages",
  "Subject-verb agreement",
  "Circle equations",
  "Words in context: precise word",
  "Systems of linear equations",
  "Transitions: contrast",
  "Similar and congruent triangles",
  "Supporting details",
  "Slope and rate of change",
];
/** How many days ago the made-up student missed a question, by its place. */
const MISSED: Record<number, number> = { 1: 16, 3: 9, 8: 12 };

/** The made-up Daily 10's: the first two skills got right go up a level, to Silver as a Daily 10 can, the first missed goes down one. */
function dailyEnd(right: boolean[]): Partial<EndView> {
  const won = SKILLS.filter((_, i) => right[i]);
  const lost = SKILLS.filter((_, i) => right[i] === false);
  return {
    activity: "daily",
    answers: right.map((ok, i) => ({
      ok,
      skill: SKILLS[i],
      review: i === 6 || undefined,
      missedAt: MISSED[i] ? new Date(Date.now() - MISSED[i] * 86_400_000).toISOString() : undefined,
    })),
    moves: [
      ...won.slice(0, 1).map((skill) => ({ skill, from: 1 as const, to: 2 as const })),
      ...lost.slice(0, 1).map((skill) => ({ skill, from: 2 as const, to: 1 as const })),
      ...won.slice(1, 2).map((skill) => ({ skill, from: 1 as const, to: 2 as const })),
    ],
    level: undefined,
    coins: 24,
    streak: { days: 7 },
  };
}

/** The made-up Challenge's: both questions beside everyone who played them. */
function challengeEnd(right: boolean[]): Partial<EndView> {
  const crowd = (
    rightPercent: number,
    averageSeconds: number,
    picked: number[],
    answer: number
  ) => ({
    rightPercent,
    averageSeconds,
    picks: picked.map((percent, i) => ({
      label: "ABCD"[i],
      percent,
      right: i === answer,
      mine: false,
    })),
  });
  const results: NonNullable<EndView["results"]> = [
    {
      subject: "Reading and Writing",
      ok: !!right[0],
      seconds: 48,
      crowd: crowd(41, 71, [41, 12, 18, 29], 0),
    },
    { subject: "Math", ok: !!right[1], seconds: 64, crowd: crowd(58, 82, [9, 22, 58, 11], 2) },
  ];
  // the student's own pick: the right one, or the next
  for (const r of results) {
    const picks = r.crowd!.picks;
    const at = picks.findIndex((p) => p.right);
    picks[r.ok ? at : (at + 1) % 4].mine = true;
  }
  return {
    activity: "challenge",
    level: undefined,
    challenge: { before: 2.5, after: 2.75 },
    results,
  };
}

export function localEnd(request: PlayRequest, right: boolean[], wallet: number): EndView {
  const strategy = request.kind === "strategy";
  const won = right.filter(Boolean).length;
  return {
    activity: strategy ? "strategy" : "set",
    title: strategy ? request.skill : request.kind === "demo" ? request.title : "",
    right: won,
    total: right.length,
    answers: right.map((ok) => ({ ok })),
    coins: 0,
    coinLines: [],
    wallet,
    multiplier: 1,
    level: strategy ? undefined : { skill: "Circle equations", from: 1, to: won >= 4 ? 2 : 1 },
    ...(request.kind === "demo" && request.placard?.kind === "daily" ? dailyEnd(right) : {}),
    ...(request.kind === "demo" && request.title === "Challenge" ? challengeEnd(right) : {}),
  };
}
