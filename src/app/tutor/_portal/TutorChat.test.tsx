// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import TutorChat from "./TutorChat";

const roster = {
  students: [{ id: "s", clerkId: "maya_clerk", name: "Maya Chen" }],
  classes: [],
};
const h = vi.hoisted(() => ({ data: null as unknown, viewer: null as string | null }));
vi.mock("./tutorData", () => ({ useTutor: () => h.data, useTutorViewer: () => h.viewer }));
beforeEach(() => void (h.data = roster));
vi.mock("@/app/dashboard/student/_portal/lazyTabs", () => ({
  Chat: ({
    openWith,
    begins,
    onChoose,
    beside,
    noteOn,
    names,
    above,
  }: {
    above: ReactNode;
    names: ReadonlyMap<string, string>;
    openWith?: { id: string; name: string } | null;
    begins: boolean;
    onChoose?: () => void;
    beside: { name: string } | null;
    noteOn: (id: string) => ReactNode;
  }) => (
    <>
      <p>Chat lines at 4:00 PM{openWith ? `, open on ${openWith.name}` : ""}</p>
      <p>{beside ? `Beside: ${beside.name}` : begins ? "Begins" : "Waits"}</p>
      <button onClick={onChoose}>Choose</button>
      <p>{[...names.values()].join(" and ")}</p>
      {noteOn("maya_clerk")}
      {noteOn("someone_else")}
      {above}
    </>
  ),
}));
vi.mock("@/app/dashboard/student/_portal/chatStore", () => ({ chat: { empty: () => {} } }));
vi.mock("./ChatPause", () => ({
  ChatPause: ({ clerkId }: { clerkId: string }) => <p>Pause of {clerkId}</p>,
}));
vi.mock("./parent-actions", () => ({}));
vi.mock("./ParentChat", async (real) => ({
  ...(await real<typeof import("./ParentChat")>()),
  ParentRows: () => null,
}));
vi.mock("./Statuses", () => ({
  default: ({ open, wide }: { open: string | null; wide: boolean }) => (
    <p>
      Statuses{open ? `, ${open} open` : ""}
      {wide ? ", side by side" : ""}
    </p>
  ),
}));

const onGo = vi.fn();

afterEach(cleanup);

// A chat's times are the tutor's own, which the server cannot know: the server draws none, so the
// browser takes the page over without React throwing it away (portals-mvp.spec.ts, tutor portal).
describe("the tutor's Chat", () => {
  it("is not in the server's page", () => {
    expect(renderToString(<TutorChat rail onGo={onGo} />)).not.toContain("Chat lines");
  });

  it("opens on a student whose class is closed, with no other student left", () => {
    const who = { id: "o", clerkId: "omar_clerk", name: "Omar Haddad", first: "Omar" };
    h.data = { students: [], classes: [], closed: [who] };
    render(<TutorChat rail with="omar_clerk" onGo={onGo} />);
    expect(screen.getByText(/open on Omar Haddad/)).toBeInTheDocument();
  });

  it("asks about a pause over the chat with one of the tutor's own students, and no one else", () => {
    render(<TutorChat rail onGo={onGo} />);
    expect(screen.getAllByText(/^Pause of/).map((p) => p.textContent)).toEqual([
      "Pause of maya_clerk",
    ]);
  });

  it("tells two students apart whose names read the same there", () => {
    const who = (id: string, name: string) => ({
      ...{ id, clerkId: `${id}_clerk`, name, first: "Maya", cohortId: null },
    });
    h.data = { ...roster, students: [who("a", "Maya Chen"), who("b", "Maya Cole")] };
    render(<TutorChat rail onGo={onGo} />);
    expect(screen.getByText("Maya Chen and Maya Cole")).toBeInTheDocument();
  });

  it("is drawn in the browser", () => {
    render(<TutorChat rail onGo={onGo} />);
    expect(screen.getByText("Chat lines at 4:00 PM")).toBeInTheDocument();
  });
});

// Message on a student's page: only a student on the tutor's own roster is opened, by name
describe("the tutor's Chat opened on one student", () => {
  it("opens a student on the roster, under the roster's name", () => {
    render(<TutorChat rail with="maya_clerk" onGo={onGo} />);
    expect(screen.getByText("Chat lines at 4:00 PM, open on Maya Chen")).toBeInTheDocument();
  });

  it("opens no other id, and says why", () => {
    const { rerender } = render(<TutorChat rail with="user_someone_else" onGo={onGo} />);
    expect(screen.getByText("Chat lines at 4:00 PM")).toBeInTheDocument();
    expect(screen.getByText("This student isn’t one of yours.")).toBeInTheDocument();
    rerender(<TutorChat rail with="maya_clerk" onGo={onGo} />);
    expect(screen.queryByText(/one of yours/)).toBeNull();
  });
});

