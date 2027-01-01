// @vitest-environment jsdom
// The session screen's own code comes after the portal's: the loading logo stands while it is on its way, it opens
// by itself when it is here, and one that does not come says so and can be asked for again. Invented names only.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SLOW_WAIT_MS } from "@/lib/connection/online";

const h = vi.hoisted(() => ({ recover: vi.fn(async () => false), read: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/deploy/skew", () => ({
  buildChanged: async () => false,
  recoverFromSkew: h.recover,
  reloadPageOnce: vi.fn(),
}));
vi.mock("./Bits", () => ({
  Head: ({ title }: { title: string }) => <h1>{title}</h1>,
  Empty: ({ title, line, children }: { title: string; line: string; children: unknown }) => (
    <div role="alert">
      {title} {line} {children as never}
    </div>
  ),
}));
vi.mock("./PlanOff", () => ({ PlanOff: () => null, planOff: () => false }));
vi.mock("./tutorData", () => ({ useTutor: () => ({}) }));
vi.mock("./useStudentView", () => ({
  useStudentView: () => {
    h.read();
    return [{ state: "ready", view: { first: "Ana" } }, vi.fn()];
  },
}));

const code = { default: () => <h1>Ana&apos;s mistakes</h1> };
/** The file the session screen's code travels in, as the network answers for it. */
const network = (answer: () => Promise<typeof code>) => vi.doMock("./SessionTeach", answer);
const open = async () => {
  const { default: SessionMode } = await import("./SessionMode");
  render(<SessionMode clerkId="c1" bookingId="b1" onGo={vi.fn()} />);
};

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("shows the loading logo while it is on its way, reads the student meanwhile, and opens by itself", async () => {
  const asked = vi.fn();
  network(() => new Promise(asked));
  await open();
  expect(screen.getByRole("heading", { name: "Session" })).toBeInTheDocument();
  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  expect(h.read).toHaveBeenCalled();
  await vi.waitFor(() => expect(asked).toHaveBeenCalled());
  await act(async () => asked.mock.calls[0][0](code));
  expect(await screen.findByText("Ana's mistakes")).toBeInTheDocument();
  expect(screen.queryByRole("status", { name: "Loading" })).toBeNull();
});

it("opens at once when it was fetched ahead", async () => {
  network(async () => code);
  const { preloadSession } = await import("./useSessionTeach");
  preloadSession();
  await import("./SessionTeach");
  await open();
  expect(screen.getByText("Ana's mistakes")).toBeInTheDocument();
});

it("says it did not open when it can't be fetched, and Try again fetches it again", async () => {
  network(() => Promise.reject(new Error("Failed to load chunk")));
  await open();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This session didn't open Check the connection and try again."
  );
  // the site may have been published meanwhile: then the page loads again by itself
  expect(h.recover).toHaveBeenCalledOnce();
  network(async () => code);
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Ana's mistakes")).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("says so when it takes long, and still opens when it comes", async () => {
  let come = (_: typeof code) => {};
  network(() => new Promise((ok) => (come = ok)));
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await open();
  await act(async () => vi.advanceTimersByTimeAsync(SLOW_WAIT_MS));
  expect(screen.getByRole("alert")).toHaveTextContent("This is taking longer than usual.");
  expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  await act(async () => come(code));
  expect(await screen.findByText("Ana's mistakes")).toBeInTheDocument();
});
