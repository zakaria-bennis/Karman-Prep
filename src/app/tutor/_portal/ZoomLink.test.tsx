// @vitest-environment jsdom
// The meeting link a tutor pastes: picked out of a whole invitation, and never one that opens no meeting.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const save = vi.hoisted(() => vi.fn(async () => ({ ok: true, value: undefined })));
vi.mock("./settings-actions", () => ({
  actionSaveZoomLink: save,
  actionTutorLinks: async () => ({ ok: true, value: { zoomLink: null } }),
}));
vi.mock("./tutorData", () => ({ useTutor: () => ({ readOnly: false, kind: "affiliate" }) }));

import { ZoomLink } from "./ZoomLink";

afterEach(() => {
  cleanup();
  save.mockClear();
});
const field = () => screen.getByLabelText("Your meeting link") as HTMLInputElement;
const open = async () => {
  render(<ZoomLink />);
  await vi.waitFor(() => expect(field().readOnly).toBe(false));
};

it("takes the link out of a pasted invitation and saves it", async () => {
  await open();
  const text =
    "Join Zoom Meeting\nhttps://us02web.zoom.us/j/12345678901?pwd=a.1\nMeeting ID: 123 4567 8901";
  fireEvent.paste(field(), { clipboardData: { getData: () => text } });
  expect(field().value).toBe("https://us02web.zoom.us/j/12345678901?pwd=a.1");
  fireEvent.click(screen.getByRole("button", { name: "Save your meeting link" }));
  expect(await screen.findByText("Saved. Your students join here.")).toBeTruthy();
  expect(save).toHaveBeenCalledWith({ link: "https://us02web.zoom.us/j/12345678901?pwd=a.1" });
});

it("says what is wrong with an address that opens no meeting", async () => {
  await open();
  for (const value of ["https://zoom.us", "https://meet.google.com/abc-defg-hij"]) {
    fireEvent.change(field(), { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: "Save your meeting link" }));
    expect(screen.getByText(/isn't a Zoom meeting link/)).toBeTruthy();
  }
  expect(save).not.toHaveBeenCalled();
});
