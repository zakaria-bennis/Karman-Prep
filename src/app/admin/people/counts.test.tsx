// @vitest-environment jsdom
// What a number on the admin pages counts is said beside it: the staff on People, the schools that are closed on
// Schools, and whose flags stand on Reports. Made-up people.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  schools: [] as object[],
  people: [] as object[],
  flags: [] as object[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("../_portal/SearchBox", () => ({ default: () => null }));
vi.mock("@/lib/admin/portal/guard", () => ({ adminPage: async () => undefined }));
vi.mock("@/lib/admin/portal/people", async (actual) => ({
  ...(await actual<object>()),
  listPeople: async () => ({ people: m.people, counts: { all: 9, tutor: 5 } }),
}));
vi.mock("@/lib/admin/school-requests", () => ({
  loadSchoolRequests: async () => ({ rows: [] }),
  loadSchoolsOnFile: async () => ({ rows: m.schools }),
}));
vi.mock("@/lib/admin/portal/school-counts", () => ({
  schoolCounts: async () => ({ seatsOf: () => 1826, classesOf: () => 2 }),
}));
vi.mock("../schools/NewSchool", () => ({ NewSchool: () => null }));
vi.mock("../schools/ManageSchool", () => ({
  ManageSchool: () => null,
  SettleRequest: () => null,
}));
vi.mock("@/lib/admin/bank", async (actual) => ({
  ...(await actual<object>()),
  listOpenFlags: async () => m.flags,
}));
vi.mock("@/lib/admin/portal/bank", () => ({ loadReports: async () => [] }));
vi.mock("@/lib/admin/portal/reports", () => ({ loadDealtWith: async () => [] }));
vi.mock("../bank/BankTabs", () => ({ default: () => null }));
vi.mock("../bank/reports/DealtList", () => ({ default: () => null }));
vi.mock("../bank/reports/ReportList", () => ({
  default: ({ list }: { list: { title: string }[] }) => <p>{list.map((l) => l.title)}</p>,
}));
import ReportsPage from "../bank/reports/page";
import SchoolsPage from "../schools/page";
import PeoplePage from "./page";

const none = { searchParams: Promise.resolve({}) };
beforeEach(() => {
  m.schools = [];
  m.people = [];
  m.flags = [];
});
afterEach(cleanup);

it("says that school staff are counted with the tutors", async () => {
  render(await PeoplePage(none));
  expect(screen.getByRole("link", { name: /^Tutors and school staff\s*5$/ })).toBeTruthy();
});

it("says what a person's date is, and breaks a long email where it reads best", async () => {
  m.people = [
    {
      id: "u1",
      name: "Maya Reed",
      email: "maya.reed@example.test",
      role: "student",
      plan: "Free",
      createdAt: "2026-02-03T18:00:00Z",
    },
  ];
  const { container } = render(await PeoplePage(none));
  expect(container).toHaveTextContent(/Joined Feb 3/);
  expect(container.querySelector("li")!.innerHTML).toContain("maya.reed@<wbr>example<wbr>.test");
});

it("counts the schools that are open, and says how many are closed", async () => {
  const school = (id: string, standing: string) => ({
    id,
    name: id,
    standing,
    until: "2027-06-30",
    admins: [],
    invited: [],
  });
  m.schools = [school("a", "paid"), school("b", "free"), school("c", "closed")];
  const { container } = render(await SchoolsPage(none));
  expect(container).toHaveTextContent(/2\s*Schools\s*And 1 closed/);
  // the two that are open, without the closed one; and each with its comma
  expect(container).toHaveTextContent(/3,652\s*Seats.*4\s*Classes/);
  expect(container).toHaveTextContent("1,826 seats, 2 classes");
});

it("does not say that a flag an admin put on a question came from an import", async () => {
  m.flags = [
    {
      id: "f1",
      questionId: "q1",
      reason: "typo",
      note: "A typo",
      createdAt: "2026-12-01",
      generated: false,
    },
  ];
  render(await ReportsPage());
  expect(screen.getByRole("heading", { name: "Flagged by an admin" })).toBeTruthy();
  expect(document.body).not.toHaveTextContent(/import/i);
});
