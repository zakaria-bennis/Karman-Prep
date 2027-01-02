import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { scoreDays } from "./needs-score-days";

const on = (day: string) => scoreDays(Date.parse(`${day}T18:00:00Z`));

it("asks for the score day of an SAT that is near and has none", async () => {
  const [row, ...rest] = await on("2027-08-10");
  expect(rest).toEqual([]);
  expect(row).toMatchObject({ kind: "broken", late: false });
  expect(row.detail).toContain("August 28");
  expect((await on("2027-09-01"))[0]).toMatchObject({ id: row.id, late: true });
});

it("is quiet far from an SAT, and for one whose day is known", async () => {
  expect(await on("2027-01-02")).toEqual([]);
  expect(await on("2027-06-10")).toEqual([]);
});
