/*
 * Server only. Today's Daily 10 (runs.ts is the quiz-run service; this flow was moved here from it
 * to keep that file within the size limit): the same ten all day, saved under the day's key, ranked
 * skills first, up to five spaced reviews among them (src/lib/play/reviews.ts).
 */
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { effective, type LevelState } from "@/lib/levels/rules";
import { skillStateOf } from "@/lib/levels/server";
import { startAnswerReads, type AnswerReads } from "@/lib/student/skill-levels-server";
import { withAnswerStates } from "./answer-states";
import { dayKeyIn } from "@/lib/daily-ten/day";
import { dayZoneOf } from "@/lib/student/own-day";
import {
  DAILY_TEN_PER_SECTION,
  selectDailyTen,
  skillsToLoad,
  type DailyCandidate,
} from "@/lib/daily-ten/select";
import type { AdmittedBank } from "./bank";
import { loadDailyBank, ShortDailyBankError } from "./daily-ten-bank";
import { loadCachedDailyBank } from "./daily-ten-cache";
import type { Section } from "./forms";
import { assertQuestionsLeft } from "./plan-gate";
import { masteryBySkill } from "./mastery-by-skill";
import { answeredInRuns, findRunByKey, insertRunOnce, loadResponses } from "./run-store";
import type { RunForm, RunRecord, RunView } from "./run-types";
import { loadReviewPool, pickReviews } from "@/lib/play/server/reviews";
import { loadLevels72 } from "@/lib/play/server/levels72";
import { catalogLevel, seenLevel, type SeenLevels } from "@/lib/daily-ten/library-levels";
import type { Allowed } from "@/lib/play/server/student-id";
import { skills72Of } from "@/lib/play/server/pool72";
import { sourceOf, variantGroup } from "./variant-family";
import { REVIEWS_MAX, withReviews } from "@/lib/play/reviews";
import { drawRun } from "./run-draw";

async function view(run: RunRecord): Promise<RunView> {
  return drawRun(run, await loadResponses(run.id));
}

/** A read started before it is known to be needed: a failure surfaces only when it is awaited. */
const early = <T>(read: Promise<T>): Promise<T> => (read.catch(() => undefined), read);

/** Each question's Library skill, by its tag (pool72.ts). Unread, the ten is picked without them. */
async function libraryOf(bank: AdmittedBank): Promise<Map<string, string>> {
  const found = await skills72Of(
    bank.items.map((i) => ({
      questionId: i.id,
      catalogSkillId: i.skillId,
      sourceId: sourceOf(i),
    }))
  ).catch((e: unknown) => {
    console.error("[daily 10] Library skills could not be read:", (e as Error)?.message);
    return new Map<string, { id: string }>();
  });
  return new Map([...found].map(([id, skill]) => [id, skill.id]));
}

/** Today's Daily 10, by the student's own day (own-day.ts): the same ten all day (saved), kept for the streak once finished. */
export async function openDailyTen(clerkId: string, allowed?: Allowed): Promise<RunView> {
  return (await openDailyTenRun(clerkId, undefined, allowed)).view;
}

/** Today's Daily 10 as `openDailyTen` gives it, with its saved run, so a caller that needs the run
 *  does not read it a second time. */
