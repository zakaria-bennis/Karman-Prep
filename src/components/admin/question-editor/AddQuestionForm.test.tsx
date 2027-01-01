// @vitest-environment jsdom
// The line under the answer format is about the one that is chosen.
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("@/app/admin/actions", () => ({
  actionAddQuestion: vi.fn(),
  actionUploadQuestionImage: vi.fn(),
}));
import { AddQuestionForm } from "./AddQuestionForm";

it("says what the student does for the format that is chosen", () => {
  render(
    <AddQuestionForm
      nodeId="n1"
      subject="math"
      topicCluster="Algebra"
      currentCount={0}
      onAdded={() => {}}
      onCancel={() => {}}
    />
  );
  expect(screen.getByText("The student picks one of four answers.")).toBeTruthy();
  expect(screen.queryByText(/types a number/)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Numeric entry" }));
  expect(screen.getByText(/types a number/)).toBeTruthy();
  expect(screen.queryByText(/picks one/)).toBeNull();
});
