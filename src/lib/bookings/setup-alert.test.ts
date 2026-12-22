// The "Tutor setup needed" email: once per tutor a day, only when the tutor has no booking calendar,
// and a failed email is not counted as sent (founder, 2026-12-21). Invented names only.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const send = vi.hoisted(() => vi.fn());
const claim = vi.hoisted(() => ({ claimSetupAlert: vi.fn(), releaseSetupAlert: vi.fn() }));
vi.mock("@/lib/integrations/resend/client", () => ({
  EMAIL_ON: true,
  FROM: "hello@example.com",
  resend: { emails: { send } },
}));
vi.mock("@/lib/reserve/notify", () => ({ captured: async () => false }));
vi.mock("@/lib/supabase/queries/cal-oauth", () => claim);

import { alertTutorSetup, setupAlertText } from "./setup-alert";

const tutor = {
  id: "t1",
  first_name: "Daniel",
  last_name: "Whitaker",
  email: "d@example.com",
  cal_event_type_id: null as number | null,
  cal_connected_at: null as string | null,
};
const student = { ...tutor, id: "s1", first_name: "Maya", last_name: "Chen" };

function db(people: object[], link: object | null = { tutor_user_id: "t1" }) {
  const chain: Record<string, unknown> = {};
  for (const k of ["select", "eq", "is", "limit"]) chain[k] = () => chain;
  chain.maybeSingle = async () => ({ data: link });
  chain.in = async () => ({ data: people });
  return { from: () => chain } as never;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "founder@example.com");
  claim.claimSetupAlert.mockResolvedValue("stamp");
  send.mockResolvedValue({ data: { id: "m1" }, error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("alertTutorSetup", () => {
  it("emails the founder, and only the founder, once claimed", async () => {
    expect(await alertTutorSetup(db([tutor, student]), "s1")).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({
      to: "founder@example.com",
      subject: "[Karman] Tutor setup needed: Daniel Whitaker",
    });
    expect(send.mock.calls[0][0].text).toContain("Maya Chen opened Schedule and could not book");
    expect(claim.releaseSetupAlert).not.toHaveBeenCalled();
  });

  it("sends nothing when the day's email has gone", async () => {
    claim.claimSetupAlert.mockResolvedValue(null);
    expect(await alertTutorSetup(db([tutor, student]), "s1")).toBe(false);
    expect(send).not.toHaveBeenCalled();
  });

  it("gives the claim back when the email service refuses it", async () => {
    send.mockResolvedValue({ data: null, error: { name: "validation_error" } });
    expect(await alertTutorSetup(db([tutor, student]), "s1")).toBe(false);
    expect(claim.releaseSetupAlert).toHaveBeenCalledWith("t1", "stamp");
  });

  it("gives the claim back when the email service cannot be reached", async () => {
    send.mockRejectedValue(new Error("network"));
    expect(await alertTutorSetup(db([tutor, student]), "s1")).toBe(false);
    expect(claim.releaseSetupAlert).toHaveBeenCalledWith("t1", "stamp");
  });

  it("is silent for a tutor who is set up, or a student with no tutor", async () => {
    await alertTutorSetup(db([{ ...tutor, cal_event_type_id: 7 }, student]), "s1");
    await alertTutorSetup(db([], null), "s1");
    expect(claim.claimSetupAlert).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
});

describe("setupAlertText", () => {
  it("names the step the tutor still has to do", () => {
    expect(setupAlertText("Dan", "Maya", false).lines.join(" ")).toContain("Connect Cal.com");
    expect(setupAlertText("Dan", null, true).lines.join(" ")).toContain("event type");
  });
});
