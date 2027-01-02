// The exams' own door makes nobody a student: a new account is asked first (src/app/portal/route.test.ts).
import { expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ role: null as string | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "new" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: async () => t.role }));
vi.mock("@/lib/exams/access", () => ({ mayTest: async () => false }));
vi.mock("../exam-actions", () => ({ actionExamList: async () => ({ ok: false }) }));
vi.mock("@/components/quiz-flows/FlowStage", () => ({ FlowStage: () => null }));
vi.mock("@/app/dashboard/student/_portal/play/playViewer", () => ({ PlayViewer: () => null }));
vi.mock("@/components/learn/exam/ExamList", () => ({ ExamList: () => null }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
}));
import Page from "./page";

it("asks a new account first, and opens for everyone with a record", async () => {
  await expect(Page()).rejects.toThrow("to /portal");
  t.role = "student";
  await expect(Page()).resolves.toBeTruthy();
});
