// A name others read holds no link, for every kind of account.
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: vi.fn() }));
vi.mock("@/lib/auth/dev-auth", () => ({ isDevAuthBypassActive: () => true }));
vi.mock("@/lib/portal/own-student", () => ({ portalDb: vi.fn() }));

import { readName } from "./you";

it.each([
  "Freyahttp://example.com",
  "https example.com/x",
  "freya.com",
  "Freya.COM",
  "www.freya",
  "Join www.Example.Org",
  "me@example.com",
  "Freya1",
  "Freya/x",
])("refuses %s, as a first name and as a last one", (name) => {
  expect(readName({ first: name, last: "Lind" }).ok).toBe(false);
  expect(readName({ first: "Freya", last: name }).ok).toBe(false);
});

it.each([
  "Freya",
  "J.R.",
  "St.John",
  "St. John",
  "Mary-Jane",
  "O\u2019Neil",
  "'t Hooft",
  "José",
  "李",
  "Wm. T.",
])("keeps %s", (name) => {
  expect(readName({ first: name, last: "" }).ok).toBe(true);
  expect(readName({ first: "Freya", last: name }).ok).toBe(true);
});
