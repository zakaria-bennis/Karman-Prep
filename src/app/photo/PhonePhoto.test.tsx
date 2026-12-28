// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";

vi.mock("@/components/portal-kit/JoinFrame", () => ({
  JoinFrame: ({ title, children }: { title: string; children: ReactNode }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));
vi.mock("@/components/learn/quiz-shell/work/photo", () => ({
  jpegOfFile: async (f: File) => (f.name === "broken" ? null : "data:image/jpeg;base64,/9j/"),
  blobOf: () => new Blob(["x"]),
  // the turning itself is tested in work.test.tsx
  sendUpright: async <R,>(p: string, send: (p: string) => Promise<R>, topOf: (r: R) => unknown) => {
    const said = await send(p);
    return topOf(said) ? send(p) : said;
  },
}));
import { PhonePhoto } from "./PhonePhoto";

let says: unknown[] = [];
const calls: RequestInit[] = [];
beforeEach(() => {
  says = [{ state: "open" }];
  calls.length = 0;
  history.replaceState(null, "", "#code-1"); // no hashchange, as when a phone opens it
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    calls.push(init);
    const say = says.shift();
    if (say instanceof Error) throw say;
    return { json: async () => say };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const photo = (name = "p.jpg") =>
  fireEvent.change(document.querySelector("input[type=file]")!, {
    target: { files: [new File(["x"], name)] },
  });
const ready = () =>
  waitFor(() => expect(screen.getByRole("button")).toHaveProperty("disabled", false));

it("sends the photo with the code, and says where to look", async () => {
  render(<PhonePhoto />);
  await ready();
  says = [{ state: "blank" }, { state: "done" }];
  photo();
  expect(await screen.findByRole("button", { name: "Take it again" })).toBeTruthy();
  photo();
  expect(await screen.findByText("Look at your computer.")).toBeTruthy();
  expect(calls.map((c) => c.method)).toEqual(["GET", "POST", "POST"]);
  expect(calls[1].headers).toEqual({ "x-photo-code": "code-1" });
});

it("a photo on its side is sent again by itself; still not upright, it is another try", async () => {
  render(<PhonePhoto />);
  await ready();
  says = [{ state: "turned", top: "left" }, { state: "done" }];
  photo();
  expect(await screen.findByText("Look at your computer.")).toBeTruthy();
  cleanup();
  says = [{ state: "open" }];
  render(<PhonePhoto />);
  await ready();
  says = Array(2).fill({ state: "turned", top: "left" });
  photo();
  expect(await screen.findByText(/couldn't read any math/)).toBeTruthy();
});

it("a lost connection or a file that cannot be opened is another try", async () => {
  says = [new Error("offline")];
  render(<PhonePhoto />);
  await ready();
  photo("broken");
  expect(await screen.findByText(/couldn't be read/)).toBeTruthy();
  says = [new Error("offline")];
  photo();
  expect(await screen.findByText(/did not go through/)).toBeTruthy();
  expect(await screen.findByRole("button", { name: "Take it again" })).toBeTruthy();
});

it("a code that ran out asks for a new one; danger comes before anything else", async () => {
  says = [{ state: "gone" }];
  render(<PhonePhoto />);
  expect(await screen.findByText("This code has run out")).toBeTruthy();
  cleanup();
  says = [{ state: "open" }, { state: "done", urgent: "Call or text 988." }];
  render(<PhonePhoto />);
  await ready();
  photo();
  expect(await screen.findByText("Call or text 988.")).toBeTruthy();
  expect(screen.queryByText("Look at your computer.")).toBeNull();
});
