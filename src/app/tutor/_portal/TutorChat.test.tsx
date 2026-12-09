// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import TutorChat from "./TutorChat";

vi.mock("./tutorData", () => ({ useTutor: () => ({ students: [{ id: "s" }], classes: [] }) }));
vi.mock("@/app/dashboard/student/_portal/lazyTabs", () => ({
  Chat: () => <p>Chat lines at 4:00 PM</p>,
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
