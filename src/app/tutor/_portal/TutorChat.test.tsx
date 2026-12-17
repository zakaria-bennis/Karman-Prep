// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import TutorChat from "./TutorChat";

vi.mock("./tutorData", () => ({
  useTutor: () => ({
    students: [{ id: "s", clerkId: "maya_clerk", name: "Maya Chen" }],
    classes: [],
  }),
}));
vi.mock("@/app/dashboard/student/_portal/lazyTabs", () => ({
  Chat: ({ openWith }: { openWith?: { id: string; name: string } | null }) => (
    <p>Chat lines at 4:00 PM{openWith ? `, open on ${openWith.name}` : ""}</p>
  ),
}));
vi.mock("@/app/dashboard/student/_portal/chatStore", () => ({ chat: { empty: () => {} } }));

afterEach(cleanup);

// A chat's times are the tutor's own, which the server cannot know: the server draws none, so the
// browser takes the page over without React throwing it away (portals-mvp.spec.ts, tutor portal).
describe("the tutor's Chat", () => {
  it("is not in the server's page", () => {
    expect(renderToString(<TutorChat rail />)).not.toContain("Chat lines");
  });

  it("is drawn in the browser", () => {
    render(<TutorChat rail />);
    expect(screen.getByText("Chat lines at 4:00 PM")).toBeInTheDocument();
  });
});

// Message on a student's page: only a student on the tutor's own roster is opened, by name
describe("the tutor's Chat opened on one student", () => {
  it("opens a student on the roster, under the roster's name", () => {
    render(<TutorChat rail with="maya_clerk" />);
    expect(screen.getByText("Chat lines at 4:00 PM, open on Maya Chen")).toBeInTheDocument();
  });

  it("ignores any other id", () => {
    render(<TutorChat rail with="user_someone_else" />);
    expect(screen.getByText("Chat lines at 4:00 PM")).toBeInTheDocument();
  });
});
