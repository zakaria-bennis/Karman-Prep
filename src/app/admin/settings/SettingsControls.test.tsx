// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../generated/actions", () => ({ setGradedRelease: vi.fn() }));
vi.mock("../today-actions", () => ({ settleNeed: vi.fn() }));
vi.mock("@/components/portal-kit/You", () => ({ default: () => null, You: () => null }));
import { GradedRelease } from "./SettingsControls";

it("says why Turn on cannot be pressed, beside it and to a screen reader", () => {
  const { rerender } = render(<GradedRelease on={false} ready={0} />);
  expect(screen.getByRole("button", { name: "Turn on" })).toBeDisabled();
  expect(screen.getByRole("group")).toHaveAccessibleDescription("None are ready yet");
  rerender(<GradedRelease on={false} ready={null} />);
  expect(screen.getByRole("group")).toHaveAccessibleDescription("They were not counted");
  rerender(<GradedRelease on={false} ready={4} />);
  expect(screen.getByRole("button", { name: "Turn on" })).toBeEnabled();
  expect(screen.getByRole("group")).not.toHaveAccessibleDescription();
});
