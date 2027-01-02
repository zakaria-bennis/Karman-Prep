// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { watchRoom } from "./watch-room";

afterEach(() => vi.unstubAllGlobals());

// In Safari's engine a formula fitted again and again jumped at every frame: its fitting changed the height
it("fits again when the width or the reading size changed, never for a height alone", () => {
  let resized = () => {};
  const stopped = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(f: () => void) {
        resized = f;
      }
      observe() {}
      disconnect = stopped;
    }
  );
  const column = document.createElement("div");
  const line = column.appendChild(document.createElement("span"));
  document.body.append(column);
  let width = 346;
  Object.defineProperty(column, "clientWidth", { get: () => width });
  line.style.fontSize = "16px";
  const fit = vi.fn();
  const stop = watchRoom(column, line, fit);
  resized();
  resized();
  expect(fit).not.toHaveBeenCalled();
  width = 800;
  resized();
  expect(fit).toHaveBeenCalledTimes(1);
  line.style.fontSize = "20px";
  resized();
  resized();
  expect(fit).toHaveBeenCalledTimes(2);
  stop();
  expect(stopped).toHaveBeenCalledOnce();
});
