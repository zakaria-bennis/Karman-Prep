import { describe, expect, it } from "vitest";
import {
  bankFailedText,
  installmentFailedText,
  installmentPaidText,
  refundText,
  saleText,
} from "./alert-text";

const parent = { name: "Pat Lee", email: "pat@example.com", phone: "+15125550142", role: "parent" };

describe("the founder's alerts", () => {
  it("say what was bought, for how much, by whom, and to call for a private package", () => {
    const t = saleText({
      what: "Private 20",
      amount: "$2,495",
      buyer: parent,
      bank: false,
      tutor: true,
    });
    expect(t.subject).toBe("SALE: Private 20, $2,495, Pat Lee");
    expect(t.lines).toContain("Next: assign their tutor in Admin, under Private.");
    expect(t.lines).toContain("Phone: +15125550142");
    expect(t.lines).toContain("Account: parent");
  });

  it("say when the money came from a bank, and leave out the call for a plan", () => {
    const t = saleText({
      what: "Pro, monthly",
      amount: "$69",
      buyer: { name: null, email: "kid@example.com", phone: null, role: "student" },
      bank: true,
      tutor: false,
    });
    expect(t.subject).toBe("SALE: Pro, monthly, $69, kid@example.com");
    expect(t.lines).toContain("Paid by bank transfer. The money has arrived.");
    expect(t.lines.join("\n")).not.toContain("Call them");
    expect(t.lines).toContain("Phone: not given");
  });

  it("count installments, and say when a paused cohort is back on", () => {
    const t = installmentPaidText({ n: 2, of: 3, amount: "$300", buyer: parent, resumed: true });
    expect(t.subject).toBe("Cohort installment 2 of 3 paid, $300, Pat Lee");
    expect(t.lines).toContain("The Cohort plan was paused for this payment. It is back on.");
  });

  it("tell a retried installment from one Stripe gave up on", () => {
    expect(
      installmentFailedText({ amount: "$300", buyer: parent, retryOn: "March 3" }).lines[0]
    ).toContain("Stripe will try again on March 3");
    expect(installmentFailedText({ amount: "$300", buyer: parent, retryOn: null }).subject).toBe(
      "Cohort PAUSED: installment not paid, Pat Lee"
    );
  });

  it("say what a refund did to the plan", () => {
    expect(
      refundText({
        what: "Private 10",
        paid: "$1,495",
        refunded: "$1,495",
        buyer: parent,
        removed: true,
      }).lines[1]
    ).toBe("That is the whole payment, so the plan was taken back.");
    expect(
      refundText({
        what: "Private 10",
        paid: "$1,495",
        refunded: "$747.50",
        buyer: parent,
        removed: false,
      }).lines[1]
    ).toContain("the plan was kept");
  });

  it("say whether a failed bank payment took anything back", () => {
    expect(
      bankFailedText({ what: "Practice, monthly", amount: "$39", buyer: parent, ended: true })
        .lines[1]
    ).toContain("taken back");
  });
});
