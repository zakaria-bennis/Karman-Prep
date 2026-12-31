// @vitest-environment jsdom
// What is open inside a page is a step of the browser's Back (an iPhone's swipe is the same): the Mistake Log and a
// Settings folder on a phone, and a chat. The page's own way back takes that same step, and leaves none behind.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RealSitting } from "./mistakeLogData";
import type { Student } from "./progressData";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/dashboard/student",
}));
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, userId: "a_clerk" }),
  useUser: () => ({ isLoaded: true, isSignedIn: false, user: null }),
  useClerk: () => ({ signOut: async () => {} }),
}));
vi.mock("./MistakeLogMore", () => ({ useMistakeMore: () => ({ play: () => {}, layer: null }) }));
vi.mock("./SettingsPanes", () => ({
  PANES: new Proxy({}, { get: (_, key) => () => <p>Folder {String(key)}</p> }),
}));
vi.mock("./GuaranteeAds", () => ({ GoChip: () => null }));
vi.mock("./ChatThread", () => ({
  default: ({ thread }: { thread: { name: string } }) => <p>Open: {thread.name}</p>,
  Face: () => null,
  Here: () => null,
  TutorTag: () => null,
  gist: () => "",
}));
vi.mock("@/lib/portal/reward-actions", () => ({}));
vi.mock("./cards/SkillCards", () => ({
  default: ({ close, onClose }: { close: string | null; onClose: (s: string | null) => void }) => (
    <button type="button" onClick={() => onClose("Circles")}>
      {close ? `Close up: ${close}` : "Every card"}
    </button>
  ),
}));
vi.mock("./RewardsCards", () => ({
  RewardsCards: ({ onOpen }: { onOpen: (skill?: string) => void }) => (
    <button type="button" onClick={() => onOpen()}>
      Open cards
    </button>
  ),
}));
import Chat from "./Chat";
import MistakeLog from "./MistakeLog";
import Rewards from "./Rewards";
import Settings from "./Settings";
import { openHere, useBackSteps } from "./backSteps";

const popped = () => new Promise((r) => window.addEventListener("popstate", r, { once: true }));
const move = (go: () => void) =>
  act(async () => {
    const moved = popped();
    go();
    await moved;
  });
const back = () => move(() => window.history.back());
const forward = () => move(() => window.history.forward());
const press = (name: string | RegExp) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const kept = () => openHere("levels");

let first: number;
let page = 0;
beforeEach(() => {
  window.scrollTo = () => {};
  // the page before, then this one
  window.history.pushState(null, "", `/before?page=${page++}`);
  window.history.pushState(null, "", `/dashboard/student?page=here${page}`);
  first = window.history.length;
});
afterEach(cleanup);

/** Any page with a few levels, told by its trail. */
function Levels({ on = true }: { on?: boolean }) {
  const [open, setOpen] = useState<readonly string[]>([]);
  useBackSteps({ owner: "levels", on, open, show: setOpen });
  return (
    <>
      <output>{open.join(" ") || "closed"}</output>
      <button onClick={() => setOpen([...open, `${open.length + 1}`])}>Deeper</button>
      <button onClick={() => setOpen(["1", "2", "3"])}>Deep</button>
      <button onClick={() => setOpen([...open.slice(0, -1), "other"])}>Other</button>
      <button onClick={() => setOpen(open.slice(0, -1))}>Up</button>
    </>
  );
}
const at = () => screen.getByRole("status").textContent;

it("each level is one step: Back closes one, forward opens it again", async () => {
  render(<Levels />, { wrapper: StrictMode });
  await press("Deeper");
  await press("Deeper");
  expect(window.history.length).toBe(first + 2);
  await back();
  expect(at()).toBe("1");
  await forward();
  expect(at()).toBe("1 2");
  await back();
  await back();
  expect(at()).toBe("closed");
  expect(window.location.pathname).toBe("/dashboard/student");
});

