import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const claims = vi.hoisted(() => ({ taken: new Set<string>() }));
const sent = vi.hoisted(() => vi.fn(async () => ({})));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("./alerts", () => ({
  claimOnce: async (key: string) => (claims.taken.has(key) ? false : (claims.taken.add(key), true)),
  releaseClaim: async (key: string) => void claims.taken.delete(key),
}));
vi.mock("@/lib/integrations/resend/client", () => ({ FROM: "a@b.c", resend: {} }));
vi.mock("@/lib/integrations/resend/send-checked-email", () => ({ sendCheckedEmail: sent }));

import { buyerWhat, emailBuyerBankFailed, payAgainUrl } from "./buyer-email";

const props = {
  what: "Private 10",
  amount: "$1,495",
  url: "https://karmanprep.com/checkout/pay?s=cs_1",
  paused: null,
};

beforeEach(() => {
  claims.taken.clear();
  sent.mockClear();
  vi.stubEnv("RESEND_API_KEY", "re_test_unused");
  vi.stubEnv("DEV_MAIL_LOG", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("the buyer's email when a bank payment fails", () => {
  it("is sent once per checkout, however often Stripe says so", async () => {
    await emailBuyerBankFailed({ checkoutSessionId: "cs_1", to: "pat@example.com", props });
    await emailBuyerBankFailed({ checkoutSessionId: "cs_1", to: "pat@example.com", props });
    expect(sent).toHaveBeenCalledTimes(1);
    expect(sent).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        to: "pat@example.com",
        subject: "Your bank payment didn't go through",
        text: expect.stringContaining("Your bank didn't send the $1,495 for Private 10"),
      }),
      { idempotencyKey: "bank-failed-email:cs_1" }
    );
  });

  it("a refused email throws, so Stripe sends the event again and it goes then, once", async () => {
    const send = () =>
      emailBuyerBankFailed({ checkoutSessionId: "cs_1", to: "pat@example.com", props });
    sent.mockRejectedValueOnce(new Error("refused"));
    await expect(send()).rejects.toThrow("refused");
    await send();
    await send();
    expect(sent).toHaveBeenCalledTimes(2);
  });

  it("is not sent without an address", async () => {
    await emailBuyerBankFailed({ checkoutSessionId: "cs_2", to: null, props });
    expect(sent).not.toHaveBeenCalled();
  });

  it("is written to DEV_MAIL_LOG in local testing, never sent", async () => {
    const file = join(await mkdtemp(join(tmpdir(), "mail-")), "mail.log");
    vi.stubEnv("DEV_MAIL_LOG", file);
    await emailBuyerBankFailed({ checkoutSessionId: "cs_3", to: "pat@example.com", props });
    expect(sent).not.toHaveBeenCalled();
    const line = JSON.parse((await readFile(file, "utf8")).trim());
    expect(line.to).toBe("pat@example.com");
    expect(line.subject).toBe("Your bank payment didn't go through");
    expect(line.lines).toContain(`Pay another way: ${props.url}`);
  });

  it("names what was bought the way a family reads it", () => {
    expect(buyerWhat("private-20")).toBe("Private 20");
    expect(buyerWhat("pro")).toBe("Pro");
    expect(buyerWhat("cohort")).toBe("the 9-week Cohort");
  });

  it("links back to the right payment page", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://karmanprep.com");
    expect(payAgainUrl({ checkoutSessionId: "cs_1" })).toBe(
      "https://karmanprep.com/checkout/pay?s=cs_1"
    );
    // the parent it is sent to may have no account: the seat's own parent link lets them in
    expect(
      payAgainUrl({ checkoutSessionId: "cs_1", seat: { id: "r-1", parentToken: "tok-1" } })
    ).toBe("https://karmanprep.com/reserve/pay?id=r-1&p=tok-1");
    expect(payAgainUrl({ checkoutSessionId: "cs_1", seat: { id: "r-1", parentToken: null } })).toBe(
      "https://karmanprep.com/reserve/pay?id=r-1"
    );
  });
});
