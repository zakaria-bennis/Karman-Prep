// The light Daily 10 read (daily-ten-bank.ts) against the read it replaced, on the LOCAL copy of the
// bank: for 24 made-up students, the ten each read picks with the same window start. Each student's
// answers are written to the LOCAL database for the new read (it ranks a student's unanswered
// questions first, as live does) and deleted again after that student.
// Runs only when DAILY10_LOCAL=1 and the Supabase URL is this Mac's local stack:
//   DAILY10_LOCAL=1 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SERVICE_ROLE_KEY=... \
//     npx vitest run daily-ten-bank.local
// It prints how many picks differ and why, and how far each pick's level is from the level the picker
// aims at (targetDifficulty); it fails on a short ten, a question the plan does not allow, a repeat
// the old read would have avoided, or a ten further from its targets than the old read's for a
// student who has answered none of the window.
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { stableHash } from "@/lib/catalog-practice/picker";
import {
  selectDailyTen,
  skillsToLoad,
  targetDifficulty,
  type DailySkill,
} from "@/lib/daily-ten/select";
import type { SkillLevel } from "@/lib/levels/rules";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { loadAdmittedSample, separateVariants, type AdmittedBank } from "./bank";
import { dailyPerSkill, loadDailyBank, spentSkills } from "./daily-ten-bank";
import { loadCachedDailyBank } from "./daily-ten-cache";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const local =
  process.env.DAILY10_LOCAL === "1" && /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url);
const STUDENTS = Number(process.env.DAILY10_STUDENTS ?? 24);
const now = new Date("2026-12-07T15:00:00Z");

/** The read before 2026-12-07: 15 a skill, then 6 of every other skill when a section is short. */
async function oldBank(
  first: string[],
  max: number,
  practiceSet: boolean,
  answered: Map<string, string>,
  from: string
) {
  let bank = await loadAdmittedSample(first, max, practiceSet, 15, { answered, from });
  const per = (s: string) => bank.items.filter((i) => i.section === s).length;
  if (per("reading") < 10 || per("math") < 10) {
    const rest = CATALOG_SKILLS.map((s) => s.id).filter((id) => !first.includes(id));
    const more = await loadAdmittedSample(rest, max, practiceSet, 6, { answered, from });
    bank = separateVariants(
      {
        items: [...bank.items, ...more.items],
        snapshots: new Map([...bank.snapshots, ...more.snapshots]),
      },
      answered
    );
  }
  return bank;
}

function candidates(bank: AdmittedBank, answered: Map<string, string>) {
  const out = new Map<
    string,
    {
      questionId: string;
      skillId: string;
      difficulty: number;
      family: string;
      answeredAt: string | null;
    }[]
  >();
  for (const i of bank.items) {
    const list = out.get(i.skillId) ?? [];
    list.push({
      questionId: i.id,
      skillId: i.skillId,
      difficulty: i.difficulty,
      family: i.family,
      answeredAt: answered.get(i.id) ?? null,
    });
    out.set(i.skillId, list);
  }
  return out;
}

