// @vitest-environment jsdom
// The Zoom form on another clock than the class was set on: it shows the time as it is here, and a new link
// alone never moves the class.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { settled } from "@/test/until";

const save = vi.hoisted(() => vi.fn());
vi.mock("../actions", () => ({ saveMeeting: save }));

import { ZoomForm } from "./ZoomForm";

const meeting = {
  url: "https://zoom.us/j/84031557291",
  days: [1, 3],
  at: "16:00",
  minutes: 60,
  // no clock here is on it: it is nine or more hours from the Americas and never changes
  zone: "Asia/Tokyo",
};
const NEW = "https://zoom.us/j/84031557292";

beforeEach(() => {
  save.mockReset().mockResolvedValue({ ok: true, message: "" });
  vi.stubEnv("TZ", "America/New_York");
  return () => vi.unstubAllEnvs();
});
const open = () => {
  render(<ZoomForm classId="c1" meeting={meeting} />);
  fireEvent.change(screen.getByLabelText("Zoom link"), { target: { value: NEW } });
};
const sent = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(save).toHaveBeenCalled());
  return save.mock.calls[0][0].meeting;
};

it("a new link alone keeps the days, the time and the clock the class has", async () => {
  open();
  expect(screen.getByLabelText("Starts")).not.toHaveValue("16:00");
  expect(await sent()).toEqual({ ...meeting, url: NEW });
});

it("a new time is on the clock it was typed on", async () => {
  open();
  fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "09:15" } });
  expect(await sent()).toMatchObject({ at: "09:15", zone: "America/New_York" });
});

it("what was wrong with a link is not said of the next one", async () => {
  save.mockResolvedValueOnce({ ok: false, message: "That isn't a Zoom meeting link." });
  open();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByRole("alert");
  await settled();
  fireEvent.change(screen.getByLabelText("Zoom link"), { target: { value: `${NEW}1` } });
  expect(screen.queryByRole("alert")).toBeNull();
});
