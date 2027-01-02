import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stopHeaders, stopLink, type EmailKind } from "@/lib/email-stop/link";

const parent = vi.hoisted(() => vi.fn(async () => {}));
const student = vi.hoisted(() => vi.fn(async () => {}));
const sessions = vi.hoisted(() => vi.fn(async () => {}));
const updates = vi.hoisted(() => vi.fn(async () => {}));
const resume = vi.hoisted(() => vi.fn(async () => {}));
const stopped = vi.hoisted(() => vi.fn(async (): Promise<"all" | string[]> => []));
vi.mock("@/lib/mail/stops", () => ({
  stopUpdates: updates,
  resumeUpdates: resume,
  stoppedBy: stopped,
}));
vi.mock("@/lib/session-reminders/settings", () => ({ stopSessionReminders: sessions }));
vi.mock("@/lib/parent/daily-email-settings", () => ({ saveDailyEmailChoice: parent }));
vi.mock("@/lib/student-email/settings", () => ({ stopStudentEmail: student }));
import { GET, POST } from "./route";

const ID = "3f2b6a7e-0c1d-4e5f-8a9b-0c1d2e3f4a5b";
const OTHER = "3f2b6a7e-0c1d-4e5f-8a9b-0c1d2e3f4a5c";
const link = (kind: EmailKind) => stopLink("https://karmanprep.com", kind, ID, "secret");
const post = (url: string) => POST(new Request(url, { method: "POST" }));

beforeEach(() => vi.stubEnv("CRON_SECRET", "secret"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

it("asks before stopping, since a mail scanner opens every link", async () => {
  const res = await GET(new Request(link("student-daily")));
  expect(res.status).toBe(200);
  expect(await res.text()).toContain('method="post"');
  expect(student).not.toHaveBeenCalled();
});

it("stops the email the link is for, and no other", async () => {
  expect((await post(link("student-daily"))).status).toBe(200);
  expect(student).toHaveBeenCalledWith(ID);
  expect(parent).not.toHaveBeenCalled();
  await post(link("parent-daily"));
  expect(parent).toHaveBeenCalledWith(ID, null);
});

it("the session reminder has its own link, and its page says which email it is", async () => {
  const asked = await GET(new Request(link("session-reminder")));
  expect(await asked.text()).toContain("Stop the session reminder?");
  const done = await post(link("session-reminder"));
  expect(await done.text()).toContain("The session reminder is off");
  expect(sessions).toHaveBeenCalledWith(ID);
  expect(student).not.toHaveBeenCalled();
  expect(parent).not.toHaveBeenCalled();
});

it("refuses a changed link, and every link when there is no secret", async () => {
  for (const url of [
    link("student-daily").replace(ID, OTHER),
    link("student-daily").replace("student-daily", "parent-daily"),
    link("student-daily").replace(/s=.*/, "s="),
    "https://karmanprep.com/api/email/stop",
  ])
    expect((await post(url)).status, url).toBe(400);
  vi.stubEnv("CRON_SECRET", "");
  expect((await post(link("student-daily"))).status).toBe(400);
  expect(student).not.toHaveBeenCalled();
});

it("says so when it could not be saved", async () => {
  student.mockRejectedValueOnce(new Error("down"));
  expect((await post(link("student-daily"))).status).toBe(500);
});

it("gives mail apps their own unsubscribe button", () => {
  expect(stopHeaders("https://x.test")["List-Unsubscribe"]).toBe("<https://x.test>");
});

it("one link stops every progress email", async () => {
  const done = await post(link("updates"));
  expect(await done.text()).toContain("payments, sessions");
  expect(updates).toHaveBeenCalledWith(ID);
});

it("says the progress emails are off already, and turns them back on", async () => {
  expect(await (await GET(new Request(link("updates")))).text()).toContain(
    "Stop news and reminders?"
  );
  stopped.mockResolvedValueOnce("all");
  const page = await (await GET(new Request(link("updates")))).text();
  expect(page).toContain("News and reminders are off");
  expect(page).toContain("Turn them back on");
  const back = await POST(
    new Request(link("updates"), { method: "POST", body: new URLSearchParams({ on: "1" }) })
  );
  expect(await back.text()).toContain("back on");
  expect(resume).toHaveBeenCalledWith(ID);
  expect(updates).not.toHaveBeenCalled();
});

it("a mail app's own button stops them, whatever it posts", async () => {
  await POST(
    new Request(link("updates"), {
      method: "POST",
      body: new URLSearchParams({ "List-Unsubscribe": "One-Click" }),
    })
  );
  expect(updates).toHaveBeenCalledWith(ID);
  expect(resume).not.toHaveBeenCalled();
});