describe.skipIf(!local)("Daily 10 light read on the local bank", () => {
  it(
    "picks a full, allowed ten for every student, with no avoidable repeat",
    { timeout: 600_000 },
    async () => {
      const db = createAdminClient();
      // quiz_runs is not in the generated types: written here untyped (local only)
      const runs = db as unknown as SupabaseClient;
      const report = {
        students: 0,
        sameTen: 0,
        picksDiffer: 0,
        sameSkillOtherQuestion: 0,
        otherSkill: 0,
        widened: 0,
        skillsRead: 0,
        oldRepeats: 0,
        newRepeats: 0,
        avoidableRepeats: 0,
        short: 0,
        notAllowed: 0,
        // the sum over picks of |level - target|, old and new, and per share of answered questions
        oldDistance: 0,
        newDistance: 0,
        byShare: {} as Record<string, { old: number; new: number; picks: number }>,
        furtherFresh: 0,
        // the candidate cache's bank (daily-ten-cache.ts), held to the same rules; a fall-over counts
        // and that student's ten is then the light read's, as in the app
        cacheFallOvers: 0,
        cacheFallOverReasons: {} as Record<string, number>,
        cacheShort: 0,
        cacheNotAllowed: 0,
        cacheAvoidableRepeats: 0,
        cacheRepeats: 0,
        cacheDistance: 0,
        cacheByShare: {} as Record<string, number>,
        cacheFurtherFresh: 0,
      };
      for (let s = 0; s < STUDENTS; s++) {
        const seed = `local-student-${s}:2026-12-07`;
        const practiceSet = s % 3 === 0;
        const max = practiceSet ? 6 : 7;
        const from = `${(stableHash(seed) >>> 0).toString(16).padStart(8, "0")}-0000-4000-8000-000000000000`;
        const skills: DailySkill[] = CATALOG_SKILLS.map((skill) => {
          const h = stableHash(`${seed}:${skill.id}`) >>> 0;
          const level = (h % 5) as SkillLevel;
          return {
            skillId: skill.id,
            section: skill.subject === "math" ? "math" : "reading",
            level,
            lastPracticedAt: level
              ? new Date(now.getTime() - ((h >> 4) % 20) * 86_400_000).toISOString()
              : null,
            mastery: level ? (h >> 8) % 100 : null,
          };
        });
        const first = skillsToLoad(skills, now, seed);
        report.skillsRead += first.length;
        // the student has answered a share of each first skill's questions (0 to 100%, by student)
        const share = [0, 0.25, 0.5, 0.75, 0.9, 1][s % 6];
        const wide = await loadAdmittedSample(first, max, practiceSet, 40, { from });
        const answered = new Map<string, string>();
        for (const i of wide.items)
          if ((stableHash(`${seed}:${i.id}`) >>> 0) % 100 < share * 100)
            answered.set(
              i.id,
              new Date(now.getTime() - ((stableHash(i.id) >>> 0) % 60) * 86_400_000).toISOString()
            );
        const before = await oldBank(first, max, practiceSet, answered, from);
        const student = `local-daily10-check-${s}`;
        await runs.from("quiz_runs").delete().eq("student_id", student);
        const ids = [...answered.keys()];
        for (let at = 0; at < ids.length; at += 400) {
          const { data: run, error } = await runs
            .from("quiz_runs")
            .insert({
              student_id: student,
              kind: "practice-set",
              run_key: `check-${at}`,
              form: {},
              snapshots: [{}],
              sequence: [],
            })
            .select("id")
            .single();
          expect(error).toBeNull();
          const { error: wrote } = await runs.from("quiz_run_responses").insert(
            ids.slice(at, at + 400).map((id, ordinal) => ({
              run_id: (run as { id: string }).id,
              ordinal,
              section_key: "check",
              question_id: id,
              skill_id: "check",
              difficulty: 1,
              student_answer: "A",
              is_correct: false,
              response_time_seconds: 1,
            }))
          );
          expect(wrote).toBeNull();
        }
        const after = await loadDailyBank(
          first,
          { maxDifficulty: max, practiceSet },
          answered,
          student,
          from
        ).finally(() => runs.from("quiz_runs").delete().eq("student_id", student));
        const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
        const cached = await loadCachedDailyBank(
          first,
          { maxDifficulty: max, practiceSet },
          answered,
          (cands) => selectDailyTen({ skills, candidates: cands, maxDifficulty: max, now, seed }),
          from
        );
        for (const [line] of warned.mock.calls) {
          const reason = /reason=(\S+)/.exec(String(line))?.[1];
          if (reason)
            report.cacheFallOverReasons[reason] = (report.cacheFallOverReasons[reason] ?? 0) + 1;
        }
        warned.mockRestore();
        const pick = (bank: AdmittedBank) =>
          selectDailyTen({
            skills,
            candidates: candidates(bank, answered),
            maxDifficulty: max,
            now,
            seed,
          });
        const a = pick(before);
        const b = pick(after);
        report.students++;
        if (b.length < 10 && b.length < a.length) report.short++;
        const bSkills = new Map(b.map((p) => [p.skillId, p.questionId]));
        const aIds = new Set(a.map((p) => p.questionId));
        if (b.every((p) => aIds.has(p.questionId)) && a.length === b.length) report.sameTen++;
        for (const p of a) {
          if (b.some((q) => q.questionId === p.questionId)) continue;
          report.picksDiffer++;
          if (bSkills.has(p.skillId)) report.sameSkillOtherQuestion++;
          else report.otherSkill++;
        }
        const levelOf = new Map(skills.map((k) => [k.skillId, k.level]));
        const difficultyOf = new Map(
          [...before.items, ...after.items].map((i) => [i.id, i.difficulty])
        );
        const distance = (picks: typeof a) =>
          picks.reduce(
            (sum, p) =>
              sum +
              Math.abs(
                difficultyOf.get(p.questionId)! - targetDifficulty(levelOf.get(p.skillId)!, max)
              ),
            0
          );
        const [da, db2] = [distance(a), distance(b)];
        let c = cached ? pick(cached) : null;
        if (c && c.length < Math.min(10, a.length)) {
          c = null;
          report.cacheFallOverReasons["short-ten"] =
            (report.cacheFallOverReasons["short-ten"] ?? 0) + 1;
        }
        if (!c) {
          report.cacheFallOvers++;
          c = b;
        }
        if (cached)
          for (const i of cached.items)
            if (!difficultyOf.has(i.id)) difficultyOf.set(i.id, i.difficulty);
        const dc = distance(c);
        report.cacheDistance += dc;
        report.cacheByShare[share] = (report.cacheByShare[share] ?? 0) + dc;
        if (share === 0 && dc > da) report.cacheFurtherFresh++;
        if (c.length < 10 && c.length < a.length) report.cacheShort++;
        report.cacheRepeats += c.filter((p) => answered.has(p.questionId)).length;
        for (const p of c)
          if (answered.has(p.questionId)) {
            const old = a.find((q) => q.skillId === p.skillId);
            if (old && !answered.has(old.questionId)) report.cacheAvoidableRepeats++;
          }
        {
          const { data: rows } = await db
            .from("quiz_questions")
            .select("id, difficulty_level, practice_plan, is_live")
            .in(
              "id",
              c.map((p) => p.questionId)
            );
          for (const row of (rows ?? []) as unknown as {
            difficulty_level: number;
            practice_plan: boolean;
            is_live: boolean;
          }[])
            if (!row.is_live || row.difficulty_level > max || (practiceSet && !row.practice_plan))
              report.cacheNotAllowed++;
        }
        report.oldDistance += da;
        report.newDistance += db2;
        const row = (report.byShare[share] ??= { old: 0, new: 0, picks: 0 });
        row.old += da;
        row.new += db2;
        row.picks += b.length;
        // further from target: never for a student who answered none of the window. Students part
        // way through are printed (byShare), not gated: on 2026-12-07 one student a quarter through
        // was two levels further over ten picks, the price of a window a third as wide
        if (share === 0 && db2 > da) report.furtherFresh++;
        report.oldRepeats += a.filter((p) => answered.has(p.questionId)).length;
        report.newRepeats += b.filter((p) => answered.has(p.questionId)).length;
        // a repeat the old read avoided for the same skill
        for (const p of b)
          if (answered.has(p.questionId)) {
            const old = a.find((q) => q.skillId === p.skillId);
            if (old && !answered.has(old.questionId)) report.avoidableRepeats++;
          }
        // skills the light read widened (read again here only to count them)
        const light = await loadAdmittedSample(first, max, practiceSet, dailyPerSkill(max), {
          answered,
          from,
        });
        report.widened += spentSkills(light, first, answered).length;
        const { data } = await db
          .from("quiz_questions")
          .select("id, difficulty_level, practice_plan, is_live")
          .in(
            "id",
            b.map((p) => p.questionId)
          );
        for (const row of (data ?? []) as unknown as {
          difficulty_level: number;
          practice_plan: boolean;
          is_live: boolean;
        }[])
          if (!row.is_live || row.difficulty_level > max || (practiceSet && !row.practice_plan))
            report.notAllowed++;
        expect(data?.length).toBe(b.length);
      }
      console.log("DAILY10_COMPARE", JSON.stringify(report));
      expect(report.short).toBe(0);
      expect(report.notAllowed).toBe(0);
      expect(report.avoidableRepeats).toBe(0);
      expect(report.furtherFresh).toBe(0);
      expect(report.cacheShort).toBe(0);
      expect(report.cacheNotAllowed).toBe(0);
      expect(report.cacheAvoidableRepeats).toBe(0);
      expect(report.cacheFurtherFresh).toBe(0);
    }
  );
});
