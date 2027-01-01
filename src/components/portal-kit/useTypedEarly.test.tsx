// @vitest-environment jsdom
import { useRef, useState } from "react";
import { act, cleanup } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { NameFields } from "./You";
import { useTypedEarly } from "./useTypedEarly";

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs", () => ({ useClerk: vi.fn(), useUser: vi.fn() }));
vi.mock("@/lib/account/you-actions", () => ({ actionSaveYourName: vi.fn(), actionYou: vi.fn() }));

afterEach(cleanup);

function Box() {
  const [code, setCode] = useState("");
  const box = useRef<HTMLInputElement>(null);
  useTypedEarly(box, setCode);
  return (
    <>
      <input ref={box} value={code} onChange={(e) => setCode(e.target.value)} />
      <button disabled={!code}>Join</button>
    </>
  );
}

it("takes the words typed before the page's code arrived", async () => {
  const at = document.createElement("div");
  document.body.append(at);
  at.innerHTML = renderToString(<Box />);
  at.querySelector("input")!.value = "ABC";
  await act(async () => void hydrateRoot(at, <Box />));
  expect(at.querySelector("button")!.disabled).toBe(false);
  expect(at.querySelector("input")!.value).toBe("ABC");
});

it("a name typed and left before the page's code arrived is saved", async () => {
  const save = vi.fn(async (name: { first: string; last: string }) => ({
    ok: true as const,
    ...name,
  }));
  const page = <NameFields first="Ana" last="Park" save={save} />;
  const at = document.createElement("div");
  document.body.append(at);
  at.innerHTML = renderToString(page);
  at.querySelector("input")!.value = "Anna";
  await act(async () => void hydrateRoot(at, page));
  expect(save).toHaveBeenCalledWith({ first: "Anna", last: "Park" });
});
