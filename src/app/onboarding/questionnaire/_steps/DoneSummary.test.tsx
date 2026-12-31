// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DoneSummary } from "./DoneSummary";

describe("the questionnaire's last screen", () => {
  it.each(["small_group", "private"])("tells a %s student they wait for a tutor", (tier) => {
    render(<DoneSummary tier={tier} />);
    expect(screen.getByText("Matching you with a tutor")).toBeTruthy();
    expect(screen.queryByText(/placed in|paired/i)).toBeNull();
  });
});
