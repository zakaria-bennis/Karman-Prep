// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TIME_TRIAL } from "@/lib/student/quiz-routes";

const m = vi.hoisted(() => ({ status: vi.fn(), user: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/components/quiz-flows/load-user", () => ({ loadFlowUser: m.user }));
vi.mock("@/lib/assembler/time-trial-run", async () => {
  const { z } = await import("zod");
  return { loadTrialStatus: m.status, trialSectionSchema: z.enum(["reading", "math"]) };
});
vi.mock("@/components/quiz-flows/FlowFrame", () => ({
  FlowFrame: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/quiz-flows/TrialPicker", () => ({
  TrialPicker: ({ status }: { status: { section: string }[] }) => (
    <p>Picker: {status.map((s) => s.section).join(", ")}</p>
  ),
}));
vi.mock("@/components/quiz-flows/Flows", () => ({
  TimeTrialFlow: (p: {
    section: string;
    resumable: boolean;
    start: { round: number; multiplier: number };
  }) => (
    <p>
      Flow {p.section} round {p.start.round} at {p.start.multiplier}
      {p.resumable ? " (resume)" : ""}
    </p>
  ),
}));
import Page from "./page";

const open = (query: Record<string, string> = {}) =>
  Page({ searchParams: Promise.resolve(query) }).then((el) => render(el));

const baseline = { accuracy: 0.8, basis: "default", sample: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  m.user.mockImplementation(async (onKnown: (id: string) => void) => {
    onKnown("student-1");
    return { clerkId: "student-1", user: { name: "Sam" } };
  });
  m.status.mockResolvedValue([
    {
      section: "reading",
      start: { round: 3, multiplier: 1.15, baseline },
      open: false,
      last: null,
    },
    { section: "math", start: { round: 1, multiplier: 1.25, baseline }, open: true, last: null },
  ]);
});

describe("/learn/time-trial", () => {
  it("is open in the portal's quiz routes", () => {
    expect(TIME_TRIAL).toEqual({ path: "/learn/time-trial", ready: true });
  });
  it("shows the section picker with no section", async () => {
    await open();
    expect(m.status).toHaveBeenCalledExactlyOnceWith("student-1");
    expect(screen.getByText("Picker: reading, math")).toBeInTheDocument();
  });
  it("reads the rounds beside the student's account, not after it", async () => {
    let told = () => {};
    m.user.mockImplementation(async (onKnown: (id: string) => void) => {
      onKnown("student-1");
      await new Promise<void>((go) => (told = go));
      return { clerkId: "student-1", user: { name: "Sam" } };
    });
    const opened = open();
    await vi.waitFor(() => expect(m.user).toHaveBeenCalled());
    expect(m.status).toHaveBeenCalledTimes(1);
    told();
    await opened;
    expect(m.status).toHaveBeenCalledTimes(1);
  });
  it("ignores an unknown section and shows the picker", async () => {
    await open({ section: "science" });
    expect(screen.getByText("Picker: reading, math")).toBeInTheDocument();
  });
  it("opens the section's next round at the student's pace", async () => {
    await open({ section: "reading" });
    expect(screen.getByText("Flow reading round 3 at 1.15")).toBeInTheDocument();
  });
  it("resumes an open round", async () => {
    await open({ section: "math", again: "123" });
    expect(screen.getByText("Flow math round 1 at 1.25 (resume)")).toBeInTheDocument();
  });
});
