// @vitest-environment jsdom
// The switch in a portal: the knob and the page change together, at the press, with nothing to wait for.
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SkySwitch } from "./SkySwitch";

const told = vi.fn();
function Portal() {
  const [dark, setDark] = useState(false);
  return (
    <SkySwitch
      dark={dark}
      onDark={(next) => {
        told(next);
        setDark(next);
      }}
    />
  );
}

it("changes the page in the press itself, and a second press turns it straight back", () => {
  render(<Portal />);
  const knob = screen.getByRole("switch", { name: "Dark mode" });
  fireEvent.click(knob);
  expect(knob).toBeChecked();
  expect(told.mock.calls).toEqual([[true]]);
  fireEvent.click(knob);
  expect(knob).not.toBeChecked();
  expect(told.mock.calls).toEqual([[true], [false]]);
});
