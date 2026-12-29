// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { WbStats } from "./index";

it("writes a count of a thousand or more with its comma", () => {
  render(
    <WbStats
      items={[
        { label: "In the bank", value: 12345 },
        { label: "Flagged", value: 999 },
      ]}
    />
  );
  expect(screen.getByText("12,345")).toBeInTheDocument();
  expect(screen.getByText("999")).toBeInTheDocument();
});
