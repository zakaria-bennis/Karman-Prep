// The hourly job's Zoom part: transcripts first, then the check of each connection, whatever the first does.
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ catchUp: vi.fn(), check: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/observability/cron", () => ({
  withCronInstrumentation: (_: string, run: unknown) => run,
}));
vi.mock("@/lib/security/cron-secret", () => ({
  fromOurCron: (req: Request) => req.headers.has("ours"),
}));
vi.mock("@/lib/billing/alerts", () => ({ sendWaitingAlerts: async () => 0 }));
vi.mock("@/lib/billing/renewal-notice", () => ({ sendRenewalNotices: async () => 0 }));
vi.mock("@/lib/billing/trial-reminder", () => ({ sendTrialReminders: async () => 0 }));
vi.mock("@/lib/private-orders/join", () => ({ finishJoins: async () => 0 }));
vi.mock("@/lib/session-reminders/cron", () => ({ runRemindersNow: async () => 0 }));
vi.mock("@/lib/classes/tell", () => ({ tellAllClassNews: async () => 0 }));
vi.mock("@/lib/workshops/called-off", () => ({ tellAllCalledOff: async () => 0 }));
vi.mock("@/lib/tutor-portal/zoom-catch-up", () => ({ catchUpTranscripts: m.catchUp }));
vi.mock("@/lib/tutor-portal/zoom-check", () => ({ checkZooms: m.check }));
import { POST } from "./route";

const run = (headers: HeadersInit = { ours: "1" }) =>
  (POST as (r: Request) => Promise<Response>)(
    new Request("https://karman.test/api/cron/trial-reminders", { method: "POST", headers })
  );

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  m.catchUp.mockReset().mockResolvedValue({ sessions: 2 });
  m.check.mockReset().mockResolvedValue(3);
});
afterEach(() => void vi.useRealTimers());

it("checks the connections only once the transcripts are done", async () => {
  let done = () => {};
  m.catchUp.mockReturnValue(new Promise((ok) => (done = () => ok({ sessions: 2 }))));
  const answer = run();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(m.check).not.toHaveBeenCalled();
  done();
  expect(await (await answer).json()).toMatchObject({ transcripts: { sessions: 2 }, zooms: 3 });
});

it("still checks them when the transcripts fail, or take too long", async () => {
  m.catchUp.mockRejectedValue(new Error("down"));
  expect(await (await run()).json()).toMatchObject({ transcripts: null, zooms: 3 });
  m.catchUp.mockReturnValue(new Promise(() => {}));
  void run();
  await vi.advanceTimersByTimeAsync(12 * 60_000);
  expect(m.check).toHaveBeenCalledTimes(2);
});

it("does nothing for anyone else", async () => {
  expect((await run({})).status).toBe(401);
  expect(m.catchUp).not.toHaveBeenCalled();
});
