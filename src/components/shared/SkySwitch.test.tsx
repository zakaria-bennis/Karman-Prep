// @vitest-environment jsdom
// The switch in a portal: the knob sets off at the press, and the page follows when the sun is covered.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SkySwitch } from "./SkySwitch";
import { SKY_WAIT } from "./skyTime";

const motion = (reduced: boolean) =>
  vi.stubGlobal("matchMedia", () => ({ matches: reduced }) as MediaQueryList);
const press = () => fireEvent.click(screen.getByRole("switch", { name: "Dark mode" }));

beforeEach(() => {
  vi.useFakeTimers();
  motion(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("moves at once and changes the page a moment later", () => {
  const onDark = vi.fn();
  render(<SkySwitch dark={false} onDark={onDark} />);
  press();
  expect(screen.getByRole("switch")).toBeChecked();
  expect(onDark).not.toHaveBeenCalled();
  act(() => void vi.advanceTimersByTime(SKY_WAIT.dark));
  expect(onDark).toHaveBeenCalledExactlyOnceWith(true);
});

it("turns round when pressed half way, and the page never changes", () => {
  const onDark = vi.fn();
  render(<SkySwitch dark={false} onDark={onDark} />);
  press();
  press();
  expect(screen.getByRole("switch")).not.toBeChecked();
  act(() => void vi.advanceTimersByTime(9000));
  expect(onDark).not.toHaveBeenCalled();
});

it("keeps the choice when the student leaves before the page has changed", () => {
  const onDark = vi.fn();
  const { unmount } = render(<SkySwitch dark onDark={onDark} />);
  press();
  unmount();
  expect(onDark).toHaveBeenCalledExactlyOnceWith(false);
});

it("changes at the press when motion is reduced", () => {
  motion(true);
  const onDark = vi.fn();
  render(<SkySwitch dark={false} onDark={onDark} />);
  press();
  expect(onDark).toHaveBeenCalledExactlyOnceWith(true);
});
