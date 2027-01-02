// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CHECKOUT_NOTICES } from "@/lib/checkout/notices";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import Paid from "./Paid";

it("a refusal is a plain card with a plain way on, not the welcome", () => {
  const said = CHECKOUT_NOTICES["trial-unpaid"];
  const { container } = render(
    <Paid
      state="paid"
      name=""
      what="Pro"
      amount="$199"
      next="/dashboard/student?page=account&folder=plan"
      welcome={{ plan: "Pro", cheer: "Hooray", line: "Pro is on", clearing: "" }}
      instead={said}
    />
  );
  expect(screen.getByRole("status")).toHaveClass("pp-paid");
  expect(screen.getByText(said)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: RESERVE.next })).toHaveAttribute(
    "href",
    "/dashboard/student?page=account&folder=plan"
  );
  expect(container).not.toHaveTextContent("Hooray");
  expect(container).not.toHaveTextContent(RESERVE.payPage.paid.button);
});

it("after a deposit: the price, what was paid today, and the payments to come", () => {
  const later = { label: "Then 3 payments, on March 1, March 15, and March 29", each: "$300 each" };
  const { container } = render(
    <Paid state="paid" name="" what="Cohort" amount="$95" price="$995" later={later} next="/" />
  );
  const said = container.textContent ?? "";
  const at = ["$995", "$95", later.label, later.each].map((w) => said.indexOf(w));
  expect(at.every((n) => n >= 0)).toBe(true);
  expect(at).toEqual([...at].sort((a, b) => a - b));
});
