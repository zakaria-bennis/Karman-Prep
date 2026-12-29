// The address of an exam asked for while another one runs: the student is led back to the running one, and its
// page says why. Invented ids.
import type { ReactElement } from "react";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ state: null as object | null }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
  redirect: (to: string) => {
    throw new Error(`to ${to}`);
  },
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "student" }) }));
vi.mock("@/lib/supabase/server", () => {
  const read: object = new Proxy(
    {},
    { get: (_, k) => (k === "maybeSingle" ? async () => ({ data: null }) : () => read) }
  );
  return { createAdminClient: () => read };
});
vi.mock("@/lib/exams/access", () => ({ examAccess: async () => ({ planId: "pro" }) }));
vi.mock("@/lib/exams/learn-later", () => ({ learnLater: vi.fn() }));
vi.mock("@/lib/assembler/plan-gate", () => ({ loadQuizAccess: async () => null }));
vi.mock("@/lib/guarantee/official-start", () => ({ loadOfficialStart: async () => null }));
vi.mock("@/components/site/deal/pricing-data", () => ({ everyPlanData: () => null }));
vi.mock("@/components/learn/exam/ExamFlow", () => ({ ExamFlow: () => null }));
vi.mock("@/app/dashboard/student/_portal/play/playViewer", () => ({ PlayViewer: () => null }));
vi.mock("@/lib/exams/service", () => {
  class ExamError extends Error {
    kind = "running";
    form = 15;
  }
  return {
    ExamError,
    sittingState: async () => m.state,
    startInfo: async () => {
      throw new ExamError();
    },
  };
});

import ExamPage from "./exam/[form]/page";

const open = (form: string, back?: string) =>
  ExamPage({ params: Promise.resolve({ form }), searchParams: Promise.resolve({ back }) });
const saidOn = async (page: Promise<ReactElement>) =>
  ((await page).props as { children: ReactElement<{ ledBack: string | null }> }).children.props
    .ledBack;

it("leads back to the running exam with the reason in the address", async () => {
  m.state = null;
  // the stored exam 15 is the one shown as Exam 2
  await expect(open("3")).rejects.toThrow("to /learn/exam/2?back=1");
});

it("says why there, and says nothing on the exam's plain address", async () => {
  m.state = { view: { stage: "module" }, finishedNow: false };
  expect(await saidOn(open("2", "1"))).toBe("Exam 2 is still running. You are back in it.");
  expect(await saidOn(open("2"))).toBeNull();
});
