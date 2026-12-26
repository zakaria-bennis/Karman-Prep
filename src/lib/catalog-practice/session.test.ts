import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  approvedCatalogEvidence,
  catalogQuestion,
  catalogSkillId,
} from "../../../tests/fixtures/approved-catalog";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { catalogQuestionPayloadHash } from "@/lib/question-bank/catalog-question-scope";
import { buildCatalogDeliverySnapshot, type CatalogQuestionBinding } from "./delivery-contract";
import {
  createCatalogPracticeService,
  type CatalogSession,
  type CatalogSessionStore,
} from "./session";
import { isClose, type CloseAnswer } from "@/lib/quiz-session";

/** The answer as graded: a test whose answer was handed back as close fails here. */
function graded<T>(answer: T): Exclude<T, CloseAnswer> {
  if (isClose(answer)) throw new Error("handed back as close");
  return answer as Exclude<T, CloseAnswer>;
}

const ids = [
  "00000000-0000-4000-8000-000000000001",
  "00000000-0000-4000-8000-000000000002",
  "00000000-0000-4000-8000-000000000003",
];
// ids[0..2] follow the same pattern, so fixture(index) always uses this id.
const questionId = (index: number) =>
  `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
function fixture(index: number, numeric = false, difficulty = (index % 7) + 1) {
  const question = {
    ...catalogQuestion(questionId(index)),
    difficulty_level: difficulty,
    answer_format: numeric ? "numeric_entry" : "multiple_choice",
    correct_answer: numeric ? "1/2" : "A",
    numeric_tolerance: 0,
    reviewed_numeric_answers: numeric ? ["1/2", "0.5"] : undefined,
  } as unknown as QuizQuestionWithChoices;
  const evidence = approvedCatalogEvidence(`stable-${index}`);
  evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
  return { question, evidence };
}

function harness(
  initial = [fixture(0), fixture(1)],
  loadOwnedAssignment?: (
    id: string,
    studentId: string
  ) => Promise<{ skillId: string; items: CatalogQuestionBinding[] }>
) {
  let items = initial;
  const sessions = new Map<string, CatalogSession>();
  const abandoned: string[] = [];
  let writes = 0;
  let created = 0;
  const store: CatalogSessionStore = {
    async start(input) {
      const existing = [...sessions.values()].find(
        (session) =>
          session.studentId === input.studentId &&
          session.skillId === input.skillId &&
          session.assignmentId === input.assignmentId &&
          !session.completedAt
      );
      if (existing) return existing;
      created++;
      const session: CatalogSession = {
        ...input,
        id: created === 1 ? ids[2] : `00000000-0000-4000-9000-${String(created).padStart(12, "0")}`,
        responses: [],
        completedAt: null,
        score: null,
      };
      sessions.set(session.id, session);
      return session;
    },
    async getOwned(sessionId, studentId) {
      const session = sessions.get(sessionId);
      return session?.studentId === studentId ? session : null;
    },
    async recordOnce({ sessionId, studentId, response }) {
      const session = await store.getOwned(sessionId, studentId);
      if (!session) throw new Error("Unavailable");
      const prior = session.responses.find((item) => item.questionId === response.questionId);
      if (prior) return prior;
      if (session.snapshots[session.responses.length]?.binding.questionId !== response.questionId)
        throw new Error("Wrong order");
      writes++;
      session.responses.push(response);
      return response;
    },
    async complete(sessionId, studentId) {
      const session = await store.getOwned(sessionId, studentId);
      if (!session) throw new Error("Unavailable");
      if (!session.completedAt) {
        session.score = Math.round(
          (100 * session.responses.filter((response) => response.isCorrect).length) /
            session.snapshots.length
        );
        session.completedAt = "2026-10-08T00:00:00Z";
      }
      return session;
    },
    async abandon(sessionId, studentId) {
      const session = await store.getOwned(sessionId, studentId);
      if (session && !session.completedAt) {
        session.completedAt = "2026-11-08T00:00:00Z";
        abandoned.push(sessionId);
      }
    },
    async answeredQuestions(studentId, skillId) {
      return [...sessions.values()]
        .filter((session) => session.studentId === studentId && session.skillId === skillId)
        .flatMap((session) =>
          session.responses.map((response) => ({
            questionId: response.questionId,
            answeredAt: "2026-11-07T00:00:00Z",
          }))
        );
    },
  };
  const award = vi.fn(async (input: { correct: boolean }) => (input.correct ? 10 : 0));
  const fetchPool = vi.fn(async () => items.map((item) => item.question));
  const loadEvidence = async () =>
    new Map<string, unknown>(items.map((item) => [item.question.id, item.evidence]));
  const deps = {
    fetchPool,
    loadEvidence,
    loadOwnedAssignment,
    store,
    now: () => new Date("2026-11-08T12:00:00Z"),
    award,
  };
  const service = createCatalogPracticeService(deps);
  // the actions' way: the pool with its evidence, limited to a session's questions when asked
  const fetchPoolWithEvidence = vi.fn(async (_input: unknown, onlyIds?: readonly string[]) => {
    const chosen = items.filter((item) => !onlyIds || onlyIds.includes(item.question.id));
    return {
      questions: chosen.map((item) => item.question),
      evidence: new Map<string, unknown>(chosen.map((item) => [item.question.id, item.evidence])),
    };
  });
  const quick = createCatalogPracticeService({ ...deps, fetchPoolWithEvidence });
  return {
    service,
    quick,
    fetchPoolWithEvidence,
    award,
    fetchPool,
    sessions,
    abandoned,
    setItems: (next: typeof items) => {
      items = next;
    },
    writes: () => writes,
  };
}

const startInput = { skillId: catalogSkillId };

/** An invented generated variant of fixture(0): new numbers, same wording (variant-family.ts). */
function variantFixture(index: number) {
  const base = fixture(index);
  const question = {
    ...base.question,
    origin: "generated",
    generator: { checks: { source_id: questionId(0), variant_family: `vf:${questionId(0)}` } },
  } as unknown as QuizQuestionWithChoices;
  base.evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(question);
  return { question, evidence: base.evidence };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("canonical practice session", () => {
  it("starts answer-free, resumes exact order, saves first answer once, and completes without legacy status", async () => {
    const { service, writes } = harness();
    const started = await service.start(startInput, "student-1");
    expect(started.question?.id).toBe(ids[0]);
    expect(JSON.stringify(started)).not.toMatch(
      /correct_answer|correctAnswer|explanation_text|reviewedNumericAnswers/
    );
    expect((await service.start(startInput, "student-1")).id).toBe(started.id);
    const first = graded(
      await service.submit(
        { sessionId: started.id, questionId: ids[0], answer: "B", responseTimeSeconds: 3 },
        "student-1"
      )
    );
    const repeat = graded(
      await service.submit(
        { sessionId: started.id, questionId: ids[0], answer: "A", responseTimeSeconds: 5 },
        "student-1"
      )
    );
    expect(repeat).toEqual(first);
    expect(first.isCorrect).toBe(false);
    expect(writes()).toBe(1);
    const resumed = await service.resume(started.id, "student-1");
    expect(resumed.question?.id).toBe(ids[1]);
    expect(resumed.reviews).toHaveLength(1);
    await expect(service.complete(started.id, "student-1")).rejects.toThrow("incomplete");
    await service.submit(
      { sessionId: started.id, questionId: ids[1], answer: "A", responseTimeSeconds: 4 },
      "student-1"
    );
    expect((await service.complete(started.id, "student-1")).score).toBe(50);
    expect((await service.complete(started.id, "student-1")).score).toBe(50);
  });

  it("reads the skill's pool once to start a whole-skill session, and again for a narrower one", async () => {
    const { service, fetchPool } = harness();
    await service.start(startInput, "student-1");
    expect(fetchPool).toHaveBeenCalledTimes(1);
    fetchPool.mockClear();
    await service.start({ ...startInput, maximumDifficulty: 5 }, "student-2");
    // the narrower read cannot vouch for the whole skill, so the check reads it
    expect(fetchPool).toHaveBeenCalledTimes(2);
  });

  it("checks a saved session against its own questions only, and an answer carries the next one", async () => {
    const { quick, fetchPoolWithEvidence, fetchPool } = harness();
    const started = await quick.start(startInput, "student-1");
    // the start reads the whole skill once, with its evidence
    expect(fetchPoolWithEvidence).toHaveBeenCalledTimes(1);
    expect(fetchPoolWithEvidence.mock.calls[0][1]).toBeUndefined();
    fetchPoolWithEvidence.mockClear();
    const first = graded(
      await quick.submit(
        { sessionId: started.id, questionId: ids[0], answer: "A", responseTimeSeconds: 3 },
        "student-1"
      )
    );
    expect(fetchPoolWithEvidence).toHaveBeenCalledTimes(1);
    expect(fetchPoolWithEvidence.mock.calls[0][1]).toEqual(ids.slice(0, 2));
    expect(fetchPool).not.toHaveBeenCalled();
    // what resume would now show, without asking again
    expect(first.session).toEqual(await quick.resume(started.id, "student-1"));
    expect(first.session.question?.id).toBe(ids[1]);
    expect(JSON.stringify(first.session)).not.toMatch(/correctAnswer|reviewedNumericAnswers/);
    const last = graded(
      await quick.submit(
        { sessionId: started.id, questionId: ids[1], answer: "B", responseTimeSeconds: 3 },
        "student-1"
      )
    );
    // the set is done: no question, not yet completed, so the quiz completes it next
    expect(last.session.question).toBeNull();
    expect(last.session.completedAt).toBeNull();
    expect(last.session.answered).toBe(2);
  });

  it("keeps a family member the student has not answered, as every other mode does", async () => {
    const { service, sessions } = harness([fixture(0), variantFixture(1)]);
    // first set: the real question (the student has answered nothing)
    const first = await service.start(startInput, "student-a");
    expect(first.question?.id).toBe(questionId(0));
    await service.submit(
      { sessionId: first.id, questionId: questionId(0), answer: "A", responseTimeSeconds: 3 },
      "student-a"
    );
    await service.complete(first.id, "student-a");
    // next set: the real one is done, so its variant
    await service.start(startInput, "student-a");
    const latest = [...sessions.values()].filter((x) => x.studentId === "student-a").at(-1)!;
    expect(latest.snapshots.map((x) => x.binding.questionId)).toEqual([questionId(1)]);
  });

  it("never starts a set holding a real question beside a variant of it, or two variants", async () => {
    const family = [0, 1, 2, 3].map(questionId);
    const { service, sessions } = harness([
      fixture(0),
      variantFixture(1),
      variantFixture(2),
      variantFixture(3),
      fixture(4),
      fixture(5),
      fixture(6),
    ]);
    for (let i = 0; i < 30; i++) await service.start(startInput, `student-${i}`);
    expect(sessions.size).toBe(30);
    for (const session of sessions.values()) {
      const ids = session.snapshots.map((snap) => snap.binding.questionId);
      expect(ids.filter((x) => family.includes(x)).length).toBeLessThanOrEqual(1);
    }
    // the family is still served, one at a time
    expect(
      [...sessions.values()].some((session) =>
        session.snapshots.some((snap) => family.includes(snap.binding.questionId))
      )
    ).toBe(true);
  });

  it("rejects cross-student access, client-selected assignment items, and unavailable assignments", async () => {
    const { service } = harness();
    const started = await service.start(startInput, "student-1");
    await expect(service.resume(started.id, "student-2")).rejects.toThrow("unavailable");
    await expect(
      service.start({ ...startInput, assignmentId: ids[2] }, "student-1")
    ).rejects.toThrow("Assignment is unavailable");
    await expect(
      service.start({ ...startInput, assignment: { items: [] } } as never, "student-1")
    ).rejects.toThrow();
  });

  it("holds an empty pool before allocating, and drops duplicate or bad rows instead of the skill", async () => {
    const { service, sessions, setItems } = harness();
    setItems([]);
    await expect(service.start(startInput, "student-1")).rejects.toThrow("No distinct approved");
    expect(sessions.size).toBe(0);
    const unsealed = fixture(1);
    unsealed.question.question_text = "Changed after review";
    const twin = fixture(2);
    twin.evidence = {
      ...fixture(0).evidence,
      approved_tags: {
        ...fixture(0).evidence.approved_tags,
        question_payload_sha256: fixture(2).evidence.approved_tags.question_payload_sha256,
      },
    };
    setItems([fixture(0), fixture(0), unsealed, twin]);
    const started = await service.start(startInput, "student-1");
    expect(started.total).toBe(1);
    expect(started.question?.id).toBe(ids[0]);
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/duplicate question/));
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/version is unavailable/));
    expect(console.error).toHaveBeenCalledWith(expect.stringMatching(/duplicate canonical/));
  });

  it("closes a stale open session and starts fresh instead of locking the student out", async () => {
    const { service, sessions, setItems, abandoned } = harness();
    const started = await service.start(startInput, "student-1");
    await service.submit(
      { sessionId: started.id, questionId: ids[0], answer: "A", responseTimeSeconds: 3 },
      "student-1"
    );
    // A saved question is re-sealed after the session began.
    const changed = fixture(1);
    changed.question.question_text = "Re-sealed after review";
    changed.evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(
      changed.question
    );
    setItems([fixture(0), changed, fixture(2)]);
    const resumed = await service.resume(started.id, "student-1");
    expect(abandoned).toEqual([started.id]);
    expect(resumed.id).not.toBe(started.id);
    expect(resumed.completedAt).toBeNull();
    expect(resumed.question).not.toBeNull();
    // The answered question is served again only after the unseen ones.
    expect(resumed.question?.id).not.toBe(ids[0]);
    // Start also recovers: the old open session never blocks a new one.
    expect((await service.start(startInput, "student-1")).id).toBe(resumed.id);
    // The closed session stays readable from its frozen snapshot, with its saved answer.
    const closed = await service.resume(started.id, "student-1");
    expect(closed.completedAt).not.toBeNull();
    expect(closed.score).toBeNull();
    expect(closed.reviews).toHaveLength(1);
    expect(closed.question).toBeNull();
    expect(sessions.get(started.id)?.responses).toHaveLength(1);
  });

  it("start replaces a stale open session rather than returning it", async () => {
    const { service, setItems, abandoned } = harness();
    const started = await service.start(startInput, "student-1");
    setItems([fixture(1), fixture(2)]);
    const fresh = await service.start(startInput, "student-1");
    expect(abandoned).toEqual([started.id]);
    expect(fresh.id).not.toBe(started.id);
    expect(fresh.answered).toBe(0);
  });

  it("scores a fully answered stale session instead of discarding it", async () => {
    const { service, setItems, abandoned } = harness();
    const started = await service.start(startInput, "student-1");
    for (const id of [ids[0], ids[1]]) {
      await service.submit(
        { sessionId: started.id, questionId: id, answer: "A", responseTimeSeconds: 3 },
        "student-1"
      );
    }
    setItems([fixture(2)]);
    const finished = await service.complete(started.id, "student-1");
    expect(finished.score).toBe(100);
    expect(abandoned).toEqual([]);
    expect((await service.resume(started.id, "student-1")).score).toBe(100);
  });

  it("shows completed sessions from their frozen snapshot even after the pool changes", async () => {
    const { service, setItems } = harness();
    const started = await service.start(startInput, "student-1");
    for (const id of [ids[0], ids[1]]) {
      await service.submit(
        { sessionId: started.id, questionId: id, answer: "B", responseTimeSeconds: 3 },
        "student-1"
      );
    }
    await service.complete(started.id, "student-1");
    setItems([]);
    const review = await service.resume(started.id, "student-1");
    expect(review.score).toBe(0);
    expect(review.reviews.map((item) => item.questionId)).toEqual([ids[0], ids[1]]);
  });

  it("does not close a session when the pool read itself fails", async () => {
    const { service, setItems, abandoned } = harness();
    const started = await service.start(startInput, "student-1");
    setItems(null as never);
    await expect(service.resume(started.id, "student-1")).rejects.toThrow();
    expect(abandoned).toEqual([]);
  });

  it("serves questions the student has not answered first, across sessions", async () => {
    const pool = Array.from({ length: 25 }, (_, index) => fixture(index));
    const { service } = harness(pool);
    const served = new Set<string>();
    for (let round = 0; round < 3; round++) {
      let session = await service.start(startInput, "student-1");
      while (session.question) {
        served.add(session.question.id);
        await service.submit(
          {
            sessionId: session.id,
            questionId: session.question.id,
            answer: "A",
            responseTimeSeconds: 1,
          },
          "student-1"
        );
        session = await service.resume(session.id, "student-1");
      }
      await service.complete(session.id, "student-1");
    }
    expect(served.size).toBe(25);
  });

  it("hands back an answer that is right but typed as a mixed number or cut short, keeping nothing", async () => {
    const one = fixture(0, true);
    Object.assign(one.question, { correct_answer: "7/3", reviewed_numeric_answers: ["7/3"] });
    one.evidence.approved_tags.question_payload_sha256 = catalogQuestionPayloadHash(one.question);
    const { service, writes } = harness([one]);
    const started = await service.start({ ...startInput, minimumDifficulty: 1 }, "student-1");
    const send = (answer: string) =>
      service.submit(
        { sessionId: started.id, questionId: questionId(0), answer, responseTimeSeconds: 3 },
        "student-1"
      );
    for (const close of ["2.33", "2 1/3", "21/3"])
      expect(await send(close)).toEqual({ close: true });
    expect(writes()).toBe(0);
    expect(graded(await send("2.333")).isCorrect).toBe(true);
    expect(writes()).toBe(1);
  });
  it("accepts reviewed numeric equivalents and retains an old session when a new question joins", async () => {
    const { service, setItems } = harness([fixture(0, true)]);
    const started = await service.start(startInput, "student-1");
    setItems([fixture(0, true), fixture(1)]);
    expect((await service.resume(started.id, "student-1")).total).toBe(1);
    const result = graded(
      await service.submit(
        { sessionId: started.id, questionId: ids[0], answer: "0.5", responseTimeSeconds: 2 },
        "student-1"
      )
    );
    expect(result.isCorrect).toBe(true);
  });

  it("uses only server-loaded assignment bindings and denies a revoked assignment on resume", async () => {
    const assigned = fixture(1);
    const binding = buildCatalogDeliverySnapshot(assigned.question, assigned.evidence).binding;
    let active = true;
    const { service } = harness([fixture(0), assigned], async (_id, studentId) => {
      if (!active || studentId !== "student-1") throw new Error("Assignment is unavailable");
      return { skillId: catalogSkillId, items: [binding] };
    });
    const started = await service.start({ ...startInput, assignmentId: ids[2] }, "student-1");
    expect(started.question?.id).toBe(ids[1]);
    expect(started.total).toBe(1);
    active = false;
    await expect(service.resume(started.id, "student-1")).rejects.toThrow(
      "Assignment is unavailable"
    );
  });

  it("homework skips an assigned question that left the pool, starts with the rest, and resumes", async () => {
    const kept = fixture(1);
    const gone = variantFixture(2);
    const bindings = [kept, gone].map(
      (f) => buildCatalogDeliverySnapshot(f.question, f.evidence).binding
    );
    const { service, setItems } = harness([fixture(0), kept, gone], async () => ({
      skillId: catalogSkillId,
      items: bindings,
    }));
    // the variant's real question was held back: it is no longer in the pool
    setItems([fixture(0), kept]);
    const started = await service.start({ ...startInput, assignmentId: ids[2] }, "student-1");
    expect(started.question?.id).toBe(questionId(1));
    expect(started.total).toBe(1);
    expect((await service.resume(started.id, "student-1")).total).toBe(1);
    expect((await service.start({ ...startInput, assignmentId: ids[2] }, "student-1")).id).toBe(
      started.id
    );
    // nothing of it left: the existing message
    setItems([fixture(0)]);
    await expect(
      service.start({ ...startInput, assignmentId: ids[2] }, "student-2")
    ).rejects.toThrow("Assigned question is unavailable");
  });

  it("awards points through the award hook with the session, skill and difficulty", async () => {
    const { service, award } = harness();
    const started = await service.start(startInput, "student-1");
    await service.submit(
      { sessionId: started.id, questionId: ids[0], answer: "B", responseTimeSeconds: 3 },
      "student-1"
    );
    const second = graded(
      await service.submit(
        { sessionId: started.id, questionId: ids[1], answer: "A", responseTimeSeconds: 4 },
        "student-1"
      )
    );
    expect(award).toHaveBeenLastCalledWith(
      expect.objectContaining({
        key: `catalog:${started.id}:${ids[1]}`,
        clerkId: "student-1",
        correct: true,
        skillId: catalogSkillId,
      })
    );
    expect(second.points).toBe(10);
    expect(JSON.stringify(second)).not.toMatch(/difficulty/);
  });
});
