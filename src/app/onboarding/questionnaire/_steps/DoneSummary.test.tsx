// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DoneSummary } from "./DoneSummary";

describe("the questionnaire's last screen", () => {
  it("tells a Cohort student they wait to be placed, never a class picked for them", () => {
    render(<DoneSummary tier="small_group" placement={{ waiting: true }} />);
    expect(screen.getByText("Matching you with a tutor")).toBeTruthy();
    expect(screen.queryByText(/placed in/i)).toBeNull();
  });
});
