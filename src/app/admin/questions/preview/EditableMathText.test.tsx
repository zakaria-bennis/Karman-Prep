// @vitest-environment jsdom
// The words students read right now are saved by Save or by Cmd and Enter, never by a click elsewhere, and leaving them
// asks first. So do an open lesson text and a typed new question, by the same rule (_portal/unsaved.tsx).
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sayYes } from "@/app/admin/_portal/__tests__/say-yes";
import { useAskBeforeLeaving } from "@/app/admin/_portal/unsaved";
import { EditableMathText } from "./EditableMathText";

const save = vi.fn();
const went = vi.fn();
function Page() {
  const { sheet } = useAskBeforeLeaving();
  return (
    <div data-admin-root="">
      {sheet}
      <EditableMathText value="two" label="Question text" onSave={save} />
      <a
        href="/admin"
        onClick={(e) => {
          e.preventDefault();
          went();
        }}
      >
        Elsewhere
      </a>
    </div>
  );
}
beforeEach(() => {
  save.mockReset().mockResolvedValue({ ok: true });
  went.mockReset();
  render(<Page />);
  fireEvent.click(screen.getByRole("button", { name: "Edit: Question text" }));
});
afterEach(cleanup);
const box = () => screen.getByRole("textbox", { name: "Question text" });
const type = (value: string) => fireEvent.change(box(), { target: { value } });

it("a click elsewhere saves nothing, and Save does", async () => {
  type("three");
  fireEvent.blur(box());
  await act(async () => {});
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(save.mock.calls).toEqual([["three", "two"]]));
});

it("keeps the words, and says why, when another window changed them first", async () => {
  save.mockResolvedValue({ ok: false, error: "This changed in another window." });
  type("three");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("This changed in another window.");
  expect(box()).toHaveValue("three");
});

it.each(["metaKey", "ctrlKey"])("%s and Enter saves", async (key) => {
  type("three");
  fireEvent.keyDown(box(), { key: "Enter", [key]: true });
  await waitFor(() => expect(save).toHaveBeenCalledWith("three", "two"));
});

it("a link asks before the words are lost, and goes on a yes", async () => {
  type("three");
  fireEvent.click(screen.getByText("Elsewhere"));
  expect(went).not.toHaveBeenCalled();
  expect(await screen.findByRole("dialog", { name: "Throw away what you typed?" })).toBeTruthy();
  expect(box()).toHaveValue("three");
  await sayYes("Throw away what you typed?", "Throw it away");
  await waitFor(() => expect(went).toHaveBeenCalledTimes(1));
});

it("closing the tab asks too, and nothing asks when nothing was typed", () => {
  const close = () => {
    const e = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  };
  expect(close()).toBe(false);
  fireEvent.click(screen.getByText("Elsewhere"));
  expect(went).toHaveBeenCalledTimes(1);
  type("three");
  expect(close()).toBe(true);
  type("two");
  expect(close()).toBe(false);
});
