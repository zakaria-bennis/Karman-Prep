// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const at = vi.hoisted(() => ({ path: "/admin/people", q: "role=student", wide: true }));
vi.mock("next/navigation", () => ({
  usePathname: () => at.path,
  useSearchParams: () => new URLSearchParams(at.q),
}));
import { Beside, KeptList, useListBeside } from "./beside";
import { RowLink } from "./RowLink";

const rows = (
  <ul>
    {["a", "b", "c"].map((id) => (
      <li key={id}>
        <RowLink className="row" href={`/admin/people/${id}`}>{`Person ${id}`}</RowLink>
      </li>
    ))}
  </ul>
);
function Portal() {
  const list = useListBeside();
  return (
    <Beside list={list}>
      {at.path === "/admin/people" ? (
        <KeptList title="Students" opens="/admin/people/">
          {rows}
        </KeptList>
      ) : (
        <p>{list ? `Back to ${list.url}` : "No list"}</p>
      )}
    </Beside>
  );
}
const go = (to: string, shown: ReturnType<typeof render>) => {
  at.path = to;
  act(() => shown.rerender(<Portal key="portal" />));
};

beforeEach(() => {
  at.path = "/admin/people";
  at.wide = true;
  window.scrollTo = vi.fn();
  window.matchMedia = vi.fn(() => ({
    matches: at.wide,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  // jsdom lays nothing out, so every row would count as hidden
  Object.defineProperty(HTMLElement.prototype, "offsetParent", {
    configurable: true,
    get: () => document.body,
  });
});
afterEach(cleanup);

it("keeps the list beside what it opened, marks the row and knows the way back, filter and all", () => {
  const shown = render(<Portal key="portal" />);
  go("/admin/people/b", shown);
  expect(screen.getByRole("navigation", { name: "Students" })).toBeTruthy();
  expect(screen.getByText("Person b").getAttribute("aria-current")).toBe("page");
  expect(screen.getByText("Person a").getAttribute("aria-current")).toBeNull();
  expect(screen.getByText("Back to /admin/people?role=student")).toBeTruthy();
});

it("a row opened with the keyboard keeps the focus, and the arrows walk on from it", () => {
  const shown = render(<Portal key="portal" />);
  fireEvent.click(screen.getByText("Person b"), { detail: 0 });
  go("/admin/people/b", shown);
  expect(document.activeElement).toBe(screen.getByText("Person b"));
  fireEvent.keyDown(screen.getByText("Person b"), { key: "ArrowDown" });
  expect(document.activeElement).toBe(screen.getByText("Person c"));
});

it("a page opened from elsewhere, or on a phone, has no list beside it", () => {
  const fresh = render(<Portal key="portal" />);
  fresh.unmount();
  at.path = "/admin/people/b";
  render(<Portal key="portal" />);
  expect(screen.queryByRole("navigation")).toBeNull();
  cleanup();
  at.path = "/admin/people";
  at.wide = false;
  const phone = render(<Portal key="portal" />);
  go("/admin/people/b", phone);
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.getByText("No list")).toBeTruthy();
});
