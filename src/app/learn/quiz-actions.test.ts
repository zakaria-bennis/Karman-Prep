import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchQuestionsForNode: vi.fn(),
  createQuizAttempt: vi.fn(),
  fetchResponsesForAttempt: vi.fn(),
  fetchQuizAttemptForStudent: vi.fn(),
  completeQuizAttemptAtomic: vi.fn(),
  recordQuestionResponse: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({
  safeAuth: async () => ({ userId: "dev_seed_student_stuck" }),
}));
const role = vi.hoisted(() => ({ is: "student" as string | null }));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: async () => role.is }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const gate = vi.hoisted(() => ({
  assertQuestionsLeft: vi.fn(async () => undefined),
  loadQuizAccess: vi.fn(async () => ({
    maxDifficulty: 7,
    practiceSet: false,
    questionsLeft: null,
    questionLimit: null,
  })),
}));
vi.mock("@/lib/assembler/plan-gate", () => gate);
vi.mock("@/lib/assembler/pace-guard", () => ({ assertOlderAnswerPace: async () => undefined }));
const points = vi.hoisted(() => ({ awardForAnswer: vi.fn(async () => 10) }));
vi.mock("@/lib/quiz/points", () => points);
vi.mock("@/lib/supabase/queries/quiz", () => ({
  ...mocks,
  flagQuestion: vi.fn(),
  updateWatchPercentage: vi.fn(),
  fetchNodeStatusBundle: vi.fn(async () => ({ confidence_band: "developing" })),
}));

import { actionCompleteQuiz, actionRecordResponse, actionStartQuiz } from "./quiz-actions";
import { PlanLimitError } from "@/lib/assembler/plan-limit";
import type { StudentQuizReview } from "@/types/quiz";

