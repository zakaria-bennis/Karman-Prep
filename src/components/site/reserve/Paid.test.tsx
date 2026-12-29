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
