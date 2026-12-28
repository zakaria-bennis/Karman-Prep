import "server-only";
/* A student's last seven days, for the Sunday email to them and to their parents: the same reads as the parent
 * portal's, so the two agree. */
import { addDayKey } from "@/lib/dates/calendar-days";
import { loadScoredExams } from "@/lib/portal/exam-scores";
import { predictionOf } from "@/lib/portal/predicted";
import { loadPracticeActivity } from "@/lib/progress-glance/server";
import { raised, raisedLately } from "@/lib/skills/moves";
import { readMoves } from "@/lib/skills/moves-server";
import { skill72 } from "@/lib/skills/ids72";
import { dayKey } from "@/lib/student/streak";
import { howLong } from "@/lib/study-plan/summary";
import { loadFindings } from "@/lib/tutor-portal/findings-server";
import { DAY, ago, rows, today, type Person, type Run } from "./kit";

export interface WeekFacts {
  minutes: string;
  questions: number;
  days: number;
  score: number | null;
  moved: number;
  skillsUp: string[];
  next: string | null;
  /** "2 of 3", or null when none were booked. */
  sessions: string | null;
}

const kept = new Map<string, { at: number; facts: Promise<WeekFacts> }>();

/** Read once a run for the student and each parent. */
export function weekOf({ db, now }: Run, p: Person): Promise<WeekFacts> {
  const had = kept.get(p.id);
  if (had && now.getTime() - had.at < 10 * 60_000) return had.facts;
  if (kept.size > 500) kept.clear();
  const facts = read(db, now, p);
  kept.set(p.id, { at: now.getTime(), facts });
  facts.catch(() => kept.delete(p.id));
  return facts;
}

async function read(db: Run["db"], now: Date, p: Person): Promise<WeekFacts> {
  const from = ago(now, 7 * DAY);
  const [activity, scores, moves, levels, findings, sessions] = await Promise.all([
    loadPracticeActivity([p.clerk_id], new Date(from), db),
    loadScoredExams(db, [p.clerk_id], "week-email"),
    readMoves(db, p.clerk_id),
    rows<{ skill_id: string; level: number }>(
      db.from("student_skill72_levels").select("skill_id, level").eq("student_id", p.clerk_id)
    ),
    loadFindings(p.clerk_id, now.getTime()),
    rows<{ status: string }>(
      db
        .from("bookings")
        .select("status")
        .eq("student_id", p.id)
        .neq("status", "cancelled")
        .gte("scheduled_end", from)
        .lte("scheduled_end", now.toISOString())
    ),
  ]);
  const act = activity.get(p.clerk_id);
  const answers = (act?.answers ?? []).filter((a) => a.at >= from);
  // the portal's own predicted score: none before two full-length exams, and never the level check's
  const exams = scores.get(p.clerk_id) ?? [];
  const score = predictionOf(exams, now.getTime()).now;
  // to the moment, not the day: an exam finished after last Sunday's email is this week's news
  const start = Date.parse(from);
  const before = predictionOf(
    exams.filter((e) => Date.parse(e.at) < start),
    start
  ).now;
  const levelOf = new Map<string, number>();
  for (const l of levels) {
    const name = skill72(l.skill_id)?.name ?? "";
    levelOf.set(name, Math.max(l.level, levelOf.get(name) ?? 0));
  }
  const missed = sessions.filter((s) => s.status === "no_show").length;
  return {
    minutes: howLong(Math.round((act?.secondsSince ?? 0) / 60)) || "0 minutes",
    questions: answers.length,
    days: new Set(
      answers
        .map((a) => today(new Date(a.at), p.time_zone))
        .filter((d) => d > addDayKey(today(now, p.time_zone), -7))
    ).size,
    score,
    moved: score !== null && before !== null ? Math.max(0, score - before) : 0,
    skillsUp: raisedLately(
      raised(moves, (name) => levelOf.get(name)),
      dayKey(now.getTime()),
      7
    )
      .slice(0, 4)
      .map((r) => r.name),
    next: findings?.teach[0]?.name ?? null,
    sessions: sessions.length ? `${sessions.length - missed} of ${sessions.length}` : null,
  };
}