const question = {
  id: "00000000-0000-4000-8000-000000000001",
  node_id: "ma-00",
  question_text: "What is 2 + 2?",
  correct_answer: "B",
  answer_format: "multiple_choice",
  difficulty: "foundational",
  difficulty_level: 1,
  display_order: 1,
  explanation_text: "2 + 2 = 4",
  explanation_per_choice: null,
  numeric_tolerance: null,
  desmos_strategy: "Use a calculator",
  answer_choices: [
    {
      id: "c1",
      question_id: "00000000-0000-4000-8000-000000000001",
      letter: "A",
      choice_text: "3",
      is_correct: false,
    },
    {
      id: "c2",
      question_id: "00000000-0000-4000-8000-000000000001",
      letter: "B",
      choice_text: "4",
      is_correct: true,
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchQuestionsForNode.mockResolvedValue([question]);
  mocks.createQuizAttempt.mockResolvedValue({ id: "00000000-0000-4000-8000-000000000010" });
  mocks.fetchResponsesForAttempt.mockResolvedValue([]);
  mocks.fetchQuizAttemptForStudent.mockResolvedValue({
    id: "00000000-0000-4000-8000-000000000010",
    node_id: "ma-00",
    completed_at: null,
  });
});

describe("quiz actions", () => {
  it.each([
    ["6", true],
    ["10", true],
    ["8", false],
  ])("grades reviewed numeric answer %s on the server", async (answer, correct) => {
    mocks.fetchQuestionsForNode.mockResolvedValue([
      {
        ...question,
        answer_format: "numeric_entry",
        correct_answer: "6",
        reviewed_numeric_answers: ["6", "10"],
      },
    ]);
    mocks.recordQuestionResponse.mockImplementation(async (input) => ({
      student_answer: input.student_answer,
      is_correct: input.is_correct,
    }));
    const review = await actionRecordResponse({
      attempt_id: "00000000-0000-4000-8000-000000000010",
      question_id: question.id,
      student_answer: answer as string,
      response_time_seconds: 3,
    });
    expect((review as StudentQuizReview).isCorrect).toBe(correct);
    expect(mocks.recordQuestionResponse).toHaveBeenCalledWith(
      expect.objectContaining({ is_correct: correct })
    );
  });
  it("hands back an answer that is right but too short, and saves nothing", async () => {
    mocks.fetchQuestionsForNode.mockResolvedValue([
      { ...question, answer_format: "numeric_entry", correct_answer: "2/3" },
    ]);
    const send = {
      attempt_id: "00000000-0000-4000-8000-000000000010",
      question_id: question.id,
      student_answer: "0.67",
      response_time_seconds: 3,
    };
    expect(await actionRecordResponse(send)).toEqual({ close: true });
    expect(mocks.recordQuestionResponse).not.toHaveBeenCalled();
    expect(points.awardForAnswer).not.toHaveBeenCalled();
  });
  it("does not regrade a historical first answer after a numeric set is reviewed", async () => {
    mocks.fetchQuestionsForNode.mockResolvedValue([
      {
        ...question,
        answer_format: "numeric_entry",
        correct_answer: "6",
        reviewed_numeric_answers: ["6", "10"],
      },
    ]);
    mocks.fetchResponsesForAttempt.mockResolvedValue([
      { question_id: question.id, student_answer: "10", is_correct: false },
    ]);
    mocks.recordQuestionResponse.mockResolvedValue({ student_answer: "10", is_correct: false });
    const resumed = await actionStartQuiz("ma-00");
    expect(resumed.reviews[question.id].isCorrect).toBe(false);
    expect(JSON.stringify(resumed.questions)).not.toMatch(
      /reviewed_numeric_answers|correct_answer/
    );
    const retry = await actionRecordResponse({
      attempt_id: "00000000-0000-4000-8000-000000000010",
      question_id: question.id,
      student_answer: "6",
      response_time_seconds: 2,
    });
    expect(retry).toMatchObject({ studentAnswer: "10", isCorrect: false });
  });
  it("does not create an orphan attempt for a node with no approved questions", async () => {
    mocks.fetchQuestionsForNode.mockResolvedValue([]);
    await expect(actionStartQuiz("ma-89")).rejects.toThrow("no questions");
    expect(mocks.createQuizAttempt).not.toHaveBeenCalled();
  });

  it("opens a new set only while the plan has questions left, and always resumes a begun one", async () => {
    gate.assertQuestionsLeft.mockRejectedValue(new PlanLimitError("none left"));
    await expect(actionStartQuiz("ma-00")).rejects.toThrow("none left");
    const begun = { question_id: question.id, student_answer: "A", is_correct: false };
    mocks.fetchResponsesForAttempt.mockResolvedValue([begun]);
    expect((await actionStartQuiz("ma-00")).responses).toEqual([begun]);
    gate.assertQuestionsLeft.mockReset().mockResolvedValue(undefined);
  });

  it.each(["parent", "tutor", null])(
    "is a student's: refuses an account that is %s",
    async (is) => {
      role.is = is;
      const attempt = "00000000-0000-4000-8000-000000000010";
      await expect(actionStartQuiz("ma-00")).rejects.toThrow("Student access required");
      await expect(
        actionRecordResponse({
          attempt_id: attempt,
          question_id: question.id,
          student_answer: "B",
          response_time_seconds: 3,
        })
      ).rejects.toThrow("Student access required");
      await expect(
        actionCompleteQuiz({ attemptId: attempt, nodeId: "ma-00", subject: "math" })
      ).rejects.toThrow("Student access required");
      expect(mocks.fetchQuestionsForNode).not.toHaveBeenCalled();
      role.is = "student";
    }
  );

  it("restores the exact saved attempt and its answered questions", async () => {
    const attemptId = "00000000-0000-4000-8000-000000000010";
    const response = { question_id: question.id, student_answer: "A", is_correct: false };
    mocks.fetchResponsesForAttempt.mockResolvedValue([response]);
    const resumed = await actionStartQuiz("ma-00", attemptId);
    expect(mocks.fetchQuizAttemptForStudent).toHaveBeenCalledExactlyOnceWith(
      attemptId,
      "dev_seed_student_stuck"
    );
    expect(mocks.createQuizAttempt).toHaveBeenCalledExactlyOnceWith(
      "dev_seed_student_stuck",
      "ma-00"
    );
    expect(resumed.attemptId).toBe(attemptId);
    expect(resumed.responses).toEqual([response]);
  });

  it("refuses a different attempt instead of silently starting another quiz", async () => {
    const attemptId = "00000000-0000-4000-8000-000000000010";
    mocks.createQuizAttempt.mockResolvedValue({ id: "00000000-0000-4000-8000-000000000011" });
    await expect(actionStartQuiz("ma-00", attemptId)).rejects.toThrow("no longer available");
    expect(mocks.fetchResponsesForAttempt).not.toHaveBeenCalled();
  });

  it("refuses an unowned or mismatched resume before creating an attempt", async () => {
    const attemptId = "00000000-0000-4000-8000-000000000010";
    mocks.fetchQuizAttemptForStudent.mockResolvedValue(null);
    await expect(actionStartQuiz("ma-00", attemptId)).rejects.toThrow("unavailable");
    mocks.fetchQuizAttemptForStudent.mockResolvedValue({
      id: attemptId,
      node_id: "rw-00",
      completed_at: null,
    });
    await expect(actionStartQuiz("ma-00", attemptId)).rejects.toThrow("unavailable");
    expect(mocks.createQuizAttempt).not.toHaveBeenCalled();
  });

  it("sends no key or explanation before answering, and restores review only for saved answers", async () => {
    const fresh = await actionStartQuiz("ma-00");
    expect(JSON.stringify(fresh)).not.toMatch(
      /correct_answer|is_correct|explanation|desmos_strategy/
    );
    mocks.fetchResponsesForAttempt.mockResolvedValue([
      {
        question_id: "00000000-0000-4000-8000-000000000001",
        student_answer: "A",
        is_correct: false,
      },
    ]);
    const resumed = await actionStartQuiz("ma-00");
    expect(resumed.reviews["00000000-0000-4000-8000-000000000001"]).toMatchObject({
      correct_answer: "B",
      studentAnswer: "A",
    });
    expect(resumed.questions[0].answer_choices[1]).not.toHaveProperty("is_correct");
  });

  it("returns the stored first answer's review on retry", async () => {
    mocks.recordQuestionResponse.mockResolvedValue({ student_answer: "B", is_correct: true });
    const review = await actionRecordResponse({
      attempt_id: "00000000-0000-4000-8000-000000000010",
      question_id: "00000000-0000-4000-8000-000000000001",
      student_answer: "A",
      response_time_seconds: 3,
    });
    expect(review).toMatchObject({ isCorrect: true, studentAnswer: "B", correct_answer: "B" });
    expect(mocks.recordQuestionResponse).toHaveBeenCalledWith(
      expect.objectContaining({ student_id: "dev_seed_student_stuck" })
    );
  });

  it("uses one atomic completion call for progress", async () => {
    mocks.fetchResponsesForAttempt.mockResolvedValue([
      { question_id: "00000000-0000-4000-8000-000000000001", is_correct: true },
    ]);
    mocks.completeQuizAttemptAtomic.mockResolvedValue({
      score: 100,
      newStatus: "partially_complete",
      confidenceBand: "mastered",
    });
    await expect(
      actionCompleteQuiz({
        attemptId: "00000000-0000-4000-8000-000000000010",
        nodeId: "ma-00",
        subject: "math",
      })
    ).resolves.toMatchObject({ score: 100 });
    expect(mocks.completeQuizAttemptAtomic).toHaveBeenCalledWith(
      "00000000-0000-4000-8000-000000000010",
      "dev_seed_student_stuck",
      "ma-00",
      expect.objectContaining({ expectedCount: 1 })
    );
  });

  it("replays a completed attempt without depending on the current question pool", async () => {
    mocks.fetchQuizAttemptForStudent.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000010",
      node_id: "ma-00",
      completed_at: "2026-10-04T00:00:00Z",
    });
    mocks.fetchQuestionsForNode.mockResolvedValue([]);
    mocks.completeQuizAttemptAtomic.mockResolvedValue({
      score: 100,
      newStatus: "partially_complete",
      confidenceBand: "mastered",
    });
    await expect(
      actionCompleteQuiz({
        attemptId: "00000000-0000-4000-8000-000000000010",
        nodeId: "ma-00",
        subject: "math",
      })
    ).resolves.toMatchObject({ score: 100 });
    expect(mocks.fetchQuestionsForNode).not.toHaveBeenCalled();
  });

  it("rejects a future approved question until it is next", async () => {
    mocks.fetchQuestionsForNode.mockResolvedValue([
      question,
      { ...question, id: "00000000-0000-4000-8000-000000000002", display_order: 2 },
    ]);
    await expect(
      actionRecordResponse({
        attempt_id: "00000000-0000-4000-8000-000000000010",
        question_id: "00000000-0000-4000-8000-000000000002",
        student_answer: "A",
        response_time_seconds: 3,
      })
    ).rejects.toThrow("not next");
    expect(mocks.recordQuestionResponse).not.toHaveBeenCalled();
  });

  it("rejects a question outside the approved pool before recording", async () => {
    await expect(
      actionRecordResponse({
        attempt_id: "00000000-0000-4000-8000-000000000010",
        question_id: "00000000-0000-4000-8000-000000000003",
        student_answer: "A",
        response_time_seconds: 3,
      })
    ).rejects.toThrow("approved node pool");
    expect(mocks.recordQuestionResponse).not.toHaveBeenCalled();
  });

  it("returns the Free plan limit instead of saving once the free questions are used", async () => {
    gate.assertQuestionsLeft.mockRejectedValueOnce(new PlanLimitError("limit reached"));
    const result = await actionRecordResponse({
      attempt_id: "00000000-0000-4000-8000-000000000010",
      question_id: question.id,
      student_answer: "B",
      response_time_seconds: 3,
    });
    expect(result).toEqual({ planLimit: true, message: "limit reached" });
    expect(gate.assertQuestionsLeft).toHaveBeenCalledWith("dev_seed_student_stuck");
    expect(mocks.recordQuestionResponse).not.toHaveBeenCalled();
    expect(points.awardForAnswer).not.toHaveBeenCalled();
  });

  it("awards points for a correct answer once, keyed by the stored response", async () => {
    mocks.recordQuestionResponse.mockResolvedValue({
      id: "resp-1",
      student_answer: "B",
      is_correct: true,
    });
    const review = await actionRecordResponse({
      attempt_id: "00000000-0000-4000-8000-000000000010",
      question_id: question.id,
      student_answer: "B",
      response_time_seconds: 3,
    });
    expect(points.awardForAnswer).toHaveBeenCalledWith({
      key: "lesson:resp-1",
      clerkId: "dev_seed_student_stuck",
      correct: true,
      difficulty: 1,
      skillId: "ma-00",
    });
    expect((review as StudentQuizReview).points).toBe(10);
  });

  it("reports the skill band from before the set was completed", async () => {
    mocks.fetchQuizAttemptForStudent.mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000010",
      node_id: "ma-00",
      completed_at: null,
    });
    mocks.fetchResponsesForAttempt.mockResolvedValue([
      { question_id: question.id, is_correct: true, student_answer: "B" },
    ]);
    mocks.completeQuizAttemptAtomic.mockResolvedValue({
      score: 100,
      newStatus: "mastered",
      confidenceBand: "proficient",
    });
    const result = await actionCompleteQuiz({
      attemptId: "00000000-0000-4000-8000-000000000010",
      nodeId: "ma-00",
      subject: "math",
    });
    expect(result.bandBefore).toBe("developing");
    expect(result.confidenceBand).toBe("proficient");
  });
});
