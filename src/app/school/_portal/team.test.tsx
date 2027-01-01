// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const invite = vi.hoisted(() => vi.fn(async () => ({ ok: true, message: "Invite sent." })));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }));
vi.mock("../admin-actions", () => ({ inviteMember: invite }));

import { AddTeacher } from "./Team";

it("Add another starts as a teacher again, after an administrator was invited", async () => {
  render(<AddTeacher />);
  fireEvent.click(screen.getByRole("button", { name: "Add a teacher" }));
  fireEvent.click(screen.getByRole("button", { name: "Administrator" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "kai@school.test" } });
  fireEvent.click(document.querySelector("button[type=submit]")!);
  expect(invite).toHaveBeenCalledWith({ email: "kai@school.test", role: "admin" });
  fireEvent.click(await screen.findByRole("button", { name: "Add another" }));
  expect(screen.getByRole("button", { name: "Teacher" })).toHaveAttribute("aria-pressed", "true");
});
