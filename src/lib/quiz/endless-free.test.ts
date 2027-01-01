// A Free student plays Endless to the plan's last question, each answer the way the quiz sends it: over its own
// address, with every check real, in an in-memory database. Once it stopped at 20 questions left: the answer was
// refused for saying that the limit was near (blind test, 2027-01-01).
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { memoryBank } from "@/test/memory-bank";
import { memoryPoolRows } from "@/test/memory-pool-rows";
import { memorySupabase } from "@/test/memory-supabase";
import type { RunView } from "@/lib/assembler/run-types";
import { nearLimit } from "./near-limit";

vi.mock("server-only", () => ({}));
const STUDENT = "user_endless_free";
const db = memorySupabase(
  {
    ...memoryBank({ perSkill: 60 }),
    users: [{ id: "u1", clerk_id: STUDENT, role: "student" }],
    subscriptions: [],
    plan_grants: [],
  },
  { rpc: { catalog_pool_rows: memoryPoolRows(() => db.tables) } }
);
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: STUDENT }) }));
vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  cache: <T>(fn: T) => fn,
}));

beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"], now: Date.now() }));
afterEach(() => void vi.useRealTimers());

it("every free question is graded, and the last one says so", { timeout: 60_000 }, async () => {
  const { actionStartEndless } = await import("@/app/learn/play-actions");
  const { loadQuizAccess } = await import("@/lib/assembler/plan-gate");
  const { POST } = await import("@/app/api/play/answer/route");
  const free = (await loadQuizAccess(STUDENT)).questionsLeft!;
  expect(free).toBeGreaterThan(20);
  const started = await actionStartEndless({ scope: { kind: "section", section: "Math" } });
  let { view } = (started as unknown as { value: { view: RunView } }).value;
  for (let n = 1; n <= free; n++) {
    vi.setSystemTime(Date.now() + 30_000);
    const open = view.sections[0].questions.find((q) => !view.reviews[q.id])!;
    const res = await POST(
      new Request("http://karman.test/api/play/answer", {
        method: "POST",
        headers: { host: "karman.test", origin: "http://karman.test" },
        body: JSON.stringify({
          runId: view.id,
          questionId: open.id,
          answer: "A",
          seconds: 30,
          usedHint: false,
          nearLimit: nearLimit(free, n) || undefined,
        }),
      })
    );
    const graded = await res.json();
    expect(graded, `answer ${n}`).toMatchObject({ ok: true });
    expect(!!graded.value.usedUp, `the last one, at ${n}`).toBe(n === free);
    view = graded.value.view;
  }
});