it("the page's own way back is the same step, pressed twice in a moment too", async () => {
  render(<Levels />);
  await press("Deep");
  expect(window.history.length).toBe(first + 3);
  fireEvent.click(screen.getByText("Up"));
  fireEvent.click(screen.getByText("Up"));
  await act(async () => {
    await popped();
    await popped();
  });
  expect(at()).toBe("1");
  expect(kept()).toEqual(["1"]);
  await move(() => fireEvent.click(screen.getByText("Up")));
  expect(at()).toBe("closed");
  await back();
  expect(window.location.pathname).toBe("/before");
});

it("the next one at the same level takes the place of the one before", async () => {
  render(<Levels />);
  await press("Deep");
  await press("Other");
  expect(window.history.length).toBe(first + 3);
  expect(at()).toBe("1 2 other");
  await back();
  expect(at()).toBe("1 2");
});

it("a refresh that writes the step anew leaves no extra step", async () => {
  render(<Levels />);
  await press("Deeper");
  window.history.replaceState({}, "");
  await move(() => fireEvent.click(screen.getByText("Up")));
  expect(at()).toBe("closed");
  await back();
  expect(window.location.pathname).toBe("/before");
});

it("Back closes it at the first press, also when the router draws the page again before this hears of it", async () => {
  // as Next.js does: its own listener is there first, and the page is drawn again before the next one runs
  let draw = () => {};
  const router = () => flushSync(() => draw());
  window.addEventListener("popstate", router);
  function Routed() {
    const [, again] = useState(0);
    useEffect(() => {
      draw = () => again((n) => n + 1);
    }, []);
    return <Levels />;
  }
  render(<Routed />);
  await press("Deeper");
  await back();
  expect(at()).toBe("closed");
  expect(kept()).toEqual([]);
  await forward();
  expect(at()).toBe("1");
  window.removeEventListener("popstate", router);
});

it("a refresh while something is open leaves the step saying so", async () => {
  const { rerender } = render(<Levels />);
  await press("Deeper");
  window.history.replaceState({}, "");
  rerender(<Levels />);
  await waitFor(() => expect(kept()).toEqual(["1"]));
});

it("on a computer, where it opens beside the page, it is no step", async () => {
  render(<Levels on={false} />);
  await press("Deeper");
  expect(window.history.length).toBe(first);
});

it("the page loaded again shows what was open", async () => {
  render(<Levels />);
  await press("Deep");
  cleanup();
  render(<Levels />, { wrapper: StrictMode });
  expect(at()).toBe("1 2 3");
  await back();
  expect(at()).toBe("1 2");
});

const sitting: RealSitting = {
  id: "r:1",
  day: 1,
  mode: "daily",
  name: "Daily 10",
  at: 0,
  asked: [
    {
      id: "r:1:0",
      questionId: "q",
      skill: "Circles and radians",
      right: false,
      seconds: 60,
      picked: 0,
      sample: { prompt: "", choices: [], answer: 0, why: "" },
      bookmarked: false,
      flagged: false,
    },
  ],
};
const student = {
  days: 2,
  exams: [],
  now: 0,
  testIn: null,
  label: "",
  sittings: [sitting],
} as unknown as Student;
const Log = () => {
  const [name, setName] = useState<string | null>(null);
  return (
    <>
      <h1>{name ?? "Mistake Log"}</h1>
      <MistakeLog
        rail={false}
        student={student}
        flags={false}
        onSkill={() => undefined}
        onTrail={(trail) => setName(trail?.name ?? null)}
      />
    </>
  );
};
const title = () => screen.getByRole("heading", { level: 1 }).textContent;

it("Mistake Log on a phone: Back steps from the question to the sitting to the log", async () => {
  render(<Log />);
  await press("Filter");
  await press("Sessions");
  await press(/^Daily 10/);
  expect(title()).toBe("Daily 10");
  expect(window.history.length).toBe(first + 1);
  await press(/questions/i);
  expect(title()).toBe("Questions");
  await press(/Circles/);
  expect(title()).toBe("Question 1");
  await back();
  expect(title()).toBe("Questions");
  await move(() => fireEvent.keyDown(window, { key: "Escape" }));
  expect(title()).toBe("Daily 10");
  await back();
  expect(title()).toBe("Mistake Log");
  expect(window.location.pathname).toBe("/dashboard/student");
  await back();
  expect(window.location.pathname).toBe("/before");
});

