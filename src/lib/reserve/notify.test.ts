import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/integrations/resend/client", () => ({ FROM: "x", resend: { emails: { send } } }));

import { tellFounder, welcomeFamily } from "./notify";
import type { Reservation } from "./service";

afterEach(() => {
  vi.unstubAllEnvs();
  send.mockClear();
});

describe("the founder's notes in local testing", () => {
  it("are written to DEV_MAIL_LOG and never sent", async () => {
    const file = join(await mkdtemp(join(tmpdir(), "mail-")), "mail.log");
    vi.stubEnv("DEV_MAIL_LOG", file);
    vi.stubEnv("RESEND_API_KEY", "re_test_unused");
    vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "founder@example.com");
    await tellFounder("SALE: Private 10, $1,495, Pat", ["Paid by bank transfer."]);
    expect(send).not.toHaveBeenCalled();
    const line = JSON.parse((await readFile(file, "utf8")).trim());
    expect(line).toMatchObject({
      subject: "SALE: Private 10, $1,495, Pat",
      lines: ["Paid by bank transfer."],
    });
  });

  it("are sent as usual in production, whatever DEV_MAIL_LOG says", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DEV_MAIL_LOG", "/nonexistent/mail.log");
    vi.stubEnv("RESEND_API_KEY", "re_test_unused");
    vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "founder@example.com");
    await tellFounder("SALE", ["x"]);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("the family's confirmation email", () => {
  const seat = (over: Partial<Reservation> = {}) =>
    ({
      id: "f89e7400-0000-4000-8000-000000000000",
      parent_email: "pat@example.com",
      student_first_name: "Robin",
      filled_by: "parent",
      payment_option: "full",
      claim_token: "claim",
      parent_token: "parent",
      ...over,
    }) as Reservation;
  const sent = () => (send.mock.calls[0] as unknown as [{ to: string; text: string }])[0];

  it("says what Stripe really took, not the list price, when a promotion code was used", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_unused");
    await welcomeFamily(seat(), "$895");
    expect(sent().to).toBe("pat@example.com");
    expect(sent().text).toContain("Paid today: $895 in full");
    expect(sent().text).not.toContain("$995");
  });

  it("falls back to the plan's own prices when the amount is not known", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_unused");
    await welcomeFamily(seat());
    expect(sent().text).toContain("Paid today: $995 in full");
    send.mockClear();
    await welcomeFamily(seat({ payment_option: "installments" }));
    expect(sent().text).toContain(
      "Paid today: $95 deposit\nStill to come: 3 payments of $300, every two weeks"
    );
  });

  it("says what comes back if they cancel, only for a seat sold on that rule", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_unused");
    await welcomeFamily(seat(), "$995");
    expect(sent().text).not.toMatch(/to cancel/i);
    send.mockClear();
    await welcomeFamily(seat(), "$995", true);
    expect(sent().text).toContain("$95 is kept and you get the rest back.");
    expect(sent().text).toContain("To cancel, write to billing@karmanprep.com.");
    send.mockClear();
    await welcomeFamily(seat({ payment_option: "installments" }), "$95", true);
    expect(sent().text).toContain("the $95 deposit is kept.");
  });

  it("names the cohort the family paid for, not always the first one", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_unused");
    await welcomeFamily(seat({ program_id: "cohort-may-2027" }));
    expect(sent().text).toContain(
      "What: 9-week Cohort for the May 1 SAT, from the week of March 1"
    );
    expect(sent().text).not.toContain("January");
  });

  it("is written to DEV_MAIL_LOG in local testing and never sent", async () => {
    const file = join(await mkdtemp(join(tmpdir(), "mail-")), "mail.log");
    vi.stubEnv("DEV_MAIL_LOG", file);
    vi.stubEnv("RESEND_API_KEY", "re_test_unused");
    await welcomeFamily(seat());
    expect(send).not.toHaveBeenCalled();
    const line = JSON.parse((await readFile(file, "utf8")).trim());
    expect(line).toMatchObject({
      to: "pat@example.com",
      subject: "Robin's seat is saved",
    });
  });
});
