// @vitest-environment jsdom
// A school page that broke: the one who sees it can try again, and we hear of it.
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const told = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/observability/browser-errors", () => ({ reportError: told }));
vi.mock("./BoardFrame", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
import PortalError from "../(portal)/error";
import BoardError from "../board/[classId]/error";
import ReportError from "../report/[classId]/error";

it.each([PortalError, BoardError, ReportError])("tells us what broke, once", (Page) => {
  told.mockClear();
  const error = new Error("broke");
  const { rerender } = render(<Page error={error} reset={() => {}} />);
  rerender(<Page error={error} reset={() => {}} />);
  expect(told).toHaveBeenCalledExactlyOnceWith(error);
  expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
});
