// @vitest-environment jsdom
// A file that is not there says so: an iframe shows an error as a white box.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PdfSourceViewer } from "./PdfSourceViewer";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const answer = (status: number) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: status === 200, status, blob: async () => new Blob() }))
  );

it.each([
  [404, "This PDF was not kept"],
  [502, "The PDF did not load"],
])("says what happened when the file answers %s, with no empty box", async (status, words) => {
  answer(status);
  const { container } = render(<PdfSourceViewer sourcePdf="made-up.pdf" sourcePage={3} />);
  expect(await screen.findByRole("alert")).toHaveTextContent(words);
  expect(container.querySelector("iframe")).toBeNull();
  expect(screen.queryByText("Loading the PDF")).toBeNull();
});

it("shows the file at the question's page when it is there", async () => {
  answer(200);
  render(<PdfSourceViewer sourcePdf="made-up.pdf" sourcePage={3} />);
  const frame = await screen.findByTitle(/made-up\.pdf/);
  expect(frame.getAttribute("src")).toContain("#page=3");
  fireEvent.load(frame);
  expect(screen.queryByText("Loading the PDF")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
});
