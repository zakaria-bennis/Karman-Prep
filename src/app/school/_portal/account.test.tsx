// @vitest-environment jsdom
// Account: what a save answers is brought into view, past a phone's menu.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const save = vi.hoisted(() => vi.fn());
vi.mock("../admin-actions", () => ({ saveSchool: save }));
vi.mock("@/components/portal-kit/You", () => ({ You: () => null }));
vi.mock("@/components/shared/SkySwitch", () => ({ SkySwitch: () => null }));
vi.mock("@/app/dashboard/student/_portal/useSignOut", () => ({ useSignOut: () => ({}) }));
vi.mock("./Frame", () => ({ useSchoolMode: () => ({}) }));
import { AccountPage } from "./Account";

it("shows why a save did not go through", async () => {
  save.mockResolvedValue({ ok: false, message: "Type the school's name." });
  const shown: string[] = [];
  Element.prototype.scrollIntoView = function () {
    shown.push(this.textContent ?? "");
  };
  render(
    <AccountPage about={{ name: "Lakeview", contactName: "", contactEmail: "" }} readOnly={false} />
  );
  fireEvent.change(screen.getByLabelText("School name"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByText("Type the school's name.");
  await waitFor(() => expect(shown).toEqual([expect.stringContaining("Type the school's name.")]));
});