// The wrong chat must never stand open in the place of the one that was: an answer would go to the wrong person
describe("the tutor's Chat after a reload, or another page", () => {
  const ana = { parentId: "p1", studentId: "s", parent: "Ana", student: "Maya" };
  const at = () => window.location.search;
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, "", "/tutor?page=chat");
    h.data = { ...roster, families: [{ ...ana, unread: 0, at: null, last: null }] };
  });

  it("opens no other chat when the one asked for is not there", () => {
    const { rerender } = render(<TutorChat rail onGo={onGo} />);
    expect(screen.getByText("Begins")).toBeInTheDocument();
    rerender(<TutorChat rail with="user_someone_else" onGo={onGo} />);
    expect(screen.getByText("Waits")).toBeInTheDocument();
    rerender(<TutorChat rail family="p9.s" onGo={onGo} />);
    expect(screen.getByText("Waits")).toBeInTheDocument();
  });

  it("the address no longer asks for a student once another was chosen", () => {
    window.history.replaceState(null, "", "/tutor?page=chat&with=maya_clerk");
    render(<TutorChat rail with="maya_clerk" onGo={onGo} />);
    fireEvent.click(screen.getByText("Choose"));
    expect(at()).toBe("?page=chat");
  });

  it("a parent's chat that was open is asked for again, and not once it was closed", () => {
    const { rerender, unmount } = render(<TutorChat rail family="p1.s" onGo={onGo} />);
    expect(screen.getByText("Beside: Ana")).toBeInTheDocument();
    rerender(<TutorChat rail onGo={onGo} />);
    expect(at()).toBe("?page=chat");
    unmount();
    render(<TutorChat rail onGo={onGo} />);
    expect(at()).toBe("?page=chat&family=p1.s");
  });

  it("on a phone the list is what opens", () => {
    sessionStorage.setItem("kp:chat-open", "parent:p1.s");
    render(<TutorChat rail={false} onGo={onGo} />);
    expect(at()).toBe("?page=chat");
  });
});

// Statuses live under Chat (founder, 2026-12-20): a switch in the heading moves between the two
describe("the tutor's Chat and Statuses", () => {
  it("switches to Statuses from the heading", () => {
    render(<TutorChat rail onGo={onGo} />);
    screen.getByRole("radio", { name: "Statuses" }).click();
    expect(onGo).toHaveBeenCalledWith({ page: "chat", view: "statuses" });
  });

  it("chooses with the arrow keys, before the address has followed", () => {
    render(<TutorChat rail onGo={onGo} />);
    screen.getByRole("radio", { name: "Chat" }).focus();
    fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "Statuses", checked: true })).toHaveFocus();
    expect(screen.getByText(/^Statuses, side by side/)).toBeInTheDocument();
  });

  it("shows Statuses with the list beside the open one on a desktop", () => {
    render(<TutorChat rail statuses open="b-1" onGo={onGo} />);
    expect(screen.getByText("Statuses, b-1 open, side by side")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Statuses" })).toHaveAttribute("aria-checked", "true");
  });

  it("on a phone, an open status takes the page with the way back to the list", () => {
    render(<TutorChat rail={false} statuses open="b-1" onGo={onGo} />);
    expect(screen.queryByRole("radio", { name: "Statuses" })).toBeNull();
    screen.getByRole("button", { name: /Statuses/ }).click();
    expect(onGo).toHaveBeenCalledWith({ page: "chat", view: "statuses" });
  });
});

it("the chat one tutor had open is never the next tutor's, in the same browser", () => {
  const family = { parentId: "p1", studentId: "s", parent: "Ana", student: "Maya" };
  h.data = { ...roster, families: [family] };
  sessionStorage.clear();
  window.history.replaceState(null, "", "/tutor?page=chat");
  h.viewer = "tutor_a";
  render(<TutorChat rail family="p1.s" onGo={onGo} />);
  cleanup();
  const kept = Object.keys(sessionStorage);
  expect(kept.every((k) => k.endsWith(":tutor_a"))).toBe(true);
  expect(kept).not.toEqual([]);
  h.viewer = "tutor_b";
  render(<TutorChat rail onGo={onGo} />);
  expect(window.location.search).not.toContain("family");
  h.viewer = null;
});
