// @vitest-environment jsdom
import { useRef, useState } from "react";
import { act, cleanup } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it } from "vitest";
import { useTypedEarly } from "./useTypedEarly";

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