export async function openDailyTenRun(
  clerkId: string,
  /** The student's answer reads, when the caller reads them too (startAnswerReads): read once.
   *  Without them they start only once no ten is saved for today (data audit review, 2026-12-04:
   *  every revisit read every answer for nothing). */
  reads?: AnswerReads,
  allowed?: Allowed,
  /** The levels the student sees, when the caller reads them too (loadLevels72). */
  seen?: Promise<SeenLevels>
): Promise<{ view: RunView; run: RunRecord }> {
  const now = new Date();
  // the plan is read beside the day
  const accessRead = early(assertQuestionsLeft(clerkId));
  const day = dayKeyIn(now, await dayZoneOf(clerkId));
  const runKey = `daily-ten:${day}`;
  // a new day's ten needs the plan, the levels and the answers: read beside today's saved run
  // (speed pass, 2026-12-03); the saved run still wins, and the plan's limit is met only after it
  const savedRead = early(findRunByKey(clerkId, runKey));
  // the levels the old flows saved, and every answer: a portal student's practice reaches the
  // ranking only through their answers (answer-states.ts)
  const readsFor: Promise<AnswerReads | null> = reads
    ? Promise.resolve(reads)
    : savedRead.then(
        (saved) => (saved ? null : startAnswerReads(clerkId)),
        () => startAnswerReads(clerkId)
      );
  // a failed read ranks from what was read (saved levels that cannot be read are none, logged in
  // startAnswerReads), never blocks the start
  const quietly = <T>(read: Promise<T[]>, label: string) =>
    read.catch((e: unknown) => {
      console.error(`[daily 10] ${label} could not be read:`, (e as Error)?.message);
      return [] as T[];
    });
  const levelsRead = early(
    readsFor.then(async (r) => {
      if (!r) return new Map<string, LevelState>();
      const [stored, practice, runs] = await Promise.all([
        r.saved,
        quietly(r.practice, "practice answers"),
        quietly(r.runs, "run answers"),
      ]);
      return withAnswerStates(stored, [...practice, ...runs]);
    })
  );
  const seenRead = early(
    seen ??
      readsFor.then((r) =>
        r ? loadLevels72(clerkId, undefined, r) : { levels: new Map(), tried: new Set<string>() }
      )
  );
  // read once: the ranking's mastery and the question picks both use it
  const historyRead = early(answeredInRuns(clerkId));
  const others = early(
    Promise.all([
      levelsRead,
      levelsRead.then((levels) => masteryBySkill(clerkId, now, levels, historyRead)),
      historyRead,
      seenRead,
    ])
  );
  await allowed;
  const saved = await savedRead;
  if (saved) return { view: await view(saved), run: saved };
  const access = await accessRead;
  const [levels, mastery, history, shown] = await others;
  const skills = CATALOG_SKILLS.map((skill) => {
    const state = effective(skillStateOf(levels, skill.id, now), now);
    return {
      skillId: skill.id,
      section: (skill.subject === "math" ? "math" : "reading") as Section,
      // the level the student sees; the older state still says when the skill was last practiced
      ...catalogLevel(skill.id, shown),
      lastPracticedAt: state.lastPracticedAt,
      mastery: mastery.get(skill.id) ?? null,
    };
  });
  const seed = `${clerkId}:${day}`;
  const first = skillsToLoad(skills, now, seed);
  // the spaced reviews' skills and questions are read beside the ten's (they do not depend on them)
  const reviewPool = early(
    loadReviewPool(clerkId, day, {
      maxDifficulty: access.maxDifficulty,
      practiceSet: access.practiceSet,
      answered: history,
      max: REVIEWS_MAX,
    })
  );
  // the Library skill of each question it may choose, as the ending counts it: ten different ones
  let library = new Map<string, string>();
  const choose = async (bank: AdmittedBank) => {
    library = await libraryOf(bank);
    const candidates = new Map<string, DailyCandidate[]>();
    for (const item of bank.items) {
      const own = library.get(item.id);
      const list = candidates.get(item.skillId) ?? [];
      list.push({
        questionId: item.id,
        skillId: item.skillId,
        difficulty: item.difficulty,
        family: item.family,
        answeredAt: history.get(item.id) ?? null,
        library: own,
        level: own ? seenLevel(own, shown) : undefined,
      });
      candidates.set(item.skillId, list);
    }
    const all = selectDailyTen({
      skills,
      candidates,
      maxDifficulty: access.maxDifficulty,
      now,
      seed,
    });
    return access.questionsLeft !== null ? all.slice(0, access.questionsLeft) : all;
  };
  // never a short ten: skills whose only questions are copies of one another (one family) can leave a
  // section a pick short even when the bank has five skills in it. A Free plan's last questions stay
  // a shorter ten, as before.
  const want = Math.min(2 * DAILY_TEN_PER_SECTION, access.questionsLeft ?? Infinity);
  // the candidate cache first (daily-ten-cache.ts); today's read when it cannot make a full ten
  const select = (candidates: ReadonlyMap<string, readonly DailyCandidate[]>) =>
    selectDailyTen({ skills, candidates, maxDifficulty: access.maxDifficulty, now, seed });
  let bank = await loadCachedDailyBank(first, access, history, select);
  let picks = bank ? await choose(bank) : [];
  if (bank && picks.length < want) {
    console.warn("[daily 10] cache fall-over reason=short-ten");
    bank = null;
  }
  if (!bank) {
    // a light sample of each ranked skill, widened only where needed (daily-ten-bank.ts)
    bank = await loadDailyBank(first, access, history, clerkId);
    picks = await choose(bank);
  }
  if (!picks.length) throw new Error("No distinct approved questions are available");
  if (picks.length < want) throw new ShortDailyBankError();
  // up to five of the ten are spaced reviews of skills that are due (src/lib/play/reviews.ts)
  const sectionOfPick = new Map(bank.items.map((item) => [item.id, item.section as string]));
  const familyOfPick = new Map(bank.items.map((item) => [item.id, item.family]));
  const reviews = await pickReviews(clerkId, day, {
    maxDifficulty: access.maxDifficulty,
    practiceSet: access.practiceSet,
    answered: history,
    taken: new Set(picks.map((p) => p.questionId)),
    // a review is never in the variant family of one of the ten (variant-family.ts)
    takenGroups: new Set(
      picks.map((p) =>
        variantGroup({ id: p.questionId, family: familyOfPick.get(p.questionId) ?? "" })
      )
    ),
    max: Math.min(REVIEWS_MAX, picks.length),
    // read early for the full five; a shorter ten (a Free plan's last questions) reads its own
    loaded: picks.length >= REVIEWS_MAX ? reviewPool : undefined,
  }).catch(() => []);
  const ten = withReviews(
    picks.map((p) => ({
      questionId: p.questionId,
      section: sectionOfPick.get(p.questionId) ?? "",
      skill: library.get(p.questionId),
    })),
    reviews.map((r) => ({
      questionId: r.item.id,
      section: r.item.section as string,
      skill: r.item.skill72,
    }))
  );
  const ids = ten.map((p) => p.questionId);
  const snapshots = new Map([
    ...bank.snapshots,
    ...reviews.map((r) => [r.item.id, r.snapshot] as const),
  ]);
  const reviewIds = reviews.map((r) => r.item.id).filter((id) => ids.includes(id));
  const form: RunForm = {
    title: "Daily 10",
    grading: "instant",
    play: {
      mode: "daily",
      ...(reviewIds.length
        ? {
            reviews: reviewIds,
            skills: Object.fromEntries(
              reviews
                .filter((r) => reviewIds.includes(r.item.id))
                .map((r) => [r.item.id, { s: r.item.skill72, d: r.item.domain72 }])
            ),
          }
        : {}),
    },
    sections: [
      {
        key: "main",
        title: "Daily 10",
        subject: "reading",
        seconds: null,
        questionIds: ids,
      },
    ],
  };
  const { run, made } = await insertRunOnce({
    studentId: clerkId,
    kind: "daily-ten",
    runKey,
    scope: day,
    form,
    snapshots: ids.map((id) => snapshots.get(id)!),
    sequence: ids,
    items: [...bank.items, ...reviews.map((r) => r.item)],
  });
  // a ten made now has no answers yet; one another tab made a moment ago may
  return { view: made ? await drawRun(run, []) : await view(run), run };
}