it("Mistake Log on a phone: Back steps from a mistake to the list it came from", async () => {
  render(<Log />);
  await press("Filter");
  await press("Missed twice");
  await press("To fix");
  await press(/^Circles and radians/);
  expect(title()).toBe("Question 1");
  await back();
  expect(title()).toBe("Mistake Log");
  await forward();
  expect(title()).toBe("Question 1");
});

const settings = (folder: string | null = null) =>
  render(
    <Settings
      rail={false}
      folder={folder}
      plan="practice"
      dark
      onDark={() => {}}
      onGo={() => {}}
      onTrail={() => {}}
    />
  );

it("Settings on a phone: Back closes the folder, and Escape leaves no step behind", async () => {
  settings();
  await press("Profile");
  expect(screen.getByText("Folder profile")).toBeTruthy();
  await back();
  expect(screen.queryByText("Folder profile")).toBeNull();
  await press("Profile");
  await move(() => fireEvent.keyDown(window, { key: "Escape" }));
  expect(screen.queryByText("Folder profile")).toBeNull();
  await back();
  expect(window.location.pathname).toBe("/before");
});

it("Settings: a folder the address opened is no step of its own", async () => {
  settings("profile");
  expect(screen.getByText("Folder profile")).toBeTruthy();
  expect(window.history.length).toBe(first);
  await act(async () => void fireEvent.keyDown(window, { key: "Escape" }));
  expect(screen.queryByText("Folder profile")).toBeNull();
  expect(window.location.pathname).toBe("/dashboard/student");
});

it("a chat on a phone: Back returns to the list", async () => {
  render(<Chat rail={false} alone={false} onTrail={() => {}} />);
  await press(/Class chat/);
  expect(screen.getByText("Open: Class chat")).toBeTruthy();
  await back();
  expect(screen.queryByText("Open: Class chat")).toBeNull();
  expect(screen.getByRole("region", { name: "Chats" })).toBeTruthy();
});

it.each([
  ["a phone", false],
  ["a computer", true],
])("Rewards on %s: Back closes the Wardrobe, and Escape leaves no step behind", async (_, rail) => {
  render(<Rewards rail={rail} onTrail={() => {}} onSkill={() => {}} />);
  const things = () => screen.queryByRole("region", { name: "Things to wear" });
  if (!rail) await press("Box");
  await press("Wardrobe");
  expect(things()).toBeTruthy();
  expect(window.history.length).toBe(first + 1);
  await back();
  expect(things()).toBeNull();
  expect(window.location.pathname).toBe("/dashboard/student");
  // back where it was opened from
  await press("Wardrobe");
  await move(() => fireEvent.keyDown(window, { key: "Escape" }));
  expect(things()).toBeNull();
  await back();
  expect(window.location.pathname).toBe("/before");
});

it("beside the page, going back over a step of something else leaves what is open", async () => {
  render(<Levels on={false} />, { wrapper: StrictMode });
  await press("Deeper");
  expect(window.history.length).toBe(first);
  // a quiz over the page takes a step, and closes
  window.history.pushState({ ...window.history.state, kpPlay: true }, "");
  await back();
  expect(at()).toBe("1");
});

it("Rewards: Back puts a close card down, then leaves the cards, and never the page", async () => {
  render(<Rewards rail={false} onTrail={() => {}} onSkill={() => {}} />, { wrapper: StrictMode });
  await press("Open cards");
  expect(window.history.length).toBe(first + 1);
  await press("Every card");
  expect(screen.getByRole("button", { name: "Close up: Circles" })).toBeInTheDocument();
  await back();
  expect(screen.getByRole("button", { name: "Every card" })).toBeInTheDocument();
  await back();
  expect(screen.getByRole("button", { name: "Open cards" })).toBeInTheDocument();
  await forward();
  expect(screen.getByRole("button", { name: "Every card" })).toBeInTheDocument();
});
