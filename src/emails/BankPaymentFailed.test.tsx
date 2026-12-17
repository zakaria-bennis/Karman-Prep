import { render } from "@react-email/components";
import { describe, expect, it } from "vitest";
import { BankPaymentFailed, bankFailedLines } from "./BankPaymentFailed";

const base = {
  firstName: "Pat",
  what: "Private 10",
  amount: "$1,495",
  payUrl: "https://karmanprep.com/checkout/pay?s=cs_test_1",
  pausedPlan: null,
};

describe("the bank-failed email", () => {
  it("says nothing was charged and links back to the payment page", async () => {
    const html = await render(BankPaymentFailed(base));
    expect(html).toContain("The bank payment of $1,495 for Private 10 didn&#x27;t go through");
    expect(html).toContain('href="https://karmanprep.com/checkout/pay?s=cs_test_1"');
    expect(html).toContain("Choose another way to pay");
  });

  it("says a Practice or Pro plan is paused until the payment is made", () => {
    expect(bankFailedLines({ ...base, what: "Pro", pausedPlan: "Pro" })).toContain(
      "Your Pro plan was open while your bank sent the money. It's paused until the payment is made."
    );
    expect(bankFailedLines(base).join(" ")).not.toContain("paused");
  });

  it("greets without a name when none is known", () => {
    expect(bankFailedLines({ ...base, firstName: null })[0]).toBe("Hi,");
  });

  it("has no middle dots, long dashes or emoji", async () => {
    const html = await render(BankPaymentFailed({ ...base, pausedPlan: "Pro" }));
    expect(html).not.toMatch(/[·—–]|\p{Extended_Pictographic}/u);
  });
});
